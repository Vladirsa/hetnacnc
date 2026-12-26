"use client"

// «Mis materiales»: los tableros del taller en tarjetas. Cada tarjeta enseña el color, las medidas
// de hoja y el precio de cada una, y ahí mismo se cambia. En computadora es un panel a la derecha;
// en celular y tablet, una hoja que sube desde abajo. Se abre con abrirMisMateriales() desde
// Material y desde Costo (Un mueble y Cuarto completo); se monta una sola vez (EstudioMuebles.tsx).
import Link from "next/link"
import { useParams } from "next/navigation"
import { useEffect, useMemo, useRef, useState } from "react"

import { T, useT } from "@/components/hetna/i18n/Idioma"
import { LEYENDA_REFERENCIA } from "@/lib/cotizador/referencias-dueno"
import { claveCanto } from "@/lib/generador/presupuestoMueble"
import { FAMILIAS, type FamiliaTablero, type FilaTablero, type HojaTablero, agregarHoja, hojasPorAgregar, ponerCanto, ponerPrecioHoja, quitarHoja, quitarTablero, resumenTableros, tablerosDelTaller } from "@/lib/muebles/misMateriales"

import { AgregarTablero } from "./AgregarTablero"
import { pesos, usePrecios } from "./CostoMueble"
import { type AbrirMateriales, cambiarPrecios, cerrarMisMateriales, quitarPropio, usarHojaDeCompra, useMisMateriales, useVentanaMateriales } from "./useMisMateriales"
import { useCuentaPrecios } from "./usePreciosCuenta"
import type { EstadoCuenta } from "./useTallerCuenta"

const BOTON = "inline-flex min-h-[40px] items-center justify-center rounded-[10px] border border-[#2A3546] px-3 text-[13px] font-semibold text-[#C9D2E0] hover:border-[#FF6A1A] disabled:opacity-40 max-lg:min-h-[44px]"
const PRIMARIO = "inline-flex min-h-[44px] items-center justify-center rounded-[10px] bg-[#FF6A1A] px-4 text-[14px] font-bold text-black hover:brightness-110"
const CASILLA = "min-h-[40px] w-[112px] rounded-[10px] border px-2.5 text-right font-mono text-[16px] font-bold outline-none placeholder:font-sans placeholder:text-[12.5px] placeholder:font-semibold focus:border-[#FF6A1A] max-lg:min-h-[44px]"
const ENLACE = "min-h-[32px] text-[12.5px] font-semibold text-[#FFB27A] underline underline-offset-2 max-lg:min-h-[40px]"

const sinAcentos = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()

/** Casilla de precio: se guarda al salir de ella o con Enter; si no se tocó, no cambia nada. */
function Precio({ valor, tono, etiqueta, pista, alPoner, ancho }: { valor: number; tono: HojaTablero["origen"]; etiqueta: string; pista?: string; alPoner: (texto: string) => void; ancho?: string }) {
  const [texto, setTexto] = useState<string | null>(null)
  const escrito = valor ? valor.toLocaleString("es-MX", { maximumFractionDigits: 2 }) : ""
  const aplicar = () => {
    if (texto !== null && texto.trim() !== escrito) alPoner(texto)
    setTexto(null)
  }
  const color = tono === "referencia" ? "border-[#8A6A1E] bg-[#2A2215] text-[#FFD98A]" : tono === "falta" ? "border-dashed border-[#F25C54] bg-transparent text-white placeholder:text-[#F6B8AE]" : "border-[#2A3546] bg-[#121822] text-white placeholder:text-[#8A97AB]"
  return (
    <label className="flex items-center gap-1 text-[13px] text-[#8A97AB]">
      <span aria-hidden>$</span>
      <input value={texto ?? escrito} onChange={(e) => setTexto(e.target.value)} onBlur={aplicar} onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()} inputMode="decimal" placeholder={pista} aria-label={etiqueta} className={`${CASILLA} ${ancho || ""} ${color}`} />
    </label>
  )
}

function Tarjeta({ f, ctx, alEditar }: { f: FilaTablero; ctx: AbrirMateriales; alEditar: () => void }) {
  const t = useT()
  const [quitando, setQuitando] = useState(false)
  const nombre = t(f.nombre)
  const porAgregar = hojasPorAgregar(f)
  const variasHojas = f.hojas.length > 1
  const referencia = f.hojas.find((h) => h.origen === "referencia")
  const sinBase = f.hojas[0]?.origen === "falta"
  const usable = !!ctx.alUsar && !f.enProyecto && (ctx.puedeUsar ? ctx.puedeUsar(f.material, f.grosor) : true)
  const quitar = () => {
    cambiarPrecios({ ...quitarTablero(f), ...(f.propio ? { [claveCanto(f.material)]: null } : {}) })
    if (f.propio) quitarPropio(f.material)
  }
  return (
    <article className="flex flex-col rounded-[14px] border border-[#2A3546] bg-[#0F151E] p-3" data-testid="tablero" data-base={f.base}>
      <header className="flex items-start gap-2.5">
        <span aria-hidden className="h-11 w-11 shrink-0 rounded-[10px] border border-white/20" style={{ background: f.color }} />
        <div className="min-w-0 flex-1">
          <h3 className="m-0 text-[15px] font-bold leading-tight text-white">{nombre}</h3>
          <p className="m-0 mt-0.5 text-[12.5px] text-[#8A97AB]">{f.grosor} mm · <T>{f.veta ? "con veta" : "sin veta"}</T></p>
        </div>
        {f.enProyecto ? (
          <span className="shrink-0 rounded-full border border-[#FF6A1A] px-2 py-0.5 text-[11px] font-bold text-[#FFB27A]"><T>En este proyecto</T></span>
        ) : f.propio ? (
          <span className="shrink-0 rounded-full border border-[#2E7D52] px-2 py-0.5 text-[11px] font-bold text-[#7BD6A0]"><T>Agregado por ti</T></span>
        ) : null}
      </header>

      {f.hojas.map((h, i) => (
        <div key={h.hoja} className="mt-2 flex items-center justify-between gap-2" data-hoja={h.hoja}>
          {variasHojas ? (
            // con más de una medida se marca en cuál se compra: con ésa se cuentan las hojas y se cobra
            <label className="flex min-h-[40px] min-w-0 cursor-pointer items-center gap-2 text-[13px] font-semibold text-[#C9D2E0] max-lg:min-h-[44px]">
              <input type="radio" name={`hoja-${f.base}`} checked={h.enUso} onChange={() => usarHojaDeCompra(f.base, h.hoja)} aria-label={`${nombre} ${f.grosor} mm: ${t("se compra en hoja de")} ${h.medida}`} className="h-[18px] w-[18px] shrink-0 cursor-pointer accent-[#FF6A1A]" />
              <span><T>Hoja</T> {h.medida}</span>
            </label>
          ) : (
            <span className="text-[13px] font-semibold text-[#C9D2E0]"><T>Hoja</T> {h.medida}</span>
          )}
          <span className="flex items-center gap-1">
            {i > 0 && (
              <button type="button" onClick={() => cambiarPrecios(quitarHoja(f.base, h.hoja, h.enUso))} title={t("Quitar esta medida")} aria-label={`${t("Quitar la medida")} ${h.medida} ${t("de")} ${nombre}`} className="grid h-9 w-9 place-items-center rounded-[8px] text-[14px] text-[#8A97AB] hover:bg-[#1C2431] max-lg:h-11 max-lg:w-11">✕</button>
            )}
            <Precio valor={h.precio} tono={h.origen} pista={t("Poner precio")} etiqueta={`${t("Precio de")} ${nombre} ${f.grosor} mm, ${t("hoja de")} ${h.medida}`} alPoner={(x) => cambiarPrecios(ponerPrecioHoja(f.base, h.hoja, x))} />
          </span>
        </div>
      ))}

      {variasHojas && <p className="m-0 mt-1 text-[12px] leading-snug text-[#8A97AB]" data-testid="nota-hoja-compra"><T>La marcada es tu hoja de compra: con esa se cuentan las hojas y se saca el costo.</T></p>}

      {porAgregar.length > 0 && (
        <select value="" onChange={(e) => e.target.value && cambiarPrecios(agregarHoja(f.base, e.target.value))} aria-label={`${t("Agregar otra medida de hoja a")} ${nombre}`} className="mt-1.5 min-h-[36px] w-fit max-w-full cursor-pointer rounded-[8px] border-0 bg-transparent pr-6 text-[12.5px] font-semibold text-[#FFB27A] outline-none max-lg:min-h-[44px]">
          <option value="">{t("+ Otra medida de hoja")}</option>
          {porAgregar.map((h) => <option key={h.id} value={h.id}>{h.medida}</option>)}
        </select>
      )}

      {f.canto && (
        <div className="mt-2 flex items-center justify-between gap-2 border-t border-[#2A3546] pt-2">
          <span className="text-[12.5px] text-[#8A97AB]"><T>Canto, por metro</T></span>
          <Precio valor={f.canto.precio} tono="tuyo" pista={t("general")} ancho="w-[92px] text-[14px]" etiqueta={`${t("Precio por metro del canto de")} ${nombre}`} alPoner={(x) => cambiarPrecios(ponerCanto(f.material, x))} />
        </div>
      )}

      {referencia ? (
        <p className="m-0 mt-2 text-[12.5px] leading-snug text-[#8A97AB]">
          <b className="font-bold text-[#FFD98A]"><T>Precio de referencia</T>:</b> <T>pon el tuyo o</T>{" "}
          <button type="button" onClick={() => cambiarPrecios(ponerPrecioHoja(f.base, referencia.hoja, String(referencia.precio)))} className={ENLACE}><T>confirma</T> {pesos(referencia.precio)}</button>
        </p>
      ) : sinBase ? (
        <p className="m-0 mt-2 text-[12.5px] leading-snug text-[#F6B8AE]"><T>Sin precio: no se suma al costo.</T></p>
      ) : null}

      {(usable || f.propio || !f.enProyecto) && (
        <footer className="mt-auto flex flex-wrap items-center gap-x-4 gap-y-1 pt-2">
          {usable && <button type="button" onClick={() => { ctx.alUsar!(f.material, f.grosor); cerrarMisMateriales() }} className={ENLACE}><T>Usar en este proyecto</T></button>}
          {f.propio && <button type="button" onClick={alEditar} className={ENLACE}><T>Editar</T></button>}
          {!f.enProyecto && !quitando && <button type="button" onClick={() => setQuitando(true)} className={`${ENLACE} text-[#8A97AB]`}><T>Quitar</T></button>}
          {quitando && (
            <span className="flex items-center gap-3 text-[12.5px] text-[#C9D2E0]">
              <T>¿Quitarlo con sus precios?</T>
              <button type="button" onClick={quitar} className={`${ENLACE} text-[#F6B8AE]`}><T>Sí, quitar</T></button>
              <button type="button" onClick={() => setQuitando(false)} className={ENLACE}><T>No</T></button>
            </span>
          )}
        </footer>
      )}
    </article>
  )
}

const NOTA_CUENTA: Record<EstadoCuenta, string> = {
  leyendo: "",
  "sin-cuenta": "Se guardan en este navegador.",
  guardando: "Guardando en tu cuenta…",
  guardado: "Guardados en tu cuenta: salen en cualquier equipo donde entres.",
  fallo: "No se pudo llegar a tu cuenta. Quedaron en este navegador y se vuelve a intentar al abrir.",
}
/** El peor de los dos guardados (precios y tableros propios): si uno falló, eso se dice. */
const ORDEN_CUENTA: EstadoCuenta[] = ["fallo", "sin-cuenta", "guardando", "leyendo", "guardado"]

function Ventana({ ctx }: { ctx: AbrirMateriales }) {
  const t = useT()
  const { locale } = useParams<{ locale: string }>()
  const { precios } = usePrecios("mis-materiales")
  const { propios, estado } = useMisMateriales()
  const cuentaPrecios = useCuentaPrecios()
  const cuenta = ORDEN_CUENTA.find((e) => e === estado || e === cuentaPrecios) || "leyendo"
  const [vista, setVista] = useState<"lista" | "agregar" | { editar: string }>("lista")
  const [buscar, setBuscar] = useState("")
  const [familia, setFamilia] = useState<FamiliaTablero | "todos">("todos")
  const cerrarRef = useRef<HTMLButtonElement>(null)

  const filas = useMemo(() => tablerosDelTaller({ precios, propios, enProyecto: ctx.enProyecto }), [precios, propios, ctx.enProyecto])
  const visibles = useMemo(() => {
    const q = sinAcentos(buscar.trim())
    return filas.filter((f) => (familia === "todos" || f.familia === familia) && (!q || sinAcentos(`${t(f.nombre)} ${f.grosor}`).includes(q)))
  }, [filas, buscar, familia, t])
  const r = resumenTableros(filas)

  const enLista = useRef(true)
  enLista.current = vista === "lista"
  useEffect(() => {
    // al cerrar, el teclado regresa al botón que la abrió
    const antes = document.activeElement instanceof HTMLElement ? document.activeElement : null
    cerrarRef.current?.focus()
    const tecla = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return
      // Esc en el formulario regresa a la lista; en la lista, cierra
      if (enLista.current) cerrarMisMateriales()
      else setVista("lista")
    }
    window.addEventListener("keydown", tecla)
    return () => {
      window.removeEventListener("keydown", tecla)
      if (antes?.isConnected) antes.focus({ preventScroll: true })
    }
  }, [])

  const editando = typeof vista === "object" ? filas.find((f) => f.material === vista.editar) : undefined
  return (
    <div className="fixed inset-0 z-[90] flex items-end justify-end lg:items-stretch" data-testid="mis-materiales">
      <button type="button" aria-label={t("Cerrar Mis materiales")} onClick={cerrarMisMateriales} className="absolute inset-0 cursor-default bg-black/60" />
      <section role="dialog" aria-modal="true" aria-label={t("Mis materiales")} className="relative flex max-h-[calc(100dvh-3.5rem)] w-full flex-col overflow-hidden rounded-t-[20px] border border-[#2A3546] bg-[#0B0F15] text-[#C9D2E0] shadow-2xl lg:max-h-none lg:w-[min(780px,100vw)] lg:rounded-l-[18px] lg:rounded-tr-none">
        {vista === "lista" ? (
          <>
            <div className="shrink-0 px-4 pt-4 lg:px-5">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="m-0 text-[21px] font-black leading-tight text-white"><T>Mis materiales</T></h2>
                  <p className="m-0 mt-0.5 text-[13px] leading-snug text-[#8A97AB]"><T>Tus tableros, con su medida de hoja y su precio.</T></p>
                </div>
                <button ref={cerrarRef} type="button" onClick={cerrarMisMateriales} className={`${BOTON} shrink-0`}><T>Cerrar</T> ✕</button>
              </div>
              <div className="mt-3 flex gap-2">
                <input value={buscar} onChange={(e) => setBuscar(e.target.value)} placeholder={t("Buscar tablero…")} aria-label={t("Buscar tablero")} className="min-h-[44px] min-w-0 flex-1 rounded-[10px] border border-[#2A3546] bg-[#121822] px-3 text-[16px] text-white outline-none placeholder:text-[#8A97AB] focus:border-[#FF6A1A] lg:text-[14px]" />
                <button type="button" onClick={() => setVista("agregar")} className={`${PRIMARIO} shrink-0`} data-testid="agregar-tablero">+ <T>Agregar tablero</T></button>
              </div>
              <div className="mt-2.5 flex gap-1.5 overflow-x-auto pb-2.5" role="group" aria-label={t("Tipo de tablero")}>
                {FAMILIAS.map((x) => (
                  <button key={x.id} type="button" aria-pressed={familia === x.id} onClick={() => setFamilia(x.id)} className={`min-h-[36px] shrink-0 rounded-full border px-3 text-[13px] font-semibold max-lg:min-h-[40px] ${familia === x.id ? "border-[#FF6A1A] bg-[#2A1A0E] text-[#FFB27A]" : "border-[#2A3546] text-[#C9D2E0] hover:border-[#FF6A1A]"}`}>
                    <T>{x.nombre}</T>
                  </button>
                ))}
              </div>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-3 lg:px-5">
              {visibles.length ? (
                <div className="grid gap-3 md:grid-cols-2">{visibles.map((f) => <Tarjeta key={f.base} f={f} ctx={ctx} alEditar={() => setVista({ editar: f.material })} />)}</div>
              ) : (
                <p className="m-0 rounded-[12px] border border-dashed border-[#2A3546] p-5 text-center text-[13.5px] leading-snug text-[#8A97AB]">
                  <T>{filas.length ? "Ningún tablero con ese nombre o de ese tipo." : "Todavía no tienes tableros en tu lista."}</T>{" "}
                  <button type="button" onClick={() => setVista("agregar")} className={ENLACE}><T>Agregar tablero</T></button>
                </p>
              )}
              <p className="m-0 mt-3 text-[11.5px] leading-snug text-[#8A97AB]"><T>Cada medida de hoja lleva su precio: la de 1.83 no cuesta lo mismo que la de 1.22.</T> <T>Si compras un tablero en otra medida, agrégala y márcala: todos tus proyectos se calculan con ella.</T> <T>{LEYENDA_REFERENCIA}</T></p>
            </div>

            <div className="flex shrink-0 flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-[#2A3546] px-4 py-3 lg:px-5">
              <div className="min-w-0 text-[12.5px] leading-snug text-[#8A97AB]">
                <p className="m-0" data-testid="resumen-materiales">
                  <b className="font-bold text-white">{r.tableros} <T>{r.tableros === 1 ? "tablero" : "tableros"}</T></b>
                  {r.referencia > 0 && <> · {r.referencia} <T>con precio de referencia</T></>}
                  {r.sinPrecio > 0 && <> · {r.sinPrecio} <T>sin precio</T></>}
                </p>
                {NOTA_CUENTA[cuenta] && (
                  <p className={`m-0 ${cuenta === "fallo" ? "text-[#F6B8AE]" : ""}`} role="status">
                    <T>{NOTA_CUENTA[cuenta]}</T>{" "}
                    {cuenta === "sin-cuenta" && <Link href={`/${locale}/login?volver=${encodeURIComponent(ctx.volver || `/${locale}/cam/muebles`)}`} className="font-semibold text-[#FFB27A] underline underline-offset-2"><T>Entra a tu cuenta para no perderlos</T></Link>}
                  </p>
                )}
              </div>
              <button type="button" onClick={cerrarMisMateriales} className={`${PRIMARIO} min-w-[120px] max-lg:w-full`}><T>Listo</T></button>
            </div>
          </>
        ) : (
          <AgregarTablero filas={filas} precios={precios} editar={editando && propios[editando.material] ? { id: editando.material, tablero: propios[editando.material], fila: editando } : undefined} alTerminar={() => setVista("lista")} />
        )}
      </section>
    </div>
  )
}

/** Se monta una vez; no pinta nada hasta que alguien llama abrirMisMateriales(). */
export function VentanaMisMateriales() {
  const ctx = useVentanaMateriales()
  return ctx ? <Ventana ctx={ctx} /> : null
}
