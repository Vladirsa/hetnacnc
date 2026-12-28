"use client"

// Un mueble → Hojas: en qué hoja se acomodan las piezas. De entrada, cada tablero en su «hoja de
// compra» (la que el taller marcó en Mis materiales); también se puede probar una misma medida
// para todo el mueble, sin guardar nada.
import { T, useT } from "@/components/hetna/i18n/Idioma"
import { CADA_TABLERO, HOJAS_DE_TABLERO, medidaHoja } from "@/lib/generador/presupuestoMueble"

import { abrirMisMateriales } from "./useMisMateriales"

// el valor del selector: CADA_TABLERO (cada tablero en su hoja de compra) o el id de una medida ("2440x1830")
export { CADA_TABLERO }

export function SelectorHoja({ valor, cambiar }: { valor: string; cambiar: (id: string) => void }) {
  const t = useT()
  return (
    <label className="flex items-center gap-2 text-[11px] uppercase tracking-[0.2em] text-white/45">
      <T>Hoja</T>
      <select value={valor} onChange={(e) => cambiar(e.target.value)} data-testid="selector-hoja" className="max-w-[230px] rounded-[8px] border border-white/12 bg-[#121822] px-2.5 py-1.5 text-[12.5px] normal-case tracking-normal text-white outline-none focus:border-[#F07A1A]">
        <option value={CADA_TABLERO}>{t("La de cada tablero")}</option>
        {HOJAS_DE_TABLERO.map((h) => (
          <option key={h.id} value={h.id}>
            {t("Todo en hoja de")} {medidaHoja(h.id)}
          </option>
        ))}
      </select>
    </label>
  )
}

/** Dice con qué hoja se está contando y dónde se cambia. */
export function NotaHoja({ valor, cambiar, enProyecto, volver }: { valor: string; cambiar: (id: string) => void; /** los tableros del mueble (claves de precio), para «Mis materiales» */ enProyecto: string[]; volver: string }) {
  const enlace = "font-semibold text-[#FFB27A] underline underline-offset-2"
  return (
    <p className="mb-3 text-[12px] leading-snug text-white/55" data-testid="nota-hoja">
      {valor === CADA_TABLERO ? (
        <>
          <T>Cada tablero se acomoda en la hoja en que lo compras; así se cuenta también en el costo.</T>{" "}
          <button type="button" onClick={() => abrirMisMateriales({ enProyecto, volver })} className={enlace}><T>Cambiar la hoja de un tablero</T></button>
        </>
      ) : (
        <>
          <T>Estás probando una misma medida para todo el mueble; el costo usa el precio de esa medida.</T>{" "}
          <button type="button" onClick={() => cambiar(CADA_TABLERO)} className={enlace}><T>Volver a la de cada tablero</T></button>
        </>
      )}
    </p>
  )
}
