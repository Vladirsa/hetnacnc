"use client"

// «Precio al cliente»: el taller pone su mano de obra y su ganancia una vez y cada mueble le da
// el precio de venta. Se guarda en este navegador (y en la cuenta, si hay sesión), en el mismo lugar que el presupuesto del
// editor pieza por pieza («hetna-presupuesto»), así los tres modos y la cotización dan el mismo número.
// Con `cotizar`, abajo va el botón que manda la cotización al Cotizador del taller.
import { useMemo, useState, useSyncExternalStore } from "react"

import { useAvisarPrecio } from "@/components/hetna/estudio/useAvisarPrecio"
import { PRESUPUESTO_GUARDADO } from "@/lib/generador/presupuestoMueble"
import { type AjustesVenta, guardarVenta, numeroEscrito, pedidoCotizador, precioCliente, ventaEnPdf, ventaValida } from "@/lib/muebles/precioCliente"

import { CotizarEnCotizador } from "./CotizarEnCotizador"
import { ListaCobros } from "./ListaCobros"
import { type BaseCobro, partidasCobros, sumarCobros } from "@/lib/muebles/cobros"
import { alCambiarPrecios, preciosCambiaron, useCuentaPrecios } from "./usePreciosCuenta"
import type { EstadoCuenta } from "./useTallerCuenta"

const oyentes = new Set<() => void>()
const leer = () => {
  try {
    return window.localStorage.getItem(PRESUPUESTO_GUARDADO)
  } catch {
    return null
  }
}
function oir(f: () => void) {
  oyentes.add(f)
  const otraPestana = (e: StorageEvent) => {
    if (e.key === PRESUPUESTO_GUARDADO) f()
  }
  window.addEventListener("storage", otraPestana)
  // lo que llegue de la cuenta
  const soltar = alCambiarPrecios(f)
  return () => {
    oyentes.delete(f)
    soltar()
    window.removeEventListener("storage", otraPestana)
  }
}
const deTexto = (crudo: string | null): unknown => {
  try {
    return crudo ? JSON.parse(crudo) : null
  } catch {
    return null
  }
}

/** La mano de obra y la ganancia guardadas, y cómo cambiarlas. `cambiar` da false si el navegador no dejó guardar. */
export function useVenta(): { venta: AjustesVenta; enPdf: boolean; cambiar: (a: Partial<AjustesVenta>) => boolean; ponerEnPdf: (si: boolean) => boolean; guardado: unknown; guardar: (f: (antes: unknown) => Record<string, unknown>) => boolean } {
  const crudo = useSyncExternalStore(oir, leer, () => null)
  const venta = useMemo(() => ventaValida(deTexto(crudo)), [crudo])
  const enPdf = useMemo(() => ventaEnPdf(deTexto(crudo)), [crudo])
  const guardar = (f: (antes: unknown) => Record<string, unknown>) => {
    try {
      window.localStorage.setItem(PRESUPUESTO_GUARDADO, JSON.stringify(f(deTexto(leer()))))
      oyentes.forEach((o) => o())
      preciosCambiaron()
      return true
    } catch {
      return false
    }
  }
  const cambiar = (a: Partial<AjustesVenta>) => guardar((antes) => guardarVenta(antes, { ...ventaValida(antes), ...a }))
  // se guarda junto con la mano de obra y la ganancia de ese momento, para que el PDF dé lo mismo que la pantalla
  const ponerEnPdf = (si: boolean) => guardar((antes) => ({ ...guardarVenta(antes, ventaValida(antes)), enPdf: si }))
  return { venta, enPdf, cambiar, ponerEnPdf, guardado: useMemo(() => deTexto(crudo), [crudo]), guardar }
}

export const pesosVenta = (n: number) => `$${n.toLocaleString("es-MX", { maximumFractionDigits: n >= 1000 ? 0 : 2 })}`

const CAMPO = "min-h-[44px] w-full rounded-[8px] border border-[#2A3546] bg-[#121923] px-2 text-right font-mono text-[16px] text-white outline-none focus:border-[#F07A1A] lg:min-h-[36px] lg:text-[13px]"

const NOTA: Record<EstadoCuenta, string> = {
  leyendo: "",
  "sin-cuenta": "Se guardan en este navegador; con tu sesión abierta se guardan en tu cuenta.",
  guardando: "Guardando en tu cuenta…",
  guardado: "Se guardan en tu cuenta: valen en cualquier equipo.",
  fallo: "Se guardaron en este navegador; no se pudo guardar en tu cuenta. Se intenta otra vez al volver a abrir.",
}

type Props = {
  /** Costo del material ya sumado (tableros, canto y herrajes). */
  material: number
  /** Cosas sin precio que no entraron en `material`: el precio al cliente sale corto. */
  faltan?: number
  /** Con esto sale el botón «Cotizar en mi Cotizador»: qué se cotiza y, si el diseño aún no está listo, por qué. */
  cotizar?: { locale: string; nombre: string; detalle: string; pendiente?: string; alFaltar?: () => void; alQuedar?: () => void }
  /** De qué tamaño es: con esto se cobra por mueble y por metro. */
  base: BaseCobro
  /** Lo que la cubierta de madera del diseño suma al material: no se compra si se cobra una de otro material. */
  madera?: { importe: number; faltan: number }
}

export function PrecioCliente({ material: materialTotal, faltan: faltanPrecios = 0, cotizar, base, madera }: Props) {
  const { venta: ajustes, cambiar, guardado, guardar } = useVenta()
  const cobros = sumarCobros(guardado, base)
  const venta = { ...ajustes, manoObra: cobros.manoObra }
  // con cubierta de piedra, la tabla de madera del diseño no se compra
  const sinMadera = cobros.lineas.some((l) => l.id === "cub" && l.si) && madera ? madera : { importe: 0, faltan: 0 }
  const material = materialTotal - sinMadera.importe
  const sinPrecio = faltanPrecios - sinMadera.faltan
  const faltan = sinPrecio + cobros.faltan
  const cuenta = useCuentaPrecios()
  // lo que se está tecleando, tal cual; null: se enseña lo guardado
  const [mg, setMg] = useState<string | null>(null)
  const [fallo, setFallo] = useState(false)
  const p = precioCliente(material, venta, cobros)
  const poner = (a: Partial<AjustesVenta>) => setFallo(!cambiar(a))
  const sinTarifa = cobros.lineas.filter((l) => l.falta).map((l) => l.nombre.toLowerCase())
  const faltaTarifa = sinTarifa.length ? `Pon tu precio de ${sinTarifa.join(", ")}, o apaga ese cobro.` : null
  const fila = "flex items-baseline justify-between gap-2"
  // Resultados: «vio el precio» cuando esta cifra de verdad estuvo en pantalla
  const lineaPrecio = useAvisarPrecio<HTMLSpanElement>(true)
  return (
    <section className="flex flex-col gap-2 rounded-[10px] border border-[#1F2937] bg-[#0F141C] p-3" aria-label="Precio al cliente" data-testid="precio-cliente">
      <ListaCobros cobros={cobros} poner={(f) => setFallo(!guardar(f))} hayMadera={!!madera} />
      <div className={fila}>
        <h3 className="m-0 text-[12px] font-bold uppercase tracking-wide text-[#C9D2E0]">{faltan > 0 ? "Precio sin terminar" : "Precio al cliente"}</h3>
        {/* con cosas sin precio es sólo un mínimo: lleva «+» y no va en el color del precio final */}
        <span ref={lineaPrecio} className={`font-mono text-[20px] font-black ${faltan > 0 ? "text-[#C9D2E0]" : "text-[#F07A1A]"}`} data-testid="precio-cliente-total">{pesosVenta(p.total)}{faltan > 0 ? "+" : ""}</span>
      </div>
      {faltan > 0 && <p className="m-0 rounded-[8px] bg-[#2A1A0E] px-2 py-1.5 text-[12px] leading-snug text-[#FFCF9E]">{faltan === 1 ? "Hay 1 cosa sin precio y no está sumada" : `Hay ${faltan} cosas sin precio y no están sumadas`}. Ponle{faltan === 1 ? "" : "s"} precio antes de cobrar: el total real es más alto.</p>}
      <div className="grid grid-cols-2 gap-2">
        <label className="flex flex-col gap-1 text-[12px] font-semibold text-[#C9D2E0]">
          Ganancia (%)
          <input
            value={mg ?? String(venta.margen)}
            onChange={(e) => {
              setMg(e.target.value)
              poner({ margen: Math.min(1000, numeroEscrito(e.target.value)) })
            }}
            onBlur={() => setMg(null)}
            inputMode="decimal"
            placeholder="0"
            className={CAMPO}
            data-testid="venta-ganancia"
          />
        </label>
      </div>
      <label className="flex min-h-[36px] items-center gap-2 text-[12px] text-[#C9D2E0]">
        <input type="checkbox" checked={venta.iva} onChange={(e) => poner({ iva: e.target.checked })} className="h-4 w-4 accent-[#FF6A1A]" data-testid="venta-iva" />
        Sumar IVA (16%)
      </label>
      <dl className="m-0 flex flex-col gap-1 border-t border-[#1F2937] pt-2 text-[12.5px] text-[#C9D2E0]">
        <div className={fila}><dt>Material</dt><dd className="m-0 font-mono text-white">{pesosVenta(p.material)}</dd></div>
        <div className={fila}><dt>Mano de obra</dt><dd className="m-0 font-mono text-white">{pesosVenta(p.manoObra)}</dd></div>
        {p.cubierta > 0 && <div className={fila}><dt>Cubierta</dt><dd className="m-0 font-mono text-white">{pesosVenta(p.cubierta)}</dd></div>}
        <div className={fila}><dt>Ganancia ({venta.margen}%)</dt><dd className="m-0 font-mono text-white" data-testid="venta-ganancia-pesos">{pesosVenta(p.ganancia)}</dd></div>
        {p.instalacion > 0 && <div className={fila}><dt>Instalación</dt><dd className="m-0 font-mono text-white">{pesosVenta(p.instalacion)}</dd></div>}
        {p.flete > 0 && <div className={fila}><dt>Flete</dt><dd className="m-0 font-mono text-white">{pesosVenta(p.flete)}</dd></div>}
        {venta.iva && <div className={fila}><dt>IVA</dt><dd className="m-0 font-mono text-white">{pesosVenta(p.iva)}</dd></div>}
      </dl>
      {base.metros > 0 && p.total > 0 && <p className="m-0 text-[12px] text-[#C9D2E0]" data-testid="precio-por-metro">{pesosVenta(Math.round(p.total / base.metros))}{faltan > 0 ? "+" : ""} por metro lineal ({base.metros} m{venta.iva ? ", con IVA" : ""})</p>}
      {fallo && <p role="alert" className="m-0 text-[12px] leading-snug text-[#F6B8AE]">Este navegador no dejó guardar: el cambio se pierde al cerrar la página.</p>}
      <p className="m-0 text-[11px] leading-snug text-[#8A97AB]">Ponlas una vez: valen para todos tus muebles y para tus cotizaciones. <span role="status" data-testid="venta-cuenta">{NOTA[cuenta]}</span></p>
      {cotizar && (
        <CotizarEnCotizador
          locale={cotizar.locale}
          alFaltar={cotizar.alFaltar}
          alQuedar={cotizar.alQuedar}
          armar={() =>
            cotizar.pendiente ||
            (sinPrecio > 0 ? "Faltan precios: ponlos y vuelve a cotizar, para no mandar un precio corto." : null) ||
            faltaTarifa ||
            pedidoCotizador(cotizar.nombre, material, guardado, cotizar.detalle, { ...cobros, partidas: partidasCobros(cobros, venta.margen) }) ||
            "Todavía no hay material que cobrar."
          }
        />
      )}
    </section>
  )
}
