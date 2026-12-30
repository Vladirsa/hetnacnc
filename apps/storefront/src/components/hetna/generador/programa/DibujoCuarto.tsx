"use client"

// Un cuarto armado, dibujado en perspectiva con líneas (SVG): para enseñar varias propuestas a la vez
// sin abrir un visor 3D por cada una. Sale de la misma escena que el programa, así que lo que se ve
// es lo que se arma. Se mira desde el frente, un poco a la derecha y desde arriba.
import { useMemo } from "react"

import { type Cuarto, ESCENA_INICIO, type ItemEscena, armarEscena, esAparato, esHueco, modeloDe } from "@/lib/generador/escenaMuebles"

type V3 = [number, number, number]
type Caja = { lo: V3; hi: V3; color: string; frente?: "y" | "x"; dibujo?: string; cajones?: number; repisas?: number }
const GIRO = (30 * Math.PI) / 180, ALTURA = (22 * Math.PI) / 180
const [CG, SG, CA, SA] = [Math.cos(GIRO), Math.sin(GIRO), Math.cos(ALTURA), Math.sin(ALTURA)]
const plano = ([x, y, z]: V3): [number, number] => [x * CG + y * SG, -z * CA - (-x * SG + y * CG) * SA]
const puntos = (ps: V3[]) => ps.map((p) => plano(p).map((n) => Math.round(n)).join(",")).join(" ")
const COCCION = "#4A4D52", CUBIERTA = "#8A5A32"

/** De atrás para adelante: primero lo que otro tapa. */
function deAtras(cajas: Caja[]): Caja[] {
  const e = 1
  const tapa = (a: Caja, b: Caja) => a.lo[1] >= b.hi[1] - e || a.hi[0] <= b.lo[0] + e || a.hi[2] <= b.lo[2] + e // a va detrás de b
  const faltan = [...cajas], r: Caja[] = []
  while (faltan.length) {
    const i = faltan.findIndex((c) => faltan.every((o) => o === c || tapa(c, o) || !tapa(o, c)))
    r.push(...faltan.splice(Math.max(0, i), 1))
  }
  return r
}

export function DibujoCuarto({ items, cuarto, color, titulo }: { items: ItemEscena[]; cuarto: Cuarto; color: string; titulo: string }) {
  const d = useMemo(() => {
    const e = armarEscena(items, { ...ESCENA_INICIO, cuarto })
    const caja = (huella: [number, number][], z0: number, z1: number, c: string): Caja => {
      const xs = huella.map((p) => p[0]), ys = huella.map((p) => p[1])
      return { lo: [Math.min(...xs), Math.min(...ys), z0], hi: [Math.max(...xs), Math.max(...ys), z1], color: c }
    }
    const cajas: Caja[] = []
    for (const it of items) {
      const l = e.lugar[it.id]
      if (!l || (esHueco(it.modelo) && !esAparato(it.modelo))) continue
      const c = caja(l.huella, l.z0, l.z1, esAparato(it.modelo) ? COCCION : color), [a, b] = l.frente
      const rec = modeloDe(it.modelo)?.receta
      // sólo se dibuja el frente que se alcanza a ver
      if (Math.abs(a[1] - b[1]) < 1 && a[1] < c.lo[1] + 1) c.frente = "y"
      else if (Math.abs(a[0] - b[0]) < 1 && a[0] > c.hi[0] - 1) c.frente = "x"
      c.dibujo = esAparato(it.modelo) ? it.modelo : (it.frente || rec?.frente) ?? "nada"
      c.cajones = rec?.cajones || 3
      c.repisas = rec?.repisas ?? 0
      cajas.push(c)
    }
    for (const c of e.cubiertas) cajas.push(caja(c.huella, c.z0, c.z1, CUBIERTA))
    const W = e.W, A = cuarto.ancho, H = cuarto.alto
    const muros: V3[][] = [[[0, W, 0], [A, W, 0], [A, W, H], [0, W, H]]]
    if (cuarto.forma !== "recta") muros.push([[0, W - cuarto.izq, 0], [0, W, 0], [0, W, H], [0, W - cuarto.izq, H]])
    const todos = [...muros.flat(), ...cajas.flatMap((c): V3[] => [[c.lo[0], c.lo[1], c.lo[2]], [c.hi[0], c.lo[1], c.lo[2]], [c.hi[0], c.lo[1], c.hi[2]], [c.lo[0], c.hi[1], c.hi[2]]])].map(plano)
    const xs = todos.map((p) => p[0]), ys = todos.map((p) => p[1])
    const m = 60, x0 = Math.min(...xs) - m, y0 = Math.min(...ys) - m
    return { cajas: deAtras(cajas), muros, vista: [x0, y0, Math.max(...xs) + m - x0, Math.max(...ys) + m - y0].map(Math.round).join(" ") }
  }, [items, cuarto, color])

  return (
    <svg viewBox={d.vista} className="block h-full w-full" role="img" aria-label={titulo} preserveAspectRatio="xMidYMid meet">
      {d.muros.map((q, i) => <polygon key={i} points={puntos(q)} fill={i ? "#CFC9BE" : "#DDD8CE"} />)}
      {d.cajas.map((c, i) => <CajaDibujo key={i} c={c} />)}
    </svg>
  )
}

function CajaDibujo({ c }: { c: Caja }) {
  const [x0, y0, z0] = c.lo, [x1, y1, z1] = c.hi
  const linea = { stroke: "#1B1B18", strokeOpacity: 0.55, strokeWidth: 9, strokeLinejoin: "round" as const }
  // un punto del frente: u de 0 a 1 a lo largo, v de 0 a 1 hacia arriba
  const f = (u: number, v: number): V3 => (c.frente === "x" ? [x1, y0 + (y1 - y0) * u, z0 + (z1 - z0) * v] : [x0 + (x1 - x0) * u, y0, z0 + (z1 - z0) * v])
  const raya = (a: [number, number], b: [number, number], k: string, w = 9) => {
    const [p, q] = [plano(f(...a)), plano(f(...b))]
    return <line key={k} x1={p[0]} y1={p[1]} x2={q[0]} y2={q[1]} {...linea} strokeWidth={w} />
  }
  const detalle: React.ReactNode[] = []
  const jala = 90 / Math.max(300, z1 - z0) // media jaladera, según el alto
  if (c.frente && c.dibujo) {
    const n = c.cajones || 3, alto = z1 - z0 > 1000 ? 0.45 : 0.6
    if (c.dibujo === "puertas") detalle.push(raya([0.5, 0], [0.5, 1], "m"), raya([0.45, alto - jala], [0.45, alto + jala], "j1", 18), raya([0.55, alto - jala], [0.55, alto + jala], "j2", 18))
    else if (c.dibujo === "puerta" || c.dibujo === "esquinero") detalle.push(raya([0.88, alto - jala], [0.88, alto + jala], "j", 18))
    else if (c.dibujo === "cajones") for (let i = 0; i < n; i++) detalle.push(...(i ? [raya([0, i / n], [1, i / n], `c${i}`)] : []), raya([0.38, (i + 0.55) / n], [0.62, (i + 0.55) / n], `t${i}`, 18))
    else if (c.dibujo === "cajon-puertas") detalle.push(raya([0, 0.78], [1, 0.78], "c"), raya([0.5, 0], [0.5, 0.78], "m"))
    else if (c.dibujo === "nada") {
      detalle.push(<polygon key="h" points={puntos([f(0.03, 0.03), f(0.97, 0.03), f(0.97, 0.97), f(0.03, 0.97)])} fill="#000" fillOpacity={0.42} />)
      const r = c.repisas || 0
      for (let i = 1; i <= r; i++) detalle.push(raya([0.03, i / (r + 1)], [0.97, i / (r + 1)], `r${i}`, 22))
    } else if (c.dibujo === "estufa") detalle.push(raya([0, 0.86], [1, 0.86], "p"), raya([0.15, 0.74], [0.85, 0.74], "h", 22))
  }
  const cara = (ps: V3[], sombra: number, k: string) => (
    <g key={k}>
      <polygon points={puntos(ps)} fill={c.color} {...linea} />
      {sombra > 0 && <polygon points={puntos(ps)} fill="#000" fillOpacity={sombra} />}
    </g>
  )
  // la campana de pared: el faldón abajo y la chimenea arriba
  if (c.dibujo === "campana") {
    const zf = z0 + 140, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, xz = c.frente === "x"
    const faldon: Caja = { lo: c.lo, hi: [x1, y1, zf], color: c.color }
    const tubo: Caja = { lo: xz ? [x0, cy - 130, zf] : [cx - 130, cy, zf], hi: xz ? [cx, cy + 130, z1] : [cx + 130, y1, z1], color: c.color }
    return <><CajaDibujo c={faldon} /><CajaDibujo c={tubo} /></>
  }
  return (
    <g>
      {cara([[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], 0, "a")}
      {cara([[x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1]], c.frente === "x" ? 0.08 : 0.22, "l")}
      {cara([[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]], c.frente === "x" ? 0.22 : 0.06, "f")}
      {detalle}
    </g>
  )
}
