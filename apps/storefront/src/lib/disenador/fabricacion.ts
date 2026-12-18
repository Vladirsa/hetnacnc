// Funciones del Diseñar pensadas para fabricar: ranura, chaflán, extender, esquina de perro y revisor de diseño.
// Todo en milímetros, sin pantalla (así se puede probar).
import { type Capa, type Forma, type Hoja, type Nodo, type P, operacionDe, aplanar, areaPts, cajaDe, circulo, copiaNodo, distSegmento, duplicados, nuevoId, offset, puntoEnPoligono, restar, soldar } from "./geometria"

const K = 0.5522847498 // manija de un cuarto de círculo

// ---------------------------------------------------------------------
// Ranura: rectángulo con los dos extremos redondos (centro a centro + ancho)
// ---------------------------------------------------------------------
export function ranura(a: P, b: P, ancho: number, capa = "corte"): Forma | null {
  const r = ancho / 2
  if (!(r > 1e-6)) return null
  const L = Math.hypot(b[0] - a[0], b[1] - a[1])
  if (L < 1e-6) return circulo(a[0], a[1], r, capa)
  const d: P = [(b[0] - a[0]) / L, (b[1] - a[1]) / L]
  const n: P = [-d[1], d[0]]
  const en = (c: P, dk: number, nk: number): P => [c[0] + d[0] * dk + n[0] * nk, c[1] + d[1] * dk + n[1] * nk]
  const k = K * r
  const nodos: Nodo[] = [
    { p: en(a, 0, r), a: en(a, -k, r) },
    { p: en(b, 0, r), b: en(b, k, r) },
    { p: en(b, r, 0), a: en(b, r, k), b: en(b, r, -k) },
    { p: en(b, 0, -r), a: en(b, k, -r) },
    { p: en(a, 0, -r), b: en(a, -k, -r) },
    { p: en(a, -r, 0), a: en(a, -r, -k), b: en(a, -r, k) },
  ]
  return { id: nuevoId(), nodos, cerrada: true, capa }
}

// ---------------------------------------------------------------------
// Chaflán: corta una esquina recta con una línea a "dist" mm de la esquina por cada lado
// ---------------------------------------------------------------------
export function chaflan(f: Forma, i: number, dist: number): Forma | null {
  const n = f.nodos, N = n.length
  if (!(dist > 0) || i < 0 || i >= N) return null
  if (!(f.cerrada || (i > 0 && i < N - 1))) return null
  const cur = n[i]
  const prev = n[(i - 1 + N) % N], next = n[(i + 1) % N]
  if (cur.a || cur.b || prev.b || next.a) return null // sólo esquinas rectas
  const v1: P = [prev.p[0] - cur.p[0], prev.p[1] - cur.p[1]]
  const v2: P = [next.p[0] - cur.p[0], next.p[1] - cur.p[1]]
  const l1 = Math.hypot(...v1), l2 = Math.hypot(...v2)
  if (l1 < 1e-9 || l2 < 1e-9) return null
  const t1 = Math.min(dist, l1 / 2), t2 = Math.min(dist, l2 / 2)
  const pA: P = [cur.p[0] + (v1[0] / l1) * t1, cur.p[1] + (v1[1] / l1) * t1]
  const pB: P = [cur.p[0] + (v2[0] / l2) * t2, cur.p[1] + (v2[1] / l2) * t2]
  return { ...f, nodos: [...n.slice(0, i).map(copiaNodo), { p: pA }, { p: pB }, ...n.slice(i + 1).map(copiaNodo)] }
}

// ---------------------------------------------------------------------
// Extender: alarga el último tramo recto de un vector abierto hasta el primer vector que cruce
// ---------------------------------------------------------------------
export function extender(f: Forma, extremo: "inicio" | "fin", otras: Forma[]): Forma | null {
  if (f.cerrada || f.nodos.length < 2) return null
  const n = f.nodos, N = n.length
  const iE = extremo === "fin" ? N - 1 : 0
  const iV = extremo === "fin" ? N - 2 : 1
  const e = n[iE], v = n[iV]
  if (e.a || e.b || v.a || v.b) return null // sólo tramos rectos
  const l = Math.hypot(e.p[0] - v.p[0], e.p[1] - v.p[1])
  if (l < 1e-9) return null
  const dx = (e.p[0] - v.p[0]) / l, dy = (e.p[1] - v.p[1]) / l
  let mejor = Infinity
  for (const g of otras) {
    if (g.id === f.id) continue
    const pts = aplanar(g)
    const total = g.cerrada ? pts.length : pts.length - 1
    for (let k = 0; k < total; k++) {
      const P0 = pts[k], P1 = pts[(k + 1) % pts.length]
      const sx = P1[0] - P0[0], sy = P1[1] - P0[1]
      const den = dx * sy - dy * sx
      if (Math.abs(den) < 1e-12) continue
      const qx = P0[0] - e.p[0], qy = P0[1] - e.p[1]
      const t = (qx * sy - qy * sx) / den
      const u = (qx * dy - qy * dx) / den
      if (t > 1e-6 && u >= -1e-9 && u <= 1 + 1e-9 && t < mejor) mejor = t
    }
  }
  if (!Number.isFinite(mejor)) return null
  const nuevo: Nodo = { p: [e.p[0] + dx * mejor, e.p[1] + dy * mejor] }
  return { ...f, nodos: n.map((x, k) => (k === iE ? nuevo : copiaNodo(x))) }
}

// ---------------------------------------------------------------------
// Esquina de perro: la fresa es redonda y no llega al fondo de una esquina interior.
// Se hace un hueco extra del tamaño de la fresa en la esquina para que la pieza encaje.
//  - "hueco": la forma es un hueco o cajeado (se vacía por dentro): se agrega el círculo en cada esquina aguda.
//  - "pieza": la forma es la pieza (se corta por fuera): se quita el círculo en cada esquina entrante.
// ---------------------------------------------------------------------
export type ModoPerro = "hueco" | "pieza"

/** Vértices rectos de la forma donde la fresa deja la esquina redondeada. */
export function esquinasDificiles(f: Forma, modo: ModoPerro): P[] {
  if (!f.cerrada || f.nodos.length < 3) return []
  const signo = Math.sign(areaPts(aplanar(f))) || 1
  const n = f.nodos, N = n.length
  const out: P[] = []
  for (let i = 0; i < N; i++) {
    const cur = n[i], prev = n[(i - 1 + N) % N], next = n[(i + 1) % N]
    if (cur.a || cur.b || prev.b || next.a) continue
    const ax = cur.p[0] - prev.p[0], ay = cur.p[1] - prev.p[1]
    const bx = next.p[0] - cur.p[0], by = next.p[1] - cur.p[1]
    if (Math.hypot(ax, ay) < 1e-9 || Math.hypot(bx, by) < 1e-9) continue
    const cruz = ax * by - ay * bx
    const giro = Math.abs(Math.atan2(cruz, ax * bx + ay * by))
    if (giro < (10 * Math.PI) / 180) continue // casi recto: no es esquina
    const convexa = cruz * signo > 0
    if ((modo === "hueco") === convexa) out.push([cur.p[0], cur.p[1]])
  }
  return out
}

export function esquinasDePerro(f: Forma, r: number, modo: ModoPerro): Forma[] {
  const vs = esquinasDificiles(f, modo)
  if (!vs.length || !(r > 0)) return [f]
  const circulos = vs.map((v) => circulo(v[0], v[1], r, f.capa))
  const sol = modo === "hueco" ? soldar([f, ...circulos]) : restar([f], circulos)
  return sol.length ? sol : [f]
}

// ---------------------------------------------------------------------
// Revisor de diseño: avisa de lo que la fresa o la hoja no van a poder hacer
// ---------------------------------------------------------------------
export type Aviso = {
  id: string
  nivel: "error" | "aviso"
  /** texto en español con {n}, {d}, {r} para los números (así se traduce) */
  clave: string
  datos: Record<string, string | number>
  formas: string[]
  arreglo?: "perro"
}

const redondear = (x: number) => Math.round(x * 100) / 100

export function revisarDiseno(formas: Forma[], capas: Capa[], hoja: Hoja, fresa: number, paredMin = 1.5): Aviso[] {
  const maquinan = new Set(capas.filter((c) => c.maquinar && c.visible).map((c) => c.id))
  const fs = formas.filter((f) => maquinan.has(f.capa))
  const op = new Map(capas.map((c) => [c.id, operacionDe(c)]))
  const opDe = (f: Forma) => op.get(f.capa) ?? f.capa
  const avisos: Aviso[] = []
  const d = redondear(fresa)
  const r = fresa / 2

  // 1) abiertos donde se necesita zona cerrada
  const abiertos = fs.filter((f) => !f.cerrada && opDe(f) === "cajeado")
  if (abiertos.length) avisos.push({ id: "abiertos", nivel: "error", clave: "Hay {n} vectores abiertos en Cajeado: ciérralos para poder vaciar la zona.", datos: { n: abiertos.length }, formas: abiertos.map((f) => f.id) })

  // 2) huecos: todo lo cerrado en Cajeado y lo cerrado dentro de otra forma de Corte
  const cerradas = fs.filter((f) => f.cerrada && f.nodos.length >= 3)
  const poligonos = new Map(cerradas.map((f) => [f.id, aplanar(f, 0.05)] as const))
  const esHueco = (f: Forma) => {
    if (opDe(f) === "cajeado") return true
    if (opDe(f) !== "corte") return false
    const p0 = poligonos.get(f.id)![0]
    const a = Math.abs(areaPts(poligonos.get(f.id)!))
    return cerradas.some((g) => g.id !== f.id && g.capa === f.capa && Math.abs(areaPts(poligonos.get(g.id)!)) > a && puntoEnPoligono(p0, poligonos.get(g.id)!))
  }
  const huecos = cerradas.filter(esHueco)

  if (r > 0) {
    const noCabe = huecos.filter((f) => offset([f], -r).length === 0)
    if (noCabe.length) avisos.push({ id: "nocabe", nivel: "error", clave: "{n} huecos son más angostos que la fresa de {d} mm: la fresa no cabe.", datos: { n: noCabe.length, d }, formas: noCabe.map((f) => f.id) })

    const conEsquinas = huecos.filter((f) => !noCabe.includes(f) && esquinasDificiles(f, "hueco").length > 0)
    const total = conEsquinas.reduce((s, f) => s + esquinasDificiles(f, "hueco").length, 0)
    if (total) avisos.push({ id: "esquinas", nivel: "aviso", clave: "{n} esquinas interiores agudas: la fresa de {d} mm las deja redondeadas (radio {r} mm). Usa «Esquina de perro» o una fresa más chica.", datos: { n: total, d, r: redondear(r) }, formas: conEsquinas.map((f) => f.id), arreglo: "perro" })

    const chicos = fs.filter((f) => {
      if (opDe(f) !== "barrenos" || !f.cerrada) return false
      const c = cajaDe([f])
      return !!c && Math.max(c.x1 - c.x0, c.y1 - c.y0) < fresa - 0.01
    })
    if (chicos.length) avisos.push({ id: "barrenos", nivel: "aviso", clave: "{n} barrenos son más chicos que la fresa de {d} mm: hazlos con broca.", datos: { n: chicos.length, d }, formas: chicos.map((f) => f.id) })
  }

  // 2b) paredes delgadas: material que queda entre un hueco y otro hueco, o entre un hueco y el borde de su pieza
  const distPoli = (a: P[], b: P[]) => {
    const paso = Math.max(1, Math.ceil(a.length / 150))
    let m = Infinity
    for (let i = 0; i < a.length; i += paso) {
      for (let j = 0; j < b.length; j++) {
        const dd = distSegmento(a[i], b[j], b[(j + 1) % b.length])
        if (dd < m) m = dd
      }
    }
    return m
  }
  if (paredMin > 0) {
    const finas = new Set<string>()
    let nFinas = 0
    for (const h of huecos) {
      const ph = poligonos.get(h.id)!
      const ah = Math.abs(areaPts(ph))
      for (const o of cerradas) {
        if (o.id === h.id) continue
        const po = poligonos.get(o.id)!
        const otroHueco = huecos.includes(o)
        if (otroHueco && o.id < h.id) continue // cada par una sola vez
        const contiene = !otroHueco && opDe(o) === "corte" && Math.abs(areaPts(po)) > ah && puntoEnPoligono(ph[0], po)
        if (!otroHueco && !contiene) continue
        const dist = Math.min(distPoli(ph, po), distPoli(po, ph))
        if (dist > 0.02 && dist < paredMin) {
          nFinas++
          finas.add(h.id)
          finas.add(o.id)
        }
      }
    }
    if (nFinas) avisos.push({ id: "delgadas", nivel: "aviso", clave: "{n} paredes más delgadas que {d} mm entre huecos o bordes: se pueden romper al cortar.", datos: { n: nFinas, d: redondear(paredMin) }, formas: [...finas] })
  }

  // 3) fuera de la hoja
  const fuera = fs.filter((f) => {
    const c = cajaDe([f])
    return !!c && (c.x0 < -0.01 || c.y0 < -0.01 || c.x1 > hoja.ancho + 0.01 || c.y1 > hoja.alto + 0.01)
  })
  if (fuera.length) avisos.push({ id: "fuera", nivel: "error", clave: "{n} vectores se salen de la hoja.", datos: { n: fuera.length }, formas: fuera.map((f) => f.id) })

  // 4) repetidos (se cortarían dos veces)
  const repetidos = duplicados(fs)
  if (repetidos.length) avisos.push({ id: "repetidos", nivel: "aviso", clave: "{n} vectores repetidos: se cortarían dos veces.", datos: { n: repetidos.length }, formas: repetidos })

  // 5) basura diminuta
  const diminutos = fs.filter((f) => {
    const c = cajaDe([f])
    return !!c && c.x1 - c.x0 < 0.3 && c.y1 - c.y0 < 0.3
  })
  if (diminutos.length) avisos.push({ id: "diminutos", nivel: "aviso", clave: "{n} vectores diminutos (menos de 0.3 mm): seguramente son basura.", datos: { n: diminutos.length }, formas: diminutos.map((f) => f.id) })

  return avisos
}
