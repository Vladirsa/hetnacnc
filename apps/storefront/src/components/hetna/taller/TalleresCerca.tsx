"use client"

import { T } from "@/components/hetna/i18n/Idioma"
import { useEffect, useMemo, useState } from "react"

import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"
import { CreditoIp, TuUbicacion } from "@/components/hetna/ubicacion/TuUbicacion"
import { textoCobroDiseno } from "@/lib/cotizar/medidas-obligatorias"
import { type MedidaPieza, esTarifa2D, estimar, familiaMaterial, pesos } from "@/lib/hetna/estimado"
import { textoRespuesta, type Taller } from "@/lib/hetna/talleres"
import { claveOrden, compararClaves, desdeHoja } from "@/lib/hetna/orden-talleres"
import { ETIQUETA_NIVEL, conNivel, hayCerca, kmEntreEstados, textoUbicacion, type Nivel } from "@/lib/ubicacion/cercania"
import { nombreProcesos, type Proceso } from "@/lib/ubicacion/procesos"
import { useUbicacion } from "@/lib/ubicacion/useUbicacion"
import { avisarTallerElegido } from "@/lib/cotizar/elegir-taller"

// Lista "talleres cerca de ti" junto al formulario de /cotizar y en la ficha de
// los productos que se fabrican (25 nov 2026: celosías → corte láser, router o
// plasma; maquilados → router o fresadora…, ver lib/ubicacion/procesos.ts).
// Se ordena por cercanía (lib/ubicacion/cercania.ts) con la ubicación del
// cliente (lib/ubicacion/useUbicacion.ts): su código postal (del formulario de
// /cotizar o del campo de esta lista) o, mientras no lo da, su estado
// aproximado por IP.
//
// La cercanía es por municipio, estado y estados vecinos, no por kilómetros:
// los perfiles de taller guardan municipio, estado y código postal, no coordenadas.
//
// Si la pieza viene de "Fabrícamelo" (evento "hetna:pieza": medidas del archivo
// y cantidad), cada taller que publicó tarifas muestra un precio estimado.

type Pieza = { medida: MedidaPieza | null; cantidad: number; material?: string }

const ETIQUETA_OFRECE: Record<string, string> = {
  diseno: "Diseño incluido",
  entrega_local: "Entrega local",
  envio: "Envío a todo México",
}

// "Todo incluido": diseña o ajusta el archivo y además entrega (local o envío)
const COLOR_NIVEL: Partial<Record<Nivel, string>> = { 0: "bg-[#FF6A1A] text-white", 1: "bg-[#FFC53D] text-[#142033]", 2: "bg-[#FFFFFF] text-[#142033]" }

const todoIncluido = (ofrece: string[]) => ofrece.includes("diseno") && (ofrece.includes("entrega_local") || ofrece.includes("envio"))

// `query`: los parámetros actuales de /cotizar (pieza, material, archivo…) para
// que al elegir un taller la solicitud siga prellenada.
//
// En la ficha (`procesos`): la lista ya viene filtrada por los procesos del
// producto (ProductDetailsPage); aquí sólo se nombran, trae su propio campo de
// código postal y, si nadie está en el estado del cliente, ofrece mandar la
// solicitud a toda la red.
// `muebles`: el proyecto viene del diseñador de muebles (B2): primero los que hacen
// muebles y cada uno con su corte "desde" por hoja.
type Props = { talleres: Taller[]; proceso?: string; query: string; procesos?: Proceso[]; limite?: number; ocultarSinUbicacion?: boolean; muebles?: boolean }

export const TalleresCerca = ({ talleres, proceso, query, procesos, limite = 5, ocultarSinUbicacion, muebles = false }: Props) => {
  const cotizarCon = (handle: string) => `/cotizar?taller=${encodeURIComponent(handle)}${query ? `&${query}` : ""}`
  const enFicha = !!procesos?.length
  const { ubicacion: u, ponerCp, aviso } = useUbicacion()
  const [pieza, setPieza] = useState<Pieza | null>(null)
  const [soloTodo, setSoloTodo] = useState(false)

  useEffect(() => {
    const g = (e: Event) => setPieza((e as CustomEvent<Pieza>).detail)
    window.addEventListener("hetna:pieza", g)
    return () => window.removeEventListener("hetna:pieza", g)
  }, [])

  const hayTodo = talleres.some((t) => todoIncluido(t.perfil.ofrece))

  const lista = useMemo(() => {
    const hacen = talleres.filter(
      (t) =>
        (enFicha || !proceso || !t.perfil.servicios.length || t.perfil.servicios.includes(proceso)) &&
        (!soloTodo || todoIncluido(t.perfil.ofrece))
    )
    const precio = (t: Taller) => {
      const tarifa = proceso ? t.perfil.tarifas[proceso] : undefined
      // 0 = el taller no tiene precio para esta pieza (p. ej. sólo cotiza otro material)
      return (tarifa && esTarifa2D(tarifa) && pieza?.medida ? estimar(tarifa, pieza.medida, pieza.cantidad, familiaMaterial(pieza.material)) : 0) || null
    }
    // del más cercano al más lejano; más allá de los estados vecinos, primero
    // los que envían a todo México; luego (lib/hetna/orden-talleres.ts) los que hacen
    // muebles si es un proyecto de muebles, los verificados y el puntaje
    // (calificación y lo que HETNA midió: terminados, respuesta, reclamos)
    const claves = new Map(hacen.map((t) => [t.id, claveOrden(t)]))
    const lejosSinEnvio = (n: Nivel, t: Taller) => Number(n >= 3 && !t.perfil.ofrece.includes("envio"))
    // En /cotizar los perfiles traen el CP: el mismo CP que el cliente es "en tu municipio"
    return conNivel(hacen, (t) => t.perfil, u)
      .map((x) => (u?.cp && x.item.perfil.cp === u.cp ? { ...x, nivel: 0 as Nivel } : x))
      .sort(
        (a, b) =>
          a.nivel - b.nivel ||
          // más allá de los vecinos: el más cercano primero (por capital del estado)
          (a.nivel === 3 && b.nivel === 3 ? kmEntreEstados(u?.estado, a.item.perfil.estado) - kmEntreEstados(u?.estado, b.item.perfil.estado) : 0) ||
          lejosSinEnvio(a.nivel, a.item) - lejosSinEnvio(b.nivel, b.item) ||
          compararClaves(claves.get(a.item.id)!, claves.get(b.item.id)!, muebles)
      )
      .slice(0, limite)
      .map(({ item: t, nivel: n }) => ({ t, n, precio: precio(t), hoja: muebles ? desdeHoja(t) : null, haceMuebles: muebles && (claves.get(t.id)?.muebles ?? false) }))
  }, [talleres, proceso, enFicha, u, pieza, soloTodo, limite, muebles])

  // Ronda 13 (Beto, Luis, Marisol, Raúl): la lista abierta alargaba el formulario
  // y hacía dudar si había que elegir taller. Fuera de la ficha va plegada.
  // Ronda 14 (Gaby): este useState iba DESPUÉS de los return de abajo; al
  // escribir el CP la lista aparecía, React contaba un hook de más (error #310)
  // y se caía todo el formulario. Los hooks siempre antes de cualquier return.
  const [abierta, setAbierta] = useState(false)

  if (!lista.length && !soloTodo) return null
  // Ronda 12 (Ana): en el celular la lista salía antes del CP y prometía "cerca de ti"
  if (ocultarSinUbicacion && !u) return null

  const etiqueta = (n: Nivel) => (ETIQUETA_NIVEL[n] ? [ETIQUETA_NIVEL[n] as string, COLOR_NIVEL[n] || ""] : null)
  const cerca = hayCerca(lista.map((x) => x.n))
  const enMunicipio = lista.some((x) => x.n === 0)
  const hayEstimados = lista.some((x) => x.precio !== null)

  return (
    <div className="rounded-2xl border-2 border-[#FFD5B8] bg-white p-4">
      {enFicha ? (
        <>
          <h2 className="m-0 text-[17px] font-bold text-[#142033]"><T>Talleres que te lo hacen</T></h2>
          <p className="mt-0.5 text-[13px] text-[#6B675C]"><T>Talleres de la red con</T> {nombreProcesos(procesos)}<T>. Elige uno y le llega tu solicitud con este producto.</T></p>
          <div className="mt-2">
            <TuUbicacion ubicacion={u} ponerCp={ponerCp} aviso={aviso} />
          </div>
        </>
      ) : (
        <>
          <p className="text-[11px] font-bold uppercase tracking-wide text-[#B34D07]"><T>{u && cerca ? "Talleres cerca de ti" : "Talleres disponibles"}</T></p>
          <p className="mt-1 text-[13px] text-[#6B675C]">
            <T>{!u
              ? "Escribe tu código postal en el formulario y los ordenamos por cercanía."
              : cerca
                ? `Para ${textoUbicacion(u)}. Elige uno y le llega tu solicitud primero.`
                : `No hay talleres en ${u.estado || textoUbicacion(u)} todavía; estos son los más cercanos y te lo mandan por paquetería. Elige uno o deja que te contesten todos. HETNA también puede fabricarlo y enviártelo; plazo y envío se confirman en tu propuesta.`}</T>
            <T>{" Se envía a todos los talleres verificados; elegir uno es opcional."}</T>
            {u?.fuente === "ip" && <CreditoIp />}
          </p>
        </>
      )}
      {hayTodo && (
        <label className="mt-2 flex cursor-pointer items-center gap-2 text-[13px] text-[#142033]">
          <input type="checkbox" checked={soloTodo} onChange={(e) => setSoloTodo(e.target.checked)} className="accent-[#C2560A]" />
          <T>Solo «todo incluido» (diseño + corte + entrega)</T>
        </label>
      )}
      {!enFicha && lista.length > 0 && (
        <button type="button" onClick={() => setAbierta((v) => !v)} aria-expanded={abierta} className="mt-2 min-h-[40px] rounded-[10px] border border-[#E7E4DC] px-3 text-[13px] font-bold text-[#142033]">
          <T>{abierta ? "Ocultar talleres" : `Ver talleres (${lista.length})`}</T>
        </button>
      )}
      {!enFicha && !abierta ? null : !lista.length ? (
        <p className="mt-3 rounded-xl bg-[#FFFFFF] px-3 py-2 text-[13px] text-[#6B675C]"><T>Ningún taller con todo incluido hace este proceso todavía. Quita el filtro para ver los demás.</T></p>
      ) : (
        <ul className="mt-3 grid gap-2.5">
          {lista.map(({ t, n, precio, hoja, haceMuebles: hm }) => {
            const e = etiqueta(n)
            return (
              <li key={t.id} className="rounded-xl border border-[#E7E4DC] p-3">
                <div className="flex items-start gap-3">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-[10px] bg-[#142033] text-[13px] font-extrabold text-[#FFC53D]">
                    {t.nombre.slice(0, 2).toUpperCase()}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <p className="truncate text-[14px] font-bold text-[#142033]">{t.nombre}</p>
                      {precio !== null && (
                        <span className="shrink-0 rounded-lg bg-[#E7F5EC] px-2 py-0.5 text-[13px] font-extrabold text-[#0F7A4A]" title="Estimado con las tarifas que publicó el taller">
                          ~{pesos(precio)}
                        </span>
                      )}
                    </div>
                    <p className="text-[12px] text-[#6B675C]">
                      {textoUbicacion(t.perfil)}
                      {t.perfil.calificacion ? ` · ★ ${t.perfil.calificacion.toFixed(1)}${t.perfil.resenas ? ` (${t.perfil.resenas})` : ""}` : ""}
                      {t.perfil.entrega ? <> · <T>{t.perfil.entrega}</T></> : null}
                    </p>
                    {t.perfil.diseno && <p className="text-[12px] text-[#40403A]" data-testid="cobro-diseno"><T>{textoCobroDiseno(t.perfil.diseno)}</T></p>}
                    {(t.perfil.medido?.respuesta_horas != null || !!t.perfil.medido?.terminados || hoja !== null) && (
                      <p className="text-[12px] text-[#40403A]" data-testid="datos-taller">
                        {[
                          t.perfil.medido?.respuesta_horas != null ? <span key="r"><T>Responde en</T> ~{textoRespuesta(t.perfil.medido.respuesta_horas)}</span> : null,
                          t.perfil.medido?.terminados ? <span key="t">{t.perfil.medido.terminados} <T>{t.perfil.medido.terminados === 1 ? "trabajo terminado" : "trabajos terminados"}</T></span> : null,
                          hoja !== null ? <span key="h" className="font-bold text-[#0F7A4A]"><T>Corte desde</T> {pesos(hoja)} <T>por hoja</T></span> : null,
                        ].filter(Boolean).flatMap((x, i) => (i ? [<span key={`s${i}`}> · </span>, x] : [x]))}
                      </p>
                    )}
                    <div className="mt-1.5 flex flex-wrap gap-1">
                      {e && <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${e[1]}`}>{e[0]}</span>}
                      {todoIncluido(t.perfil.ofrece) && (
                        <span className="rounded-full bg-[#FFC53D] px-2 py-0.5 text-[11px] font-bold text-[#142033]"><T>Todo incluido</T></span>
                      )}
                      {t.perfil.ofrece.map((o) => ETIQUETA_OFRECE[o] && !(o === "entrega_local" && u && n >= 2) && (
                        <span key={o} className="rounded-full bg-[#EEE7FB] px-2 py-0.5 text-[11px] font-bold text-[#6D28D9]">{ETIQUETA_OFRECE[o]}</span>
                      ))}
                      {hm && <span className="rounded-full bg-[#FFE9D6] px-2 py-0.5 text-[11px] font-bold text-[#8A3B05]"><T>Hace muebles</T></span>}
                      {t.verificado && <span className="rounded-full bg-[#D9F6E8] px-2 py-0.5 text-[11px] font-bold text-[#0F7A4A]"><T>Verificado</T></span>}
                    </div>
                  </div>
                </div>
                <LocalizedClientLink
                  href={cotizarCon(t.handle)}
                  onClick={(ev) => {
                    // Ronda 13 (Carmen): en el formulario, elegir taller ya no recarga ni borra lo escrito
                    if (!enFicha && avisarTallerElegido(t.handle, t.nombre)) ev.preventDefault()
                  }}
                  className="mt-2.5 block rounded-[10px] border-2 border-[#142033] px-3 py-2 text-center text-[13px] font-bold text-[#142033] hover:bg-[#142033] hover:text-white"
                >
                  <T>Cotizar con este taller</T>
                </LocalizedClientLink>
              </li>
            )
          })}
        </ul>
      )}
      {enFicha && u && (!cerca || (!!u.municipio && !enMunicipio)) && (
        <div className="mt-3 rounded-xl bg-[#FFF4EA] px-3 py-2.5 text-[13px] text-[#5A3A12]" data-testid="sin-talleres-cerca">
          <T>{cerca
            ? "No hay uno en tu municipio, pero los de tu estado te lo mandan o lo recoges cerca."
            : `Todavía no hay talleres de ${nombreProcesos(procesos)} en ${u.estado}. Los de arriba te lo mandan por paquetería, o HETNA puede fabricarlo y enviártelo; plazo y envío se confirman en tu propuesta.`}</T><T>{" "}</T>
          <T>También puedes</T><T>{" "}</T>
          <LocalizedClientLink href={`/cotizar${query ? `?${query}` : ""}`} className="font-bold text-[#B34D07] underline">
            <T>pedir cotización a toda la red</T>
          </LocalizedClientLink><T>{" "}</T>
          <T>y te contesta quien pueda hacerlo.</T>
        </div>
      )}
      {lista.some((x) => x.hoja !== null) && (
        <p className="mt-2 text-[11.5px] text-[#9A978C]"><T>«Corte desde» sale de la tarifa por m² de Corte CNC que publicó cada taller, en una hoja de 1.22 × 2.44 m; puede incluir el tablero. El precio de tu proyecto te llega en su propuesta.</T></p>
      )}
      {hayEstimados && (
        <p className="mt-2 text-[11.5px] text-[#9A978C]">
          <T>Los estimados salen de las tarifas que publicó cada taller y de las medidas de tu archivo (</T>{pieza?.cantidad} <T>pza</T><T>{pieza && pieza.cantidad > 1 ? "s" : ""}</T><T>). El precio formal te llega en su propuesta.</T>
        </p>
      )}
    </div>
  )
}
