// Copias y formas especiales del Diseñar (sin pantalla, para poder probarlas).
import { type Forma, type P, aplanar, cajaDe, centro, copiaForma, girar, escalar, linea, mover, nuevoId, offset, restar, transformar } from "./geometria"

/** Punto y dirección (radianes) a una distancia s del inicio, siguiendo la polilínea. */
function sobreCamino(pts: P[], cerrada: boolean, s: number): { p: P; ang: number } {
  const n = pts.length
  const total = cerrada ? n : n - 1
  let resto = s
  for (let i = 0; i < total; i++) {
    const a = pts[i], b = pts[(i + 1) % n]
    const L = Math.hypot(b[0] - a[0], b[1] - a[1])
    if (L < 1e-12) continue
    if (resto <= L + 1e-9 || i === total - 1) {
      const u = Math.min(1, Math.max(0, resto / L))
      return { p: [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u], ang: Math.atan2(b[1] - a[1], b[0] - a[0]) }
    }
    resto -= L
  }
  return { p: pts[0], ang: 0 }
}

export type OpcionesCurva = {
  /** copias nuevas, repartidas a la misma distancia sobre la curva (la primera cae al inicio) */
  n: number
  /** gira cada copia siguiendo la dirección de la curva */
  girar: boolean
  /** tamaño de la última copia respecto a la primera (1 = igual) */
  escalaFin: number
}

/** Copias del grupo a lo largo de una curva. El centro del grupo va sobre la curva. */
export function copiasEnCurva(formas: Forma[], curva: Forma, o: OpcionesCurva): Forma[] {
  const caja = cajaDe(formas)
  const pts = aplanar(curva)
  if (!caja || pts.length < 2) return []
  const n = Math.min(300, Math.max(1, Math.round(o.n)))
  let L = 0
  for (let i = 0; i + 1 < pts.length + (curva.cerrada ? 1 : 0); i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length]
    L += Math.hypot(b[0] - a[0], b[1] - a[1])
  }
  if (L < 1e-9) return []
  const c = centro(caja)
  const paso = n === 1 ? 0 : curva.cerrada ? L / n : L / (n - 1)
  const ang0 = sobreCamino(pts, curva.cerrada, 0).ang
  const out: Forma[] = []
  for (let i = 0; i < n; i++) {
    const { p, ang } = sobreCamino(pts, curva.cerrada, paso * i)
    const k = n === 1 ? 1 : 1 + ((o.escalaFin - 1) * i) / (n - 1)
    const g = nuevoId()
    for (const f of formas) {
      let h = copiaForma(f, true)
      if (Math.abs(k - 1) > 1e-9) h = escalar(h, k, k, c)
      if (o.girar) h = girar(h, ang - ang0, c)
      h = mover(h, p[0] - c[0], p[1] - c[1])
      out.push({ ...h, ...(f.grupo ? { grupo: `${f.grupo}-${g}` } : {}) })
    }
  }
  return out
}

/** Divide formas cerradas con un vector (abierto o cerrado). Deja una rendija de 0.01 mm entre las partes. */
export function dividirConVector(formas: Forma[], cortador: Forma): Forma[] {
  const hilo = offset([cortador], 0.005, "rectas")
  if (!hilo.length) return []
  const out: Forma[] = []
  for (const f of formas) {
    if (!f.cerrada || f.id === cortador.id) continue
    const partes = restar([f], hilo)
    if (partes.length > 1) out.push(...partes)
  }
  return out
}

/** Espiral de Arquímedes desde el radio inicial hasta el final, en N vueltas (ruta abierta). */
export function espiral(c: P, rIni: number, rFin: number, vueltas: number, giro = 0, capa?: string): Forma {
  const v = Math.max(0.25, vueltas)
  const pasos = Math.max(24, Math.ceil(v * 72))
  const pts: P[] = []
  for (let i = 0; i <= pasos; i++) {
    const t = i / pasos
    const r = rIni + (rFin - rIni) * t
    const a = giro + t * v * 2 * Math.PI
    pts.push([c[0] + r * Math.cos(a), c[1] + r * Math.sin(a)])
  }
  return linea(pts, false, capa)
}

/** Inclina (sesga) una forma: "x" desplaza lo de arriba hacia los lados; "y" desplaza lo de la derecha hacia arriba. */
export function inclinar(f: Forma, grados: number, eje: "x" | "y", c: P): Forma {
  const t = Math.tan((Math.max(-80, Math.min(80, grados)) * Math.PI) / 180)
  return transformar(f, ([x, y]) => (eje === "x" ? [x + t * (y - c[1]), y] : [x, y + t * (x - c[0])]))
}

/** Rectángulo inclinado por 3 puntos: a→b es un lado y q da el ancho (de qué lado y cuánto). */
export function rectanguloPor3(a: P, b: P, q: P, capa?: string): Forma | null {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1])
  if (L < 1e-9) return null
  const nx = -(b[1] - a[1]) / L, ny = (b[0] - a[0]) / L
  const w = (q[0] - a[0]) * nx + (q[1] - a[1]) * ny
  if (Math.abs(w) < 1e-9) return null
  return linea([a, b, [b[0] + nx * w, b[1] + ny * w], [a[0] + nx * w, a[1] + ny * w]], true, capa)
}

/** Punto a la distancia s del inicio; pasado el final sigue en línea recta (también antes del inicio). */
function puntoYNormal(pts: P[], cerrada: boolean, s: number): { p: P; n: P } {
  const total = cerrada ? pts.length : pts.length - 1
  let resto = s
  let ultimo = { a: pts[0], b: pts[1] }
  for (let i = 0; i < total; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length]
    const L = Math.hypot(b[0] - a[0], b[1] - a[1])
    if (L < 1e-12) continue
    ultimo = { a, b }
    if (resto < 0 && i === 0) return normalEn(a, b, resto / L)
    if (resto <= L) return normalEn(a, b, resto / L)
    resto -= L
  }
  const L = Math.hypot(ultimo.b[0] - ultimo.a[0], ultimo.b[1] - ultimo.a[1]) || 1
  return normalEn(ultimo.a, ultimo.b, 1 + resto / L)
}
function normalEn(a: P, b: P, u: number): { p: P; n: P } {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
  return { p: [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u], n: [-(b[1] - a[1]) / L, (b[0] - a[0]) / L] }
}

/**
 * Pone formas (un texto, por ejemplo) sobre una curva: lo ancho del dibujo corre a lo largo de la curva y lo alto sale
 * hacia un lado de ella. Deforma cada punto, así que las letras con huecos se mantienen enteras.
 */
export function ajustarACurva(formas: Forma[], curva: Forma, alLado = true): Forma[] {
  const caja = cajaDe(formas)
  const pts = aplanar(curva)
  if (!caja || pts.length < 2) return []
  const signo = alLado ? 1 : -1
  return formas.map((f) =>
    copiaForma(
      transformar(f, ([x, y]) => {
        const { p, n } = puntoYNormal(pts, curva.cerrada, x - caja.x0)
        const h = (y - caja.y0) * signo
        return [p[0] + n[0] * h, p[1] + n[1] * h]
      }),
      true
    )
  )
}
