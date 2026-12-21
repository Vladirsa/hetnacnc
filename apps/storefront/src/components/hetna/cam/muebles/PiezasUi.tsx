"use client"

// Piezas pequeñas de la interfaz del estudio de muebles (títulos, deslizador, botones,
// datos y cubo de vistas). Salieron de EstudioMuebles.tsx para que ese archivo no crezca más.
import { useState } from "react"

import type { VistaEstandar } from "@/components/hetna/generador/Mueble3D"
import { T, useT } from "@/components/hetna/i18n/Idioma"

const NAR = "#F07A1A"

export function Titulo({ children }: { children: string }) {
  return (
    <h2 className="m-0 mb-2.5 text-[10px] font-semibold uppercase tracking-[0.3em] text-white/40">
      <T>{children}</T>
    </h2>
  )
}

export function Deslizador({ etiqueta, valor, limite, sufijo, cambiar, soltar }: { etiqueta: string; valor: number; limite: { min: number; max: number; paso: number }; sufijo: string; cambiar: (v: number) => void; soltar: () => void }) {
  const t = useT()
  const [texto, setTexto] = useState<string | null>(null)
  const p = ((valor - limite.min) / (limite.max - limite.min)) * 100
  const aplicarTexto = () => {
    if (texto === null) return
    const v = parseFloat(texto.replace(",", "."))
    if (Number.isFinite(v)) cambiar(Math.min(limite.max, Math.max(limite.min, Math.round(v))))
    setTexto(null)
    // el historial lee el estado ya actualizado
    setTimeout(soltar, 0)
  }
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-baseline justify-between">
        <span className="text-[13px] text-white/70">
          <T>{etiqueta}</T>
        </span>
        <span className="flex items-baseline gap-1 font-mono text-[13px] text-white">
          <input
            type="text"
            inputMode="numeric"
            value={texto ?? String(valor)}
            onChange={(e) => setTexto(e.target.value)}
            onBlur={aplicarTexto}
            onKeyDown={(e) => {
              if (e.key === "Enter") (e.target as HTMLInputElement).blur()
            }}
            aria-label={`${t(etiqueta)} (${sufijo || t("cantidad")})`}
            className="w-[58px] rounded-[5px] border border-transparent bg-transparent px-1 py-0.5 text-right outline-none hover:border-white/15 focus:border-[#F07A1A]"
          />
          {sufijo && <span className="text-[11px] text-white/40">{sufijo}</span>}
        </span>
      </div>
      <input
        type="range"
        min={limite.min}
        max={limite.max}
        step={limite.paso}
        value={valor}
        onChange={(e) => cambiar(Number(e.target.value))}
        onPointerUp={soltar}
        onKeyUp={soltar}
        onBlur={soltar}
        className="hs-rango w-full"
        style={{ ["--p" as string]: `${p}%` }}
        aria-label={t(etiqueta)}
      />
      <div className="flex justify-between font-mono text-[9.5px] text-white/25">
        <span>{limite.min}</span>
        <span>{limite.max}</span>
      </div>
    </div>
  )
}

export function Opcion({ activo, onClick, children, titulo }: { activo: boolean; onClick: () => void; children: string; titulo?: string }) {
  const t = useT()
  return (
    <button type="button" aria-pressed={activo} title={titulo ? t(titulo) : undefined} onClick={onClick} className={`rounded-[8px] border px-2.5 py-1.5 text-[12px] font-medium transition ${activo ? "border-[#F07A1A] bg-[#F07A1A]/[0.1] text-white" : "border-white/12 text-white/60 hover:border-white/35 hover:text-white"}`}>
      <T>{children}</T>
    </button>
  )
}

export function Pastilla({ activo, onClick, children }: { activo: boolean; onClick: () => void; children: string }) {
  return (
    <button type="button" aria-pressed={activo} onClick={onClick} className={`text-[10.5px] font-semibold uppercase py-1 tracking-[0.12em] transition sm:tracking-[0.22em] ${activo ? "text-[#F07A1A]" : "text-white/55 hover:text-white"}`}>
      <T>{children}</T>
    </button>
  )
}

export function Dato({ nombre, valor, acento }: { nombre: string; valor: string; acento?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-3 text-[12.5px]">
      <span className="truncate text-white/55">
        <T>{nombre}</T>
      </span>
      <span className={`shrink-0 font-mono ${acento ? "text-[#F07A1A]" : "text-white/90"}`}>{valor}</span>
    </div>
  )
}

// Cubo de vistas: tres caras que se tocan (arriba, frente, derecha) y el regreso a la vista en ángulo
export function CuboVistas({ actual, elegir }: { actual: VistaEstandar; elegir: (v: VistaEstandar) => void }) {
  const t = useT()
  const c = 0.866 * 30, s = 0.5 * 30, cx = 44, cy = 42, h = 30
  const P = (x: number, y: number, z: number) => `${cx + (x - y) * c},${cy + (x + y) * s - z * h}`
  const caras: { id: VistaEstandar; pts: string; nombre: string; tx: number; ty: number; letra: string }[] = [
    { id: "arriba", pts: [P(-0.5, -0.5, 0.5), P(0.5, -0.5, 0.5), P(0.5, 0.5, 0.5), P(-0.5, 0.5, 0.5)].join(" "), nombre: "Arriba", tx: cx, ty: cy - h / 2 + 3, letra: "A" },
    { id: "frente", pts: [P(-0.5, 0.5, -0.5), P(0.5, 0.5, -0.5), P(0.5, 0.5, 0.5), P(-0.5, 0.5, 0.5)].join(" "), nombre: "Frente", tx: cx - c / 2, ty: cy + s / 2 + 5, letra: "F" },
    { id: "derecha", pts: [P(0.5, -0.5, -0.5), P(0.5, 0.5, -0.5), P(0.5, 0.5, 0.5), P(0.5, -0.5, 0.5)].join(" "), nombre: "Derecha", tx: cx + c / 2, ty: cy + s / 2 + 5, letra: "D" },
  ]
  return (
    <div className="absolute right-4 top-4 flex flex-col items-center gap-1">
      <svg width="88" height="86" viewBox="0 0 88 86" role="group" aria-label={t("Vistas")}>
        {caras.map((k) => (
          <g key={k.id} onClick={() => elegir(k.id)} style={{ cursor: "pointer" }} role="button" aria-label={t(k.nombre)}>
            <title>{t(k.nombre)}</title>
            <polygon points={k.pts} fill={actual === k.id ? NAR : "#1A2230"} fillOpacity={actual === k.id ? 0.35 : 0.85} stroke={actual === k.id ? NAR : "#E6ECF5"} strokeOpacity={actual === k.id ? 1 : 0.45} strokeLinejoin="round" />
            <text x={k.tx} y={k.ty} textAnchor="middle" fontSize="9" fontFamily="ui-monospace, monospace" fill="#E6ECF5" fillOpacity={0.7} pointerEvents="none">
              {k.letra}
            </text>
          </g>
        ))}
      </svg>
      <button type="button" onClick={() => elegir("iso")} aria-pressed={actual === "iso"} className={`text-[9.5px] font-semibold uppercase tracking-[0.28em] ${actual === "iso" ? "text-[#F07A1A]" : "text-white/45 hover:text-white"}`}>
        <T>Ángulo</T>
      </button>
    </div>
  )
}

/** Paneles (sólo en pantalla grande): esconder el panel izquierdo o el derecho y partir el centro en dos (3D + despiece u hojas). */
export function BotonesPaneles({ sinIzq, sinDer, dividir, puedeDividir, alIzq, alDer, alDividir }: { sinIzq: boolean; sinDer: boolean; dividir: boolean; puedeDividir: boolean; alIzq: () => void; alDer: () => void; alDividir: () => void }) {
  const t = useT()
  const b = (activo: boolean) => `grid h-[30px] min-w-[30px] place-items-center rounded-[7px] border px-1.5 font-mono text-[11px] transition ${activo ? "border-[#F07A1A] text-[#F07A1A]" : "border-white/15 text-white/60 hover:border-white/40 hover:text-white"}`
  return (
    <span className="hidden shrink-0 items-center gap-1 lg:flex">
      <button type="button" className={b(sinIzq)} onClick={alIzq} aria-pressed={sinIzq} title={t(sinIzq ? "Mostrar el panel de muebles" : "Esconder el panel de muebles")} aria-label={t(sinIzq ? "Mostrar el panel de muebles" : "Esconder el panel de muebles")}>
        {sinIzq ? "▸|" : "|◂"}
      </button>
      {puedeDividir && (
        <button type="button" className={b(dividir)} onClick={alDividir} aria-pressed={dividir} title={t("Ver el mueble en 3D junto al despiece")}>
          <T>Dividir</T>
        </button>
      )}
      <button type="button" className={b(sinDer)} onClick={alDer} aria-pressed={sinDer} title={t(sinDer ? "Mostrar el panel de resumen" : "Esconder el panel de resumen")} aria-label={t(sinDer ? "Mostrar el panel de resumen" : "Esconder el panel de resumen")}>
        {sinDer ? "|◂" : "▸|"}
      </button>
    </span>
  )
}
