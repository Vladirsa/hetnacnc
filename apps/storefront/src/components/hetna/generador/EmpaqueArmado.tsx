// Dibujo isométrico de cada empaque YA ARMADO (cortado, doblado y pegado),
// para que el usuario vea qué sale de la plantilla plana. Es un SVG en línea,
// sin imágenes: trazo en currentColor y caras con 3 tonos mezclados con el
// fondo (--empaque-fondo, blanco por omisión; en el estudio oscuro se cambia).
// Hay un dibujo por generador (Record<Gen, …>: si falta uno, tsc avisa).
import type { Datos, Gen } from "@/lib/generador/empaques"

type V = [number, number, number]
type P2 = [number, number]
type XY = [number, number]
type Tono = 0 | 1 | 2 | 3

type Trazo = {
  pts: P2[]
  cerrado: boolean
  tono?: Tono // relleno (sin tono: sólo línea)
  fino?: boolean // líneas de detalle
  grueso?: boolean // listones y asas
  sinBorde?: boolean
}

const C30 = Math.cos(Math.PI / 6)
// x hacia abajo a la derecha, y hacia abajo a la izquierda, z hacia arriba
const proy = ([x, y, z]: V): P2 => [(x - y) * C30, (x + y) * 0.5 - z]
const VISTA: V = [1, 1, 1] // dirección hacia quien mira
const punto = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]

// normal por el método de Newell (sirve para polígonos no planos)
function normal(pts: V[]): V {
  let nx = 0, ny = 0, nz = 0
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length]
    nx += (a[1] - b[1]) * (a[2] + b[2])
    ny += (a[2] - b[2]) * (a[0] + b[0])
    nz += (a[0] - b[0]) * (a[1] + b[1])
  }
  const l = Math.hypot(nx, ny, nz) || 1
  return [nx / l, ny / l, nz / l]
}

// tono según hacia dónde ve la cara: arriba claro, izquierda medio, derecha oscuro
function tonoDe(n: V): Tono {
  if (punto(n, VISTA) < 0) n = [-n[0], -n[1], -n[2]]
  if (n[2] > 0.72) return 0
  return n[0] - n[1] > 0.12 ? 2 : 1
}

class Lienzo {
  trazos: Trazo[] = []
  cara(pts: V[], tono?: Tono, o: Partial<Trazo> = {}) {
    this.trazos.push({ pts: pts.map(proy), cerrado: true, tono: tono ?? tonoDe(normal(pts)), ...o })
  }
  linea(pts: V[], o: Partial<Trazo> = {}) {
    this.trazos.push({ pts: pts.map(proy), cerrado: false, ...o })
  }
  contorno(pts: V[], o: Partial<Trazo> = {}) {
    this.trazos.push({ pts: pts.map(proy), cerrado: true, ...o })
  }
}

// ── Figuras planas (en el plano xy) ──────────────────────────────────────────
const area = (p: XY[]) => p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a[0] * b[1] - b[0] * a[1] }, 0) / 2
const ccw = (p: XY[]) => (area(p) < 0 ? [...p].reverse() : p)
const escalar = (p: XY[], kx: number, ky = kx): XY[] => p.map(([x, y]) => [x * kx, y * ky])
const girar = (p: XY[], g: number): XY[] => p.map(([x, y]) => [x * Math.cos(g) - y * Math.sin(g), x * Math.sin(g) + y * Math.cos(g)])
const rect = (l: number, w: number): XY[] => [[-l / 2, -w / 2], [l / 2, -w / 2], [l / 2, w / 2], [-l / 2, w / 2]]
const elipse = (rx: number, ry: number, n = 56): XY[] => Array.from({ length: n }, (_, i) => { const t = (i / n) * Math.PI * 2; return [rx * Math.cos(t), ry * Math.sin(t)] })
// polígono regular con una cara hacia quien mira
function regular(n: number, r: number): XY[] {
  const g0 = Math.PI / 4 + Math.PI / n
  return Array.from({ length: n }, (_, i) => { const t = g0 + (i / n) * Math.PI * 2; return [r * Math.cos(t), r * Math.sin(t)] })
}
function estrella(r: number, ri: number, puntas = 5): XY[] {
  return Array.from({ length: puntas * 2 }, (_, i) => {
    const t = Math.PI / 4 + (i / (puntas * 2)) * Math.PI * 2
    const q = i % 2 ? ri : r
    return [q * Math.cos(t), q * Math.sin(t)]
  })
}
function corazon(r: number): XY[] {
  const pts: XY[] = []
  const g = (3 * Math.PI) / 4 // la punta del corazón hacia quien mira
  for (let i = 0; i < 64; i++) {
    const t = (i / 64) * Math.PI * 2
    const x = 16 * Math.sin(t) ** 3
    const y = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)
    const px = (x / 17) * r, py = (y / 17) * r + r * 0.15
    pts.push([px * Math.cos(g) - py * Math.sin(g), px * Math.sin(g) + py * Math.cos(g)])
  }
  return pts
}

// ── Sólidos ──────────────────────────────────────────────────────────────────
// Paredes de una figura levantada de z0 a z1. Las caras contiguas visibles se
// juntan en una sola tira (así las curvas no se llenan de rayas) y se cortan
// en las esquinas marcadas.
type Tira = { pts: V[]; prof: number; n: V }
function paredes(fig: XY[], arriba: XY[], z0: number, z1: number, visibles: boolean): Tira[] {
  const n = fig.length
  const caras = fig.map((a, i) => {
    const b = fig[(i + 1) % n], ta = arriba[i], tb = arriba[(i + 1) % n]
    const q: V[] = [[a[0], a[1], z0], [b[0], b[1], z0], [tb[0], tb[1], z1], [ta[0], ta[1], z1]]
    const nn = normal(q)
    return { q, n: nn, vis: punto(nn, VISTA) > 1e-6 }
  })
  // esquina marcada si las normales giran más de ~22°
  const esquina = (i: number) => punto(caras[i].n, caras[(i + n - 1) % n].n) < 0.93
  // empezar en una cara del otro lado o en una esquina
  let inicio = caras.findIndex((c, i) => c.vis !== visibles || esquina(i))
  if (inicio < 0) inicio = 0
  const tiras: Tira[] = []
  let actual: number[] = []
  const cerrar = () => {
    if (!actual.length) return
    const abajo = actual.map((i) => caras[i].q[0]).concat([caras[actual[actual.length - 1]].q[1]])
    const sube = actual.map((i) => caras[i].q[3]).concat([caras[actual[actual.length - 1]].q[2]]).reverse()
    const m = actual.reduce<V>((s, i) => [s[0] + caras[i].n[0], s[1] + caras[i].n[1], s[2] + caras[i].n[2]], [0, 0, 0])
    const pts = [...abajo, ...sube]
    tiras.push({ pts, n: m, prof: pts.reduce((s, p) => s + p[0] + p[1], 0) / pts.length })
    actual = []
  }
  for (let k = 0; k < n; k++) {
    const i = (inicio + k) % n
    if (caras[i].vis !== visibles) { cerrar(); continue }
    if (esquina(i)) cerrar()
    actual.push(i)
  }
  cerrar()
  return tiras.sort((a, b) => a.prof - b.prof)
}

type OpcSolido = { abierto?: boolean; arriba?: XY[]; sinTapa?: boolean }
// figura levantada (prisma, cilindro, caja…). Con `arriba` la cara de arriba es
// otra figura del mismo número de puntos (tronco, pirámide si es un punto).
function solido(c: Lienzo, figura: XY[], z0: number, z1: number, o: OpcSolido = {}) {
  const fig = ccw(figura)
  const arriba = o.arriba ? (area(figura) < 0 ? [...o.arriba].reverse() : o.arriba) : fig
  if (o.abierto) {
    // por dentro: las paredes de atrás y el piso
    for (const t of paredes(fig, arriba, z0, z1, false)) c.cara(t.pts, 2)
    c.cara(fig.map(([x, y]) => [x, y, z0 + 0.01] as V), 3, { sinBorde: true })
  }
  for (const t of paredes(fig, arriba, z0, z1, true)) c.cara(t.pts, tonoDe(t.n))
  const tapa = arriba.map(([x, y]) => [x, y, z1] as V)
  if (o.abierto) c.contorno(tapa)
  else if (!o.sinTapa) c.cara(tapa, 0)
}
const caja = (c: Lienzo, l: number, w: number, h: number, z0 = 0) => solido(c, rect(l, w), z0, z0 + h)

// medidas de inicio de la plantilla → proporciones del dibujo (sin exagerar)
function prop(valores: number[], min = 0.22): number[] {
  const m = Math.max(...valores)
  return valores.map((x) => 50 * Math.max(min, x / m))
}

type Ctx = { lados: number; m: Partial<Datos> }
const med = (m: Partial<Datos>, c: keyof Datos, def: number) => {
  const x = Number(m[c])
  return Number.isFinite(x) && x > 0 ? x : def
}

// caja con tapa suelta encima (redonda, corazón, estrella, rombo…)
function conTapa(c: Lienzo, fig: XY[], h: number, hT: number, holgura = 1.07) {
  solido(c, fig, 0, h)
  solido(c, escalar(fig, holgura), h - hT, h + 0.8)
}

// listón de un trazo (asa, moño)
const arco = (cx: number, y: number, z: number, ancho: number, alto: number, n = 20): V[] =>
  Array.from({ length: n + 1 }, (_, i) => { const t = (i / n) * Math.PI; return [cx - (ancho / 2) * Math.cos(t), y, z + alto * Math.sin(t)] as V })

// ── Dibujos por generador ────────────────────────────────────────────────────
const DIBUJOS: Record<Gen, (c: Lienzo, x: Ctx) => void> = {
  caja(c, { m }) {
    const [l, w, h] = prop([med(m, "largo", 80), med(m, "ancho", 50), med(m, "alto", 120)])
    caja(c, l, w, h)
    // lengüeta de cierre metida al frente y la ranura del pulgar
    const y = w / 2, z = h
    c.linea([[-l / 2 + 2, y - w * 0.18, z], [l / 2 - 2, y - w * 0.18, z]], { fino: true })
    c.linea(Array.from({ length: 13 }, (_, i) => { const t = (i / 12) * Math.PI; return [l * 0.12 * Math.cos(t), y, z - l * 0.1 * Math.sin(t)] as V }), { fino: true })
  },
  cajaVentana(c, { m }) {
    const [l, w, h] = prop([med(m, "largo", 100), med(m, "ancho", 60), med(m, "alto", 120)])
    caja(c, l, w, h)
    // ventana en la cara grande (y = w/2)
    const mg = Math.min(l, h) * 0.18
    const y = w / 2
    const v: V[] = [[-l / 2 + mg, y, mg], [l / 2 - mg, y, mg], [l / 2 - mg, y, h - mg], [-l / 2 + mg, y, h - mg]]
    c.cara(v, 0)
    c.linea([[-l / 2 + mg * 1.6, y, h - mg * 1.6], [-l / 2 + mg * 2.6, y, h - mg * 2.8]], { fino: true })
    c.linea([[-l / 2 + mg * 1.6, y, h - mg * 2.6], [-l / 2 + mg * 2, y, h - mg * 3.2]], { fino: true })
  },
  tapaFondo(c, { m }) {
    const [l, w, h, t] = prop([med(m, "largo", 120), med(m, "ancho", 90), med(m, "alto", 50), med(m, "altoTapa", 25)], 0.18)
    const hh = h + 1
    caja(c, l, w, hh)
    solido(c, rect(l * 1.06, w * 1.08), hh - t, hh + 1)
  },
  bandeja(c, { m }) {
    const [l, w, h] = prop([med(m, "largo", 150), med(m, "ancho", 100), med(m, "alto", 40)])
    solido(c, rect(l, w), 0, h, { abierto: true })
  },
  bisagra(c, { m }) {
    const [l, w, h] = prop([med(m, "largo", 120), med(m, "ancho", 90), med(m, "alto", 50)], 0.18)
    // tapa abierta, unida al borde de atrás
    const g = (100 * Math.PI) / 180
    const uy = w * Math.cos(g), uz = w * Math.sin(g)
    const y0 = -w / 2
    c.cara([[-l / 2, y0, h], [l / 2, y0, h], [l / 2, y0 + uy, h + uz], [-l / 2, y0 + uy, h + uz]], 1)
    // ceja de la tapa
    const f = Math.min(h * 0.6, w * 0.2)
    c.cara([[-l / 2, y0 + uy, h + uz], [l / 2, y0 + uy, h + uz], [l / 2, y0 + uy + f, h + uz + f * 0.15], [-l / 2, y0 + uy + f, h + uz + f * 0.15]], 0)
    solido(c, rect(l, w), 0, h, { abierto: true })
  },
  pillow(c, { m }) {
    const [l, w] = prop([med(m, "largo", 100), med(m, "ancho", 70)])
    const t = w * 0.3 // panza de cada cara
    const d = l * 0.13 // cuánto entran los dobleces curvos
    const N = 20
    const vs = Array.from({ length: N + 1 }, (_, i) => -1 + (2 * i) / N)
    // doblez curvo de cada punta (sube a la panza) y orilla recta donde cierra
    const doblez = (s: number): V[] => vs.map((v) => [s * (l / 2 - d * (1 - v * v)), (v * w) / 2, t + t * (1 - v * v)] as V)
    const orilla = (s: number): V[] => [[s * l / 2, -w / 2, t], [s * l / 2, w / 2, t]]
    // solapa de la punta de atrás, la cara de arriba y la solapa de enfrente
    c.cara([...doblez(-1), ...orilla(-1).reverse()], 1)
    // la cara de abajo asoma bajo la orilla larga de enfrente
    c.cara([...vs.map((v) => [-(l / 2 - d * (1 - v * v)), (v * w) / 2, t - t * (1 - v * v)] as V).slice(N / 2), ...vs.map((v) => [l / 2 - d * (1 - v * v), (v * w) / 2, t - t * (1 - v * v)] as V).slice(N / 2).reverse()], 1)
    const dAbajo: V[] = vs.map((v) => [l / 2 - d * (1 - v * v), (v * w) / 2, t - t * (1 - v * v)] as V)
    c.cara([...dAbajo, ...orilla(1).reverse()], 2)
    c.cara([...doblez(-1), ...doblez(1).reverse()], 0)
    c.cara([...doblez(1), ...orilla(1).reverse()], 2)
  },
  cajon(c, { m }) {
    const [l, w, h] = prop([med(m, "largo", 100), med(m, "ancho", 60), med(m, "alto", 25)], 0.2)
    // funda
    caja(c, l, w, h)
    // boca de la funda (se ve oscura) y el cajón jalado hacia la derecha
    const x0 = l / 2, s = l * 0.42, e = 1.4
    c.cara([[x0, -w / 2 + e, e], [x0, w / 2 - e, e], [x0, w / 2 - e, h - e], [x0, -w / 2 + e, h - e]], 3)
    const ws = w - 2 * e, hs = h - 2 * e
    // pared lejana del cajón por dentro, piso, y luego las de fuera
    c.cara([[x0, -ws / 2, e], [x0 + s, -ws / 2, e], [x0 + s, -ws / 2, e + hs], [x0, -ws / 2, e + hs]], 3)
    c.cara([[x0, -ws / 2, e], [x0 + s, -ws / 2, e], [x0 + s, ws / 2, e], [x0, ws / 2, e]], 2)
    c.cara([[x0, ws / 2, e], [x0 + s, ws / 2, e], [x0 + s, ws / 2, e + hs], [x0, ws / 2, e + hs]], 1)
    c.cara([[x0 + s, -ws / 2, e], [x0 + s, ws / 2, e], [x0 + s, ws / 2, e + hs], [x0 + s, -ws / 2, e + hs]], 2)
  },
  cartas(c, { m }) {
    const [l, w, h] = prop([med(m, "largo", 64), med(m, "ancho", 23), med(m, "alto", 90)], 0.24)
    caja(c, l, w, h)
    // muesca para el pulgar en la cara grande, arriba
    const y = w / 2, r = l * 0.16
    c.cara(Array.from({ length: 15 }, (_, i) => { const t = (i / 14) * Math.PI; return [r * Math.cos(t), y, h - r * Math.sin(t)] as V }), 3)
    // la baraja asomando por la muesca
    c.linea([[-r * 0.9, y - 0.6, h - r * 0.45], [r * 0.9, y - 0.6, h - r * 0.45]], { fino: true })
  },
  cilindro(c, { m }) {
    const [d, h] = prop([med(m, "ancho", 70), med(m, "alto", 120)], 0.26)
    const r = d / 2
    solido(c, elipse(r, r), 0, h)
    // la tapa: línea un poco abajo del borde, sólo al frente
    const zt = h - Math.min(h * 0.16, r * 0.8)
    c.linea(Array.from({ length: 29 }, (_, i) => { const t = -Math.PI / 4 + (i / 28) * Math.PI; return [r * Math.cos(t), r * Math.sin(t), zt] as V }))
  },
  corazon(c, { m }) {
    const [d, h, t] = prop([med(m, "largo", 130), med(m, "alto", 50), med(m, "altoTapa", 20)], 0.16)
    conTapa(c, corazon(d / 2), h, t, 1.06)
  },
  envio(c, { m }) {
    const [l, w, h] = prop([med(m, "largo", 250), med(m, "ancho", 180), med(m, "alto", 80)], 0.22)
    caja(c, l, w, h)
    // la tapa cae por el frente como ceja; las orejas entran por los lados
    const y = w / 2, f = h * 0.32
    c.cara([[-l / 2, y + 0.6, h], [l / 2, y + 0.6, h], [l / 2, y + 0.6, h - f], [-l / 2, y + 0.6, h - f]], 1)
    c.linea([[-l * 0.12, y + 0.6, h - f], [l * 0.12, y + 0.6, h - f]], { fino: true })
    // etiqueta de envío arriba
    const ex = l * 0.18, ey = w * 0.2
    c.cara([[ex - l * 0.15, -ey - w * 0.14, h], [ex + l * 0.15, -ey - w * 0.14, h], [ex + l * 0.15, -ey + w * 0.14, h], [ex - l * 0.15, -ey + w * 0.14, h]], 1, { fino: true })
  },
  estrella(c, { m }) {
    const [d, h, t] = prop([med(m, "largo", 130), med(m, "alto", 45), med(m, "altoTapa", 20)], 0.16)
    conTapa(c, estrella(d / 2, d * 0.21), h, t, 1.06)
  },
  exhibidor(c, { m }) {
    const [l, w, h, hf] = prop([med(m, "largo", 220), med(m, "ancho", 160), med(m, "alto", 220), med(m, "altoTapa", 50)], 0.16)
    const hs = Math.max(hf, Math.min(h, hf + w * 0.6))
    const x0 = -l / 2, x1 = l / 2, yf = w / 2, yb = -w / 2
    // respaldo alto (por dentro) con su letrero
    c.cara([[x0, yb, 0], [x1, yb, 0], [x1, yb, h], [x0, yb, h]], 1)
    c.contorno([[x0 + l * 0.15, yb, h * 0.72], [x1 - l * 0.15, yb, h * 0.72], [x1 - l * 0.15, yb, h * 0.9], [x0 + l * 0.15, yb, h * 0.9]], { fino: true })
    // lado izquierdo por dentro y el piso
    c.cara([[x0, yf, 0], [x0, yf, hf], [x0, yb, hs], [x0, yb, 0]], 3)
    c.cara([[x0, yb, 0], [x1, yb, 0], [x1, yf, 0], [x0, yf, 0]], 2)
    // productos de muestra
    for (let i = 0; i < 3; i++) {
      const cx = x0 + l * (0.2 + i * 0.3)
      solido(c, rect(l * 0.16, w * 0.22).map(([x, y]) => [x + cx, y + w * 0.05] as XY), 0, hf * 1.25)
    }
    // lado derecho y frente por fuera
    c.cara([[x1, yf, 0], [x1, yf, hf], [x1, yb, hs], [x1, yb, 0]], 2)
    c.cara([[x0, yf, 0], [x1, yf, 0], [x1, yf, hf], [x0, yf, hf]], 1)
  },
  explosiva(c, { m }) {
    const [s, , t] = prop([med(m, "largo", 100), med(m, "alto", 100), med(m, "altoTapa", 30)], 0.2)
    const a = s / 2, g = (62 * Math.PI) / 180 // paredes caídas hacia fuera
    const hx = s * Math.sin(g), hz = s * Math.cos(g)
    // paredes de atrás (se ven por dentro)
    c.cara([[-a, -a, 0], [a, -a, 0], [a, -a - hx, hz], [-a, -a - hx, hz]], 1)
    c.cara([[-a, -a, 0], [-a, a, 0], [-a - hx, a, hz], [-a - hx, -a, hz]], 2)
    // piso con un regalo al centro
    c.cara([[-a, -a, 0], [a, -a, 0], [a, a, 0], [-a, a, 0]], 0)
    caja(c, s * 0.34, s * 0.34, s * 0.3)
    c.linea([[0, s * 0.17, s * 0.3], [0, s * 0.17, 0]], { fino: true })
    c.linea([[s * 0.17, 0, s * 0.3], [s * 0.17, 0, 0]], { fino: true })
    // paredes de enfrente caídas
    c.cara([[a, -a, 0], [a, a, 0], [a + hx, a, hz], [a + hx, -a, hz]], 1)
    c.cara([[-a, a, 0], [a, a, 0], [a, a + hx, hz], [-a, a + hx, hz]], 2)
    // tapa flotando arriba
    const z = s * 0.95
    solido(c, rect(s * 1.04, s * 1.04), z, z + t * 0.7)
  },
  hexagonal(c, { m }) {
    const [ld, h] = prop([med(m, "ancho", 40) * 2, med(m, "alto", 80)], 0.3)
    solido(c, regular(6, ld / 2), 0, h)
    // solapas de cierre arriba
    const top = regular(6, ld / 2).map(([x, y]) => [x, y, h] as V)
    c.linea([top[0], [0, 0, h], top[3]], { fino: true })
  },
  leche(c, { m }) {
    const [l, w, h] = prop([med(m, "largo", 70), med(m, "ancho", 70), med(m, "alto", 120)], 0.3)
    const r = l * 0.42 // altura del techo
    caja(c, l, w, h)
    // techo a dos aguas: cumbrera a lo largo de y
    const a = l / 2, b = w / 2
    c.cara([[-a, -b, h], [0, -b, h + r], [0, b, h + r], [-a, b, h]], 0)
    c.cara([[a, -b, h], [a, b, h], [0, b, h + r], [0, -b, h + r]], 2)
    // fuelle triangular del frente (doblado hacia dentro)
    c.cara([[-a, b, h], [0, b, h + r], [a, b, h]], 1)
    c.linea([[-a, b, h], [0, b - b * 0.35, h + r * 0.45], [a, b, h]], { fino: true })
    // aleta de cierre arriba
    const f = r * 0.28
    c.cara([[0, -b, h + r], [0, b, h + r], [0, b, h + r + f], [0, -b, h + r + f]], 1)
  },
  poligonal(c, { lados, m }) {
    const n = Math.min(12, Math.max(3, Math.round(lados) || 6))
    const [d, h, t] = prop([med(m, "largo", 110), med(m, "alto", 50), med(m, "altoTapa", 20)], 0.16)
    conTapa(c, regular(n, d / 2), h, t, 1.07)
  },
  prisma(c, { lados, m }) {
    const n = Math.min(12, Math.max(3, Math.round(lados) || 5))
    const [ld, h] = prop([med(m, "ancho", 45) * (n <= 4 ? 1 : n / 3), med(m, "alto", 90)], 0.3)
    if (n === 3) {
      // triangular acostada, tipo chocolate suizo
      const lg = Math.max(h, ld * 2.2), s = ld
      const hz = (s * Math.sqrt(3)) / 2
      const x0 = -lg / 2, x1 = lg / 2
      c.cara([[x0, s / 2, 0], [x1, s / 2, 0], [x1, 0, hz], [x0, 0, hz]], 1)
      c.cara([[x0, -s / 2, 0], [x0, 0, hz], [x1, 0, hz], [x1, -s / 2, 0]], 0)
      c.cara([[x1, -s / 2, 0], [x1, s / 2, 0], [x1, 0, hz]], 2)
      return
    }
    solido(c, regular(n, ld / 2), 0, h)
  },
  rebanada(c, { lados, m }) {
    const n = Math.min(16, Math.max(3, Math.round(lados) || 8))
    const [r, h] = prop([med(m, "largo", 110), med(m, "alto", 70)], 0.3)
    const ang = (Math.PI * 2) / n
    const g0 = -Math.PI / 9 - ang / 2 // la orilla curva a la derecha: se ve el corte
    const fig: XY[] = [[-r * 0.5 * Math.cos(-Math.PI / 9), -r * 0.5 * Math.sin(-Math.PI / 9)]]
    const cx = fig[0][0], cy = fig[0][1]
    for (let i = 0; i <= 12; i++) { const t = g0 + (i / 12) * ang; fig.push([cx + r * Math.cos(t), cy + r * Math.sin(t)]) }
    solido(c, fig, 0, h)
    // línea del relleno a media altura
    c.linea([...fig, fig[0]].map(([x, y]) => [x, y, h * 0.5] as V).filter((_, i, a) => i >= a.length - 2 || i === 0), { fino: true })
  },
  redonda(c, { m }) {
    const [l, w, h, t] = prop([med(m, "largo", 100), med(m, "ancho", med(m, "largo", 100)), med(m, "alto", 60), med(m, "altoTapa", 25)], 0.18)
    conTapa(c, elipse(l / 2, w / 2), h, t, 1.06)
  },
  rombo(c, { m }) {
    const [l, w, h, t] = prop([med(m, "largo", 140), med(m, "ancho", 90), med(m, "alto", 40), med(m, "altoTapa", 18)], 0.16)
    conTapa(c, girar([[l / 2, 0], [0, w / 2], [-l / 2, 0], [0, -w / 2]], -Math.PI / 4), h, t, 1.07)
  },
  ataud(c, { m }) {
    const [l, w, h, t] = prop([med(m, "largo", 160), med(m, "ancho", 70), med(m, "alto", 40), med(m, "altoTapa", 15)], 0.16)
    const fig: XY[] = [[l / 2, -w * 0.3], [l / 2, w * 0.3], [l * 0.22, w / 2], [-l / 2, w * 0.26], [-l / 2, -w * 0.26], [l * 0.22, -w / 2]]
    conTapa(c, fig, h, t, 1.06)
    // cruz en la tapa
    const z = h + 0.8
    c.linea([[l * 0.32, 0, z], [-l * 0.1, 0, z]], { fino: true })
    c.linea([[l * 0.2, -w * 0.13, z], [l * 0.2, w * 0.13, z]], { fino: true })
  },
  bolsa(c, { m }) {
    const [l, w, h] = prop([med(m, "largo", 160), med(m, "ancho", 80), med(m, "alto", 220)], 0.24)
    bolsaBase(c, l, w, h)
  },
  bolsaAsa(c, { m }) {
    const [l, w, h] = prop([med(m, "largo", 180), med(m, "ancho", 80), med(m, "alto", 230)], 0.24)
    const aA = l * 0.42, aZ = h * 0.3
    // asa de atrás primero (la tapa la bolsa)
    c.linea(arco(0, -w / 2, h - h * 0.06, aA, aZ), { grueso: true })
    bolsaBase(c, l, w, h)
    c.linea(arco(0, w / 2, h - h * 0.06, aA, aZ), { grueso: true })
    for (const s of [-1, 1]) c.cara(elipse(1.1, 1.1, 12).map(([x, z]) => [s * aA / 2 + x, w / 2, h - h * 0.06 + z] as V), 3)
  },
  bolsaPlana(c, { m }) {
    const [l, h] = prop([med(m, "largo", 120), med(m, "alto", 180)], 0.3)
    const e = 2.2
    caja(c, l, e, h)
    // solapa doblada por el frente
    const y = e / 2 + 0.3, f = h * 0.24
    c.cara([[-l / 2, y, h], [l / 2, y, h], [l / 2 - l * 0.1, y, h - f], [-l / 2 + l * 0.1, y, h - f]], 0)
    c.cara(elipse(l * 0.05, l * 0.05, 16).map(([x, z]) => [x, y, h - f + z + l * 0.02] as V), 1, { fino: true })
  },
  sobre(c, { m }) {
    const [l, h] = prop([med(m, "largo", 150), med(m, "ancho", 100)], 0.3)
    const e = 1.2, y = e / 2 + 0.3
    caja(c, l, e, h)
    // costuras de abajo y la solapa triangular de arriba
    c.linea([[-l / 2, y, 0], [0, y, h * 0.48], [l / 2, y, 0]], { fino: true })
    c.cara([[-l / 2, y, h], [l / 2, y, h], [0, y, h * 0.4]], 0)
  },
  sobreBolsillo(c, { m }) {
    const [l, h] = prop([med(m, "largo", 110), med(m, "ancho", 160)], 0.3)
    const e = 2
    // tarjeta asomándose por arriba
    c.cara([[-l * 0.4, 0, h * 0.3], [l * 0.4, 0, h * 0.3], [l * 0.4, 0, h * 1.22], [-l * 0.4, 0, h * 1.22]], 0)
    c.linea([[-l * 0.28, 0.1, h * 1.12], [l * 0.1, 0.1, h * 1.12]], { fino: true })
    caja(c, l, e, h)
    // muesca del pulgar en la boca
    const y = e / 2 + 0.2, r = l * 0.13
    c.cara(Array.from({ length: 15 }, (_, i) => { const t = (i / 14) * Math.PI; return [r * Math.cos(t), y, h - r * Math.sin(t)] as V }), 0)
  },
  sobrePuntas(c, { m }) {
    const [l, h] = prop([med(m, "largo", 140), med(m, "ancho", 100)], 0.3)
    const e = 1.2, y = e / 2 + 0.3
    caja(c, l, e, h)
    // cuatro solapas que se juntan al centro, con su sello
    const zc = h / 2, a = l / 2
    c.cara([[-a, y, 0], [-a, y, h], [l * 0.06, y, zc]], 1)
    c.cara([[a, y, 0], [a, y, h], [-l * 0.06, y, zc]], 1)
    c.cara([[-a, y, 0], [a, y, 0], [0, y, zc + h * 0.08]], 0)
    c.cara([[-a, y, h], [a, y, h], [0, y, zc - h * 0.08]], 0)
    c.cara(elipse(l * 0.06, l * 0.06, 16).map(([x, z]) => [x, y + 0.1, zc + z] as V), 2)
  },
  cono(c, { m }) {
    const [d, ds, h] = prop([med(m, "ancho", 60), Number(m.diametroSup) || 0.0001, med(m, "alto", 100)], 0)
    const r = Math.max(d, 50 * 0.22) / 2
    if (ds > 1) {
      // vaso / cubeta: tronco abierto (la base es el lado ancho)
      const rs = ds / 2
      solido(c, elipse(r, r), 0, Math.max(h, 18), { abierto: true, arriba: elipse(rs, rs) })
      return
    }
    // gorro / cono de punta
    solido(c, elipse(r, r), 0, Math.max(h, 2.2 * r), { arriba: elipse(0.01, 0.01), sinTapa: true })
  },
  maceta(c, { lados, m }) {
    const n = Math.min(12, Math.max(3, Math.round(lados) || 4))
    const [b, s, h] = prop([med(m, "ancho", 60), med(m, "diametroSup", 85), med(m, "alto", 80)], 0.3)
    const rb = b / 2 / Math.cos(Math.PI / n) * 0.75, rs = s / 2 / Math.cos(Math.PI / n) * 0.75
    solido(c, regular(n, rb), 0, h, { abierto: true, arriba: regular(n, rs) })
  },
  piramide(c, { lados, m }) {
    const n = Math.min(12, Math.max(3, Math.round(lados) || 4))
    const [b, h] = prop([med(m, "ancho", 60), med(m, "alto", 80)], 0.3)
    solido(c, regular(n, Math.min(30, b / 2 / Math.sin(Math.PI / n))), 0, h, { arriba: regular(n, 0.01), sinTapa: true })
  },
  tetra(c, { m }) {
    const [b, h] = prop([med(m, "ancho", 70), med(m, "alto", 90)], 0.3)
    // cuatro pétalos que suben, se amarran con listón y abren las puntas
    const zc = h * 0.74
    solido(c, regular(4, b * 0.62), 0, h, { arriba: regular(4, 0.01), sinTapa: true })
    // moño: dos gazas y dos puntas, de frente a quien mira
    const e = (u: number, z: number): V => [u * 0.707, -u * 0.707, z]
    const gaza = (s: number): V[] => Array.from({ length: 25 }, (_, i) => {
      const t = (i / 24) * Math.PI * 2
      return e(s * (b * 0.17 + b * 0.17 * Math.cos(t)), zc + b * 0.09 * Math.sin(t))
    })
    c.cara(gaza(-1), 1)
    c.cara(gaza(1), 1)
    c.linea([e(0, zc), e(-b * 0.1, zc - b * 0.26)], { grueso: true })
    c.linea([e(0, zc), e(b * 0.12, zc - b * 0.24)], { grueso: true })
    c.cara(elipse(b * 0.035, b * 0.035, 12).map(([u, z]) => e(u, zc + z)), 2)
  },
  inserto(c, { m }) {
    const [l, w] = prop([med(m, "largo", 250), med(m, "ancho", 170)], 0.3)
    const cols = Math.min(6, Math.max(1, Math.round(med(m, "columnas", 3)))), fil = Math.min(6, Math.max(1, Math.round(med(m, "filas", 2))))
    const e = 2.5
    caja(c, l, w, e)
    const r = Math.min(l / cols, w / fil) * 0.34
    for (let i = 0; i < cols; i++)
      for (let j = 0; j < fil; j++) {
        const x = -l / 2 + (l / cols) * (i + 0.5), y = -w / 2 + (w / fil) * (j + 0.5)
        c.cara(elipse(r, r, 24).map(([a, b]) => [x + a, y + b, e] as V), 3)
      }
  },
  tarjeta(c, { m }) {
    const [w, h] = prop([med(m, "largo", 105), med(m, "ancho", 148)], 0.3)
    // tarjeta parada y entreabierta: el doblez a la izquierda
    const f: XY = [-w * 0.45, -w * 0.1]
    const atras: XY = [f[0] + w * 0.62, f[1] - w * 0.78]
    const frente: XY = [f[0] + w * 0.97, f[1] + w * 0.24]
    c.cara([[f[0], f[1], 0], [atras[0], atras[1], 0], [atras[0], atras[1], h], [f[0], f[1], h]], 1)
    c.cara([[f[0], f[1], 0], [frente[0], frente[1], 0], [frente[0], frente[1], h], [f[0], f[1], h]], 0)
    // adorno de la portada
    const p = (u: number, z: number): V => [f[0] + (frente[0] - f[0]) * u, f[1] + (frente[1] - f[1]) * u + 0.3, z]
    c.contorno([p(0.2, h * 0.35), p(0.8, h * 0.35), p(0.8, h * 0.75), p(0.2, h * 0.75)], { fino: true })
    c.linea([p(0.25, h * 0.2), p(0.75, h * 0.2)], { fino: true })
  },
}

// bolsa con fuelle: abierta arriba, fuelle con su doblez al centro y media luna
function bolsaBase(c: Lienzo, l: number, w: number, h: number) {
  solido(c, rect(l, w), 0, h, { abierto: true })
  const x = l / 2
  c.linea([[x, 0, h], [x, 0, h * 0.18], [x, -w / 2, 0]], { fino: true })
  c.linea([[x, 0, h * 0.18], [x, w / 2, 0]], { fino: true })
  const r = l * 0.1
  c.linea(Array.from({ length: 13 }, (_, i) => { const t = (i / 12) * Math.PI; return [r * Math.cos(t), w / 2 + 0.05, h - r * 0.8 * Math.sin(t)] as V }), { fino: true })
}

// mezcla del trazo con el fondo: caras opacas para que no se transparenten
const MEZCLA: Record<Tono, number> = { 0: 5, 1: 14, 2: 26, 3: 46 }
const relleno = (t: Tono) => `color-mix(in srgb, currentColor ${MEZCLA[t]}%, var(--empaque-fondo, #fff))`

export function EmpaqueArmado({
  gen,
  lados,
  medidas,
  className,
  titulo,
  trazo = 1.5,
}: {
  gen: Gen
  lados?: number
  /** medidas de inicio de la plantilla, para que las proporciones se parezcan */
  medidas?: Partial<Datos>
  className?: string
  titulo?: string
  trazo?: number
}) {
  const c = new Lienzo()
  const m = medidas || {}
  ;(DIBUJOS[gen] || DIBUJOS.caja)(c, { lados: lados ?? Number(m.lados ?? 0), m })

  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity
  for (const t of c.trazos) for (const [x, y] of t.pts) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y) }
  const pad = Math.max(x1 - x0, y1 - y0) * 0.05
  const vb = `${(x0 - pad).toFixed(2)} ${(y0 - pad).toFixed(2)} ${(x1 - x0 + 2 * pad).toFixed(2)} ${(y1 - y0 + 2 * pad).toFixed(2)}`
  const d = (t: Trazo) => t.pts.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(2)} ${y.toFixed(2)}`).join("") + (t.cerrado ? "Z" : "")

  return (
    <svg
      viewBox={vb}
      className={`empaque-armado [.tema-estudio:not([data-tema=claro]_*)_&]:[--empaque-fondo:#1C2431] ${className || ""}`}
      role={titulo ? "img" : undefined}
      aria-hidden={titulo ? undefined : true}
      fill="none"
      stroke="currentColor"
      strokeLinejoin="round"
      strokeLinecap="round"
    >
      {titulo && <title>{titulo}</title>}
      {c.trazos.map((t, i) => (
        <path
          key={i}
          d={d(t)}
          style={t.tono !== undefined ? { fill: relleno(t.tono) } : undefined}
          stroke={t.sinBorde ? "none" : undefined}
          strokeWidth={t.grueso ? trazo * 1.5 : t.fino ? trazo * 0.7 : trazo}
          vectorEffect="non-scaling-stroke"
        />
      ))}
    </svg>
  )
}
