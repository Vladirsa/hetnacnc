// Simulación del corte con capas (2D Studio).
//
// Toma el dibujo que se va a exportar, separa cada trazo por operación
// (marcado, grabado, corte) y arma el orden en que lo haría un taller:
//
//   1. marcado   — líneas que rayan sin atravesar (guías, dobleces, texto fino)
//   2. grabado   — relleno línea por línea (raster), de arriba abajo
//   3. corte     — primero lo de adentro (huecos, ranuras) y al final el contorno,
//                  para que la pieza no se mueva ni caiga antes de tiempo
//
// Dentro de cada grupo, el siguiente trazo es el más cercano a donde quedó la
// cabeza (vecino más cercano). Con eso se calcula una línea de tiempo con los
// movimientos sin cortar, para animarla y para estimar el tiempo de máquina.
//
// Las velocidades salen de la Calculadora CNC (lib/calculadora/laser-co2.ts) y
// el cliente las puede corregir: el tiempo es una estimación, no un precio.

import { interp } from "@/lib/calculadora/comun"
import { LENTES, MAT_CO2, TUBOS } from "@/lib/calculadora/laser-co2"
import { caja, dentro } from "./geo2d"
import type { Dibujo, Trazo } from "./vectores"

type P = [number, number]

export type Operacion = "marcado" | "grabado" | "corte"
export const OPERACIONES: Operacion[] = ["marcado", "grabado", "corte"]
// nombre de capa en el archivo y color (SVG para LightBurn: 01 azul, 02 rojo, 03 verde; DXF: índice ACI)
export const CAPA_OPERACION: Record<Operacion, { capa: string; color: string; aci: number }> = {
  marcado: { capa: "MARCADO", color: "#00A000", aci: 3 },
  grabado: { capa: "GRABADO", color: "#0000FF", aci: 5 },
  corte: { capa: "CORTE", color: "#FF0000", aci: 1 },
}

const MARCADO = new Set(["marcar", "marcado", "doblez", "texto", "etiqueta", "etiquetas", "score"])

/** ¿Qué operación es esta capa? (null = no se maquina: hojas, guías y rótulo de material) */
export function operacionDe(t: Trazo): Operacion | null {
  const c = (t.capa || "").toLowerCase()
  const at = c.indexOf("@")
  const base = at >= 0 ? c.slice(0, at) : c
  if (base === "hoja" || base === "guia" || base === "material") return null
  if (base === "grabado") return t.cerrado ? "grabado" : "marcado"
  if (MARCADO.has(base)) return "marcado"
  return "corte"
}

/** Capas de router (barrenos, ranuras, cantos): la simulación láser no aplica. */
export const esDeRouter = (d: Dibujo) => d.trazos.some((t) => /^(BARRENO|RANURA|CANTO)/i.test(t.capa))

export type Velocidades = {
  corte: number // mm/s
  grabado: number // mm/s
  marcado: number // mm/s
  viaje: number // mm/s, movimiento sin láser
  paso: number // mm entre líneas de grabado
  perforar: number // s por encendido en un trazo de corte o marcado
  kerf: number // mm (sólo para verlo; no cambia la geometría)
}

export type Maquina = { tubo: string; lente: string; material: string; espesor: number; dpi: number }
export const MAQUINA_INICIO: Maquina = { tubo: "80", lente: "2", material: "mdf", espesor: 3, dpi: 300 }

/** Velocidades de referencia según tubo, lente, material y espesor (Calculadora CNC). */
export function velocidadesDe(m: Maquina): Velocidades {
  const T = TUBOS[m.tubo] || TUBOS["80"]
  const L = LENTES[m.lente] || LENTES["2"]
  const M = MAT_CO2[m.material] || MAT_CO2.mdf
  const escala = (T.real / 100) * (T.rf ? 1.15 : 1)
  const corte = M.corte ? interp(M.corte, Math.max(0.1, m.espesor), 1, true) * escala : 0
  // la tabla de grabado y marcado está hecha con 80 W
  const g = M.grabado ? (M.grabado[0] + M.grabado[1]) / 2 : 300
  const mk = M.marcado ? M.marcado[0] : 300
  return {
    corte: Math.round(corte * 10) / 10,
    grabado: Math.round(g),
    marcado: Math.round(mk),
    viaje: 250,
    paso: Math.round((25.4 / (m.dpi || 300)) * 1000) / 1000,
    perforar: 0.3,
    kerf: L.kerf,
  }
}

export type LineaRaster = { y: number; segs: [number, number][]; x0: number; x1: number; ida: boolean }
export type Trabajo =
  | { tipo: "viaje"; de: P; a: P; t0: number; t1: number }
  | { tipo: "trazo"; op: "marcado" | "corte"; n: number; nombre: string; pts: P[]; cum: number[]; t0: number; t1: number; largo: number; prof: number }
  | { tipo: "raster"; op: "grabado"; n: number; nombre: string; lineas: LineaRaster[]; t0: number; t1: number; quemado: number }

export type Simulacion = {
  trabajos: Trabajo[]
  total: number // s
  porCapa: Record<Operacion, number> // s
  cuantos: Record<Operacion, number> // trazos (o líneas de grabado)
  largoCorte: number // mm
  largoMarcado: number // mm
  encendidos: number
  viaje: number // mm
  areaGrabada: number // mm²
  caja: { x0: number; y0: number; x1: number; y1: number } | null
}

const dist = (a: P, b: P) => Math.hypot(a[0] - b[0], a[1] - b[1])

function acumulado(pts: P[]) {
  const c = [0]
  for (let i = 1; i < pts.length; i++) c.push(c[i - 1] + dist(pts[i], pts[i - 1]))
  return c
}

/** Puntos del trazo como recorrido: si es cerrado, vuelve al inicio. */
function recorrido(t: Trazo): P[] {
  const pts = t.pts as P[]
  if (t.cerrado && pts.length > 2 && dist(pts[0], pts[pts.length - 1]) > 1e-6) return [...pts, pts[0]]
  return pts
}

/**
 * Profundidad de cada trazo de corte: cuántos contornos cerrados de corte lo
 * encierran. Se corta de mayor a menor profundidad (los huecos antes que la
 * pieza que los contiene).
 */
export function profundidades(cortes: Trazo[]): number[] {
  const cerrados = cortes.map((t, i) => ({ i, t, b: caja(t.pts as P[]) })).filter((c) => c.t.cerrado && c.t.pts.length > 2)
  return cortes.map((t, i) => {
    const p = t.pts[0] as P
    const bt = caja(t.pts as P[])
    let n = 0
    for (const c of cerrados) {
      if (c.i === i) continue
      // la caja del de afuera tiene que contener la de este (descarta casi todo rápido)
      if (bt.x0 < c.b.x0 - 1e-6 || bt.x1 > c.b.x1 + 1e-6 || bt.y0 < c.b.y0 - 1e-6 || bt.y1 > c.b.y1 + 1e-6) continue
      if (dentro(p, c.t.pts as P[])) n++
    }
    return n
  })
}

/** Ordena por vecino más cercano desde `desde`. Si el trazo es cerrado puede empezar en cualquier punto; si es abierto, por cualquiera de sus puntas. */
function vecinoMasCercano(trazos: Trazo[], desde: P): { pts: P[]; t: Trazo }[] {
  const quedan = trazos.slice()
  const salida: { pts: P[]; t: Trazo }[] = []
  let pos = desde
  while (quedan.length) {
    let mejor = 0
    let md = Infinity
    let inicio = 0
    let alReves = false
    for (let k = 0; k < quedan.length; k++) {
      const t = quedan[k]
      if (t.cerrado) {
        // muchos puntos: revisa a lo más 64 para no hacerlo lento
        const paso = Math.max(1, Math.floor(t.pts.length / 64))
        for (let j = 0; j < t.pts.length; j += paso) {
          const d = dist(pos, t.pts[j] as P)
          if (d < md) [md, mejor, inicio, alReves] = [d, k, j, false]
        }
      } else {
        const a = dist(pos, t.pts[0] as P)
        const b = dist(pos, t.pts[t.pts.length - 1] as P)
        if (a < md) [md, mejor, inicio, alReves] = [a, k, 0, false]
        if (b < md) [md, mejor, inicio, alReves] = [b, k, 0, true]
      }
    }
    const t = quedan.splice(mejor, 1)[0]
    let pts = recorrido(t)
    if (t.cerrado && inicio > 0) {
      const base = (t.pts as P[]).slice()
      pts = [...base.slice(inicio), ...base.slice(0, inicio + 1)]
    } else if (alReves) pts = pts.slice().reverse()
    salida.push({ pts, t })
    pos = pts[pts.length - 1]
  }
  return salida
}

/** Líneas de grabado (par-impar sobre todos los contornos cerrados de grabado). */
export function rasterizar(trazos: Trazo[], paso: number, sobrecarrera = 2): { lineas: LineaRaster[]; quemado: number; barrido: number } {
  const lineas: LineaRaster[] = []
  if (!trazos.length || !(paso > 0)) return { lineas, quemado: 0, barrido: 0 }
  const b = caja(trazos.flatMap((t) => t.pts as P[]))
  const lados: [P, P][] = []
  for (const t of trazos) for (let i = 0, n = t.pts.length; i < n; i++) lados.push([t.pts[i] as P, t.pts[(i + 1) % n] as P])
  let quemado = 0
  let barrido = 0
  let ida = true
  // a lo más 20 000 líneas (un grabado de 1.7 m de alto a 300 DPI): más no tiene caso
  const p = Math.max(paso, (b.y1 - b.y0) / 20000)
  for (let y = b.y1 - p / 2; y > b.y0; y -= p) {
    const xs: number[] = []
    for (const [a, c] of lados) {
      if (a[1] > y !== c[1] > y) xs.push(a[0] + ((y - a[1]) * (c[0] - a[0])) / (c[1] - a[1]))
    }
    if (xs.length < 2) continue
    xs.sort((m, n) => m - n)
    const segs: [number, number][] = []
    for (let i = 0; i + 1 < xs.length; i += 2) if (xs[i + 1] - xs[i] > 1e-6) segs.push([xs[i], xs[i + 1]])
    if (!segs.length) continue
    const x0 = segs[0][0] - sobrecarrera
    const x1 = segs[segs.length - 1][1] + sobrecarrera
    for (const s of segs) quemado += s[1] - s[0]
    barrido += x1 - x0
    lineas.push({ y, segs, x0, x1, ida })
    ida = !ida
  }
  return { lineas, quemado, barrido }
}

const NOMBRE: Record<Operacion, string> = { marcado: "Marcado", grabado: "Grabado", corte: "Corte" }

/** Arma la línea de tiempo del trabajo completo. */
export function simular(d: Dibujo, v: Velocidades, activas: Set<Operacion> = new Set(OPERACIONES)): Simulacion {
  const grupos: Record<Operacion, Trazo[]> = { marcado: [], grabado: [], corte: [] }
  for (const t of d.trazos) {
    if (t.pts.length < 2) continue
    const op = operacionDe(t)
    if (op) grupos[op].push(t)
  }
  const todos = [...grupos.marcado, ...grupos.grabado, ...grupos.corte]
  const res: Simulacion = {
    trabajos: [],
    total: 0,
    porCapa: { marcado: 0, grabado: 0, corte: 0 },
    cuantos: { marcado: grupos.marcado.length, grabado: 0, corte: grupos.corte.length },
    largoCorte: 0,
    largoMarcado: 0,
    encendidos: 0,
    viaje: 0,
    areaGrabada: 0,
    caja: todos.length ? caja(todos.flatMap((t) => t.pts as P[])) : null,
  }
  if (!res.caja) return res
  // la cabeza empieza en la esquina de arriba a la izquierda (el origen de casi todos los láser)
  const origen: P = [res.caja.x0, res.caja.y1]
  let pos: P = origen
  let t = 0
  let n = 0
  const viajar = (a: P) => {
    const dv = dist(pos, a)
    if (dv < 0.01) return
    const dur = dv / v.viaje
    res.trabajos.push({ tipo: "viaje", de: pos, a, t0: t, t1: t + dur })
    res.viaje += dv
    t += dur
    pos = a
  }
  const vectores = (op: "marcado" | "corte", lista: { pts: P[]; t: Trazo }[], prof: number[] = []) => {
    const vel = op === "corte" ? v.corte : v.marcado
    lista.forEach(({ pts }, i) => {
      viajar(pts[0])
      const cum = acumulado(pts)
      const largo = cum[cum.length - 1]
      const dur = (vel > 0 ? largo / vel : 0) + v.perforar
      n++
      res.trabajos.push({ tipo: "trazo", op, n, nombre: NOMBRE[op], pts, cum, t0: t, t1: t + dur, largo, prof: prof[i] ?? 0 })
      res.porCapa[op] += dur
      res.encendidos++
      if (op === "corte") res.largoCorte += largo
      else res.largoMarcado += largo
      t += dur
      pos = pts[pts.length - 1]
    })
  }

  if (activas.has("marcado") && grupos.marcado.length) vectores("marcado", vecinoMasCercano(grupos.marcado, pos))

  if (activas.has("grabado") && grupos.grabado.length) {
    const r = rasterizar(grupos.grabado, v.paso)
    res.cuantos.grabado = r.lineas.length
    if (r.lineas.length) {
      const primera = r.lineas[0]
      viajar([primera.x0, primera.y])
      // cada línea: barrido a velocidad de grabado + vuelta corta de un paso
      const dur = (v.grabado > 0 ? r.barrido / v.grabado : 0) + r.lineas.length * (v.paso / v.viaje)
      n++
      res.trabajos.push({ tipo: "raster", op: "grabado", n, nombre: NOMBRE.grabado, lineas: r.lineas, t0: t, t1: t + dur, quemado: r.quemado })
      res.porCapa.grabado += dur
      res.areaGrabada = r.quemado * v.paso
      t += dur
      const u = r.lineas[r.lineas.length - 1]
      pos = [u.ida ? u.x1 : u.x0, u.y]
    }
  }

  if (activas.has("corte") && grupos.corte.length) {
    const prof = profundidades(grupos.corte)
    const niveles = [...new Set(prof)].sort((a, b) => b - a)
    for (const nivel of niveles) {
      const grupo = grupos.corte.filter((_, i) => prof[i] === nivel)
      vectores("corte", vecinoMasCercano(grupo, pos), grupo.map(() => nivel))
    }
  }
  viajar(origen)
  res.total = t
  return res
}

/** El dibujo en el orden de la simulación, con las capas CORTE / GRABADO / MARCADO y su color. */
export function dibujoPorOperacion(d: Dibujo, v: Velocidades): Dibujo {
  const s = simular(d, v)
  const trazos: Trazo[] = []
  // marcado y corte en el orden simulado; el grabado conserva sus contornos (el raster lo hace el programa del láser)
  const grabado = d.trazos.filter((t) => operacionDe(t) === "grabado")
  for (const j of s.trabajos) {
    if (j.tipo === "trazo") {
      const o = CAPA_OPERACION[j.op]
      trazos.push({ pts: j.pts, cerrado: false, capa: o.capa, color: o.color })
    } else if (j.tipo === "raster") {
      for (const t of grabado) trazos.push({ ...t, capa: CAPA_OPERACION.grabado.capa, color: CAPA_OPERACION.grabado.color })
    }
  }
  // un trazo cerrado sigue cerrado (el recorrido ya vuelve al punto de inicio)
  return { ...d, trazos: trazos.map((t) => (t.capa === "GRABADO" ? t : cerrarSiVuelve(t))) }
}

function cerrarSiVuelve(t: Trazo): Trazo {
  const p = t.pts
  if (p.length > 3 && dist(p[0] as P, p[p.length - 1] as P) < 1e-6) return { ...t, pts: p.slice(0, -1), cerrado: true }
  return t
}

/** Minutos:segundos */
export const mmss = (s: number) => {
  const x = Math.max(0, Math.round(s))
  const h = Math.floor(x / 3600)
  const m = Math.floor((x % 3600) / 60)
  const ss = String(x % 60).padStart(2, "0")
  return h ? `${h}:${String(m).padStart(2, "0")}:${ss}` : `${m}:${ss}`
}
