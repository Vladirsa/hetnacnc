// G-code de BARRIDO (acabado) para un relieve: la fresa recorre el mapa de alturas en líneas paralelas,
// subiendo y bajando para seguir la superficie. Es una sola pasada de acabado: NO desbasta.
// Para relieves profundos conviene desbastar antes con una fresa plana y dejar ~0.5 mm para esta pasada.
//
// Convención (la misma del simulador y del CAM 2D): X/Y desde la esquina de la hoja; Z0 = la parte más alta
// del relieve (la cara de arriba del material); todo lo que se talla queda en Z negativa.
// La fresa se compensa: con punta de bola se calcula dónde debe ir su CENTRO para no clavarse en ninguna
// celda cercana (método "drop cutter"), así el trazo no se come el relieve ni lo deja sin tallar.
import type { Malla } from "./relieve"
import { rango } from "./relieve"

export type FresaBarrido = { diametro: number; tipo: "bola" | "plana" }
export type OpcionesBarrido = {
  fresa: FresaBarrido
  /** Separación entre líneas, en % del diámetro de la fresa. Menos = acabado más fino y más tiempo. Por omisión 12 (bola) o 40 (plana). */
  pasoLateralPct?: number
  /** Avance de corte (mm/min) */
  avance: number
  /** Avance al bajar o subir (mm/min). Por omisión 40 % del avance. */
  avanceBajada?: number
  rpm: number
  /** Altura segura sobre Z0 (mm) */
  zSegura?: number
  /** Las líneas van a lo largo de X (recorren el ancho) o de Y. Por omisión "x". */
  direccion?: "x" | "y"
  /** Ida y vuelta (sin levantar la fresa entre líneas). Por omisión sí. */
  zigzag?: boolean
  /** Espesor del bloque de la hoja (mm), para calcular la altura de material que se necesita */
  espesor: number
  /** Error permitido al simplificar el trazo (mm). Por omisión 0.01. */
  tolerancia?: number
  /** Tope de líneas del programa; si se pasa, se pide más separación. Por omisión 400 000. */
  maxLineas?: number
}
export type ResultadoBarrido =
  | {
      ok: true
      codigo: string
      lineas: number
      /** mm de recorrido cortando */
      largoCorte: number
      minutos: number
      /** Altura total de material que hay que tener (bloque + lo más alto del relieve) */
      alturaMaterial: number
      /** Cuánto baja la fresa desde Z0 en lo más hondo (mm) */
      profundidadMax: number
      pasoLateral: number
      avisos: string[]
    }
  | { ok: false; motivo: string }

const r3 = (n: number) => Math.round(n * 1000) / 1000
const num = (n: number) => {
  const t = r3(n).toString()
  return t === "-0" ? "0" : t
}

/** Altura (mm) a la que debe ir la PUNTA de la fresa con el centro en (x, y): la más alta entre lo que toca el disco. */
export function alturaPunta(m: Malla, x: number, y: number, fresa: FresaBarrido): number {
  const r = fresa.diametro / 2
  const i0 = Math.max(0, Math.floor((x - r) / m.res - 0.5)), i1 = Math.min(m.nx - 1, Math.ceil((x + r) / m.res - 0.5))
  const j0 = Math.max(0, Math.floor((y - r) / m.res - 0.5)), j1 = Math.min(m.ny - 1, Math.ceil((y + r) / m.res - 0.5))
  const r2 = r * r
  let punta = -Infinity
  for (let j = j0; j <= j1; j++) {
    const dy = (j + 0.5) * m.res - y
    for (let i = i0; i <= i1; i++) {
      const dx = (i + 0.5) * m.res - x
      const d2 = dx * dx + dy * dy
      if (d2 > r2) continue
      const caida = fresa.tipo === "bola" ? r - Math.sqrt(r2 - d2) : 0
      const h = m.z[j * m.nx + i] - caida
      if (h > punta) punta = h
    }
  }
  if (punta !== -Infinity) return punta
  // el disco no tocó ninguna celda (fresa más chica que la celda): la celda más cercana
  const i = Math.min(m.nx - 1, Math.max(0, Math.round(x / m.res - 0.5)))
  const j = Math.min(m.ny - 1, Math.max(0, Math.round(y / m.res - 0.5)))
  return m.z[j * m.nx + i]
}

/** Quita puntos que caen (dentro de la tolerancia) sobre la recta entre sus vecinos. Conserva el primero y el último. */
export function simplificar(pts: [number, number][], tol: number): [number, number][] {
  if (pts.length <= 2) return pts
  const out: [number, number][] = [pts[0]]
  let ancla = 0
  for (let k = 2; k < pts.length; k++) {
    const [s0, z0] = pts[ancla]
    const [s1, z1] = pts[k]
    let bien = true
    for (let q = ancla + 1; q < k; q++) {
      const t = (pts[q][0] - s0) / (s1 - s0 || 1)
      if (Math.abs(z0 + t * (z1 - z0) - pts[q][1]) > tol) {
        bien = false
        break
      }
    }
    if (!bien) {
      out.push(pts[k - 1])
      ancla = k - 1
    }
  }
  out.push(pts[pts.length - 1])
  return out
}

export function generarBarrido(m: Malla, o: OpcionesBarrido): ResultadoBarrido {
  const d = o.fresa.diametro
  if (!(d > 0) || d > 50) return { ok: false, motivo: "El diámetro de la fresa debe estar entre 0 y 50 mm." }
  if (!(o.avance > 0) || !(o.rpm > 0)) return { ok: false, motivo: "Falta el avance o las rpm." }
  const avisos: string[] = []
  const { min, max } = rango(m)
  if (max - min < 0.01) return { ok: false, motivo: "El relieve es plano: no hay nada que tallar." }

  const pct = o.pasoLateralPct ?? (o.fresa.tipo === "bola" ? 12 : 40)
  const paso0 = Math.max(0.02, (d * Math.min(90, Math.max(1, pct))) / 100)
  const zSeg = Math.max(1, o.zSegura ?? 5)
  const tol = Math.max(0.001, o.tolerancia ?? 0.01)
  const dir = o.direccion ?? "x"
  const zigzag = o.zigzag !== false
  const avBaj = Math.max(20, o.avanceBajada ?? Math.round(o.avance * 0.4))
  const maxLineas = o.maxLineas ?? 400_000

  const largoLinea = dir === "x" ? m.ancho : m.alto // a lo largo de la línea
  const largoAncho = dir === "x" ? m.alto : m.ancho // a lo ancho (hacia donde se van separando las líneas)
  const nLin = Math.max(1, Math.ceil(largoAncho / paso0) + 1)
  const paso = nLin > 1 ? largoAncho / (nLin - 1) : 0
  const muestreo = Math.max(m.res, Math.min(m.res * 2, d / 10))
  const nMue = Math.max(2, Math.ceil(largoLinea / muestreo) + 1)

  // Las líneas empiezan y terminan en el borde de la hoja; la punta sigue el relieve
  const lineas: string[] = [
    "%",
    "(Relieve 3D - barrido de acabado generado por HETNA CAM Studio. Revisa en el simulador antes de cortar.)",
    `(Fresa de ${num(d)} mm ${o.fresa.tipo === "bola" ? "punta de bola" : "plana"}. Z0 = parte mas alta del relieve. No incluye desbaste.)`,
    "G21 G90 G17",
    `M3 S${Math.round(o.rpm)}`,
    `G0 Z${num(zSeg)}`,
  ]
  let largoCorte = 0
  let minutos = 0
  let zActual = zSeg
  let xA = 0, yA = 0
  let sUlt = NaN // posición a lo largo de la línea donde terminó el último trazo
  let profMax = 0
  let lineasConCorte = 0
  const mover = (x: number, y: number, z: number, f: number, g: "G0" | "G1") => {
    const l = Math.hypot(x - xA, y - yA, z - zActual)
    if (g === "G1") {
      minutos += l / f
    } else minutos += l / 5000
    xA = x
    yA = y
    zActual = z
  }

  for (let k = 0; k < nLin; k++) {
    const lat = k * paso
    const invertir = zigzag && k % 2 === 1
    const pts: [number, number][] = [] // (posición a lo largo, Z de la punta relativa a Z0)
    for (let q = 0; q < nMue; q++) {
      const s = (q / (nMue - 1)) * largoLinea
      const x = dir === "x" ? s : lat, y = dir === "x" ? lat : s
      pts.push([s, alturaPunta(m, x, y, o.fresa) - max])
    }
    // sólo se talla donde la punta baja de Z0; el resto de la línea se salta
    let a = 0, b = nMue - 1
    while (a <= b && pts[a][1] > -0.005) a++
    while (b >= a && pts[b][1] > -0.005) b--
    if (a > b) continue
    lineasConCorte++
    let tramo = simplificar(pts.slice(Math.max(0, a - 1), Math.min(nMue, b + 2)), tol)
    if (invertir) tramo = [...tramo].reverse()
    const aXY = (p: [number, number]): [number, number] => (dir === "x" ? [p[0], lat] : [lat, p[0]])
    const [x0, y0] = aXY(tramo[0])
    // llegar al inicio: sube, se traslada y baja con avance de bajada (en zigzag sólo se traslada a ras)
    // sólo se sigue a ras si la línea siguiente arranca justo al lado de donde terminó la anterior; si no, se levanta
    const alLado = Math.hypot(x0 - xA, y0 - yA) <= paso * 1.5 + 1e-6 && Math.abs(tramo[0][0] - sUlt) <= 2 * muestreo + 1e-6
    if (zActual < zSeg - 0.0001 && !alLado) {
      lineas.push(`G0 Z${num(zSeg)}`)
      mover(xA, yA, zSeg, 0, "G0")
    }
    if (zActual >= zSeg - 0.0001) {
      lineas.push(`G0 X${num(x0)} Y${num(y0)}`)
      mover(x0, y0, zSeg, 0, "G0")
      lineas.push(`G1 Z${num(tramo[0][1])} F${avBaj}`)
      mover(x0, y0, tramo[0][1], avBaj, "G1")
    } else {
      lineas.push(`G1 X${num(x0)} Y${num(y0)} Z${num(tramo[0][1])} F${o.avance}`)
      largoCorte += Math.hypot(x0 - xA, y0 - yA, tramo[0][1] - zActual)
      mover(x0, y0, tramo[0][1], o.avance, "G1")
    }
    for (let q = 1; q < tramo.length; q++) {
      const [x, y] = aXY(tramo[q])
      const z = tramo[q][1]
      lineas.push(`G1 X${num(x)} Y${num(y)} Z${num(z)} F${o.avance}`)
      largoCorte += Math.hypot(x - xA, y - yA, z - zActual)
      mover(x, y, z, o.avance, "G1")
      if (-z > profMax) profMax = -z
    }
    sUlt = tramo[tramo.length - 1][0]
    if (!zigzag) {
      lineas.push(`G0 Z${num(zSeg)}`)
      mover(xA, yA, zSeg, 0, "G0")
    }
    if (lineas.length > maxLineas) return { ok: false, motivo: `El programa pasa de ${maxLineas.toLocaleString("es-MX")} líneas: sube la separación entre líneas o usa una fresa más grande.` }
  }
  if (!lineasConCorte) return { ok: false, motivo: "La fresa no baja de Z0 en ningún punto: no hay nada que tallar." }
  lineas.push(`G0 Z${num(zSeg)}`, "M5", "G0 X0 Y0", "M30", "%")

  const piso = min < 0 ? -min : 0
  const alturaMaterial = r3(o.espesor + piso + max)
  if (d > Math.min(m.ancho, m.alto) / 4) avisos.push("La fresa es grande para esta hoja: se pierde detalle fino.")
  if (o.fresa.tipo === "bola" && profMax > d * 2) avisos.push(`El relieve baja ${num(profMax)} mm, más de 2 veces el diámetro de la fresa: desbasta primero con una fresa plana y deja esta pasada sólo para el acabado.`)
  else if (profMax > 10) avisos.push(`El relieve baja ${num(profMax)} mm: esta pasada no desbasta, conviene desbastar antes con una fresa plana.`)
  if (m.res > d / 2) avisos.push(`El mapa del relieve es de ${num(m.res)} mm por celda, grueso para una fresa de ${num(d)} mm: el acabado puede verse escalonado.`)
  return {
    ok: true,
    codigo: lineas.join("\n"),
    lineas: lineas.length,
    largoCorte: r3(largoCorte),
    minutos: r3(minutos * 1.1),
    alturaMaterial,
    profundidadMax: r3(profMax),
    pasoLateral: r3(paso),
    avisos,
  }
}
