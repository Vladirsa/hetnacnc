// Tiempo real de máquina a partir del código G: con aceleración, tope de cada eje y velocidad de paso en las esquinas.
// Es el mismo planeador que usa «3 y 4 ejes» (public/cam-lab/lab-02-estrategias.js → planearTiempos); una prueba
// compara los dos para que no se separen. Los datos de la máquina se guardan en el navegador del usuario.

export type Dinamica = {
  /** X y Y: velocidad máxima (mm/min) y aceleración (mm/s²) */
  vxy: number; axy: number
  /** Z */
  vz: number; az: number
  /** eje giratorio: °/min y °/s² */
  va: number; aa: number
  /** true = velocidad constante (G64); false = parada exacta (G61) */
  cv: boolean
  /** redondeo de esquina (mm) */
  tol: number
  /** ajuste con cronómetro (1 = sin ajuste) */
  k: number
}
export const DINAMICA_DEF: Dinamica = { vxy: 6000, axy: 500, vz: 3500, az: 400, va: 4500, aa: 450, cv: true, tol: 0.05, k: 1 }
export const LLAVE_DINAMICA = "hetna_lab_dinamica_v1"
const TOPES: Record<Exclude<keyof Dinamica, "cv">, [number, number]> = { vxy: [100, 200000], vz: [50, 200000], va: [50, 2000000], axy: [5, 50000], az: [5, 50000], aa: [5, 500000], tol: [0.001, 5], k: [0.2, 5] }

/** Datos de máquina saneados (lo que venga de fuera: navegador o petición). */
export function limpiarDinamica(g: unknown): Dinamica {
  const d = { ...DINAMICA_DEF }
  if (g && typeof g === "object") {
    const o = g as Record<string, unknown>
    if (typeof o.cv === "boolean") d.cv = o.cv
    for (const k of Object.keys(TOPES) as (keyof typeof TOPES)[]) {
      const v = Number(o[k])
      if (Number.isFinite(v) && v > 0) d[k] = Math.min(TOPES[k][1], Math.max(TOPES[k][0], v))
    }
  }
  return d
}
export function leerDinamica(): Dinamica {
  try {
    return limpiarDinamica(JSON.parse(localStorage.getItem(LLAVE_DINAMICA) || "null"))
  } catch {
    return { ...DINAMICA_DEF }
  }
}
export function guardarDinamica(d: Dinamica) {
  try {
    localStorage.setItem(LLAVE_DINAMICA, JSON.stringify(limpiarDinamica(d)))
  } catch {}
}

/** ¿Sólo cambió el ajuste con cronómetro? Entonces el tiempo se puede reescalar sin volver a calcular el programa. */
export function soloCambioAjuste(a: Dinamica | null, b: Dinamica): boolean {
  return !!a && (Object.keys(b) as (keyof Dinamica)[]).every((k) => k === "k" || a[k] === b[k])
}

/** Minutos de un tramo de largo s: entra a ve, sale a vx, tope v, aceleración a (trapecio, o triángulo si no alcanza el tope). */
export function tiempoTramo(s: number, ve: number, vx: number, v: number, a: number): number {
  if (!(s > 0)) return 0
  const vp = Math.max(ve, vx, Math.min(v, Math.sqrt(Math.max(0, (2 * a * s + ve * ve + vx * vx) / 2))))
  const sAcc = (vp * vp - ve * ve) / (2 * a), sDec = (vp * vp - vx * vx) / (2 * a)
  return (vp - ve) / a + (vp - vx) / a + Math.max(0, s - sAcc - sDec) / Math.max(vp, 1e-9)
}

/** Un movimiento: lo que avanza cada eje (X, Y, Z en mm; del 4.º en adelante, grados) y sus minutos «de papel». */
export type Tramo = { d: number[]; t0: number; paro?: boolean }

/** Minutos reales de cada tramo (sin el ajuste k). Un paro (pausa, cambio de fresa) conserva su t0 y obliga a frenar. */
export function planear(tramos: Tramo[], din: Dinamica): Float64Array {
  const n = tramos.length, out = new Float64Array(n), L = new Float64Array(n), V = new Float64Array(n), A = new Float64Array(n)
  const U: (number[] | null)[] = new Array(n).fill(null)
  const vmax = [din.vxy, din.vxy, din.vz], amax = [din.axy * 3600, din.axy * 3600, din.az * 3600]
  for (let i = 0; i < n; i++) {
    const t = tramos[i]
    if (t.paro || !(t.t0 > 0)) continue
    const len = Math.hypot(...t.d)
    if (!(len > 1e-9)) continue
    let v = len / t.t0, ac = Infinity
    for (let c = 0; c < t.d.length; c++) {
      const r = Math.abs(t.d[c]) / len
      if (r < 1e-9) continue
      const vm = c < 3 ? vmax[c] : din.va, am = c < 3 ? amax[c] : din.aa * 3600
      if (vm / r < v) v = vm / r
      if (am / r < ac) ac = am / r
    }
    L[i] = len; V[i] = v; A[i] = ac; U[i] = t.d.map((x) => x / len)
  }
  const sig = new Int32Array(n).fill(-1)
  for (let i = n - 1, nx = -1; i >= 0; i--) {
    sig[i] = nx
    if (tramos[i].paro) nx = -1
    else if (L[i] > 0) nx = i
  }
  const vj = new Float64Array(n)
  for (let i = 0; i < n; i++) {
    if (!(L[i] > 0)) continue
    const j = sig[i]
    if (j < 0 || !din.cv) continue
    const u = U[i]!, w = U[j]!
    let cs = 0
    for (let c = 0; c < Math.max(u.length, w.length); c++) cs += (u[c] || 0) * (w[c] || 0)
    let v = Math.min(V[i], V[j])
    if (cs < 0.999999) {
      if (cs <= -0.999999) v = 0
      else {
        const s2 = Math.sqrt(0.5 * (1 + cs))
        v = Math.min(v, Math.sqrt((Math.min(A[i], A[j]) * din.tol * s2) / (1 - s2)))
      }
    }
    vj[i] = v
  }
  const idx: number[] = []
  for (let i = 0; i < n; i++) if (L[i] > 0) idx.push(i)
  for (let q = idx.length - 2; q >= 0; q--) {
    const i = idx[q], j = idx[q + 1], lim = Math.sqrt(vj[j] * vj[j] + 2 * A[j] * L[j])
    if (vj[i] > lim) vj[i] = lim
  }
  let ve = 0
  for (const i of idx) {
    const lim = Math.sqrt(ve * ve + 2 * A[i] * L[i])
    if (vj[i] > lim) vj[i] = lim
    out[i] = tiempoTramo(L[i], ve, vj[i], V[i], A[i])
    ve = vj[i]
  }
  for (let i = 0; i < n; i++) if (tramos[i].paro) out[i] = tramos[i].t0
  return out
}

export type OpcionesGcode = {
  /** Mach3 con «Use Radius for Feedrate»: su «Rotation Radius» (mm). El control le suma la Z y con ese radio convierte grados a mm. 0 o vacío = apagado. */
  radioMach3?: number
}
export type TiempoGcode = { minutos: number; minutosSinAjuste: number; minutosPapel: number; tramos: number }

/**
 * Tiempo real de un programa G (G0/G1, G93/G94, G4, ejes X Y Z y giratorio A/B/C).
 * «De papel» = lo que tardaría si la máquina fuera siempre a la F pedida (los rápidos, al tope de sus ejes).
 */
export function tiempoRealDeGcode(gcode: string, dinEntrada: Dinamica, op: OpcionesGcode = {}): TiempoGcode {
  const din = limpiarDinamica(dinEntrada), radio = op.radioMach3 && op.radioMach3 > 0 ? op.radioMach3 : 0
  const tramos: Tramo[] = []
  const p = [0, 0, 0, 0]
  let f = 0, g93 = false, modo = -1, papel = 0
  for (const cruda of gcode.split(/\r?\n/)) {
    const l = cruda.replace(/\(.*?\)/g, "").replace(/;.*$/, "").trim().toUpperCase()
    if (!l || l === "%" || /^O\d+/.test(l)) continue
    if (/\bG93\b/.test(l)) g93 = true
    if (/\bG94\b/.test(l)) g93 = false
    const val = (e: string) => {
      const m = new RegExp(`${e}\\s*(-?\\d*\\.?\\d+)`).exec(l)
      return m ? Number(m[1]) : undefined
    }
    if (/\bG0?4\b/.test(l)) { // pausa: P en segundos (o en milisegundos si es un número grande)
      const P = val("P") ?? val("X") ?? 0
      const t0 = (P > 60 ? P / 1000 : P) / 60
      if (t0 > 0) { tramos.push({ d: [], t0, paro: true }); papel += t0 }
      continue
    }
    if (/\bG92(\.1)?\b/.test(l)) { // reinicia la cuenta del eje giratorio: no es movimiento
      const na = val("A") ?? val("B") ?? val("C")
      if (/\bG92\.1\b/.test(l)) continue
      if (na !== undefined) p[3] = na
      continue
    }
    if (/\bM0?[016]\b/.test(l) && !/\bM0?3\b/.test(l)) tramos.push({ d: [], t0: 0, paro: true }) // paro de programa o cambio de fresa
    const g = /\bG0?([0123])\b/.exec(l)
    if (g) modo = Number(g[1])
    const nf = val("F")
    if (nf !== undefined) f = nf
    const q = [val("X") ?? p[0], val("Y") ?? p[1], val("Z") ?? p[2], val("A") ?? val("B") ?? val("C") ?? p[3]]
    const d = q.map((v, c) => v - p[c])
    const circuloCompleto = modo >= 2 && (val("I") !== undefined || val("J") !== undefined)
    if (modo < 0 || (d.every((v) => v === 0) && !circuloCompleto) || d.some((v) => !Number.isFinite(v))) continue
    if (modo >= 2) {
      // arco en el plano XY (centro con I J desde el punto de inicio, o radio R): se parte en cuerdas cortas
      const I = val("I"), J = val("J"), R = val("R"), horario = modo === 2
      let cx: number, cy: number
      if (I !== undefined || J !== undefined) { cx = p[0] + (I ?? 0); cy = p[1] + (J ?? 0) }
      else if (R !== undefined && Math.hypot(d[0], d[1]) > 1e-9) {
        const c = Math.hypot(d[0], d[1]), h = Math.sqrt(Math.max(0, R * R - (c * c) / 4)), s = (horario ? -1 : 1) * (R < 0 ? -1 : 1)
        cx = p[0] + d[0] / 2 - (s * h * d[1]) / c; cy = p[1] + d[1] / 2 + (s * h * d[0]) / c
      } else { cx = NaN; cy = NaN }
      const r = Math.hypot(p[0] - cx, p[1] - cy)
      if (Number.isFinite(r) && r > 1e-6 && f > 0) {
        const a0 = Math.atan2(p[1] - cy, p[0] - cx)
        let barrido = Math.atan2(q[1] - cy, q[0] - cx) - a0
        if (horario && barrido >= -1e-12) barrido -= 2 * Math.PI
        if (!horario && barrido <= 1e-12) barrido += 2 * Math.PI
        const n = Math.max(2, Math.min(720, Math.ceil(Math.abs(barrido) / (Math.PI / 36))))
        let ax = p[0], ay = p[1]
        for (let k = 1; k <= n; k++) {
          const a = a0 + (barrido * k) / n, bx = k === n ? q[0] : cx + r * Math.cos(a), by = k === n ? q[1] : cy + r * Math.sin(a)
          const dd = [bx - ax, by - ay, d[2] / n, d[3] / n], t0 = Math.hypot(dd[0], dd[1], dd[2]) / f
          if (t0 > 0) { tramos.push({ d: dd, t0 }); papel += t0 }
          ax = bx; ay = by
        }
        p.splice(0, 4, ...q)
        continue
      }
      // arco que no se pudo leer: se cuenta como recta
    }
    p.splice(0, 4, ...q)
    let t0: number
    if (modo === 0) {
      // rápido: cada eje a su tope; el más lento manda
      t0 = Math.max(Math.abs(d[0]) / din.vxy, Math.abs(d[1]) / din.vxy, Math.abs(d[2]) / din.vz, Math.abs(d[3]) / din.va)
    } else if (g93) t0 = f > 0 ? 1 / f : 0
    else {
      const dist = radio > 0 ? Math.hypot(d[0], d[1], d[2], (Math.max(radio + q[2] - d[2] / 2, 0.001) * d[3] * Math.PI) / 180) : Math.hypot(d[0], d[1], d[2], d[3])
      t0 = f > 0 ? dist / f : 0
    }
    if (!(t0 > 0)) continue
    papel += t0
    tramos.push({ d, t0 })
  }
  const real = planear(tramos, din)
  let s = 0
  for (const t of real) s += t
  return { minutos: s * din.k, minutosSinAjuste: s, minutosPapel: papel, tramos: tramos.length }
}
