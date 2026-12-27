// Piezas de apoyo que comparten los modelos 3D de escritorio, regalos, juegos, auto, hogar y ayudas
// (27 dic 2026). Todo en mm; los perfiles se pueden dar en cualquier sentido: aquí se enderezan.
import type { Kit, ParamModelo } from "./modelos3d"

export type S = any // un sólido de manifold
export type XY = [number, number]

export const RELIEVE = 1
export const RAD = Math.PI / 180

const area = (p: XY[]) => p.reduce((a, [x, y], i) => { const [z, t] = p[(i + 1) % p.length]; return a + x * t - y * z }, 0) / 2
/** El contorno en sentido contrario a las manecillas (al revés, manifold lo toma por hueco). */
const derecho = (p: XY[]): XY[] => (area(p) < 0 ? [...p].reverse() : p)
/** Contorno en XY extruido en Z desde z0; `escala` lo abre o lo cierra arriba. */
export const ex = (k: Kit, p: XY[], h: number, z0 = 0, escala = 1): S => k.extruir(derecho(p), h, 0, escala, z0)
/** Perfil (y, z) estirado a lo ancho, de x0 a x0 + W. */
export const deCostado = (k: Kit, perfil: XY[], W: number, x0 = 0): S => k.mover(k.girar(k.extruir(derecho(perfil), W), 90, 0, 90), x0, 0, 0)
/** Perfil (x, z) visto de frente, estirado hacia el fondo de y0 a y0 + largo. */
export const deFrente = (k: Kit, perfil: XY[], largo: number, y0 = 0): S => k.mover(k.girar(k.extruir(derecho(perfil), largo), 90, 0, 0), 0, y0 + largo, 0)
/** El nombre parado en una cara que mira al frente (y = 0), centrado en (x, z). */
export const alFrente = (k: Kit, pieza: S, ancho: number, alto: number, x: number, z: number): S => {
  const t = k.letras(ancho, alto, RELIEVE + 0.4)
  return k.pegarNombre(pieza, t && k.mover(k.girar(t, 90, 0, 0), x, 0.4, z))
}
/** Puntos de un arco, en grados. */
export const arco = (cx: number, cy: number, r: number, a0: number, a1: number, n = 16): XY[] => Array.from({ length: n + 1 }, (_, i): XY => { const a = (a0 + ((a1 - a0) * i) / n) * RAD; return [cx + r * Math.cos(a), cy + r * Math.sin(a)] })
export const circulo = (r: number, n = 64): XY[] => Array.from({ length: n }, (_, i): XY => [r * Math.cos((2 * Math.PI * i) / n), r * Math.sin((2 * Math.PI * i) / n)])
/** Cuadrado de medio lado `r` con las esquinas redondeadas. */
export const cuadrado = (r: number, esquina = Math.min(2.5, r * 0.25)): XY[] => [[1, 1], [-1, 1], [-1, -1], [1, -1]].flatMap(([a, b], i) => arco(a * (r - esquina), b * (r - esquina), esquina, i * 90, i * 90 + 90, 6))
/** Una tira de `ancho` que sigue el camino (un gancho, un clip): regresa su contorno. */
export function cinta(camino: XY[], ancho: number): XY[] {
  const c = camino.filter((p, i) => !i || Math.hypot(p[0] - camino[i - 1][0], p[1] - camino[i - 1][1]) > 1e-6), n = c.length, h = ancho / 2, izq: XY[] = [], der: XY[] = []
  const normal = (a: XY, b: XY): XY => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l] }
  for (let i = 0; i < n; i++) {
    const n1 = normal(c[Math.max(0, i - 1)], c[Math.max(1, i)]), n2 = normal(c[Math.min(n - 2, i)], c[Math.min(n - 1, i + 1)])
    const l = Math.hypot(n1[0] + n2[0], n1[1] + n2[1]) || 1, mx = (n1[0] + n2[0]) / l, my = (n1[1] + n2[1]) / l
    // en una esquina la tira conserva su ancho (sin pasarse en las muy cerradas)
    const q = h / Math.max(0.5, mx * n1[0] + my * n1[1])
    izq.push([c[i][0] + mx * q, c[i][1] + my * q])
    der.push([c[i][0] - mx * q, c[i][1] - my * q])
  }
  return derecho([...der, ...izq.reverse()])
}
/** La medida «Piezas iguales» de los modelos que salen en lote. */
export const piezas = (def: number, max = 12): ParamModelo => ({ k: "piezas", nombre: "Piezas iguales", def, min: 1, max, paso: 1, unidad: "" })
/** `n` copias acomodadas en la cama, a 4 mm una de otra; el nombre sigue pegado a cada una. */
export const lote = (k: Kit, s: S, n: number): S => {
  if (n < 2) return s
  const b = s.boundingBox(), w = b.max[0] - b.min[0] + 4, h = b.max[1] - b.min[1] + 4, cols = Math.max(1, Math.min(n, Math.round(Math.sqrt((n * h) / w))))
  return k.unir(...Array.from({ length: n }, (_, i) => k.mover(s, (i % cols) * w, -Math.floor(i / cols) * h, 0)))
}
/** Ojo para la argolla con el centro en (x, y), amarrado a la pieza hasta (xa, ya). */
export const ojo = (k: Kit, x: number, y: number, xa: number, ya: number, h: number, d = 4.4): { mas: S; hoyo: S } => ({ mas: k.envolver(k.cil(d + 4.4, h, x, y), k.cil(d + 1.6, h, xa, ya)), hoyo: k.barreno(d, h + 4, x, y) })

/** Hoyo acostado a lo largo de +X con el techo en punta (de gota), para que no pida soportes. `tope` le corta la punta: queda un techo plano y corto que la impresora cruza de puente. */
export const gota = (k: Kit, d: number, largo: number, tope = (d / 2) * Math.SQRT2): S => { const m = Math.max(0.05, (d / 2) * Math.SQRT2 - tope); return k.girar(k.envolver(k.cil(d, largo, 0, 0, 0, 24), k.bloque(0.1, 2 * m, largo, -tope, -m, 0)), 0, 90, 0) }

// Números y letras de palitos (0 a 9 y las de los días: L M J V S D), en una celda de 1 × 2
const PALITOS: Record<string, XY[][]> = {
  0: [[[0, 1], [0, 2], [1, 2], [1, 0], [0, 0], [0, 1.1]]], 1: [[[0.15, 1.5], [0.6, 2], [0.6, 0]]], 2: [[[0, 2], [1, 2], [1, 1], [0, 1], [0, 0], [1, 0]]], 3: [[[0, 2], [1, 2], [1, 0], [0, 0]], [[0.25, 1], [1, 1]]],
  4: [[[0, 2], [0, 1], [1, 1]], [[1, 2], [1, 0]]], 5: [[[1, 2], [0, 2], [0, 1], [1, 1], [1, 0], [0, 0]]], 6: [[[1, 2], [0, 2], [0, 0], [1, 0], [1, 1], [0, 1]]], 7: [[[0, 2], [1, 2], [1, 0]]],
  8: [[[0, 1], [0, 2], [1, 2], [1, 0], [0, 0], [0, 1.1]], [[0, 1], [1, 1]]], 9: [[[1, 1], [0, 1], [0, 2], [1, 2], [1, 0], [0, 0]]],
  L: [[[0, 2], [0, 0], [1, 0]]], M: [[[0, 0], [0, 2], [0.5, 0.9], [1, 2], [1, 0]]], J: [[[1, 2], [1, 0], [0, 0], [0, 0.6]]], V: [[[0, 2], [0.5, 0], [1, 2]]], S: [[[1, 2], [0, 2], [0, 1], [1, 1], [1, 0], [0, 0]]],
  D: [[[0, 1], [0, 2], [0.55, 2], [1, 1.55], [1, 0.45], [0.55, 0], [0, 0], [0, 1.1]]],
}
/** Un número o una letra de palitos (los de PALITOS), de `alto` mm, centrado en el origen y extruido `h` desde z0: para marcas chicas que no dependen de la tipografía. */
export const palitos = (k: Kit, c: string | number, alto: number, h: number, z0 = 0): S => { const u = alto / 2.3, t = Math.max(0.7, 0.3 * u); return k.plano(PALITOS[c].map((q) => cinta(q.map(([x, y]): XY => [(x - 0.5) * u, (y - 1) * u]), t)), h, z0) }

/**
 * Tapa corrediza de cola de milano para una caja abierta por arriba: la caja mide por fuera
 * (W + 2w) × (L + 2w) y su hueco W × L llega hasta `zc`; la tapa (de alto T) entra por el frente
 * (y = 0) y queda al ras. Regresa el `canal` que se le quita a la caja, los `topes` que se le
 * suman (un bordo que truena en cada muesca) y la `tapa` acostada en Z = 0, en su lugar de cerrada.
 * `muescas`: cuánto se recorre la tapa en cada parada (0 = cerrada). Todo a 45°: sin soportes.
 */
export function corrediza(k: Kit, o: { W: number; L: number; zc: number; w: number; T: number; c?: number; muescas?: number[] }): { canal: S; topes: S; tapa: S } {
  const { W, L, zc, w, T } = o, c = o.c ?? 0.3, b = T / 2, x0 = w - b, ancho = W + 2 * b, largo = w + L + b
  const cuna = (x: number, y: number, a: number, l: number, z: number, alto: number, mas = 0): S => k.envolver(k.bloque(a, l, alto, x, y, z), k.bloque(a - 2 * (b + mas), l - (b + mas), 0.01, x + b + mas, y, z + alto + b + mas - 0.01))
  const canal = cuna(x0, -1, ancho, largo + 1, zc, T - b, 1)
  const tope = (x: number) => k.envolver(k.bloque(b + 2, 1.4, 0.01, x, w / 2 - 0.7, zc - 0.01), k.bloque(b + 2, 0.6, 0.01, x, w / 2 - 0.3, zc + 0.49))
  const muesca = (d: number) => k.envolver(k.bloque(ancho, 1.8, 1, x0, w / 2 + d - 0.9, -1), k.bloque(ancho, 0.8, 0.01, x0, w / 2 + d - 0.4, 0.6))
  return { canal, topes: k.unir(tope(x0), tope(x0 + ancho - b - 2)), tapa: k.restar(cuna(x0 + c, 0, ancho - 2 * c, largo - c, 0, T - b), ...(o.muescas ?? [0]).map(muesca)) }
}

/**
 * Atril de una pieza: repisa con labio, respaldo inclinado y dos costillas. El cable baja por la
 * repisa y sale por atrás en un canal con techo de dos aguas (así no pide soportes).
 */
export function atril(k: Kit, o: { W: number; hueco: number; angulo: number; largo: number; repisa: number; labio: number; cable: number }): S {
  const { W, repisa: hs } = o, a = o.angulo * RAD, g = o.hueco / Math.sin(a) + 0.8, l = 4, ys = l + g, t = 5 / Math.sin(a), c = Math.cos(a), s = Math.sin(a), F = Math.max(ys + o.largo * c + t + 6, ys + 42), top: XY = [ys + o.largo * c, hs + o.largo * s]
  const lado = deCostado(k, [[0, 0], [F, 0], [F, 6], [top[0] + t, top[1]], top, [ys, hs], [l, hs], [l, hs + o.labio], [0, hs + o.labio]], W, 0), costilla = 6
  // lo que se quita de atrás, entre costillas, dejando un piso de 5 mm
  const yp = Math.max(ys + t + (5 - hs) / Math.tan(a), l + g + 4), hueco = deCostado(k, [[yp, 5], [F + 1, 5], [F + 1, top[1] + 9], [top[0] + t + (9 * c) / s, top[1] + 9], [yp + 0.01, Math.max(5.01, hs + (yp - ys - t) * Math.tan(a))]], W - 2 * costilla, costilla)
  if (!o.cable) return k.restar(lado, hueco)
  const q = Math.min(o.cable, W - 2 * costilla - 8), x = (W - q) / 2, techo = Math.min(hs - 4, 8 + q / 2), recto = Math.max(1, techo - q / 2)
  const canal = k.mover(k.girar(k.extruir([[x, -1], [x + q, -1], [x + q, recto], [x + q / 2, techo], [x, recto]], F - l + 1), 90, 0, 0), 0, F + 1, 0)
  return k.restar(lado, hueco, k.bloque(q, g, hs + 2, x, l, -1), k.bloque(q, l + 2, o.labio + 2, x, -1, hs), canal)
}
