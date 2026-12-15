"use client"

// Vista para medir un dibujo en las herramientas con pantalla propia (las que no
// usan Estudio2D): toques para medir entre dos puntos (se pega a los vértices),
// rejilla en mm que se ajusta al zoom, regla, arrastre y zoom.

import { useEffect, useMemo, useRef, useState } from "react"
import { T, useT } from "@/components/hetna/i18n/Idioma"
import { ReglaMm } from "@/components/hetna/estudio/ReglaMm"
import { enRejilla, pasoRejilla, textoMedida, verticeCercano } from "@/lib/hetna/medir-2d"
import { useDeshacerPanel } from "@/lib/hetna/deshacer-panel"
import { useTemaClaro, useTinta } from "@/lib/hetna/tema-estudio"
import { type Dibujo, medidas } from "@/lib/generador/vectores"

const f = (x: number) => String(Math.round(x * 100) / 100)
const boton = "whitespace-nowrap rounded-[7px] px-2.5 py-1 hover:bg-[#1C2431] hover:text-white"
const activo = "bg-[#1C2431] text-white ring-1 ring-[#C2560A]"

export function VistaMedir({ dibujo, className = "h-[60vh] min-h-[320px] max-h-[620px]" }: { dibujo: Dibujo; className?: string }) {
  const t = useT()
  const claro = useTemaClaro()
  const tinta = useTinta()
  const cajaRef = useRef<HTMLDivElement>(null)
  const [vista, setVista] = useState({ x: 0, y: 0, k: 1 })
  const vistaRef = useRef(vista)
  vistaRef.current = vista
  const [rejilla, setRejilla] = useState(true)
  const [regla, setRegla] = useState(true)
  const [medida, setMedida] = useState<[number, number][]>([])
  const [tam, setTam] = useState<[number, number]>([0, 0])
  const punteros = useRef(new Map<number, { x: number; y: number }>())
  const gesto = useRef<{ dist: number; k: number; cx: number; cy: number; vx: number; vy: number } | null>(null)
  const abajo = useRef<{ x: number; y: number } | null>(null)

  const svg = useMemo(() => {
    // la hoja (anidado) también se mide: es parte de lo que se ve
    const trazos = dibujo.trazos.filter((t) => t.pts.length)
    if (!trazos.length) return null
    const m = medidas({ ...dibujo, trazos })
    const mar = Math.max(m.ancho, m.alto) * 0.06 + 2
    const W = m.ancho + 2 * mar
    const H = m.alto + 2 * mar
    const X = (x: number) => x - m.x0 + mar
    const Y = (y: number) => H - mar - (y - m.y0)
    const d = dibujo.trazos.map((t) => t.pts.map(([x, y], j) => `${j ? "L" : "M"}${f(X(x))} ${f(Y(y))}`).join("") + (t.cerrado ? "Z" : "")).join("")
    const vertices: [number, number][] = []
    for (const t of trazos) for (const [x, y] of t.pts) vertices.push([X(x), Y(y)])
    return { W, H, mar, ancho: m.ancho, alto: m.alto, d, vertices }
  }, [dibujo])

  useEffect(() => setMedida([]), [svg])

  useEffect(() => {
    const el = cajaRef.current
    if (!el || typeof ResizeObserver === "undefined") return
    const ro = new ResizeObserver(() => setTam([el.clientWidth, el.clientHeight]))
    ro.observe(el)
    setTam([el.clientWidth, el.clientHeight])
    return () => ro.disconnect()
  }, [])

  const pxMm0 = svg && tam[0] > 48 && tam[1] > 48 ? Math.min((tam[0] - 48) / svg.W, (tam[1] - 48) / svg.H) : 0
  const pxMm = pxMm0 * vista.k
  const pasos = pxMm > 0 ? pasoRejilla(pxMm) : null

  const desdeCentro = (x: number, y: number) => {
    const c = cajaRef.current?.getBoundingClientRect()
    return c ? [x - c.left - c.width / 2, y - c.top - c.height / 2] : [0, 0]
  }
  const zoomEn = (k: number, px: number, py: number) => {
    const base = vistaRef.current
    const nk = Math.min(40, Math.max(0.3, k))
    const r = nk / base.k
    setVista({ k: nk, x: px - (px - base.x) * r, y: py - (py - base.y) * r })
  }
  useEffect(() => {
    const el = cajaRef.current
    if (!el) return
    const onRueda = (e: WheelEvent) => {
      e.preventDefault()
      const [px, py] = desdeCentro(e.clientX, e.clientY)
      zoomEn(vistaRef.current.k * Math.pow(1.0018, -e.deltaY), px, py)
    }
    el.addEventListener("wheel", onRueda, { passive: false })
    return () => el.removeEventListener("wheel", onRueda)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  useEffect(() => {
    const onTecla = (e: KeyboardEvent) => e.key === "Escape" && setMedida([])
    window.addEventListener("keydown", onTecla)
    return () => window.removeEventListener("keydown", onTecla)
  }, [])

  const empezarGesto = () => {
    const ps = [...punteros.current.values()]
    const v = vistaRef.current
    if (ps.length >= 2) {
      const [a, b] = ps
      const [cx, cy] = desdeCentro((a.x + b.x) / 2, (a.y + b.y) / 2)
      gesto.current = { dist: Math.hypot(a.x - b.x, a.y - b.y) || 1, k: v.k, cx, cy, vx: v.x, vy: v.y }
    } else if (ps.length === 1) gesto.current = { dist: 0, k: v.k, cx: ps[0].x, cy: ps[0].y, vx: v.x, vy: v.y }
    else gesto.current = null
  }

  const ponerPunto = (cx: number, cy: number) => {
    if (!svg || !pxMm0) return
    const [px, py] = desdeCentro(cx, cy)
    const v = vistaRef.current
    const p: [number, number] = [svg.W / 2 + (px - v.x) / (v.k * pxMm0), svg.H / 2 + (py - v.y) / (v.k * pxMm0)]
    const pegado = verticeCercano(svg.vertices, p[0], p[1], 12 / pxMm) || (rejilla && pasos ? enRejilla(p[0], p[1], pasos.fino, svg.mar, svg.H - svg.mar) : p)
    setMedida((m) => (m.length >= 2 ? [pegado] : [...m, pegado]))
  }
  const dato =
    medida.length === 2
      ? { d: Math.hypot(medida[1][0] - medida[0][0], medida[1][1] - medida[0][1]), dx: Math.abs(medida[1][0] - medida[0][0]), dy: Math.abs(medida[1][1] - medida[0][1]) }
      : null

  const reglaSvg = useMemo(() => (svg && regla ? <ReglaMm W={svg.W} H={svg.H} mar={svg.mar} ancho={svg.ancho} alto={svg.alto} claro={claro} /> : null), [svg, regla, claro])

  const u = pxMm ? 1 / pxMm : 1
  const [a, c] = medida
  return (
    <div className={`flex flex-col overflow-hidden rounded-[14px] border border-[#1F2937] bg-[#0D1015] ${className}`} data-sin-deshacer>
      <div className="flex items-center gap-1 overflow-x-auto border-b border-[#1F2937] bg-[#0F141C] px-2 py-1.5 text-[12.5px] text-[#8A97AB]">
        <button type="button" onClick={() => setRejilla((r) => !r)} aria-pressed={rejilla} className={`${boton} ${rejilla ? activo : ""}`}>
          <T>Rejilla</T>
        </button>
        <button type="button" onClick={() => setRegla((r) => !r)} aria-pressed={regla} className={boton}>
          <T>{regla ? "Ocultar regla" : "Regla mm"}</T>
        </button>
        <span className="mr-auto" />
        <button type="button" onClick={() => setVista({ x: 0, y: 0, k: 1 })} className={boton}><T>Ajustar</T></button>
        <button type="button" onClick={() => zoomEn(vista.k * 1.3, 0, 0)} className={boton}><T>Acercar</T></button>
        <button type="button" onClick={() => zoomEn(vista.k / 1.3, 0, 0)} className={boton}><T>Alejar</T></button>
      </div>
      <div
        ref={cajaRef}
        data-testid="vista-medir"
        className="hoja-estudio relative flex-1 cursor-crosshair touch-none select-none overflow-hidden"
        onPointerDown={(e) => {
          ;(e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId)
          punteros.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
          abajo.current = punteros.current.size === 1 ? { x: e.clientX, y: e.clientY } : null
          empezarGesto()
        }}
        onPointerMove={(e) => {
          if (!punteros.current.has(e.pointerId)) return
          punteros.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
          const g = gesto.current
          if (!g) return
          const ps = [...punteros.current.values()]
          if (ps.length >= 2 && g.dist) {
            const [p1, p2] = ps
            const [cx, cy] = desdeCentro((p1.x + p2.x) / 2, (p1.y + p2.y) / 2)
            const nk = Math.min(40, Math.max(0.3, (g.k * Math.hypot(p1.x - p2.x, p1.y - p2.y)) / g.dist))
            const r = nk / g.k
            setVista({ k: nk, x: cx - (g.cx - g.vx) * r, y: cy - (g.cy - g.vy) * r })
          } else if (ps.length === 1) setVista({ ...vistaRef.current, x: g.vx + ps[0].x - g.cx, y: g.vy + ps[0].y - g.cy })
        }}
        onPointerUp={(e) => {
          punteros.current.delete(e.pointerId)
          const d = abajo.current
          if (d && !punteros.current.size && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 6) ponerPunto(e.clientX, e.clientY)
          abajo.current = null
          empezarGesto()
        }}
        onPointerCancel={(e) => {
          punteros.current.delete(e.pointerId)
          abajo.current = null
          empezarGesto()
        }}
      >
        {svg && (
          <svg
            viewBox={`0 0 ${f(svg.W)} ${f(svg.H)}`}
            className="absolute inset-0 h-full w-full p-6"
            style={{ transform: `translate(${vista.x}px, ${vista.y}px) scale(${vista.k})`, transformOrigin: "center" }}
            role="img"
            aria-label={t("Vista para medir")}
          >
            {rejilla && pasos && (
              <g aria-hidden="true" data-testid="rejilla">
                <defs>
                  <pattern id="vm-rejilla-fina" patternUnits="userSpaceOnUse" x={f(svg.mar)} y={f(svg.H - svg.mar)} width={pasos.fino} height={pasos.fino}>
                    <path d={`M${pasos.fino} 0H0V${pasos.fino}`} fill="none" stroke={claro ? "#D9D4C8" : "#1A2230"} strokeWidth={u} />
                  </pattern>
                  <pattern id="vm-rejilla-gruesa" patternUnits="userSpaceOnUse" x={f(svg.mar)} y={f(svg.H - svg.mar)} width={pasos.grueso} height={pasos.grueso}>
                    <path d={`M${pasos.grueso} 0H0V${pasos.grueso}`} fill="none" stroke={claro ? "#BDB6A6" : "#2C3A4F"} strokeWidth={u * 1.4} />
                  </pattern>
                </defs>
                <rect width={f(svg.W)} height={f(svg.H)} fill="url(#vm-rejilla-fina)" />
                <rect width={f(svg.W)} height={f(svg.H)} fill="url(#vm-rejilla-gruesa)" />
              </g>
            )}
            {reglaSvg}
            <path d={svg.d} fill="none" stroke={tinta("#FF7A2E")} strokeWidth={1.3} vectorEffect="non-scaling-stroke" />
            {a && (
              <g data-testid="medida" pointerEvents="none">
                {c && <line x1={f(a[0])} y1={f(a[1])} x2={f(c[0])} y2={f(c[1])} stroke="#F28A3C" strokeWidth={f(2 * u)} strokeDasharray={`${f(6 * u)} ${f(4 * u)}`} />}
                {medida.map((p, i) => (
                  <circle key={i} cx={f(p[0])} cy={f(p[1])} r={f(4.5 * u)} fill="#F28A3C" stroke={claro ? "#fff" : "#0D1015"} strokeWidth={f(1.5 * u)} />
                ))}
                {c && dato && (
                  <text x={f((a[0] + c[0]) / 2)} y={f((a[1] + c[1]) / 2 - 8 * u)} fontSize={f(13 * u)} textAnchor="middle" fill="#F28A3C" stroke={claro ? "#fff" : "#0D1015"} strokeWidth={f(3 * u)} paintOrder="stroke" fontFamily="ui-monospace, monospace" fontWeight={700}>
                    {textoMedida(dato.d)}
                  </text>
                )}
              </g>
            )}
          </svg>
        )}
        <div className="pointer-events-none absolute left-2 top-2 flex flex-col gap-1 text-[12px]" aria-live="polite">
          <span className="rounded-[7px] bg-[#0F141C]/90 px-2 py-1 text-[#C9D2E0] ring-1 ring-[#1F2937]" data-testid="dato-medida">
            {dato ? (
              <>
                <b className="text-[#F28A3C]">{textoMedida(dato.d)}</b>
                <span className="text-[#8A97AB]"> · ↔ {textoMedida(dato.dx)} · ↕ {textoMedida(dato.dy)}</span>
              </>
            ) : (
              <T>{medida.length ? "Toca el segundo punto" : "Toca dos puntos del dibujo"}</T>
            )}
          </span>
          {rejilla && pasos && (
            <span className="self-start rounded-[7px] bg-[#0F141C]/90 px-2 py-1 text-[#8A97AB] ring-1 ring-[#1F2937]" data-testid="dato-rejilla">
              <T>Rejilla</T>: {pasos.fino} <T>mm</T> · {pasos.grueso} <T>mm</T>
            </span>
          )}
        </div>
      </div>
    </div>
  )
}

/** Deshacer / Rehacer para herramientas con pantalla propia: sigue los controles
 *  de toda la herramienta (sin la barra de navegación ni las pestañas). */
export function BarraDeshacer({ className = "" }: { className?: string }) {
  const t = useT()
  const marca = useRef<HTMLSpanElement>(null)
  const raiz = useRef<HTMLElement | null>(null)
  const [lista, setLista] = useState(false)
  useEffect(() => {
    raiz.current = marca.current?.closest("main") || null
    setLista(true)
  }, [])
  const h = useDeshacerPanel(raiz, lista)
  const b = "whitespace-nowrap rounded-[7px] px-2 py-1 text-[15px] leading-none text-[#8A97AB] hover:bg-[#1C2431] hover:text-white disabled:opacity-35 disabled:hover:bg-transparent"
  return (
    <span ref={marca} className={`flex items-center ${className}`} role="group" aria-label={t("Historial")} data-sin-deshacer>
      <button type="button" onClick={h.deshacer} disabled={!h.puedeDeshacer} aria-label={t("Deshacer")} title={t("Deshacer (Ctrl+Z)")} className={b}>
        ↶
      </button>
      <button type="button" onClick={h.rehacer} disabled={!h.puedeRehacer} aria-label={t("Rehacer")} title={t("Rehacer (Ctrl+Shift+Z)")} className={b}>
        ↷
      </button>
    </span>
  )
}
