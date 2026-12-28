"use client"

// Cuarto completo: las hojas de cada tablero y su costo, con «una sola cuenta».
//
// Las hojas salen del acomodo real, cada tablero en su hoja de compra (lib/muebles/precioCuarto.ts):
// es la misma cuenta que llevan el PDF, las etiquetas y Mandar a maquilar. Acomodar una cocina grande
// tarda (decenas de milisegundos en computadora, más en un celular): por eso se hace cuando el diseño
// deja de moverse y no en cada jalón; mientras, se enseña la cuenta anterior, marcada como vieja.
import { useEffect, useMemo, useState } from "react"

import { usarHojaDeCompra } from "@/components/hetna/cam/muebles/useMisMateriales"
import type { MuebleCompleto } from "@/lib/generador/componentes"
import { cuentaDeHojas } from "@/lib/generador/hojasFabricar"
import { HOJAS_DE_TABLERO, hojaEnUso, marcasDeHoja, medidaHoja } from "@/lib/generador/presupuestoMueble"
import { precioEscrito } from "@/lib/muebles/misMateriales"
import { type PrecioCuarto, type ReglasCosto, type TableroCuarto, opcionesCuarto, precioCuarto } from "@/lib/muebles/precioCuarto"

import { CAMPO, SUBTITULO } from "./controles"

/** Lo que se espera a que el diseño deje de cambiar antes de volver a acomodar. */
const ESPERA_MS = 180

export type CostoCuarto = {
  precio: PrecioCuarto
  /** el diseño cambió y la cuenta que se ve todavía es la anterior */
  calculando: boolean
  /** la cuenta del diseño como está en este momento (para el PDF: no espera) */
  alDia: () => PrecioCuarto
}

export function usePrecioCuarto(m: MuebleCompleto, precios: Record<string, unknown>, reglas: ReglasCosto): CostoCuarto {
  const { gruesoCanto, separacion, sinCubierta } = reglas
  const [quieto, setQuieto] = useState(m)
  useEffect(() => {
    if (quieto === m) return
    const t = setTimeout(() => setQuieto(m), ESPERA_MS)
    return () => clearTimeout(t)
  }, [m, quieto])
  // sólo las hojas de compra cambian el acomodo: escribir un precio no lo rehace
  const marcas = marcasDeHoja(precios)
  // eslint-disable-next-line react-hooks/exhaustive-deps -- de `precios` sólo cuentan las marcas de hoja
  const cuenta = useMemo(() => cuentaDeHojas(quieto.piezas, opcionesCuarto(precios, { gruesoCanto, separacion })), [quieto, marcas, gruesoCanto, separacion])
  const precio = useMemo(() => precioCuarto(quieto, precios, { gruesoCanto, separacion, sinCubierta, cuenta }), [quieto, precios, cuenta, gruesoCanto, separacion, sinCubierta])
  return { precio, calculando: quieto !== m, alDia: () => (quieto === m ? precio : precioCuarto(m, precios, { gruesoCanto, separacion, sinCubierta })) }
}

/** El precio por hoja de un tablero: se guarda al salir de la casilla o con Enter (el mismo precio de Mis materiales). */
function PrecioHoja({ t, poner }: { t: TableroCuarto; poner: (k: string, v: string) => void }) {
  const [texto, setTexto] = useState<string | null>(null)
  const aplicar = () => {
    if (texto !== null) poner(t.k, precioEscrito(texto))
    setTexto(null)
  }
  return (
    <label className="flex items-center gap-1">
      $
      <input
        value={texto ?? (t.precio ? String(t.precio) : "")}
        onChange={(e) => setTexto(e.target.value)}
        onBlur={aplicar}
        onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
        inputMode="decimal"
        placeholder="Precio"
        aria-label={`Precio por hoja de ${t.nombre}, hoja de ${t.medida}`}
        className={`min-h-[36px] w-[88px] rounded-[8px] border bg-[#0B0F15] px-2 text-right font-mono text-[16px] text-white outline-none placeholder:font-sans placeholder:text-[12px] focus:border-[#FF6A1A] max-lg:min-h-[44px] lg:text-[13px] ${t.origen === "falta" && !t.sinSumar ? "border-dashed border-[#F25C54]" : "border-[#2A3546]"}`}
      />
    </label>
  )
}

/**
 * Los tableros del proyecto: cuántas hojas pide cada uno, en qué medida de hoja se compra (se cambia
 * aquí y vale para todos los proyectos) y su precio por hoja en esa medida.
 */
export function HojasPorTablero({ precio, precios, calculando, poner }: { precio: PrecioCuarto; precios: Record<string, unknown>; calculando: boolean; /** guarda el precio de un material */ poner: (k: string, v: string) => void }) {
  if (!precio.porTablero.length) return null
  return (
    <div data-testid="hojas-por-tablero" aria-busy={calculando}>
      <span className={SUBTITULO}>Hojas por tablero</span>
      <ul className={`m-0 list-none p-0 ${calculando ? "opacity-60" : ""}`}>
        {precio.porTablero.map((t) => (
          <li key={t.base} data-base={t.base} className="border-t border-[#1F2937] py-2 first:border-t-0 first:pt-0">
            <div className="flex items-baseline justify-between gap-2 text-[13px]">
              <span className="min-w-0 text-[#C9D2E0]">{t.nombre}</span>
              <b className={`shrink-0 font-semibold ${t.sinSumar ? "text-[#8A97AB]" : t.origen === "falta" ? "text-[#FFCF9E]" : "text-white"}`} data-testid="importe-tablero">{t.sinSumar ? "no se suma" : t.origen === "falta" ? "sin precio" : pesos(t.importe)}</b>
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px] text-[#8A97AB]">
              <span data-testid="hojas-tablero"><b className="font-semibold text-white">{t.hojas}</b> {t.hojas === 1 ? "hoja" : "hojas"} ×</span>
              <PrecioHoja t={t} poner={poner} />
              {t.origen === "inicio" && <span className="text-[#FFD98A]">de referencia</span>}
            </div>
            {/* el valor sale de lo guardado, no de la cuenta: al elegir no brinca mientras se acomoda */}
            <select value={hojaEnUso(precios, t.base)} onChange={(e) => usarHojaDeCompra(t.base, e.target.value)} aria-label={`Hoja de compra de ${t.nombre}`} className={`${CAMPO} mt-1.5 min-h-[40px] cursor-pointer max-lg:min-h-[44px]`}>
              {HOJAS_DE_TABLERO.map((h) => (
                <option key={h.id} value={h.id}>Hoja de {medidaHoja(h.id)}</option>
              ))}
            </select>
            {t.noCaben.length > 0 && !t.sinSumar && (
              <p className="m-0 mt-1 rounded-[8px] bg-[#2A1A0E] px-2 py-1.5 text-[12px] leading-snug text-[#FFCF9E]" data-testid="no-caben-tablero">
                {t.noCaben.length === 1 ? "No cabe" : "No caben"} en esa hoja y {t.noCaben.length === 1 ? "no está contada" : "no están contadas"}: {t.noCaben.slice(0, 3).join(", ")}{t.noCaben.length > 3 ? ` y ${t.noCaben.length - 3} más` : ""}.{" "}
                {t.sugerida ? (
                  <button type="button" onClick={() => usarHojaDeCompra(t.base, t.sugerida!)} className="min-h-[32px] font-bold text-white underline underline-offset-2 max-lg:min-h-[40px]" data-testid="usar-hoja-sugerida">Usar la hoja de {medidaHoja(t.sugerida)}</button>
                ) : (
                  "Ninguna hoja de la lista alcanza: divide la pieza o hazla más chica."
                )}
              </p>
            )}
          </li>
        ))}
      </ul>
      <p className="mt-1 text-[11px] leading-snug text-[#8A97AB]">Es el acomodo real de las piezas, cada tablero en la hoja en que lo compras (se guarda para todos tus proyectos). Es la misma cuenta del PDF, las etiquetas y «Mandar a maquilar».</p>
    </div>
  )
}

const pesos = (n: number) => `$${Math.round(n).toLocaleString("es-MX")}`

/** El total de la barra de arriba; «+» si le falta sumar algo (el título dice qué). */
export function PrecioBarra({ precio, calculando }: { precio: PrecioCuarto; calculando: boolean }) {
  return (
    <div className={`whitespace-nowrap text-[14px] font-black text-white sm:text-[16px] ${calculando ? "opacity-60" : ""}`} data-precio aria-busy={calculando} title={precio.faltan ? `Falta sumar: ${[...precio.aparte, ...precio.noCaben].join(", ")}` : undefined}>
      {pesos(precio.total)}{precio.faltan ? "+" : ""}
    </div>
  )
}

/** Las hojas del proyecto en la barra de estado. */
export function HojasBarra({ precio, calculando }: { precio: PrecioCuarto; calculando: boolean }) {
  return (
    <span data-hojas aria-busy={calculando} title="Del acomodo real, cada tablero en su hoja de compra">
      <b className="text-white">{precio.hojas}</b> {precio.hojas === 1 ? "hoja" : "hojas"}
    </span>
  )
}

/** Lo que el total no trae: lo que no tiene precio y las piezas que no caben en su hoja. */
export function FaltaBarra({ precio }: { precio: PrecioCuarto }) {
  return (
    <>
      {/* primero lo que no cabe: la lista de lo que no tiene precio puede ser larga */}
      {precio.noCaben.length > 0 && <span className="text-[#FFCF9E]" data-no-caben>No {precio.noCaben.length === 1 ? "cabe" : "caben"} en su hoja: {precio.noCaben.length} {precio.noCaben.length === 1 ? "pieza" : "piezas"}</span>}
      {precio.aparte.length > 0 && <span>Sin precio: {precio.aparte.join(", ")}</span>}
    </>
  )
}
