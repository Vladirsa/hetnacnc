"use client"

// Controles chicos del Estudio de Muebles: botones, campos de medida, contadores,
// chips y el dibujo de cada mueble en la biblioteca.
import { useEffect, useState } from "react"

import type { ModeloCocina } from "@/lib/generador/bibliotecaCocina"

export const SUBTITULO = "mb-1 block text-[11px] font-semibold uppercase tracking-wide text-[#8A97AB]"
export const BTN = "grid h-10 w-10 place-items-center rounded-[8px] text-[#C9D2E0] hover:bg-[#1C2431] disabled:opacity-35 disabled:hover:bg-transparent"
export const CAMPO = "w-full rounded-[8px] border border-[#2A3546] bg-[#0B0F15] px-2 py-1.5 text-[13px] text-white outline-none focus:border-[#FF6A1A]"

// dibujo chico del mueble para la biblioteca: su silueta con puertas o cajones
export function IconoModelo({ m }: { m: ModeloCocina }) {
  const { ancho, alto } = m.medidas
  const k = 38 / Math.max(ancho, alto)
  const w = ancho * k, h = alto * k
  const x = (44 - w) / 2, y = (44 - h) / 2
  const f = m.receta.frente
  const lineas: React.ReactNode[] = []
  if (f === "puertas") lineas.push(<line key="p" x1={x + w / 2} y1={y} x2={x + w / 2} y2={y + h} />)
  if (f === "cajones" || f === "cajon-puertas") {
    const n = f === "cajones" ? m.receta.cajones || 3 : 1
    const hc = f === "cajones" ? h / n : h * 0.25
    for (let i = 1; i <= n; i++) if (y + hc * i < y + h - 0.5) lineas.push(<line key={`c${i}`} x1={x} y1={y + hc * i} x2={x + w} y2={y + hc * i} />)
    if (f === "cajon-puertas") lineas.push(<line key="cp" x1={x + w / 2} y1={y + hc} x2={x + w / 2} y2={y + h} />)
  }
  if (f === "nada") for (let i = 1; i <= (m.receta.repisas || 1); i++) lineas.push(<line key={`r${i}`} x1={x} y1={y + (h * i) / ((m.receta.repisas || 1) + 1)} x2={x + w} y2={y + (h * i) / ((m.receta.repisas || 1) + 1)} strokeDasharray="2 2" />)
  if (f === "abatible") lineas.push(<line key="a" x1={x + w * 0.3} y1={y + h - 3} x2={x + w * 0.7} y2={y + h - 3} />)
  return (
    <svg viewBox="0 0 44 44" className="h-11 w-11 shrink-0" fill="none" stroke="currentColor" strokeWidth={1.4} aria-hidden>
      <rect x={x} y={y} width={w} height={h} rx={1} fill="rgba(255,106,26,0.08)" />
      {lineas}
    </svg>
  )
}

// número escrito por el cliente (el 0 vale; vacío o basura deja el anterior)
const leerNum = (txt: string, antes: number) => {
  const n = txt.trim() === "" ? NaN : Number(txt)
  return Number.isFinite(n) ? n : antes
}

// campo de medida en mm: se escribe libre y se aplica al salir o con Enter
export function Medida({ etiqueta, valor, min, max, cambiar, corta = false }: { /** para tres en un renglón (la tarjeta del mueble) */ corta?: boolean; etiqueta: string; valor: number; min: number; max: number; cambiar: (n: number) => void }) {
  const [txt, setTxt] = useState(String(valor))
  useEffect(() => setTxt(String(valor)), [valor])
  const aplicar = (n: number) => {
    const v = Math.round(Math.max(min, Math.min(max, n)))
    setTxt(String(v))
    if (v !== valor) cambiar(v)
  }
  return (
    <label className="block">
      <span className={SUBTITULO}>{etiqueta}</span>
      <div className={`flex items-center ${corta ? "gap-0.5" : "gap-1"}`}>
        <button type="button" onClick={() => aplicar(valor - 50)} className={`${corta ? "h-9 w-7 max-lg:h-11" : "h-8 w-8"} shrink-0 rounded-[8px] bg-[#1C2431] text-[#C9D2E0] hover:bg-[#243045]`} aria-label={`${etiqueta}: 5 cm menos`}>−</button>
        <input
          value={txt}
          inputMode="numeric"
          onChange={(e) => setTxt(e.target.value)}
          onBlur={() => aplicar(leerNum(txt, valor))}
          onKeyDown={(e) => e.key === "Enter" && aplicar(leerNum(txt, valor))}
          className={`${CAMPO} text-center ${corta ? "min-w-0 !px-0 max-lg:h-11 max-lg:!text-[16px]" : ""}`}
          aria-label={`${etiqueta} en milímetros`}
        />
        <button type="button" onClick={() => aplicar(valor + 50)} className={`${corta ? "h-9 w-7 max-lg:h-11" : "h-8 w-8"} shrink-0 rounded-[8px] bg-[#1C2431] text-[#C9D2E0] hover:bg-[#243045]`} aria-label={`${etiqueta}: 5 cm más`}>+</button>
      </div>
    </label>
  )
}

export function Contador({ etiqueta, valor, min, max, cambiar }: { etiqueta: string; valor: number; min: number; max: number; cambiar: (n: number) => void }) {
  return (
    <div className="flex items-center justify-between gap-2">
      <span className="text-[13px] text-[#C9D2E0]">{etiqueta}</span>
      <div className="flex items-center gap-1">
        <button type="button" disabled={valor <= min} onClick={() => cambiar(valor - 1)} className="h-8 w-8 rounded-[8px] bg-[#1C2431] text-[#C9D2E0] hover:bg-[#243045] disabled:opacity-35" aria-label={`${etiqueta}: uno menos`}>−</button>
        <span className="w-6 text-center text-[14px] font-semibold text-white">{valor}</span>
        <button type="button" disabled={valor >= max} onClick={() => cambiar(valor + 1)} className="h-8 w-8 rounded-[8px] bg-[#1C2431] text-[#C9D2E0] hover:bg-[#243045] disabled:opacity-35" aria-label={`${etiqueta}: uno más`}>+</button>
      </div>
    </div>
  )
}

export const Chip = ({ activo, children, ...p }: React.ButtonHTMLAttributes<HTMLButtonElement> & { activo: boolean }) => (
  <button type="button" {...p} aria-pressed={activo} className={`rounded-[8px] border px-2.5 py-1.5 text-[12px] font-semibold ${activo ? "border-[#FF6A1A] bg-[#FF6A1A]/15 text-white" : "border-[#2A3546] text-[#C9D2E0] hover:border-[#3A475C]"}`}>
    {children}
  </button>
)

// número chico (ventanas y puertas): se escribe libre y se aplica al salir o con Enter
export function Num({ etiqueta, valor, min, max, cambiar }: { etiqueta: string; valor: number; min: number; max: number; cambiar: (n: number) => void }) {
  const [txt, setTxt] = useState(String(valor))
  useEffect(() => setTxt(String(valor)), [valor])
  const aplicar = () => {
    const v = Math.round(Math.max(min, Math.min(max, leerNum(txt, valor))))
    setTxt(String(v))
    if (v !== valor) cambiar(v)
  }
  return (
    <label className="block">
      <span className="block text-[11px] font-semibold uppercase tracking-wide text-[#8A97AB]">{etiqueta}</span>
      <input value={txt} inputMode="numeric" onChange={(e) => setTxt(e.target.value)} onBlur={aplicar} onKeyDown={(e) => e.key === "Enter" && aplicar()} className={`${CAMPO} px-1.5 py-1`} aria-label={`${etiqueta} en milímetros`} />
    </label>
  )
}
