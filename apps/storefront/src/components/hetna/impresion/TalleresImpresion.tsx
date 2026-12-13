"use client"

// Ficha de un diseño de "Impresión 3D bajo pedido": los talleres que lo
// imprimen, cada uno con su material, precio, días, colores y envío. Los
// destacados (pagan por salir primero) llevan insignia. La lista va debajo de
// las fotos; en la columna de compra va ResumenImpresion (precio desde y la
// liga para bajar el archivo gratis o cambiarle las medidas).
import { T, useT } from "@/components/hetna/i18n/Idioma"
import { useMemo, useState } from "react"

import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"
import { useCartContext } from "@/components/providers"
import { trackAddToCart } from "@/lib/analytics/events"
import type { DatosImpresion, OfertaImpresion } from "@/lib/data/impresion"
import { avisoAgregado, toast } from "@/lib/helpers/toast"
import { detalleRenglon } from "@/lib/impresion/detalle-renglon"
import { agregarEnSerie, avisoDeSerie } from "@/lib/agregar-en-serie"
import { MAX_NOMBRES, nombresDeLista } from "@/lib/personalizacion"
import { TuUbicacion } from "@/components/hetna/ubicacion/TuUbicacion"
import { ETIQUETA_NIVEL, conNivel, textoUbicacion, type Nivel } from "@/lib/ubicacion/cercania"
import { useUbicacion } from "@/lib/ubicacion/useUbicacion"

const pesos = (n: number) => n.toLocaleString("es-MX", { style: "currency", currency: "MXN", maximumFractionDigits: n < 100 ? 2 : 0 })

/** Largo máximo del texto si el producto no trae el suyo (el API revisa lo mismo) */
const MAX_TEXTO = 40

/** `textos`: el nombre de la pieza, o varios (una pieza por nombre). */
/** `quedan`: con varios nombres, los que no entraron (se quedan en la lista para volver a intentar). */
function Oferta({ o, locale, producto, nivel, textos, quedan }: { o: OfertaImpresion; locale: string; producto: { id: string; titulo: string; personalizable: boolean; max: number; grupos: [string, string] | null }; nivel: Nivel; textos: string[]; quedan: (nombres: string[]) => void }) {
  const { addToCart, isAddingItem } = useCartContext()
  const t = useT()
  const [color, setColor] = useState(o.colores[0] || "")
  // a dos colores: un color por parte, de arranque los dos primeros del taller
  const grupos = o.dos_colores && producto.grupos ? producto.grupos : null
  const [porParte, setPorParte] = useState<string[]>([o.colores[0] || "", o.colores[1] || o.colores[0] || ""])
  const [listo, setListo] = useState(false)

  const agregar = async () => {
    try {
      // llaveros y letras: el texto del cliente viaja en el renglón (el taller lo ve en el pedido);
      // con varios nombres, una pieza por nombre
      const lista = producto.personalizable ? textos.map((x) => x.trim()).filter(Boolean) : [""]
      if (producto.personalizable && !lista.length) {
        toast.error({ title: t("Falta el texto"), description: t("Escribe arriba el nombre o el texto que quieres en la pieza.") })
        document.getElementById("texto-personalizado")?.focus()
        return
      }
      if (lista.length > MAX_NOMBRES) {
        toast.error({ title: t("Demasiados nombres"), description: t(`Puedes pedir hasta ${MAX_NOMBRES} nombres de una vez.`) })
        return
      }
      const largo = lista.find((x) => x.length > producto.max)
      if (largo) {
        toast.error({ title: t("Nombre muy largo"), description: t(`«${largo}» tiene más de ${producto.max} letras.`) })
        return
      }
      const elegido = grupos ? { colores: { [grupos[0]]: porParte[0], [grupos[1]]: porParte[1] } } : color ? { color } : {}
      const tono = detalleRenglon(elegido).map(([k, v]) => ` · ${k === "Color" ? v : `${k}: ${v}`}`).join("")
      const res = await agregarEnSerie(lista, async (texto) => {
        const metadata = { ...elegido, ...(producto.personalizable ? { texto } : {}) }
        await addToCart({ offerId: o.offer_id, quantity: 1, countryCode: locale, metadata: Object.keys(metadata).length ? metadata : undefined })
        trackAddToCart({ item_id: producto.id, item_name: producto.titulo, price: o.precio, quantity: 1 }, "mxn")
      })
      if (!res.bien.length) {
        toast.error({ title: t("No se pudo agregar"), description: res.error || t("Intenta de nuevo.") })
        return
      }
      setListo(true)
      if (lista.length === 1) {
        avisoAgregado({ titulo: `${o.material}${tono}${producto.personalizable ? ` · «${lista[0]}»` : ""} · ${o.taller.nombre}`, irAlCarrito: () => window.location.assign(`/${locale}/cart`), textos: { agregado: t("Agregado al carrito"), ver: t("Ver carrito") } })
        return
      }
      const aviso = avisoDeSerie(lista, res.fallaron, res.error)
      ;(aviso.ok ? toast.success : toast.error)({ title: t(aviso.titulo), description: aviso.ok ? `${o.material}${tono} · ${aviso.detalle} · ${o.taller.nombre}` : t(aviso.detalle) })
      // en la lista se quedan sólo los que no entraron: al volver a agregar no se repiten los demás
      if (res.fallaron.length) quedan(res.fallaron)
    } catch (e) {
      toast.error({ title: t("No se pudo agregar"), description: t(e instanceof Error ? e.message : "Intenta de nuevo.") })
    }
  }

  return (
    <li
      className={`rounded-[12px] border p-3 ${o.destacado ? "border-[#E8A33D] bg-[#FFF8EC]" : "border-[#E7E4DC] bg-white"}`}
      data-testid="oferta-impresion"
    >
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        {o.destacado && <span className="rounded-full bg-[#E8A33D] px-2 py-0.5 text-[11px] font-bold uppercase text-white"><T>Destacado</T></span>}
        <LocalizedClientLink href={`/sellers/${o.taller.handle}`} className="text-[15px] font-bold text-[#142033] hover:underline">
          {o.taller.nombre}
        </LocalizedClientLink>
        <span className="text-[14px] text-[#40403A]"><T>te lo imprime en</T></span>
        <span className="text-[17px] font-extrabold text-[#B34D07]">{pesos(o.precio)}</span>
      </div>
      <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-[13px] text-[#40403A]">
        <span>
          <b>{o.material}</b>
        </span>
        {(o.taller.ciudad || o.taller.estado) && (
          <span data-testid="oferta-ubicacion">
            📍 {textoUbicacion(o.taller)}
            {ETIQUETA_NIVEL[nivel] && <b className="ml-1 rounded-full bg-[#FFE9D6] px-1.5 py-px text-[11.5px] text-[#8A3B05]">{ETIQUETA_NIVEL[nivel]}</b>}
          </span>
        )}
        {o.dias && <span><T>Listo para enviar en</T> {o.dias} <T>{o.dias === 1 ? "día hábil" : "días hábiles"}</T></span>}
        {o.envio_gratis ? (
          <span className="font-semibold text-[#1E7B3A]"><T>Envío gratis</T></span>
        ) : o.envio_gratis_desde ? (
          <span><T>Envío gratis desde</T> {pesos(o.envio_gratis_desde)}</span>
        ) : null}
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        {grupos ? (
          grupos.map((g, i) => (
            <label key={g} className="flex items-center gap-1 text-[13px] text-[#40403A]">
              {g}
              <select
                value={porParte[i]}
                onChange={(e) => setPorParte((p) => p.map((x, j) => (j === i ? e.target.value : x)))}
                className="rounded-[8px] border border-[#D9D5C9] bg-white px-2 py-1 text-[13px]"
                data-testid="color-parte"
              >
                {o.colores.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </label>
          ))
        ) : o.colores.length > 1 ? (
          <label className="flex items-center gap-1 text-[13px] text-[#40403A]">
            <T>Color</T>
            <select value={color} onChange={(e) => setColor(e.target.value)} className="rounded-[8px] border border-[#D9D5C9] bg-white px-2 py-1 text-[13px]">
              {o.colores.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </label>
        ) : o.colores[0] ? (
          <span className="text-[13px] text-[#40403A]"><T>Color:</T> {o.colores[0]}</span>
        ) : null}
        <button
          type="button"
          onClick={agregar}
          disabled={isAddingItem}
          className="ml-auto rounded-[8px] bg-[#C2560A] px-3 py-1.5 text-[13px] font-bold text-white hover:bg-[#A84A08] disabled:opacity-60"
        >
          <T>{listo ? "Agregar otro" : "Agregar al carrito"}</T>
        </button>
      </div>
    </li>
  )
}

/** El cuadro de descarga gratis (va en la columna de compra, junto al resumen). */
function DescargaGratis({ herramienta }: { herramienta: string }) {
  return (
    <div className="rounded-[12px] border border-[#C2560A]/40 bg-[#FDEEE1] p-3">
      <p className="m-0 text-[14px] font-bold text-[#5A3A12]"><T>¿Tienes impresora 3D? Descárgalo gratis</T></p>
      <p className="m-0 mt-0.5 text-[13px] text-[#5A3A12]"><T>Ábrelo en la herramienta, cámbiale las medidas (o el texto, si lleva) y baja el STL sin costo.</T></p>
      <LocalizedClientLink
        href={herramienta}
        className="mt-2 inline-block rounded-[8px] bg-[#142033] px-3 py-1.5 text-[13px] font-bold text-white hover:bg-[#24324A]"
      >
        <T>Descargar gratis o modificar las medidas</T>
      </LocalizedClientLink>
    </div>
  )
}

/**
 * Columna de compra: precio desde, cuántos talleres y la liga a la lista de
 * talleres (que va debajo de las fotos, id="talleres-impresion").
 */
export function ResumenImpresion({ datos, herramienta }: { datos: DatosImpresion; herramienta?: string | null }) {
  const precios = datos.ofertas.map((o) => o.precio).filter((n) => n > 0)
  const desde = precios.length ? Math.min(...precios) : null
  const talleres = new Set(datos.ofertas.map((o) => o.taller.handle)).size
  const dias = datos.ofertas.map((o) => o.dias).filter((n): n is number => !!n)
  const masRapido = dias.length ? Math.min(...dias) : null
  return (
    <div className="flex flex-col gap-3" data-testid="resumen-impresion">
      {desde !== null ? (
        <div className="rounded-[12px] border border-[#E7E4DC] bg-white p-4">
          <p className="m-0 text-[13px] text-[#6B6A63]"><T>Impreso y enviado · precio desde</T></p>
          <p className="m-0 text-[28px] font-extrabold leading-tight text-[#B34D07]">{pesos(desde)}</p>
          <p className="m-0 mt-1 text-[13px] text-[#40403A]">
            {talleres} <T>{talleres === 1 ? "taller lo imprime" : "talleres lo imprimen"}</T>
            <T>{masRapido ? ` · listo desde ${masRapido} ${masRapido === 1 ? "día hábil" : "días hábiles"}` : ""}</T>
          </p>
          <a
            href="#talleres-impresion"
            className="mt-3 flex w-full items-center justify-center rounded-sm bg-[#C2560A] py-3 text-[15px] font-bold text-white hover:bg-[#A9480A]"
          >
            <T>Elegir taller, material y color</T>
          </a>
        </div>
      ) : (
        <p className="m-0 rounded-[12px] border border-[#E7E4DC] bg-white p-4 text-[14px] text-[#40403A]">
          <T>Todavía no hay talleres imprimiéndolo.</T> <a href="#talleres-impresion" className="font-semibold text-[#B34D07] underline"><T>Ver opciones</T></a>
        </p>
      )}
      {herramienta && <DescargaGratis herramienta={herramienta} />}
    </div>
  )
}

export function TalleresImpresion({ datos, locale }: { datos: DatosImpresion; locale: string }) {
  const conOferta = useMemo(() => new Set(datos.ofertas.map((o) => o.material)), [datos.ofertas])
  const [material, setMaterial] = useState<string>("")
  const { ubicacion, ponerCp, aviso } = useUbicacion()
  const t = useT()
  const [texto, setTexto] = useState("")
  // "Varios nombres": un nombre por renglón, una pieza por nombre
  const [varios, setVarios] = useState(false)
  const maxTexto = datos.producto.max_texto || MAX_TEXTO
  const textos = varios ? nombresDeLista(texto) : [texto.slice(0, maxTexto)]
  // Los destacados (pagan por salir primero) van arriba; luego, del más cercano
  // al más lejano; a igual cercanía, el orden del API (precio y días).
  const lista = useMemo(() => {
    const base = material ? datos.ofertas.filter((o) => o.material === material) : datos.ofertas
    return conNivel(base, (o) => o.taller, ubicacion)
      .sort((a, b) => Number(b.item.destacado) - Number(a.item.destacado) || a.nivel - b.nivel || a.i - b.i)
      .map(({ item: o, nivel }) => ({ o, nivel }))
  }, [datos.ofertas, material, ubicacion])
  const hayUbicaciones = datos.ofertas.some((o) => o.taller.estado)
  const info = datos.materiales.find((m) => m.material === material)

  // Ronda 21 (Beto): el título quedaba bajo el encabezado fijo y se veía el combo de arriba.
  return (
    <section id="talleres-impresion" className="flex scroll-mt-36 flex-col gap-3 rounded-[14px] border border-[#E7E4DC] bg-[#FBFAF7] p-4" data-testid="talleres-impresion">
      <div>
        <h2 className="m-0 text-[17px] font-bold text-[#142033]"><T>Talleres que te lo imprimen</T></h2>
        <p className="m-0 mt-0.5 text-[13px] text-[#6B6A63]"><T>Compara material, precio final, días y envío. Pagas dentro de HETNA.</T></p>
      </div>

      {datos.producto.personalizable && (
        <div className="flex flex-col gap-1">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label htmlFor="texto-personalizado" className="text-[13.5px] font-bold text-[#142033]"><T>{varios ? "Nombres para tus piezas" : "Nombre o texto para tu pieza"}</T></label>
            <div className="flex gap-1" role="group" aria-label={t("¿Cuántos nombres?")} data-testid="modo-nombres">
              {[false, true].map((v) => (
                <button
                  key={String(v)}
                  type="button"
                  aria-pressed={varios === v}
                  onClick={() => {
                    if (!v) setTexto((x) => (nombresDeLista(x)[0] || "").slice(0, maxTexto))
                    setVarios(v)
                  }}
                  className={`rounded-full px-2.5 py-0.5 text-[12px] font-semibold ${varios === v ? "bg-[#142033] text-white" : "bg-white text-[#40403A] ring-1 ring-[#D9D5C9]"}`}
                >
                  <T>{v ? "Varios nombres" : "Un nombre"}</T>
                </button>
              ))}
            </div>
          </div>
          {varios ? (
            <textarea
              id="texto-personalizado"
              value={texto}
              onChange={(e) => setTexto(e.target.value)}
              rows={5}
              placeholder={t("Un nombre por renglón")}
              className="rounded-[10px] border border-[#D9D5C9] bg-white px-3 py-2 text-[15px] outline-none focus:border-[#C2560A]"
              data-testid="texto-personalizado"
            />
          ) : (
            <input
              id="texto-personalizado"
              value={texto}
              onChange={(e) => setTexto(e.target.value.slice(0, maxTexto))}
              maxLength={maxTexto}
              placeholder="Escribe el nombre como lo quieres"
              className="min-h-[44px] rounded-[10px] border border-[#D9D5C9] bg-white px-3 text-[15px] outline-none focus:border-[#C2560A]"
              data-testid="texto-personalizado"
            />
          )}
          <span className="text-[12px] text-[#6B6A63]">
            {varios ? (
              <>{t(`${textos.length} / ${MAX_NOMBRES} nombres · hasta ${maxTexto} caracteres cada uno`)} · <T>Una pieza por nombre, igual material y color.</T></>
            ) : (
              <><T>Hasta</T> {maxTexto} <T>{maxTexto === 1 ? "letra" : "letras"}</T> ({texto.trim().length}/{maxTexto}<T>). Sale con la forma y la letra de la foto; revisa mayúsculas y acentos: se imprime tal cual.</T></>
            )}
          </span>
        </div>
      )}

      {hayUbicaciones && <TuUbicacion ubicacion={ubicacion} ponerCp={ponerCp} aviso={aviso} />}

      {datos.materiales.length > 1 && (
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setMaterial("")}
            className={`rounded-full px-3 py-1 text-[12.5px] font-semibold ${!material ? "bg-[#142033] text-white" : "bg-white text-[#40403A] ring-1 ring-[#D9D5C9]"}`}
          >
            <T>Todos</T>
          </button>
          {datos.materiales
            .filter((m) => conOferta.has(m.material))
            .map((m) => (
              <button
                key={m.variant_id}
                type="button"
                onClick={() => setMaterial(m.material)}
                className={`rounded-full px-3 py-1 text-[12.5px] font-semibold ${material === m.material ? "bg-[#142033] text-white" : "bg-white text-[#40403A] ring-1 ring-[#D9D5C9]"}`}
              >
                {m.material}
              </button>
            ))}
        </div>
      )}
      {info?.gramos ? <p className="m-0 text-[12.5px] text-[#6B6A63]"><T>En</T> {info.material} <T>la pieza pesa unos</T> {info.gramos} g.</p> : null}

      {lista.length ? (
        <ul className="m-0 flex list-none flex-col gap-2 p-0">
          {lista.map(({ o, nivel }) => (
            <Oferta key={o.offer_id} o={o} nivel={nivel} textos={textos} quedan={(n) => setTexto(n.join("\n"))} locale={locale} producto={{ id: datos.producto.id, titulo: datos.producto.titulo, personalizable: datos.producto.personalizable, max: maxTexto, grupos: datos.producto.grupos_color || null }} />
          ))}
        </ul>
      ) : (
        <p className="m-0 text-[14px] text-[#40403A]"><T>Todavía ningún taller lo imprime. Descárgalo gratis (en el cuadro de compra) o pide que te lo fabriquen.</T></p>
      )}

      <p className="m-0 text-[12.5px] text-[#6B6A63]">
        <T>¿Tienes impresora 3D y quieres venderlo?</T><T>{" "}</T>
        <a href={`${process.env.NEXT_PUBLIC_VENDOR_URL || "/seller"}/imprimir`} className="font-semibold text-[#B34D07] underline">
          <T>Ofrécelo desde tu panel de taller</T>
        </a>
        .
      </p>
    </section>
  )
}
