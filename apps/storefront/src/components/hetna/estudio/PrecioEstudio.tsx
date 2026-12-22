"use client"

// Precio aproximado en vivo dentro del 2D Studio ("¿No tienes máquina?"): la
// herramienta dice qué servicio y material lleva el trabajo y Estudio2D pone
// las medidas del dibujo. Es una referencia: los talleres dan el precio final.
import { T } from "@/components/hetna/i18n/Idioma"
import { type EntradaPrecioEnVivo, pesos, usePrecioEnVivo } from "@/components/hetna/cotizar/usePrecioEnVivo"
import { useEffect, useRef } from "react"
import { avisarUso } from "@/lib/generador/uso"

/**
 * Lo que la herramienta sabe del trabajo (vocabulario de precio-instantaneo).
 * Las medidas, el corte y las perforaciones salen del dibujo si no se dan;
 * se dan cuando el trabajo no es una sola pieza (p. ej. por hojas de material).
 */
export type PedidoPrecio = Pick<EntradaPrecioEnVivo, "servicio" | "material" | "calibre"> & {
  anchoMm?: number
  largoMm?: number
  cantidad?: number
  /** qué cuenta la cantidad: "piezas" (copias) u "hojas" (de material) */
  unidad?: "piezas" | "hojas"
  corte_mm?: number
  perforaciones?: number
}

const IVA = 1.16

export function PrecioEstudio({ entrada, unidad = "piezas" }: { entrada: EntradaPrecioEnVivo | null; unidad?: "piezas" | "hojas" }) {
  const { precio, cargando } = usePrecioEnVivo(entrada, 600)
  const minimo = precio?.calculo?.find((l) => /^pedido m[ií]nimo/i.test(l))
  // embudo: vio el precio, cuando la cifra de verdad está en pantalla (en el
  // celular queda más abajo). Cuenta una vez por herramienta y sesión.
  const caja = useRef<HTMLDivElement>(null)
  const hayPrecio = !!precio
  useEffect(() => {
    const el = caja.current
    if (!hayPrecio || !el) return
    if (typeof IntersectionObserver === "undefined") return avisarUso("precio")
    const io = new IntersectionObserver((es) => {
      if (es.some((e) => e.isIntersecting)) {
        avisarUso("precio")
        io.disconnect()
      }
    }, { threshold: 0.6 })
    io.observe(el)
    return () => io.disconnect()
  }, [hayPrecio])
  return (
    <div ref={caja} className={`mb-2 rounded-[10px] bg-[#121923] px-3 py-2 ${cargando ? "opacity-60" : ""}`} data-testid="precio-estudio">
      <span className="block text-[11px] font-semibold uppercase tracking-wide text-[#9AA6B8]">
        <T>Precio aprox. de corte</T>{entrada && entrada.cantidad > 1 ? <T>{` (${entrada.cantidad} ${unidad})`}</T> : null}
      </span>
      {precio ? (
        <>
          {/* Cifra principal con IVA, igual que en el Cotizador; sin IVA en chico (ronda 12, Ana) */}
          <b className="text-[17px] text-white">
            {pesos(precio.minimo * IVA)} – {pesos(precio.maximo * IVA)}
          </b>{" "}
          <span className="text-[12px] text-[#9AA6B8]"><T>con IVA y material</T></span>
          <span className="block text-[11.5px] text-[#8A97AB]"><T>Sin IVA</T>: {pesos(precio.minimo)} – {pesos(precio.maximo)}</span>
          <span className="mt-0.5 block text-[11.5px] text-[#8A97AB]"><T>Referencia sin envío. Los talleres te mandan su precio final y tú eliges.</T></span>
          {/* Diseños de tamaños muy distintos daban la misma cifra sin explicar por qué (dic 2026):
              el backend avisa cuando el trabajo no llega al pedido mínimo */}
          {minimo && <span className="mt-1 block rounded-[6px] bg-[#C2560A]/15 px-2 py-1 text-[11.5px] text-[#F2D29B]" data-testid="pedido-minimo"><T>{minimo}</T></span>}
        </>
      ) : (
        <span className="block text-[13px] text-[#9AA6B8]"><T>{cargando ? "Calculando…" : "Sin estimado para este trabajo: cotízalo abajo."}</T></span>
      )}
    </div>
  )
}
