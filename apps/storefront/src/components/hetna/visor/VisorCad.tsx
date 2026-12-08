"use client"

// Vista previa de un plano o modelo (DXF, SVG, STL u OBJ) ya leído con
// lib/cotizador/archivo-cad. 2D: los contornos en SVG con zoom. 3D: la malla
// en three.js, girable con el mouse o el dedo. Sirve para que el cliente
// confirme que subió la pieza correcta y para que el taller la vea al cotizar.
import { useRef, useState } from "react"
import dynamic from "next/dynamic"

import type { GeoCad } from "@/lib/cotizador/archivo-cad"
import { useTemaClaro } from "@/lib/hetna/tema-estudio"
import type { TramoColor } from "@/lib/generador/colores-vista"

const mm = (n: number) => (n >= 100 ? Math.round(n) : Math.round(n * 10) / 10).toLocaleString("es-MX")

export function resumenGeo(g: GeoCad) {
  return g.tipo === "3d"
    ? `${mm(g.largo)} × ${mm(g.ancho)} × ${mm(g.alto)} mm${g.volumen_cm3 ? ` · ${mm(g.volumen_cm3)} cm³` : ""}`
    : `${mm(g.largo)} × ${mm(g.ancho)} mm · ${(g.corte_mm / 1000).toLocaleString("es-MX", { maximumFractionDigits: 2 })} m de corte` +
        (g.grabado_mm ? ` · ${(g.grabado_mm / 1000).toLocaleString("es-MX", { maximumFractionDigits: 2 })} m de grabado` : "") +
        (g.perforaciones ? ` · ${g.perforaciones} perforaciones` : "")
}

// `colores`: tramos de la malla y su color (piezas a varios colores); si no cuadran, va de un color
export function VisorCad({ geo, alto = 260, oscuro: pideOscuro = false, colores }: { geo: GeoCad; alto?: number; oscuro?: boolean; colores?: TramoColor[] | null }) {
  // dentro de un estudio con el fondo blanco elegido (botón ☀️/🌙) se ve en su versión clara
  const claro = useTemaClaro()
  const oscuro = pideOscuro && !claro
  return (
    <div
      className="relative w-full overflow-hidden rounded-xl border"
      style={{ height: alto, background: oscuro ? "#0B0F15" : "#FFFFFF", borderColor: oscuro ? "#2B3648" : "#E7E4DC" }}
    >
      {geo.tipo === "3d" && geo.malla ? (
        <Malla3D tris={geo.malla} alto={alto} oscuro={pideOscuro} colores={colores || undefined} color={0xd9a066} />
      ) : (
        <Vista2D trazos={geo.trazos} oscuro={oscuro} />
      )}
      <span
        className="pointer-events-none absolute bottom-2 left-2 rounded-md px-2 py-0.5 text-[11px] font-semibold"
        style={{ background: oscuro ? "rgba(17,23,34,.9)" : "rgba(255,255,255,.9)", color: oscuro ? "#C9D2E0" : "#142033" }}
      >
        📐 {resumenGeo(geo)}
      </span>
      <span className={`pointer-events-none absolute top-2 right-2 max-w-[60%] text-right text-[10.5px] leading-tight ${geo.tipo === "3d" && geo.malla ? "hidden" : ""}`} style={{ color: oscuro ? "#8A97AB" : "#6B675C" }}>
        {/* En celular no hay rueda: ahí se pellizca (ronda 5, Héctor). */}
        <span className="[@media(pointer:coarse)]:hidden">{geo.tipo === "3d" ? "arrastra para girar · rueda para acercar" : "rueda para acercar · arrastra para mover"}</span>
        <span className="hidden [@media(pointer:coarse)]:inline">{geo.tipo === "3d" ? "arrastra para girar · pellizca para acercar" : "pellizca para acercar · arrastra para mover"}</span>
      </span>
    </div>
  )
}

// ── 2D ─────────────────────────────────────────────────────────────────
function Vista2D({ trazos, oscuro }: { trazos: GeoCad["trazos"]; oscuro: boolean }) {
  const [vista, setVista] = useState({ x: 0, y: 0, k: 1 })
  const arrastre = useRef<{ x: number; y: number } | null>(null)
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity
  for (const t of trazos) for (const [x, y] of t) {
    if (x < x0) x0 = x
    if (x > x1) x1 = x
    if (y < y0) y0 = y
    if (y > y1) y1 = y
  }
  if (!Number.isFinite(x0)) return null
  const mar = Math.max(x1 - x0, y1 - y0) * 0.06 + 1
  const W = x1 - x0 + 2 * mar
  const H = y1 - y0 + 2 * mar
  const f = (n: number) => String(Math.round(n * 100) / 100)
  return (
    <svg
      viewBox={`0 0 ${f(W)} ${f(H)}`}
      className="h-full w-full cursor-grab active:cursor-grabbing"
      onWheel={(e) => {
        e.preventDefault()
        setVista((v) => ({ ...v, k: Math.max(0.5, Math.min(20, v.k * (e.deltaY < 0 ? 1.15 : 1 / 1.15))) }))
      }}
      onPointerDown={(e) => {
        arrastre.current = { x: e.clientX, y: e.clientY }
        ;(e.target as Element).setPointerCapture?.(e.pointerId)
      }}
      onPointerMove={(e) => {
        if (!arrastre.current) return
        const r = (e.currentTarget as SVGSVGElement).getBoundingClientRect()
        const esc = Math.max(W / r.width, H / r.height)
        setVista((v) => ({ ...v, x: v.x + ((e.clientX - arrastre.current!.x) * esc) / v.k, y: v.y + ((e.clientY - arrastre.current!.y) * esc) / v.k }))
        arrastre.current = { x: e.clientX, y: e.clientY }
      }}
      onPointerUp={() => (arrastre.current = null)}
      onDoubleClick={() => setVista({ x: 0, y: 0, k: 1 })}
      role="img"
      aria-label="Vista previa del plano"
    >
      <g transform={`translate(${f(W / 2)} ${f(H / 2)}) scale(${f(vista.k)}) translate(${f(-W / 2 + vista.x)} ${f(-H / 2 + vista.y)})`}>
        {trazos.map((t, i) => (
          <polyline
            key={i}
            points={t.map(([x, y]) => `${f(x - x0 + mar)},${f(H - mar - (y - y0))}`).join(" ")}
            fill="none"
            stroke={oscuro ? "#5FA8F5" : "#C2560A"}
            strokeWidth={1.4}
            vectorEffect="non-scaling-stroke"
            strokeLinejoin="round"
          />
        ))}
      </g>
    </svg>
  )
}

// ── 3D ─────────────────────────────────────────────────────────────────
// la malla sobre la mesa de trabajo (cama, regla, vistas y si cabe), igual que en los generadores
const Malla3D = dynamic(() => import("@/components/hetna/generador/Malla3D"), { ssr: false })
