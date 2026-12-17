"use client"

// Vista previa: la forma de la pieza (el archivo del cliente o sus medidas)
// pintada con el aspecto del material. Es solo de referencia.
import type React from "react"
import { useId } from "react"

import { T } from "@/components/hetna/i18n/Idioma"
import type { GeoCad } from "@/lib/cotizador/archivo-cad"
import { NOMBRE_MATERIAL, type Material } from "@/lib/cotizador/asistente"

type Aspecto = { claro: string; oscuro: string; borde: string; opacidad?: number; vetas?: string; brillo?: boolean }

const ASPECTO: Record<Exclude<Material, "no_se">, Aspecto> = {
  mdf: { claro: "#D2A878", oscuro: "#B98B5C", borde: "#7A5634" },
  madera: { claro: "#C08A53", oscuro: "#8E5D30", borde: "#5E3A1C", vetas: "#6E4520" },
  acrilico: { claro: "#DDF0FB", oscuro: "#8EC5E6", borde: "#4E8FB8", opacidad: 0.72, brillo: true },
  acero: { claro: "#8A919B", oscuro: "#4C525B", borde: "#2E3238", brillo: true },
  inoxidable: { claro: "#EEF1F4", oscuro: "#A3AAB3", borde: "#6B737C", brillo: true },
  aluminio: { claro: "#F2F3F5", oscuro: "#BCC1C7", borde: "#7D838A", brillo: true },
  pvc: { claro: "#FFFFFF", oscuro: "#E8E4DA", borde: "#9A968B" },
  plastico: { claro: "#F5B470", oscuro: "#D7731F", borde: "#8A3D06" },
}

/** Ruta SVG de los contornos, con Y hacia arriba como en el dibujo CAD. */
export function rutaDeTrazos(geo: GeoCad, lado = 200): { d: string; w: number; h: number } | null {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity
  for (const t of geo.trazos) for (const [x, y] of t) {
    if (x < minX) minX = x
    if (y < minY) minY = y
    if (x > maxX) maxX = x
    if (y > maxY) maxY = y
  }
  const ancho = maxX - minX, alto = maxY - minY
  if (!(ancho > 0) || !(alto > 0)) return null
  const k = lado / Math.max(ancho, alto)
  const n = (v: number) => Math.round(v * 10) / 10
  const d = geo.trazos
    .filter((t) => t.length >= 2)
    .map((t) => "M" + t.map(([x, y]) => `${n((x - minX) * k)} ${n((maxY - y) * k)}`).join("L") + "Z")
    .join("")
  return { d, w: n(ancho * k), h: n(alto * k) }
}

export function VistaMaterial({ material, geo, cm }: { material: Material | null; geo: GeoCad | null; cm: [number, number] | null }) {
  const id = useId().replace(/:/g, "")
  if (!material || material === "no_se") return null
  const a = ASPECTO[material]
  const lado = 200
  let forma: React.ReactNode
  let w = lado, h = lado
  const ruta = geo && geo.tipo === "2d" ? rutaDeTrazos(geo, lado) : null
  const pintura = { fill: `url(#rel-${id})`, fillOpacity: a.opacidad ?? 1, stroke: a.borde, strokeWidth: 1.4 }
  if (ruta) {
    w = ruta.w
    h = ruta.h
    forma = <path d={ruta.d} fillRule="evenodd" {...pintura} />
  } else if (cm) {
    const k = lado / Math.max(cm[0], cm[1])
    w = Math.max(24, Math.round(cm[0] * k))
    h = Math.max(24, Math.round(cm[1] * k))
    forma = <rect x="0" y="0" width={w} height={h} rx="3" {...pintura} />
  } else return null
  const m = 8
  return (
    <figure className="m-0 mt-3 flex items-center gap-4 rounded-[14px] bg-[#F4F2EC] p-3" data-testid="vista-material">
      <svg width={Math.round((w + 2 * m) * 0.6)} height={Math.round((h + 2 * m) * 0.6)} viewBox={`${-m} ${-m} ${w + 2 * m} ${h + 2 * m}`} className="max-h-[140px] max-w-[45%] shrink-0" role="img" aria-label={NOMBRE_MATERIAL[material]}>
        <defs>
          <linearGradient id={`deg-${id}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor={a.claro} />
            <stop offset={a.brillo ? "0.45" : "1"} stopColor={a.brillo ? a.oscuro : a.oscuro} />
            {a.brillo && <stop offset="0.6" stopColor={a.claro} />}
            {a.brillo && <stop offset="1" stopColor={a.oscuro} />}
          </linearGradient>
          <pattern id={`rel-${id}`} patternUnits="userSpaceOnUse" width={w + 2 * m} height={h + 2 * m} x={-m} y={-m}>
            <rect width={w + 2 * m} height={h + 2 * m} fill={`url(#deg-${id})`} />
            {a.vetas && Array.from({ length: 9 }, (_, i) => (
              <path key={i} d={`M0 ${((i + 0.5) * (h + 2 * m)) / 9} q ${(w + 2 * m) / 4} ${i % 2 ? 6 : -6} ${(w + 2 * m) / 2} 0 t ${(w + 2 * m) / 2} 0`} stroke={a.vetas} strokeOpacity="0.35" strokeWidth="1.4" fill="none" />
            ))}
          </pattern>
        </defs>
        <g transform="translate(3 4)" opacity="0.18">{ruta ? <path d={ruta.d} fillRule="evenodd" fill="#000" /> : <rect width={w} height={h} rx="3" fill="#000" />}</g>
        {forma}
      </svg>
      <figcaption className="text-[14.5px] text-[#40403A]">
        <b className="text-[#142033]"><T>Así se vería en</T> <T>{NOMBRE_MATERIAL[material]}</T></b>
        <br />
        <span className="text-[13px] text-[#6B675C]"><T>Es una vista de referencia: el color y el acabado reales dependen del material del taller.</T></span>
      </figcaption>
    </figure>
  )
}
