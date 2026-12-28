/**
 * Pista para simular el torneado en pantalla: por cada pasada del programa, por dónde va la punta de la fresa
 * (posición a lo largo y radio), resumida a unos cientos de puntos. Con eso el navegador puede mostrar la fresa
 * recorriendo la pieza y el bloque adelgazando, sin recibir el programa.
 *
 * Sólo entran las pasadas de torneado (escuadrado, desbaste y acabado), que dan vueltas completas: ahí el bloque
 * queda redondo y basta el radio en cada posición. Los tallados (estrías, espiral, grabado, relieve) no se animan:
 * la vista los muestra al terminar.
 */
import { longitudTotal } from "./pieza"
import type { EntradaGCode } from "./gcode"

export type EtapaPista = {
  titulo: string
  /** [posición a lo largo de la PIEZA (mm, desde el mandril), radio de la punta (mm)] … */
  pts: [number, number][]
  /** vueltas que da la pieza en esta pasada */
  vueltas: number
}
export type PistaTorno = {
  etapas: EtapaPista[]
  largo: number
  /** de dónde a dónde llega la fresa a lo largo (incluye las entradas y salidas fuera de la pieza) */
  desde: number
  hasta: number
  bloque: number
  fresa: number
  /** hay tallados después del torneado (no se animan) */
  tallados: boolean
}

const MAX_PUNTOS = 600

export function pistaSimulacion(gcode: string, e: EntradaGCode): PistaTorno | null {
  const largo = longitudTotal(e.segmentos)
  if (!(largo > 0)) return null
  const L = e.ejeLargo === "Y" ? "Y" : "X"
  const contra = e.origenPunto === "contrapunto"
  const aPieza = (x: number) => (contra ? largo - x : x)
  const etapas: EtapaPista[] = []
  let actual: { titulo: string; crudos: [number, number][]; giro: number } | null = null
  let tallados = false
  let x = 0, z = 0, a = 0, modo = 0
  const cerrar = () => {
    if (actual && actual.crudos.length > 1) {
      // se conservan los puntos donde cambia el radio y uno cada tanto a lo largo
      const paso = Math.max(0.5, (largo + e.maquina.startOffsetMm + e.maquina.endOffsetMm) / MAX_PUNTOS)
      const pts: [number, number][] = [actual.crudos[0]]
      for (let i = 1; i < actual.crudos.length - 1; i++) {
        const u = pts[pts.length - 1], p = actual.crudos[i]
        if (Math.abs(p[0] - u[0]) >= paso || Math.abs(p[1] - u[1]) >= 0.2) pts.push(p)
      }
      pts.push(actual.crudos[actual.crudos.length - 1])
      etapas.push({ titulo: actual.titulo, pts: pts.map(([px, pz]) => [Math.round(aPieza(px) * 100) / 100, Math.round(pz * 100) / 100]), vueltas: Math.round(actual.giro / 36) / 10 })
    }
    actual = null
  }
  const palabra = /([GXYZA])\s*(-?\d+(?:\.\d+)?)/g
  for (const cruda of gcode.split("\n")) {
    const t = /^\(--- (.+?) ---\)/.exec(cruda)
    if (t) {
      cerrar()
      if (/^TALLADOS|^ETAPA [4-9]/.test(t[1])) { tallados = true; break }
      actual = { titulo: t[1].replace(/^ETAPA \d+:\s*/, ""), crudos: [], giro: 0 }
      continue
    }
    const s = cruda.indexOf("(") >= 0 ? cruda.replace(/\([^)]*\)/g, "") : cruda
    if (!s.trim()) continue
    let nx: number | null = null, nz: number | null = null, na: number | null = null, g92 = false
    palabra.lastIndex = 0
    let m: RegExpExecArray | null
    while ((m = palabra.exec(s))) {
      const v = parseFloat(m[2])
      if (m[1] === "G") { if (v === 0 || v === 1) modo = v; else if (v === 92) g92 = true }
      else if (m[1] === L) nx = v
      else if (m[1] === "Z") nz = v
      else if (m[1] === "A") na = v
    }
    if (g92) { if (na !== null) a = na; continue }
    if (nx === null && nz === null && na === null) continue
    const xb = nx ?? x, zb = nz ?? z, ab = na ?? a
    // Un rápido a lo largo a media pasada es un salto sobre un tramo que ya quedó a su medida: ahí la fresa no corta.
    // La pasada se parte en dos para que la vista no «una» los dos tramos con una línea de corte.
    if (actual && modo === 0 && nx !== null && actual.crudos.length > 1) {
      const titulo: string = actual.titulo
      cerrar()
      actual = { titulo, crudos: [], giro: 0 }
    }
    if (actual && modo === 1) {
      if (!actual.crudos.length) actual.crudos.push([x, zb])
      actual.crudos.push([xb, zb])
      actual.giro += Math.abs(ab - a)
    }
    x = xb; z = zb; a = ab
  }
  cerrar()
  if (!etapas.length) return null
  const xs = etapas.flatMap((et) => et.pts.map((p) => p[0]))
  return { etapas, largo, desde: Math.min(0, ...xs), hasta: Math.max(largo, ...xs), bloque: e.maquina.stockWidthMm, fresa: e.herramienta.toolDiameterMm, tallados }
}

/**
 * Estado de la simulación en un avance de 0 a 1: radio del material en cada muestra a lo largo, dónde está la
 * fresa y en qué pasada va. El avance se reparte entre las pasadas según lo que recorre cada una.
 */
export function estadoPista(p: PistaTorno, avance: number, muestras = 240) {
  const n = muestras
  const paso = (p.hasta - p.desde) / n
  const radios = new Float32Array(n + 1).fill(Infinity) // Infinity = sin cortar (manda la forma del bloque)
  const R = p.fresa / 2
  const largos = p.etapas.map((et) => { let s = 0; for (let i = 1; i < et.pts.length; i++) s += Math.abs(et.pts[i][0] - et.pts[i - 1][0]) + Math.abs(et.pts[i][1] - et.pts[i - 1][1]); return Math.max(s, 1e-6) })
  const total = largos.reduce((s, v) => s + v, 0)
  let resta = Math.min(1, Math.max(0, avance)) * total
  let fresa: [number, number] = p.etapas[0].pts[0]
  let etapa = 0
  const bajar = (x: number, z: number) => {
    const i0 = Math.max(0, Math.ceil((x - R - p.desde) / paso)), i1 = Math.min(n, Math.floor((x + R - p.desde) / paso))
    for (let i = i0; i <= i1; i++) if (z < radios[i]) radios[i] = z
  }
  for (let k = 0; k < p.etapas.length; k++) {
    const et = p.etapas[k]
    etapa = k
    const completa = resta >= largos[k]
    let quedan = completa ? Infinity : resta
    fresa = et.pts[0]
    for (let i = 1; i < et.pts.length && quedan > 0; i++) {
      const a = et.pts[i - 1], b = et.pts[i]
      const d = Math.abs(b[0] - a[0]) + Math.abs(b[1] - a[1])
      const f = d <= quedan ? 1 : quedan / d
      const xf = a[0] + (b[0] - a[0]) * f, zf = a[1] + (b[1] - a[1]) * f
      // el tramo recorrido baja el material bajo el ancho de la fresa
      const pasos = Math.max(1, Math.ceil(Math.abs(xf - a[0]) / paso))
      for (let q = 0; q <= pasos; q++) bajar(a[0] + ((xf - a[0]) * q) / pasos, a[1] + ((zf - a[1]) * q) / pasos)
      fresa = [xf, zf]
      quedan -= d
    }
    if (!completa) break
    resta -= largos[k]
  }
  return { radios, paso, fresa, etapa, titulo: p.etapas[etapa].titulo }
}
