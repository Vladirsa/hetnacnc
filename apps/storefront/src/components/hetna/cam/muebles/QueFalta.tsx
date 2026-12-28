"use client"

// «¿Qué falta?»: lo primero de la sección de costo. Dice qué precio falta para cotizar, se escribe
// ahí mismo y se palomea; con todo listo se prende el botón y lleva a los datos del cliente.
// Las reglas están en lib/muebles/queFalta.ts. Los colores van como los demás paneles del estudio.
import { useState } from "react"

import type { RenglonCosto } from "@/lib/generador/presupuestoMueble"
import { type BaseCobro, guardarCobro, sumarCobros } from "@/lib/muebles/cobros"
import { precioEscrito } from "@/lib/muebles/misMateriales"
import { numeroEscrito, precioCliente } from "@/lib/muebles/precioCliente"
import { type CosaPrecio, cosasConPrecio, enLista } from "@/lib/muebles/queFalta"

import { pesosVenta, useVenta } from "./PrecioCliente"

const LIGA = "min-h-[44px] shrink-0 text-[12.5px] font-bold text-[#FFCF9E] underline underline-offset-2 lg:min-h-[32px]"
const PUNTO = { falta: ["#C2410C", "!"], bien: ["#1E7B3A", "✓"], ojo: ["#B7791F", "?"] } as const

function Punto({ de }: { de: keyof typeof PUNTO }) {
  return <span aria-hidden className="grid h-[22px] w-[22px] shrink-0 place-items-center rounded-full text-[13px] font-black" style={{ background: PUNTO[de][0], color: "#FFFFFF" }}>{PUNTO[de][1]}</span>
}

function Fila({ de, nombre, detalle, children, ...resto }: { de: keyof typeof PUNTO; nombre: string; detalle?: React.ReactNode; children?: React.ReactNode; "data-testid"?: string; "data-falta"?: "" }) {
  return (
    <li className="flex items-center gap-2 border-t border-[#1F2937] py-2" {...resto}>
      <Punto de={de} />
      <div className="min-w-0 flex-1 leading-snug">
        <b className="block text-[13px] font-bold text-white">{nombre}</b>
        {detalle && <span className="block text-[12px] text-[#C9D2E0]">{detalle}</span>}
      </div>
      {children}
    </li>
  )
}

/** La casilla del precio: se guarda al salir de ella o con Enter. */
function Casilla({ c, guardar }: { c: CosaPrecio; guardar: (texto: string) => void }) {
  const [texto, setTexto] = useState<string | null>(null)
  const aplicar = () => {
    if (texto !== null) guardar(texto)
    setTexto(null)
  }
  return (
    <span className="relative shrink-0 text-[13px] text-[#C9D2E0]">
      <span className="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2" aria-hidden>$</span>
      <input
        value={texto ?? (c.valor ? String(c.valor) : "")}
        onChange={(e) => setTexto(e.target.value)}
        onBlur={aplicar}
        onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
        inputMode="decimal"
        placeholder="Precio"
        aria-label={`${c.nombre}. ${c.detalle}`}
        className={`min-h-[44px] w-[94px] rounded-[8px] border bg-[#121923] pl-5 pr-2 text-right font-mono text-[16px] text-white outline-none placeholder:font-sans placeholder:text-[12px] focus:border-[#F07A1A] lg:min-h-[38px] lg:text-[13px] ${c.falta ? "border-dashed border-[#F07A1A]" : "border-[#2A3546]"}`}
      />
    </span>
  )
}

/** «Cotizar» de la barra: a lo que falta o, si ya no falta nada, directo a los datos del cliente y el botón. */
export function irADondeCotizar(caja: Element | null) {
  const lista = caja?.querySelector<HTMLElement>("[data-testid=que-falta]")
  if (lista && lista.dataset.faltan !== "0") return lista.scrollIntoView({ block: "start", behavior: "smooth" })
  caja?.querySelector("[data-testid=cotizar-en-cotizador]")?.scrollIntoView({ block: "center", behavior: "smooth" })
}

type Props = {
  renglones: RenglonCosto[]
  /** costo del material ya sumado, el mismo que recibe «Precio al cliente» */
  material: number
  poner: (k: string, v: string) => void
  base: BaseCobro
  /** claves (material|grosor) de los tableros que son todo cubierta */
  cubiertas?: ReadonlySet<string>
  /** problemas del diseño que no se arreglan con un precio: qué pasa y cómo llegar a él */
  problemas?: { nombre: string; detalle?: string; ir?: () => void }[]
  /** lo que ya está bien, para dar confianza */
  bien?: { nombre: string; detalle?: string }[]
  /** abre la lista de precios para revisar los de referencia */
  revisar: () => void
}

export function QueFalta({ renglones, material, poner, base, cubiertas, problemas = [], bien = [], revisar }: Props) {
  const { venta, guardado, guardar } = useVenta()
  const cobros = sumarCobros(guardado, base)
  const cosas = cosasConPrecio(renglones, cobros, cubiertas)
  const faltantes = cosas.filter((c) => c.falta)
  // lo que ha faltado desde que se abrió: al llenarlo se queda en su lugar, palomeado
  const [vistas, setVistas] = useState<ReadonlySet<string>>(() => new Set(faltantes.map((c) => c.id)))
  if (faltantes.some((c) => !vistas.has(c.id))) setVistas(new Set([...vistas, ...faltantes.map((c) => c.id)]))
  const lista = enLista(cosas, vistas)
  const referencia = renglones.filter((r) => r.origen === "inicio").length
  const faltan = faltantes.length + problemas.length
  const total = lista.length + problemas.length + bien.length
  const p = precioCliente(material, { ...venta, manoObra: cobros.manoObra }, cobros)
  const alBoton = (e: React.MouseEvent<HTMLButtonElement>) => {
    const caja = e.currentTarget.closest("[data-testid=que-falta]")
    if (faltantes.length) return caja?.querySelector<HTMLInputElement>("[data-falta] input")?.focus()
    if (problemas.length) return problemas[0].ir?.()
    const cliente = (caja?.parentElement ?? document).querySelector<HTMLInputElement>("[data-testid=cotizar-cliente]")
    cliente?.scrollIntoView({ block: "center", behavior: "smooth" })
    cliente?.focus({ preventScroll: true })
  }
  return (
    <section className="flex scroll-mt-14 flex-col rounded-[12px] border border-[#F07A1A]/60 bg-[#0F141C] p-3" aria-label="Qué falta para cotizar" data-testid="que-falta" data-faltan={faltan}>
      <h3 className="m-0 text-[15px] font-black text-white" role="status">{faltan === 0 ? "Ya puedes cotizar" : `Te falta${faltan === 1 ? " 1 cosa" : `n ${faltan} cosas`} para cotizar`}</h3>
      <div className="mt-2 h-2 overflow-hidden rounded-full" style={{ background: "rgb(138 151 171 / 0.28)" }} aria-hidden>
        <div className="h-full rounded-full transition-[width]" style={{ width: `${total ? Math.round(((total - faltan) / total) * 100) : 100}%`, background: "#1E9B4B" }} />
      </div>
      <p className="m-0 mb-2 mt-1 text-[12px] text-[#C9D2E0]">{total - faltan} de {total} listas</p>
      <ul className="m-0 list-none p-0">
        {problemas.map((x) => (
          <Fila key={x.nombre} de="falta" nombre={x.nombre} detalle={x.detalle} data-testid="falta-problema">
            {x.ir && <button type="button" onClick={x.ir} className={LIGA}>Ver</button>}
          </Fila>
        ))}
        {lista.map((c) => (
          <Fila
            key={c.id}
            de={c.falta ? "falta" : "bien"}
            nombre={c.nombre}
            data-testid={`falta-${c.id}`}
            {...(c.falta ? { "data-falta": "" as const } : {})}
            detalle={
              <>
                {c.detalle}
                {c.cubierta && c.falta && (
                  <button type="button" onClick={() => guardar((g) => guardarCobro(g, "cub", { si: true }, cobros.lineas.find((l) => l.id === "cub")!.forma))} className={`${LIGA} block text-left`} data-testid="falta-otra-cubierta">
                    Va de granito u otra
                  </button>
                )}
              </>
            }
          >
            <Casilla c={c} guardar={(texto) => (c.cobro ? guardar((g) => guardarCobro(g, c.cobro!.id, { tarifa: numeroEscrito(texto) }, c.cobro!.forma)) : poner(c.id, precioEscrito(texto)))} />
          </Fila>
        ))}
        {referencia > 0 && (
          <Fila de="ojo" nombre={referencia === 1 ? "1 precio de referencia" : `${referencia} precios de referencia`} detalle="Puedes cotizar así; mejor pon los de tu proveedor" data-testid="aviso-referencia">
            <button type="button" onClick={revisar} className={LIGA} data-testid="falta-revisar">Revisar</button>
          </Fila>
        )}
        {bien.map((x) => <Fila key={x.nombre} de="bien" nombre={x.nombre} detalle={x.detalle} />)}
      </ul>
      <div className="mt-1 flex items-baseline justify-between gap-2 border-t border-[#1F2937] pt-2">
        <span className="text-[13px] font-bold text-white">{faltan ? "Precio sin terminar" : "Precio al cliente"}</span>
        <span className="font-mono text-[20px] font-black text-white" data-testid="que-falta-total">{pesosVenta(p.total)}{faltan ? "+" : ""}</span>
      </div>
      <button type="button" onClick={alBoton} className={`mt-2 min-h-[46px] w-full rounded-[10px] px-3 text-[14px] font-bold ${faltan ? "border border-[#2A3546] text-[#C9D2E0]" : "bg-[#FF6A1A] text-black hover:bg-[#FF8A3D]"}`} data-testid="que-falta-cotizar">
        {faltan ? `Cotizar (${faltan === 1 ? "falta" : "faltan"} ${faltan})` : "Cotizar al cliente ↓"}
      </button>
    </section>
  )
}
