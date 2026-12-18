// Pincel: de un trazo a mano alzada a un vector con grosor (presión o velocidad) o a una plumilla caligráfica.
import { distSegmento, unirPoligonos, type Forma, type Grosor, type Nodo, type P } from "./geometria"
import { nuevoId } from "./geometria"

export type Muestra = { p: P; presion: number; ms: number }

const dist = (a: P, b: P) => Math.hypot(a[0] - b[0], a[1] - b[1])

/** Quita puntos que casi no aportan (Douglas-Peucker), conservando la presión y el tiempo de los que quedan. */
export function simplificarMuestras(m: Muestra[], tol: number): Muestra[] {
  if (m.length < 3) return m
  const keep = new Array(m.length).fill(false)
  keep[0] = keep[m.length - 1] = true
  const pila: [number, number][] = [[0, m.length - 1]]
  while (pila.length) {
    const [a, b] = pila.pop()!
    let dm = 0, im = -1
    for (let i = a + 1; i < b; i++) {
      const d = distSegmento(m[i].p, m[a].p, m[b].p)
      if (d > dm) {
        dm = d
        im = i
      }
    }
    if (im >= 0 && dm > tol) {
      keep[im] = true
      pila.push([a, im], [im, b])
    }
  }
  return m.filter((_, i) => keep[i])
}

/** Suaviza una polilínea (Chaikin) sin mover sus extremos. */
export function suavizarPuntos(pts: P[], vueltas = 2): P[] {
  let q = pts
  for (let v = 0; v < vueltas && q.length > 2; v++) {
    const n: P[] = [q[0]]
    for (let i = 0; i < q.length - 1; i++) {
      const a = q[i], b = q[i + 1]
      n.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25], [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75])
    }
    n.push(q[q.length - 1])
    q = n
  }
  return q
}

/** ¿El trazo trae presión real (tableta o lápiz)? El ratón da siempre 0 o 0.5. */
export const traePresion = (m: Muestra[]) => m.some((s) => s.presion > 0 && Math.abs(s.presion - 0.5) > 0.02)

/**
 * Perfil de anchura de un trazo a mano: con presión, más presión = más grueso; con ratón, más rápido = más delgado.
 * Los extremos terminan en punta suave.
 */
export function grosorDeTrazo(m: Muestra[], base: number, remate: Grosor["remate"] = "redondo"): Grosor | null {
  if (m.length < 2) return null
  const acum = [0]
  for (let i = 1; i < m.length; i++) acum.push(acum[i - 1] + dist(m[i].p, m[i - 1].p))
  const total = acum[acum.length - 1]
  if (total < 1e-6) return null
  const conPresion = traePresion(m)
  // velocidad típica del trazo, para que "rápido" y "lento" sean relativos a este trazo
  const vel = m.map((s, i) => {
    const a = m[Math.max(0, i - 1)], b = m[Math.min(m.length - 1, i + 1)]
    const dt = Math.max(1, b.ms - a.ms)
    return dist(a.p, b.p) / dt
  })
  const vProm = vel.reduce((x, y) => x + y, 0) / vel.length || 1
  let k = m.map((s, i) => (conPresion ? 0.2 + 0.8 * Math.min(1, s.presion) : Math.max(0.25, Math.min(1.1, 1.25 - 0.5 * (vel[i] / vProm)))))
  // suavizado simple para que no tiemble
  for (let v = 0; v < 2; v++) k = k.map((x, i) => (x + (k[i - 1] ?? x) + (k[i + 1] ?? x)) / 3)
  const pts = m.map((_, i) => {
    const t = acum[i] / total
    const punta = Math.min(1, t / 0.1, (1 - t) / 0.1) // 10 % de cada extremo termina en punta
    return { t, w: Math.max(0.03, base * k[i] * (0.15 + 0.85 * Math.max(0, punta))) }
  })
  // como mucho ~48 puntos de perfil
  const paso = Math.max(1, Math.ceil(pts.length / 48))
  const fin = pts.filter((_, i) => i % paso === 0 || i === pts.length - 1)
  return { pts: fin, remate, esquina: "redonda" }
}

/** El trazo a mano como forma abierta (línea suave) con grosor variable. */
export function formaDeTrazo(m: Muestra[], capa: string, base: number, tolMm: number): Forma | null {
  const s = simplificarMuestras(m, tolMm)
  if (s.length < 2) return null
  const grosor = grosorDeTrazo(m, base)
  if (!grosor) return null
  const pts = suavizarPuntos(s.map((x) => x.p), 2)
  const nodos: Nodo[] = pts.map((p) => ({ p }))
  return { id: nuevoId(), nodos, cerrada: false, capa, grosor }
}

/** Casco convexo de unos puntos (para barrer la plumilla de un punto al siguiente). */
export function cascoConvexo(pts: P[]): P[] {
  const p = [...pts].sort((a, b) => a[0] - b[0] || a[1] - b[1])
  if (p.length < 3) return p
  const cruz = (o: P, a: P, b: P) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])
  const bajo: P[] = []
  for (const q of p) {
    while (bajo.length >= 2 && cruz(bajo[bajo.length - 2], bajo[bajo.length - 1], q) <= 0) bajo.pop()
    bajo.push(q)
  }
  const alto: P[] = []
  for (const q of [...p].reverse()) {
    while (alto.length >= 2 && cruz(alto[alto.length - 2], alto[alto.length - 1], q) <= 0) alto.pop()
    alto.push(q)
  }
  return [...bajo.slice(0, -1), ...alto.slice(0, -1)]
}

/**
 * Plumilla caligráfica: una punta plana de `ancho` mm inclinada `angulo` grados barre el trazo.
 * Resulta grueso cuando el trazo es perpendicular a la punta y fino cuando va a lo largo de ella.
 */
export function plumillaCaligrafica(pts: P[], ancho: number, angulo: number, capa: string): Forma[] {
  if (pts.length < 2 || !(ancho > 0)) return []
  const a = (angulo * Math.PI) / 180
  const ux = Math.cos(a) * (ancho / 2), uy = Math.sin(a) * (ancho / 2)
  const gx = -Math.sin(a) * (ancho * 0.06), gy = Math.cos(a) * (ancho * 0.06) // grosor mínimo de la punta
  const punta = (c: P): P[] => [[c[0] - ux - gx, c[1] - uy - gy], [c[0] + ux - gx, c[1] + uy - gy], [c[0] + ux + gx, c[1] + uy + gy], [c[0] - ux + gx, c[1] - uy + gy]]
  const polys: P[][] = []
  for (let i = 0; i < pts.length - 1; i++) polys.push(cascoConvexo([...punta(pts[i]), ...punta(pts[i + 1])]))
  return unirPoligonos(polys, capa)
}
