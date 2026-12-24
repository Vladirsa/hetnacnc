"use client"

// Cuadro que sale al soltar una pieza recién jalada: dice cuánto se movió (o cuánto mide) y deja
// escribir el número exacto. En computadora se teclea directo, sin tocar el cuadro.
import { type RefObject, useState } from "react"

type Jalado = { valor: number; nombre: string; completa: boolean; eje: number }
const EJES = ["ancho", "fondo", "alto"]

export function MedidaJalada({ jalado, corregir, cerrar, cuadro }: { jalado: Jalado; corregir: (texto: string) => boolean; cerrar: () => void; cuadro: RefObject<HTMLInputElement | null> }) {
  const [texto, setTexto] = useState(String(jalado.valor))
  const listo = () => {
    // lo que no se entiende no mueve nada: el cuadro regresa a la medida que hay
    if (texto.trim() !== String(jalado.valor) && !corregir(texto)) setTexto(String(jalado.valor))
    cuadro.current?.blur()
  }
  return (
    <div data-testid="medida-jalada" className="absolute bottom-2 left-1/2 z-10 flex max-w-[calc(100%-16px)] -translate-x-1/2 items-center gap-2 rounded-[12px] bg-[#0B0F15]/95 px-3 py-2 text-[12.5px] text-[#C9D2E0] shadow-lg ring-1 ring-[#C2560A] lg:bottom-auto lg:left-2 lg:top-[92px] lg:translate-x-0">
      <label className="flex min-w-0 items-center gap-2">
        <span className="min-w-0 leading-tight">
          <b className="block truncate text-white">{jalado.nombre}</b>
          {jalado.completa ? "Se movió" : `Mide de ${EJES[jalado.eje]}`}
        </span>
        <input
          ref={cuadro}
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          onFocus={(e) => e.currentTarget.select()}
          onKeyDown={(e) => {
            if (e.key === "Enter") listo()
            if (e.key === "Escape") {
              e.stopPropagation() // que no saque también de la pantalla completa
              cerrar()
            }
          }}
          inputMode="decimal"
          enterKeyHint="done"
          aria-label={jalado.completa ? "Cuánto se movió, en milímetros" : "Medida final, en milímetros"}
          className="min-h-[40px] w-[78px] rounded-[8px] border border-[#2A3546] bg-[#141B26] px-2 text-right font-mono text-[16px] text-white outline-none focus:border-[#C2560A]"
        />
        mm
      </label>
      <button type="button" onClick={listo} className="min-h-[40px] rounded-[8px] bg-[#C2560A] px-3 font-semibold text-white">Poner</button>
      <button type="button" onClick={cerrar} aria-label="Cerrar" className="min-h-[40px] min-w-[32px] rounded-[8px] text-[#8A97AB] hover:text-white">✕</button>
    </div>
  )
}
