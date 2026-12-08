"use client"

// Plano técnico del engrane (generador de engranes): arriba el corte A-A (por el centro, de
// izquierda a derecha) con el material cortado rayado, y abajo la vista de frente con la
// circunferencia primitiva en trazo y punto, el barreno y las cotas. Todo en mm, en un SVG que se
// acerca con la rueda y se arrastra (como la vista 2D).
import { T, useT } from "@/components/hetna/i18n/Idioma"
import { useMemo, useRef, useState } from "react"

import { engrane, type OpcionesEngrane } from "@/lib/generador/engranes"
import type { DatosTecnicos } from "@/lib/generador/engranes-tecnico"
import { useTemaClaro } from "@/lib/hetna/tema-estudio"

type P = [number, number]
const f = (n: number) => Math.round(n * 100) / 100
const camino = (pts: P[]) => pts.map(([x, y], i) => `${i ? "L" : "M"}${f(x)} ${f(-y)}`).join("") + "Z"
const cota = (n: number) => (Math.round(n * 100) / 100).toLocaleString("es-MX", { maximumFractionDigits: 2 })

export function PlanoEngrane({ opciones, espesor, datos }: { opciones: OpcionesEngrane; espesor: number; datos: DatosTecnicos }) {
  const t = useT()
  const claro = useTemaClaro()
  const [vista, setVista] = useState({ x: 0, y: 0, k: 1 })
  const arrastre = useRef<{ x0: number; y0: number; v0: typeof vista } | null>(null)
  const z = Math.round(Math.max(6, Math.min(200, opciones.dientes)))
  const g = useMemo(() => engrane(z, opciones, opciones.barreno), [z, opciones])

  const c = claro
    ? { fondo: "#FFFFFF", linea: "#1B2433", fino: "#6B7586", pieza: "#F6C89F", corte: "#E8A46A", raya: "#9A5A22", eje: "#C2560A", texto: "#1B2433" }
    : { fondo: "#0F1A2A", linea: "#E6ECF5", fino: "#7D8DA6", pieza: "#7A4A1F", corte: "#A8642A", raya: "#F2C08F", eje: "#FF9F57", texto: "#E6ECF5" }

  const ra = g.ra
  const rf = g.rf
  const R = opciones.barreno > 0 ? opciones.barreno / 2 : 0
  const b = Math.max(1, espesor)
  const fs = Math.max(1.6, ra * 0.075) // tamaño de letra
  const flecha = fs * 0.55
  const sep = fs * 3.2 // espacio entre corte y vista de frente
  // corte arriba (y de −(b) a 0, en coordenadas del SVG con y hacia abajo) y vista de frente abajo
  const yCorte = 0
  const yFrente = b + sep + ra // centro de la vista de frente
  // margen: a la izquierda la cota vertical; a la derecha la cota del espesor y la nota del primitivo
  const minX = -ra - fs * 5
  const ancho = 2 * ra + fs * 5 + fs * 11
  const minY = yCorte - fs * 4.5
  const alto = yFrente + ra + fs * 5.5 - minY

  // tramos del corte a lo largo de X: [desde, hasta, tipo] con tipo "diente" (sin rayar), "solido" o hueco
  type Tramo = [number, number, "diente" | "solido"]
  const tramos: Tramo[] = []
  // del lado derecho (ángulo 0) siempre pasa por un diente; del izquierdo (ángulo 180°), sólo si z es par
  const lado = (s: 1 | -1) => {
    const dienteAqui = s === 1 || z % 2 === 0
    const rayoAqui = s === 1 || (g.aligerado ? opciones.rayos % 2 === 0 : true)
    const segs: [number, number, "diente" | "solido"][] = []
    if (dienteAqui) segs.push([rf, ra, "diente"])
    if (g.aligerado && !rayoAqui) {
      segs.push([g.aligerado.rCorona, rf, "solido"], [R, g.aligerado.rCubo, "solido"])
    } else segs.push([R, rf, "solido"])
    for (const [a0, a1, tipo] of segs) if (a1 > a0) tramos.push(s === 1 ? [a0, a1, tipo] : [-a1, -a0, tipo])
  }
  lado(1)
  lado(-1)

  const flechaH = (x1: number, x2: number, y: number) => (
    <>
      <line x1={f(x1)} y1={f(y)} x2={f(x2)} y2={f(y)} stroke={c.fino} strokeWidth={0.6} vectorEffect="non-scaling-stroke" markerStart="url(#pe-fl)" markerEnd="url(#pe-fl)" />
    </>
  )
  const flechaV = (x: number, y1: number, y2: number) => (
    <line x1={f(x)} y1={f(y1)} x2={f(x)} y2={f(y2)} stroke={c.fino} strokeWidth={0.6} vectorEffect="non-scaling-stroke" markerStart="url(#pe-fl)" markerEnd="url(#pe-fl)" />
  )
  const textoProps = { fontSize: f(fs), fill: c.texto, fontFamily: "ui-monospace, monospace" } as const

  return (
    <div className="relative flex min-h-0 flex-1 flex-col" style={{ background: c.fondo }}>
      <div className="flex items-center gap-3 px-4 pt-3 text-[12px]" style={{ color: c.fino }}>
        <span className="font-bold uppercase tracking-wider" style={{ color: c.eje }}><T>Plano técnico</T></span>
        <span><T>Todas las cotas en mm</T></span>
        <button type="button" onClick={() => setVista({ x: 0, y: 0, k: 1 })} className="ml-auto rounded-[7px] border px-2 py-0.5" style={{ borderColor: c.fino }}>
          <T>Vista completa</T>
        </button>
      </div>
      <div
        className="relative min-h-0 flex-1 cursor-grab touch-none overflow-hidden active:cursor-grabbing"
        onWheel={(e) => setVista((v) => ({ ...v, k: Math.min(20, Math.max(0.5, v.k * (e.deltaY < 0 ? 1.15 : 1 / 1.15))) }))}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId)
          arrastre.current = { x0: e.clientX, y0: e.clientY, v0: vista }
        }}
        onPointerMove={(e) => {
          const a = arrastre.current
          if (a) setVista({ ...a.v0, x: a.v0.x + e.clientX - a.x0, y: a.v0.y + e.clientY - a.y0 })
        }}
        onPointerUp={() => (arrastre.current = null)}
        onPointerCancel={() => (arrastre.current = null)}
        onDoubleClick={() => setVista({ x: 0, y: 0, k: 1 })}
      >
        <svg
          viewBox={`${f(minX)} ${f(minY)} ${f(ancho)} ${f(alto)}`}
          className="absolute inset-0 h-full w-full p-3"
          style={{ transform: `translate(${vista.x}px, ${vista.y}px) scale(${vista.k})`, transformOrigin: "center" }}
          role="img"
          aria-label={t("Plano técnico del engrane")}
          data-testid="plano-engrane"
        >
          <defs>
            <pattern id="pe-raya" width={f(fs * 0.7)} height={f(fs * 0.7)} patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
              <line x1="0" y1="0" x2="0" y2={f(fs * 0.7)} stroke={c.raya} strokeWidth={f(fs * 0.08)} />
            </pattern>
            <marker id="pe-fl" viewBox="0 0 10 10" refX="10" refY="5" markerWidth={f(flecha)} markerHeight={f(flecha)} markerUnits="userSpaceOnUse" orient="auto-start-reverse">
              <path d="M0 1L10 5L0 9Z" fill={c.fino} />
            </marker>
          </defs>

          {/* ---- corte A-A ---- */}
          <text x={f(-ra)} y={f(minY + fs * 1.3)} {...textoProps} fontWeight={700}>A-A</text>
          {tramos.map(([x0, x1, tipo], i) => (
            <g key={i}>
              <rect x={f(x0)} y={f(yCorte)} width={f(x1 - x0)} height={f(b)} fill={tipo === "diente" ? c.pieza : c.corte} />
              {tipo === "solido" && <rect x={f(x0)} y={f(yCorte)} width={f(x1 - x0)} height={f(b)} fill="url(#pe-raya)" />}
              <rect x={f(x0)} y={f(yCorte)} width={f(x1 - x0)} height={f(b)} fill="none" stroke={c.linea} strokeWidth={1} vectorEffect="non-scaling-stroke" />
            </g>
          ))}
          <line x1="0" y1={f(yCorte - fs)} x2="0" y2={f(yCorte + b + fs)} stroke={c.eje} strokeWidth={0.7} strokeDasharray="8 3 2 3" vectorEffect="non-scaling-stroke" />
          {/* Ø exterior arriba del corte */}
          <line x1={f(-ra)} y1={f(yCorte)} x2={f(-ra)} y2={f(yCorte - fs * 2.2)} stroke={c.fino} strokeWidth={0.5} vectorEffect="non-scaling-stroke" />
          <line x1={f(ra)} y1={f(yCorte)} x2={f(ra)} y2={f(yCorte - fs * 2.2)} stroke={c.fino} strokeWidth={0.5} vectorEffect="non-scaling-stroke" />
          {flechaH(-ra, ra, yCorte - fs * 1.6)}
          <text x="0" y={f(yCorte - fs * 2)} textAnchor="middle" {...textoProps}>Ø{cota(datos.cabeza)}</text>
          {/* espesor a la derecha */}
          <line x1={f(ra)} y1={f(yCorte)} x2={f(ra + fs * 2.4)} y2={f(yCorte)} stroke={c.fino} strokeWidth={0.5} vectorEffect="non-scaling-stroke" />
          <line x1={f(ra)} y1={f(yCorte + b)} x2={f(ra + fs * 2.4)} y2={f(yCorte + b)} stroke={c.fino} strokeWidth={0.5} vectorEffect="non-scaling-stroke" />
          {flechaV(ra + fs * 1.8, yCorte, yCorte + b)}
          <text x={f(ra + fs * 2.3)} y={f(yCorte + b / 2 + fs * 0.35)} {...textoProps}>{cota(b)}</text>
          {R > 0 && (
            <text x="0" y={f(yCorte + b + fs * 1.4)} textAnchor="middle" {...textoProps} fill={c.fino}>
              Ø{cota(2 * R)}
            </text>
          )}

          {/* ---- vista de frente ---- */}
          <g transform={`translate(0 ${f(yFrente)})`}>
            <path d={g.trazos.map((tr) => camino(tr.pts as P[])).join("")} fill={c.pieza} fillRule="evenodd" stroke={c.linea} strokeWidth={1} vectorEffect="non-scaling-stroke" />
            <circle r={f(datos.primitivo / 2)} fill="none" stroke={c.eje} strokeWidth={0.8} strokeDasharray="10 3 2 3" vectorEffect="non-scaling-stroke" />
            <line x1={f(-ra - fs)} y1="0" x2={f(ra + fs)} y2="0" stroke={c.eje} strokeWidth={0.6} strokeDasharray="8 3 2 3" vectorEffect="non-scaling-stroke" />
            <line x1="0" y1={f(-ra - fs)} x2="0" y2={f(ra + fs)} stroke={c.eje} strokeWidth={0.6} strokeDasharray="8 3 2 3" vectorEffect="non-scaling-stroke" />
            {/* línea de corte A-A */}
            <text x={f(-ra - fs * 1.6)} y={f(fs * 0.35)} {...textoProps} fontWeight={700}>A</text>
            <text x={f(ra + fs * 0.9)} y={f(fs * 0.35)} {...textoProps} fontWeight={700}>A</text>
            {/* Ø exterior a la izquierda */}
            <line x1={f(-fs)} y1={f(-ra)} x2={f(-ra - fs * 3)} y2={f(-ra)} stroke={c.fino} strokeWidth={0.5} vectorEffect="non-scaling-stroke" />
            <line x1={f(-fs)} y1={f(ra)} x2={f(-ra - fs * 3)} y2={f(ra)} stroke={c.fino} strokeWidth={0.5} vectorEffect="non-scaling-stroke" />
            {flechaV(-ra - fs * 2.4, -ra, ra)}
            <text transform={`translate(${f(-ra - fs * 2.8)} 0) rotate(-90)`} textAnchor="middle" {...textoProps}>
              Ø{cota(datos.cabeza)}
            </text>
            {/* Ø primitivo y de pie, con línea de referencia */}
            <line x1={f((datos.primitivo / 2) * 0.707)} y1={f((datos.primitivo / 2) * 0.707)} x2={f(ra + fs * 1.2)} y2={f(ra + fs * 1.2)} stroke={c.fino} strokeWidth={0.5} vectorEffect="non-scaling-stroke" />
            <text x={f(ra + fs * 1.4)} y={f(ra + fs * 1.6)} {...textoProps}>
              Ø{cota(datos.primitivo)} <tspan fill={c.fino}>({t("primitivo")})</tspan>
            </text>
            <text x="0" y={f(ra + fs * 4.2)} textAnchor="middle" {...textoProps} fill={c.fino}>
              Ø{cota(datos.pie)} {t("pie")} · z = {z} · m = {cota(opciones.modulo)} · α = {opciones.presion}°
            </text>
          </g>
        </svg>
      </div>
      <p className="m-0 px-4 pb-3 text-[11.5px] leading-snug" style={{ color: c.fino }}>
        <T>La línea de trazo y punto es la circunferencia primitiva: su diámetro es módulo × dientes y de ahí se calcula todo el engrane. En el corte, lo rayado es material; los extremos sin rayar son dientes.</T>
      </p>
    </div>
  )
}
