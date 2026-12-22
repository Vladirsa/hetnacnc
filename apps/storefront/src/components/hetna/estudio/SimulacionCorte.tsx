"use client"

// Pestaña «Simulación» del 2D Studio: anima el trabajo en el orden en que lo
// haría un taller (marcado → grabado → huecos → contorno), con el tiempo por
// capa y los movimientos sin cortar. El motor está en lib/generador/simulacion.
// Se carga sólo al abrir la pestaña (next/dynamic desde Estudio2D).
import { T } from "@/components/hetna/i18n/Idioma"
import { useEffect, useMemo, useRef, useState } from "react"

import { Interruptor } from "@/components/hetna/estudio3d/Controles"
import type { EntradaPrecioEnVivo } from "@/components/hetna/cotizar/usePrecioEnVivo"
import { PrecioEstudio } from "@/components/hetna/estudio/PrecioEstudio"
import { pedidoPrecioDibujo } from "@/lib/generador/precioDibujo"
import { LENTES, MAT_CO2, TUBOS } from "@/lib/calculadora/laser-co2"
import { MAQUINA_INICIO, type Maquina, mmss, type Operacion, OPERACIONES, simular, type Trabajo, type Velocidades, velocidadesDe } from "@/lib/generador/simulacion"
import type { Dibujo } from "@/lib/generador/vectores"
import { useTemaClaro } from "@/lib/hetna/tema-estudio"

type P = [number, number]
const CLAVE = "hetna-simulacion-corte"
const RAPIDEZ = [1, 5, 20, 60] as const

const COLOR: Record<Operacion, { oscuro: string; claro: string; nombre: string; nota: string }> = {
  marcado: { oscuro: "#9BE3B8", claro: "#1E8E3E", nombre: "Marcado", nota: "Raya sin atravesar" },
  grabado: { oscuro: "#5FA8F5", claro: "#2F6FDB", nombre: "Grabado", nota: "Relleno línea por línea" },
  corte: { oscuro: "#FF7A5E", claro: "#D92D20", nombre: "Corte", nota: "Atraviesa el material" },
}

/** "MDF 6 mm", "Acrílico 3 mm"… → material y espesor de la Calculadora CNC */
function maquinaDesde(material?: string): Partial<Maquina> {
  if (!material) return {}
  const m = material.toLowerCase()
  const esp = Number(/(\d+(?:\.\d+)?)\s*mm/.exec(m)?.[1])
  const id = /acr[ií]lico/.test(m) ? "acrilico" : /triplay|contrachapad/.test(m) ? "triplay" : /mdf|fibrof/.test(m) ? "mdf" : /cart[oó]n/.test(m) ? "carton" : /papel/.test(m) ? "papel" : /piel|cuero/.test(m) ? "piel" : /madera/.test(m) ? "madera_blanda" : ""
  return { ...(id ? { material: id } : {}), ...(esp > 0 ? { espesor: esp } : {}) }
}

type Guardado = { maquina: Maquina; ajustes: Partial<Velocidades> }

function leer(): Guardado | null {
  try {
    const g = JSON.parse(localStorage.getItem(CLAVE) || "null")
    return g && g.maquina ? g : null
  } catch {
    return null
  }
}

/** Posición de la cabeza en el instante t */
function cabeza(j: Trabajo, t: number): P {
  const u = Math.min(1, Math.max(0, (t - j.t0) / (j.t1 - j.t0 || 1)))
  if (j.tipo === "viaje") return [j.de[0] + (j.a[0] - j.de[0]) * u, j.de[1] + (j.a[1] - j.de[1]) * u]
  if (j.tipo === "trazo") return puntoEn(j.pts, j.cum, u).p
  const n = j.lineas.length
  const i = Math.min(n - 1, Math.floor(u * n))
  const l = j.lineas[i]
  const f = u * n - i
  return [l.ida ? l.x0 + (l.x1 - l.x0) * f : l.x1 - (l.x1 - l.x0) * f, l.y]
}

function puntoEn(pts: P[], cum: number[], u: number) {
  const L = cum[cum.length - 1] * u
  let lo = 1
  let hi = cum.length - 1
  while (lo < hi) {
    const m = (lo + hi) >> 1
    if (cum[m] < L) lo = m + 1
    else hi = m
  }
  const i = Math.max(1, lo)
  const a = pts[i - 1]
  const b = pts[i] || a
  const s = cum[i] - cum[i - 1] || 1
  const k = (L - cum[i - 1]) / s
  return { i, p: [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k] as P }
}

export default function SimulacionCorte({
  dibujo,
  material,
  porOperacion,
  cambiarPorOperacion,
  bloqueado,
  precio,
}: {
  dibujo: Dibujo
  material?: string
  // el precio que ya muestra la herramienta (Estudio2D), para que no salgan dos cifras;
  // sin él se calcula del dibujo con el material elegido aquí
  precio?: EntradaPrecioEnVivo | null
  // descargas en el orden simulado con capas CORTE / GRABADO / MARCADO
  porOperacion: boolean
  cambiarPorOperacion: (v: boolean) => void
  // la herramienta pone sus propios nombres de capa: no se cambian
  bloqueado?: boolean
}) {
  const claro = useTemaClaro()
  const [maquina, setMaquina] = useState<Maquina>(() => ({ ...MAQUINA_INICIO, ...maquinaDesde(material) }))
  const [ajustes, setAjustes] = useState<Partial<Velocidades>>({})
  const [activas, setActivas] = useState<Record<Operacion, boolean>>({ marcado: true, grabado: true, corte: true })
  const [verViajes, setVerViajes] = useState(true)
  const [verKerf, setVerKerf] = useState(false)
  const [rapidez, setRapidez] = useState<(typeof RAPIDEZ)[number]>(20)
  const [corriendo, setCorriendo] = useState(false)
  const [t, setT] = useState(0)
  const tRef = useRef(0)

  // lo guardado de la última vez (máquina y velocidades corregidas)
  const cargado = useRef(false)
  useEffect(() => {
    const g = leer()
    if (g) {
      // el material del diseño manda sobre el guardado
      setMaquina({ ...MAQUINA_INICIO, ...g.maquina, ...maquinaDesde(material) })
      setAjustes(g.ajustes || {})
    }
    cargado.current = true
  }, [material])
  useEffect(() => {
    if (!cargado.current) return
    try {
      localStorage.setItem(CLAVE, JSON.stringify({ maquina, ajustes }))
    } catch {}
  }, [maquina, ajustes])

  const referencia = useMemo(() => velocidadesDe(maquina), [maquina])
  const vel = useMemo<Velocidades>(() => ({ ...referencia, ...ajustes }), [referencia, ajustes])
  const mat = MAT_CO2[maquina.material] || MAT_CO2.mdf
  const sim = useMemo(() => simular(dibujo, vel, new Set(OPERACIONES.filter((o) => activas[o]))), [dibujo, vel, activas])
  const total = sim.total
  // Costo del corte con las tarifas del Cotizador. En metal no: esta simulación es de láser CO2.
  const metal = /l[aá]mina|acero|alumin|metal|lat[oó]n|cobre/i.test(material || "")
  const delDibujo = useMemo(
    () => (precio || metal || mat.prohibido ? null : pedidoPrecioDibujo(dibujo, maquina.material, maquina.espesor)),
    [precio, metal, mat.prohibido, dibujo, maquina.material, maquina.espesor],
  )
  const entradaCosto = precio || delDibujo?.pedido || null

  // al cambiar el trabajo, vuelve al inicio
  useEffect(() => {
    setT(0)
    tRef.current = 0
    setCorriendo(false)
  }, [sim])

  // ---- animación (requestAnimationFrame; el estado de React sólo ~10 veces por segundo)
  const lienzo = useRef<HTMLCanvasElement>(null)
  const dibujar = useRef<(t: number) => void>(() => {})
  useEffect(() => {
    if (!corriendo) return
    let ultimo = performance.now()
    let ultimoEstado = 0
    let id = 0
    const paso = (ahora: number) => {
      const dt = (ahora - ultimo) / 1000
      ultimo = ahora
      tRef.current = Math.min(total, tRef.current + dt * rapidez)
      dibujar.current(tRef.current)
      if (ahora - ultimoEstado > 100 || tRef.current >= total) {
        ultimoEstado = ahora
        setT(tRef.current)
      }
      if (tRef.current >= total) return setCorriendo(false)
      id = requestAnimationFrame(paso)
    }
    id = requestAnimationFrame(paso)
    return () => cancelAnimationFrame(id)
  }, [corriendo, rapidez, total])

  // dibujo del lienzo
  dibujar.current = (tt: number) => {
    const cv = lienzo.current
    const b = sim.caja
    if (!cv || !b) return
    const r = cv.getBoundingClientRect()
    const dpr = Math.min(2, window.devicePixelRatio || 1)
    const W = Math.max(1, Math.round(r.width * dpr))
    const H = Math.max(1, Math.round(r.height * dpr))
    if (cv.width !== W || cv.height !== H) {
      cv.width = W
      cv.height = H
    }
    const ctx = cv.getContext("2d")
    if (!ctx) return
    const mar = 24 * dpr
    const bw = b.x1 - b.x0 || 1
    const bh = b.y1 - b.y0 || 1
    const k = Math.min((W - 2 * mar) / bw, (H - 2 * mar) / bh)
    const ox = (W - bw * k) / 2
    const oy = (H - bh * k) / 2
    const X = (x: number) => ox + (x - b.x0) * k
    const Y = (y: number) => H - oy - (y - b.y0) * k
    ctx.clearRect(0, 0, W, H)
    ctx.lineJoin = "round"
    ctx.lineCap = "round"
    const col = (o: Operacion) => (claro ? COLOR[o].claro : COLOR[o].oscuro)
    const linea = (pts: P[], hasta = pts.length) => {
      ctx.beginPath()
      for (let i = 0; i < hasta; i++) (i ? ctx.lineTo : ctx.moveTo).call(ctx, X(pts[i][0]), Y(pts[i][1]))
    }
    const anchoCorte = verKerf ? Math.max(1, vel.kerf * k) : 1.6 * dpr
    let actual: Trabajo | null = null
    for (const j of sim.trabajos) {
      const hecho = j.t1 <= tt
      const parcial = !hecho && j.t0 < tt
      if (parcial) actual = j
      if (j.tipo === "viaje") {
        if (!verViajes || !(hecho || parcial)) continue
        const p = hecho ? j.a : cabeza(j, tt)
        ctx.setLineDash([4 * dpr, 4 * dpr])
        ctx.strokeStyle = claro ? "#B9B7B0" : "#4A5568"
        ctx.lineWidth = 1 * dpr
        ctx.beginPath()
        ctx.moveTo(X(j.de[0]), Y(j.de[1]))
        ctx.lineTo(X(p[0]), Y(p[1]))
        ctx.stroke()
        ctx.setLineDash([])
        continue
      }
      if (j.tipo === "trazo") {
        // lo que falta, tenue
        ctx.globalAlpha = 0.22
        ctx.strokeStyle = col(j.op)
        ctx.lineWidth = 1 * dpr
        linea(j.pts)
        ctx.stroke()
        ctx.globalAlpha = 1
        if (!(hecho || parcial)) continue
        ctx.lineWidth = j.op === "corte" ? anchoCorte : 1.2 * dpr
        ctx.strokeStyle = col(j.op)
        if (hecho) linea(j.pts)
        else {
          const { i, p } = puntoEn(j.pts, j.cum, (tt - j.t0) / (j.t1 - j.t0 || 1))
          linea(j.pts, i)
          ctx.lineTo(X(p[0]), Y(p[1]))
        }
        ctx.stroke()
        continue
      }
      // grabado: líneas hechas (si son muchas, una de cada «salto», más gruesa)
      const n = j.lineas.length
      const hechas = hecho ? n : parcial ? Math.floor(((tt - j.t0) / (j.t1 - j.t0 || 1)) * n) : 0
      const salto = Math.max(1, Math.ceil(n / 500))
      ctx.strokeStyle = col("grabado")
      ctx.lineCap = "butt"
      for (let i = 0; i < n; i += salto) {
        const l = j.lineas[i]
        ctx.globalAlpha = i < hechas ? 0.9 : 0.12
        ctx.lineWidth = Math.max(1, vel.paso * salto * k)
        ctx.beginPath()
        for (const [a, c] of l.segs) {
          ctx.moveTo(X(a), Y(l.y))
          ctx.lineTo(X(c), Y(l.y))
        }
        ctx.stroke()
      }
      ctx.globalAlpha = 1
      ctx.lineCap = "round"
    }
    // cabeza del láser
    if (tt > 0 && tt < total && actual) {
      const p = cabeza(actual, tt)
      const encendido = actual.tipo !== "viaje"
      ctx.fillStyle = encendido ? "#F07A1A" : claro ? "#6B6B63" : "#C9D2E0"
      if (encendido) {
        ctx.globalAlpha = 0.25
        ctx.beginPath()
        ctx.arc(X(p[0]), Y(p[1]), 9 * dpr, 0, Math.PI * 2)
        ctx.fill()
        ctx.globalAlpha = 1
      }
      ctx.beginPath()
      ctx.arc(X(p[0]), Y(p[1]), 4 * dpr, 0, Math.PI * 2)
      ctx.fill()
    }
  }

  // redibuja cuando cambia algo que no es la animación (y al cambiar de tamaño)
  useEffect(() => {
    dibujar.current(tRef.current)
  })
  useEffect(() => {
    const cv = lienzo.current
    if (!cv || typeof ResizeObserver === "undefined") return
    const ro = new ResizeObserver(() => dibujar.current(tRef.current))
    ro.observe(cv)
    return () => ro.disconnect()
  }, [])

  const irA = (x: number) => {
    tRef.current = Math.min(total, Math.max(0, x))
    setT(tRef.current)
    dibujar.current(tRef.current)
  }

  // resumen del orden: grupos seguidos de la misma operación (y profundidad en el corte)
  const orden = useMemo(() => {
    const g: { nombre: string; op: Operacion; cuantos: number; t0: number; t1: number }[] = []
    const maxProf = Math.max(0, ...sim.trabajos.map((j) => (j.tipo === "trazo" && j.op === "corte" ? j.prof : 0)))
    for (const j of sim.trabajos) {
      if (j.tipo === "viaje") continue
      const nombre =
        j.tipo === "raster"
          ? `Grabado · ${j.lineas.length} líneas`
          : j.op === "marcado"
            ? "Marcado"
            : maxProf === 0
              ? "Corte"
              : j.prof === 0
                ? "Contorno exterior"
                : j.prof === maxProf && maxProf > 1
                  ? "Detalles más adentro"
                  : "Huecos interiores"
      const u = g[g.length - 1]
      if (u && u.nombre === nombre) {
        u.cuantos++
        u.t1 = j.t1
      } else g.push({ nombre, op: j.op, cuantos: 1, t0: j.t0, t1: j.t1 })
    }
    return g
  }, [sim])
  const hayHuecos = sim.trabajos.some((j) => j.tipo === "trazo" && j.op === "corte" && j.prof > 0)
  const actual = sim.trabajos.find((j) => j.t0 <= t && t < j.t1)
  const estado =
    t <= 0
      ? "Listo. Presiona Simular para ver el orden del trabajo."
      : t >= total
        ? "Trabajo terminado."
        : !actual || actual.tipo === "viaje"
          ? "Moviendo la cabeza sin cortar…"
          : actual.tipo === "raster"
            ? "Grabando línea por línea…"
            : `${actual.op === "corte" ? (actual.prof > 0 ? "Cortando hueco interior" : "Cortando contorno") : "Marcando"} (paso ${actual.n} de ${sim.encendidos + (sim.cuantos.grabado ? 1 : 0)})…`

  const campo = (k: keyof Velocidades, etiqueta: string, unidad: string, paso = 1) => (
    <label key={k} className="flex items-center justify-between gap-2 text-[12.5px] text-[#C9D2E0]">
      <span><T>{etiqueta}</T></span>
      <span className="flex items-center gap-1">
        <input
          type="number"
          inputMode="decimal"
          min={0}
          step={paso}
          value={vel[k]}
          onChange={(e) => {
            const v = Number(e.target.value)
            setAjustes((a) => ({ ...a, [k]: Number.isFinite(v) && v >= 0 ? v : a[k] }))
          }}
          className={`w-[78px] rounded-[7px] border bg-[#0D1015] px-2 py-1 text-right text-[12.5px] text-white ${ajustes[k] !== undefined ? "border-[#C2560A]" : "border-[#2B3648]"}`}
        />
        <span className="w-9 text-[11px] text-[#8A97AB]">{unidad}</span>
      </span>
    </label>
  )
  const selector = (etiqueta: string, valor: string, opciones: [string, string][], cambiar: (v: string) => void) => (
    <label className="flex flex-col gap-1 text-[12px] text-[#8A97AB]">
      <T>{etiqueta}</T>
      <select value={valor} onChange={(e) => cambiar(e.target.value)} className="rounded-[8px] border border-[#2B3648] bg-[#0D1015] px-2 py-1.5 text-[13px] text-white">
        {opciones.map(([v, t]) => (
          <option key={v} value={v}>
            <T>{t}</T>
          </option>
        ))}
      </select>
    </label>
  )

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-[#1F2937] px-3 py-1.5 text-[12.5px] text-[#8A97AB]">
        <label className="flex cursor-pointer items-center gap-1.5">
          <input type="checkbox" checked={verViajes} onChange={(e) => setVerViajes(e.target.checked)} className="accent-[#F07A1A]" />
          <T>Movimientos sin cortar</T>
        </label>
        <label className="flex cursor-pointer items-center gap-1.5">
          <input type="checkbox" checked={verKerf} onChange={(e) => setVerKerf(e.target.checked)} className="accent-[#F07A1A]" />
          <T>{`Ancho real del corte (${vel.kerf.toFixed(2)} mm)`}</T>
        </label>
      </div>

      <div className="hoja-estudio relative min-h-[300px] flex-1 lg:min-h-[380px]">
        <canvas ref={lienzo} className="absolute inset-0 h-full w-full" aria-label="Simulación del corte" role="img" />
      </div>

      <div className="flex flex-wrap items-center gap-2 border-t border-[#1F2937] bg-[#0F141C] px-3 py-2">
        <button
          type="button"
          onClick={() => {
            if (tRef.current >= total) irA(0)
            setCorriendo((c) => !c)
          }}
          disabled={!total}
          className="min-w-[104px] rounded-[8px] bg-[#C2560A] px-3 py-1.5 text-[13px] font-bold text-white hover:bg-[#A84A08] disabled:opacity-40"
        >
          <T>{corriendo ? "❚❚ Pausa" : t > 0 && t < total ? "▶ Seguir" : "▶ Simular"}</T>
        </button>
        <button type="button" onClick={() => { setCorriendo(false); irA(0) }} title="Volver al inicio" aria-label="Volver al inicio" className="rounded-[8px] px-2.5 py-1.5 text-[13px] font-bold text-[#C9D2E0] hover:bg-[#1C2431]">
          ⟲
        </button>
        <div className="flex rounded-[8px] bg-[#0D1015] p-0.5" role="group" aria-label="Rapidez">
          {RAPIDEZ.map((r) => (
            <button key={r} type="button" aria-pressed={rapidez === r} onClick={() => setRapidez(r)} className={`rounded-[6px] px-2 py-1 text-[12px] font-bold ${rapidez === r ? "bg-[#1C2431] text-white" : "text-[#8A97AB] hover:text-white"}`}>
              {r}×
            </button>
          ))}
        </div>
        <input type="range" min={0} max={1000} value={total ? Math.round((t / total) * 1000) : 0} onChange={(e) => irA((Number(e.target.value) / 1000) * total)} aria-label="Avance de la simulación" className="min-w-[120px] flex-1 accent-[#F07A1A]" />
        <span className="min-w-[96px] text-right text-[12.5px] font-bold tabular-nums text-white">
          {mmss(t)} / {mmss(total)}
        </span>
      </div>
      <p className="m-0 border-b border-[#1F2937] bg-[#0F141C] px-3 pb-2 text-[12.5px] text-[#8A97AB]" aria-live="polite">
        <T>{estado}</T>
      </p>

      <div className="grid gap-3 p-3 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2 min-[1400px]:grid-cols-3">
        {/* Capas */}
        <section className="flex flex-col gap-2">
          <h3 className="m-0 text-[11.5px] font-bold uppercase tracking-wide text-[#8A97AB]"><T>Capas por operación</T></h3>
          {OPERACIONES.map((o) => {
            const hay = o === "grabado" ? sim.cuantos.grabado > 0 || dibujo.trazos.some((x) => (x.capa || "").toLowerCase() === "grabado" && x.cerrado) : sim.cuantos[o] > 0
            const inicio = sim.trabajos.find((j) => j.tipo !== "viaje" && j.op === o)
            const fin = [...sim.trabajos].reverse().find((j) => j.tipo !== "viaje" && j.op === o)
            const avance = inicio && fin ? Math.min(1, Math.max(0, (t - inicio.t0) / (fin.t1 - inicio.t0 || 1))) : 0
            return (
              <div key={o} className={`grid grid-cols-[14px_1fr_auto] items-center gap-x-2 gap-y-1 rounded-[10px] border border-[#1F2937] bg-[#0F151E] px-3 py-2 ${hay && activas[o] ? "" : "opacity-50"}`}>
                <span className="h-3.5 w-3.5 rounded-[4px]" style={{ background: claro ? COLOR[o].claro : COLOR[o].oscuro }} />
                <b className="text-[13px] text-white"><T>{COLOR[o].nombre}</T></b>
                <button type="button" disabled={!hay} onClick={() => setActivas((a) => ({ ...a, [o]: !a[o] }))} aria-pressed={activas[o]} className="rounded-[7px] border border-[#2B3648] px-2 py-0.5 text-[11.5px] font-semibold text-[#C9D2E0] hover:text-white disabled:opacity-50">
                  <T>{!hay ? "Sin trazos" : activas[o] ? "Incluida" : "Apagada"}</T>
                </button>
                <span className="col-span-2 col-start-2 flex justify-between text-[12px] text-[#8A97AB]">
                  <T>{COLOR[o].nota}</T>
                  <b className="tabular-nums text-white">{hay && activas[o] ? mmss(sim.porCapa[o]) : "—"}</b>
                </span>
                <span className="col-span-3 h-1 overflow-hidden rounded-full bg-[#1C2431]">
                  <span className="block h-full" style={{ width: `${avance * 100}%`, background: claro ? COLOR[o].claro : COLOR[o].oscuro }} />
                </span>
              </div>
            )
          })}
        </section>

        {/* Máquina y velocidades */}
        <section className="flex flex-col gap-2">
          <h3 className="m-0 text-[11.5px] font-bold uppercase tracking-wide text-[#8A97AB]"><T>Máquina y material</T></h3>
          <div className="grid grid-cols-2 gap-2">
            {selector("Tubo", maquina.tubo, Object.entries(TUBOS).map(([v, x]) => [v, x.nombre]), (v) => setMaquina((m) => ({ ...m, tubo: v })))}
            {selector("Lente", maquina.lente, Object.entries(LENTES).map(([v, x]) => [v, x.nombre]), (v) => setMaquina((m) => ({ ...m, lente: v })))}
            {selector("Material", maquina.material, Object.entries(MAT_CO2).map(([v, x]) => [v, x.nombre]), (v) => setMaquina((m) => ({ ...m, material: v })))}
            <label className="flex flex-col gap-1 text-[12px] text-[#8A97AB]">
              <T>Espesor (mm)</T>
              <input type="number" min={0.1} step={0.5} value={maquina.espesor} onChange={(e) => setMaquina((m) => ({ ...m, espesor: Math.max(0.1, Number(e.target.value) || m.espesor) }))} className="rounded-[8px] border border-[#2B3648] bg-[#0D1015] px-2 py-1.5 text-[13px] text-white" />
            </label>
          </div>
          {selector("Resolución del grabado", String(maquina.dpi), [["200", "200 DPI"], ["300", "300 DPI"], ["400", "400 DPI"], ["500", "500 DPI"]], (v) => setMaquina((m) => ({ ...m, dpi: Number(v) })))}
          <details className="rounded-[10px] border border-[#1F2937] bg-[#0F151E] px-3 py-2">
            <summary className="cursor-pointer text-[12.5px] font-semibold text-[#C9D2E0]"><T>Velocidades de tu máquina</T></summary>
            <div className="mt-2 flex flex-col gap-1.5">
              {campo("corte", "Corte", "mm/s", 0.5)}
              {campo("grabado", "Grabado", "mm/s", 10)}
              {campo("marcado", "Marcado", "mm/s", 10)}
              {campo("viaje", "Sin cortar", "mm/s", 10)}
              {campo("perforar", "Por encendido", "s", 0.1)}
              {campo("kerf", "Ancho del corte", "mm", 0.01)}
              {Object.keys(ajustes).length > 0 && (
                <button type="button" onClick={() => setAjustes({})} className="self-start text-[12px] font-semibold text-[#F28A3C] hover:underline">
                  <T>Volver a los valores de referencia</T>
                </button>
              )}
              <p className="m-0 text-[11.5px] leading-snug text-[#8A97AB]"><T>Los de referencia salen de la Calculadora CNC. Pon los de tu máquina: se guardan en este navegador.</T></p>
            </div>
          </details>
          {mat.prohibido && <p className="m-0 rounded-[10px] bg-[#3A1C1C] p-2.5 text-[12.5px] text-[#F6B8AE]"><T>{mat.prohibido}</T></p>}
          {!mat.prohibido && mat.aviso && <p className="m-0 rounded-[10px] bg-[#C2560A]/10 p-2.5 text-[12px] text-[#F2D29B]"><T>{mat.aviso}</T></p>}
        </section>

        {/* Tiempo y orden */}
        <section className="flex flex-col gap-2">
          <h3 className="m-0 text-[11.5px] font-bold uppercase tracking-wide text-[#8A97AB]"><T>Tiempo de máquina</T></h3>
          <div>
            <div className="text-[26px] font-extrabold tabular-nums text-white">{mmss(total)} <span className="text-[14px] font-semibold text-[#8A97AB]"><T>min</T></span></div>
            <div className="text-[12px] text-[#8A97AB]"><T>Estimado con las velocidades de máquina y material; no incluye acomodar el material.</T></div>
          </div>
          <dl className="m-0 grid grid-cols-[1fr_auto] gap-x-3 gap-y-1 text-[12.5px]">
            <dt className="text-[#8A97AB]"><T>Largo de corte</T></dt>
            <dd className="m-0 text-right font-bold text-white">{sim.largoCorte >= 1000 ? `${(sim.largoCorte / 1000).toFixed(2)} m` : `${Math.round(sim.largoCorte)} mm`}</dd>
            <dt className="text-[#8A97AB]"><T>Encendidos</T></dt>
            <dd className="m-0 text-right font-bold text-white">{sim.encendidos}</dd>
            <dt className="text-[#8A97AB]"><T>Sin cortar</T></dt>
            <dd className="m-0 text-right font-bold text-white">{sim.viaje >= 1000 ? `${(sim.viaje / 1000).toFixed(2)} m` : `${Math.round(sim.viaje)} mm`}</dd>
            {sim.areaGrabada > 0 && (
              <>
                <dt className="text-[#8A97AB]"><T>Área grabada</T></dt>
                <dd className="m-0 text-right font-bold text-white">{(sim.areaGrabada / 100).toFixed(1)} cm²</dd>
              </>
            )}
          </dl>
          {entradaCosto && (
            <div data-testid="costo-simulacion">
              <PrecioEstudio entrada={entradaCosto} />
              {delDibujo?.grabado && <p className="m-0 text-[11.5px] text-[#8A97AB]"><T>No incluye el grabado ni el marcado: los talleres lo cotizan aparte.</T></p>}
            </div>
          )}
          <ol className="m-0 flex list-none flex-col gap-1 p-0">
            {orden.map((g, i) => {
              const activo = g.t0 <= t && t < g.t1
              const hecho = t >= g.t1
              return (
                <li key={i} className={`flex items-center gap-2 rounded-[8px] px-2 py-1 text-[12.5px] ${activo ? "bg-[#C2560A]/15 text-white" : hecho ? "text-[#5B6880]" : "text-[#C9D2E0]"}`}>
                  <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full text-[11px] font-extrabold text-white" style={{ background: claro ? COLOR[g.op].claro : COLOR[g.op].oscuro }}>
                    {i + 1}
                  </span>
                  <span className="min-w-0 flex-1"><T>{g.nombre}</T>{g.cuantos > 1 && g.op !== "grabado" ? ` · ${g.cuantos}` : ""}</span>
                  <span className="tabular-nums text-[#8A97AB]">{mmss(g.t1 - g.t0)}</span>
                </li>
              )
            })}
          </ol>
          {hayHuecos && <p className="m-0 rounded-[10px] bg-[#12301F] p-2 text-[12px] text-[#9BE3B8]"><T>✓ Los huecos se cortan antes que el contorno: la pieza no se mueve.</T></p>}
          {(sim.cuantos.marcado > 0 || sim.cuantos.grabado > 0) && sim.cuantos.corte > 0 && <p className="m-0 rounded-[10px] bg-[#12301F] p-2 text-[12px] text-[#9BE3B8]"><T>✓ El marcado y el grabado van antes de cualquier corte.</T></p>}
          {sim.cuantos.corte > 0 && !(vel.corte > 0) && <p className="m-0 rounded-[10px] bg-[#3A1C1C] p-2 text-[12px] text-[#F6B8AE]"><T>Este material no se corta con láser CO₂: el tiempo de corte no cuenta.</T></p>}
          <div className="mt-1 rounded-[10px] border border-[#1F2937] bg-[#0F151E] px-3 py-2">
            {bloqueado ? (
              <p className="m-0 text-[12px] text-[#8A97AB]"><T>Esta herramienta usa sus propios nombres de capa en el archivo.</T></p>
            ) : (
              <>
                <Interruptor etiqueta="Descargar en este orden, por capas" activo={porOperacion} cambiar={cambiarPorOperacion} />
                <p className="m-0 mt-1 text-[11.5px] leading-snug text-[#8A97AB]"><T>Capas CORTE (rojo), GRABADO (azul) y MARCADO (verde) en el DXF y el SVG, listas para LightBurn o RDWorks.</T></p>
              </>
            )}
          </div>
        </section>
      </div>
    </div>
  )
}
