// Ingeniería para fabricar (2D Studio): lo que un taller revisa antes de cortar.
//
//  · Material: cuánto mide de verdad la hoja (el MDF «de 3» mide 2.7 a 2.9 mm),
//    el kerf típico del láser y la holgura de partida para encastres.
//  · Compensar kerf: el láser se come ~0.15 mm de ancho; para que la pieza mida
//    lo dibujado, el contorno de afuera se agranda kerf/2 y los huecos se
//    achican kerf/2. Con router no se usa: el CAM compensa el radio de la fresa.
//  · Zonas delgadas: partes del material más angostas que el mínimo (puentes
//    entre huecos, dedos finos). Se encuentran con una «apertura» morfológica:
//    se encoge el material medio mínimo y se vuelve a crecer; lo que no regresa
//    es más delgado que el mínimo.
//  · Agujeros chicos: huecos de menos que el grueso (láser) o que la fresa (router).
//
// Son valores de partida, no garantías: el texto siempre pide una prueba de encaje.

import ClipperLib from "clipper-lib"

import { caja } from "./geo2d"
import { operacionDe, profundidades } from "./simulacion"
import type { Dibujo, Trazo } from "./vectores"

type P = [number, number]
export type Maquina2D = "laser" | "router"

export type MaterialFab = {
  id: string
  nombre: string
  espesores: number[] // nominales comunes (mm)
  // cuánto suele medir de verdad, como fracción del nominal [mín, máx]
  real: [number, number]
  kerf: number // láser CO₂, lente de 2" (mm)
  // holgura de encastre sobre el grueso medido (mm): [apretado, deslizante]
  holgura: Record<Maquina2D, [number, number]>
  // ancho mínimo de material, como múltiplo del grueso, y mínimo absoluto (mm)
  puente: [number, number]
  nota: string
}

export const MATERIALES_FAB: MaterialFab[] = [
  { id: "mdf", nombre: "MDF", espesores: [3, 6, 9, 12, 15, 18], real: [0.9, 0.97], kerf: 0.15, holgura: { laser: [0.05, 0.15], router: [0.1, 0.3] }, puente: [1, 1.5], nota: "Mide tu hoja con vernier: el MDF «de 3» suele medir 2.7 a 2.9 mm y cambia entre lotes." },
  { id: "triplay", nombre: "Triplay", espesores: [3, 6, 9, 12, 15, 18], real: [0.88, 0.97], kerf: 0.15, holgura: { laser: [0.1, 0.25], router: [0.2, 0.4] }, puente: [1.2, 2], nota: "El triplay varía más que el MDF y puede traer huecos en las capas de adentro: deja más holgura." },
  { id: "acrilico", nombre: "Acrílico", espesores: [2, 3, 4.5, 6, 9, 12], real: [0.93, 1.07], kerf: 0.15, holgura: { laser: [0.05, 0.15], router: [0.1, 0.25] }, puente: [1.2, 2], nota: "El acrílico no cede: un encastre apretado lo estrella. Usa la holgura deslizante y pega con cemento acrílico." },
  { id: "madera", nombre: "Madera sólida", espesores: [3, 6, 9, 12, 19], real: [0.95, 1.03], kerf: 0.2, holgura: { laser: [0.1, 0.3], router: [0.15, 0.4] }, puente: [1.5, 2], nota: "La madera se hincha con la humedad: deja holgura deslizante si el mueble va a vivir en un lugar húmedo." },
  { id: "carton", nombre: "Cartón / cartulina", espesores: [1, 2, 3, 5], real: [0.9, 1.1], kerf: 0.2, holgura: { laser: [0.1, 0.3], router: [0.2, 0.4] }, puente: [1, 1.5], nota: "El cartón se aplasta: los encastres aguantan poco; pega en vez de encajar." },
]

/** "MDF 6 mm", "Triplay o MDF de 9 mm", "Acrílico 3 mm"… → material y espesor */
export function materialDeTexto(texto?: string): { id: string; espesor: number } {
  const t = (texto || "").toLowerCase()
  const esp = Number(/(\d+(?:\.\d+)?)\s*mm/.exec(t)?.[1])
  const id = /acr[ií]lico/.test(t) ? "acrilico" : /mdf|fibrof/.test(t) ? "mdf" : /triplay|contrachapad/.test(t) ? "triplay" : /cart[oó]n|cartulina/.test(t) ? "carton" : /madera|nogal|maple|pino|encino/.test(t) ? "madera" : "mdf"
  return { id, espesor: esp > 0 ? esp : 3 }
}

export const materialFab = (id: string) => MATERIALES_FAB.find((m) => m.id === id) || MATERIALES_FAB[0]

/** Rango de lo que suele medir la hoja (mm) */
export const espesorReal = (m: MaterialFab, nominal: number): [number, number] => [Math.round(nominal * m.real[0] * 100) / 100, Math.round(nominal * m.real[1] * 100) / 100]

/** Ancho mínimo de material que conviene dejar (mm) */
export const puenteMinimo = (m: MaterialFab, espesor: number) => Math.max(m.puente[1], Math.round(m.puente[0] * espesor * 10) / 10)

/** Agujero más chico que sale limpio: el grueso con láser (cono del haz), la fresa con router */
export const agujeroMinimo = (maquina: Maquina2D, espesor: number, fresa = 3.175) => (maquina === "router" ? fresa : Math.max(1, espesor * 0.5))

/** Holgura de partida para encastres (mm) */
export const holguraRecomendada = (m: MaterialFab, maquina: Maquina2D) => m.holgura[maquina]

// ---- clipper (mm × 1000, enteros)
const ESC = 1000
type C = { X: number; Y: number }[]
const aC = (p: P[]): C => p.map(([x, y]) => ({ X: Math.round(x * ESC), Y: Math.round(y * ESC) }))
const deC = (p: C): P[] => p.map((q) => [q.X / ESC, q.Y / ESC] as P)
const areaPts = (p: P[]) => {
  let s = 0
  for (let i = 0; i < p.length; i++) {
    const [x0, y0] = p[i]
    const [x1, y1] = p[(i + 1) % p.length]
    s += x0 * y1 - x1 * y0
  }
  return s / 2
}
const ccw = (p: P[]): P[] => (areaPts(p) < 0 ? [...p].reverse() : p)

function desplazar(paths: C[], d: number, esquinas: "agudas" | "redondas" = "agudas"): C[] {
  const o = new ClipperLib.ClipperOffset(4, 0.01 * ESC)
  o.AddPaths(paths, esquinas === "agudas" ? ClipperLib.JoinType.jtMiter : ClipperLib.JoinType.jtRound, ClipperLib.EndType.etClosedPolygon)
  const sol: C[] = []
  o.Execute(sol, d * ESC)
  return sol.filter((p) => p.length >= 3)
}

function operar(tipo: number, a: C[], b: C[] = [], relleno = ClipperLib.PolyFillType.pftNonZero): C[] {
  const cl = new ClipperLib.Clipper()
  cl.AddPaths(a, ClipperLib.PolyType.ptSubject, true)
  if (b.length) cl.AddPaths(b, ClipperLib.PolyType.ptClip, true)
  const sol: C[] = []
  cl.Execute(tipo, sol, relleno, ClipperLib.PolyFillType.pftNonZero)
  return sol.filter((p) => p.length >= 3)
}

const esCorteCerrado = (t: Trazo) => operacionDe(t) === "corte" && t.cerrado && t.pts.length > 2

/**
 * Compensa el kerf del láser: contorno de afuera +kerf/2, huecos −kerf/2 (por
 * profundidad: par = pieza, impar = hueco). Las líneas abiertas, el grabado y el
 * marcado no se tocan. Cada trazo conserva su capa y su color.
 */
export function compensarKerf(d: Dibujo, kerf: number): Dibujo {
  if (!(kerf > 0)) return d
  const idx = d.trazos.map((t, i) => (esCorteCerrado(t) ? i : -1)).filter((i) => i >= 0)
  const prof = profundidades(idx.map((i) => d.trazos[i]))
  const nuevo = new Map<number, Trazo[]>()
  idx.forEach((i, k) => {
    const t = d.trazos[i]
    const signo = prof[k] % 2 === 0 ? 1 : -1
    const sal = desplazar([aC(ccw(t.pts as P[]))], (signo * kerf) / 2)
    // un hueco más chico que el kerf desaparece: se deja como estaba (y la revisión lo avisa)
    nuevo.set(i, sal.length ? sal.map((c) => ({ ...t, pts: deC(c) })) : [t])
  })
  return { ...d, trazos: d.trazos.flatMap((t, i) => nuevo.get(i) || [t]) }
}

export type Zona = { x: number; y: number; ancho: number; alto: number; contorno: P[] }

/** Douglas-Peucker en un contorno cerrado: quita puntos a menos de `tol` mm de la recta. */
export function simplificar(pts: P[], tol: number): P[] {
  if (pts.length < 8 || !(tol > 0)) return pts
  const n = pts.length
  const marca = new Uint8Array(n)
  // parte en el punto más lejano del primero, para que el cierre no se pierda
  let lejos = 0
  let dmax = -1
  for (let i = 1; i < n; i++) {
    const dd = (pts[i][0] - pts[0][0]) ** 2 + (pts[i][1] - pts[0][1]) ** 2
    if (dd > dmax) (dmax = dd), (lejos = i)
  }
  marca[0] = marca[lejos] = 1
  const pila: [number, number][] = [[0, lejos], [lejos, n]]
  const t2 = tol * tol
  while (pila.length) {
    const [a, b] = pila.pop()!
    const A = pts[a]
    const B = pts[b % n]
    const dx = B[0] - A[0]
    const dy = B[1] - A[1]
    const L2 = dx * dx + dy * dy || 1e-12
    let mi = -1
    let md = t2
    for (let i = a + 1; i < b; i++) {
      const q = pts[i]
      const cruz = (q[0] - A[0]) * dy - (q[1] - A[1]) * dx
      const d2 = (cruz * cruz) / L2
      if (d2 > md) (md = d2), (mi = i)
    }
    if (mi > 0) {
      marca[mi] = 1
      pila.push([a, mi], [mi, b])
    }
  }
  const out = pts.filter((_, i) => marca[i])
  return out.length >= 3 ? out : pts
}

/** Material que queda (par-impar de los contornos cerrados de corte); `tol` simplifica antes (mm) */
function material(d: Dibujo, tol = 0): C[] {
  const cs = d.trazos.filter(esCorteCerrado).map((t) => aC(simplificar(t.pts as P[], tol)))
  return cs.length ? operar(ClipperLib.ClipType.ctUnion, cs, [], ClipperLib.PolyFillType.pftEvenOdd) : []
}

/** Partes del material más angostas que `minimo` mm. */
/** Tope de zonas que se devuelven (más ya no ayuda a ubicarlas) */
export const TOPE_ZONAS = 1000

export function zonasDelgadas(d: Dibujo, minimo: number, maxZonas = TOPE_ZONAS): Zona[] {
  if (!(minimo > 0)) return []
  // a 1/20 del mínimo la forma no cambia para esta medida y clipper corre mucho más rápido
  const m = material(d, minimo / 20)
  if (!m.length) return []
  const abierto = desplazar(desplazar(m, -minimo / 2), minimo / 2)
  const resto = operar(ClipperLib.ClipType.ctDifference, m, abierto)
  const zonas: Zona[] = []
  for (const c of resto) {
    const pts = deC(c)
    const a = Math.abs(areaPts(pts))
    const b = caja(pts)
    const largo = Math.max(b.x1 - b.x0, b.y1 - b.y0)
    // descarta astillas de las esquinas (las agudas se recortan al abrir con inglete)
    if (a < 0.25 * minimo * minimo || largo < 0.75 * minimo) continue
    zonas.push({ x: (b.x0 + b.x1) / 2, y: (b.y0 + b.y1) / 2, ancho: b.x1 - b.x0, alto: b.y1 - b.y0, contorno: pts })
    if (zonas.length >= maxZonas) break
  }
  return zonas
}

/** Huecos (contornos de corte de profundidad impar) más chicos que `minimo` mm en su lado corto. */
export function agujerosChicos(d: Dibujo, minimo: number): Zona[] {
  const cortes = d.trazos.filter(esCorteCerrado)
  const prof = profundidades(cortes)
  const res: Zona[] = []
  cortes.forEach((t, i) => {
    if (prof[i] % 2 === 0) return
    const b = caja(t.pts as P[])
    const lado = Math.min(b.x1 - b.x0, b.y1 - b.y0)
    if (lado < minimo) res.push({ x: (b.x0 + b.x1) / 2, y: (b.y0 + b.y1) / 2, ancho: b.x1 - b.x0, alto: b.y1 - b.y0, contorno: t.pts as P[] })
  })
  return res
}

export type Revision = {
  material: MaterialFab
  espesor: number
  real: [number, number]
  puente: number
  agujero: number
  delgadas: Zona[]
  chicos: Zona[]
  holgura: [number, number]
}

export function revisar(d: Dibujo, opciones: { material: string; espesor: number; maquina: Maquina2D }): Revision {
  const m = materialFab(opciones.material)
  const puente = puenteMinimo(m, opciones.espesor)
  const agujero = agujeroMinimo(opciones.maquina, opciones.espesor)
  return {
    material: m,
    espesor: opciones.espesor,
    real: espesorReal(m, opciones.espesor),
    puente,
    agujero,
    delgadas: zonasDelgadas(d, puente),
    chicos: agujerosChicos(d, agujero),
    holgura: holguraRecomendada(m, opciones.maquina),
  }
}
