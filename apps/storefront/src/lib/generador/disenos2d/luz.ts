// Diseños 2D › Luz y sombra, lo común: la vela LED y su base, y la caja de paredes cuya orilla sube y baja
// para que su sombra en la mesa dibuje una figura. La luz está siempre en (0, 0) y el frente mira hacia -y.
// Puro (sin DOM), en mm.
import { type P, dentro, simplificar } from "../geo2d"
import { area, caja, circulo, desplazarC, rect, restarC, unirFiguras } from "../poligonos"
import { entera } from "./comunes"
import { type Ajena, type Ctx, type Lugar, type Pieza2D, type Salida, type Tramo, aliviar, espigas, noSale, num, r1, sec } from "./kit"
import { acostada, deFrente, deLado } from "./solido"

export const SOLO_LED = "Usa sólo vela LED: una vela de flama puede quemar la madera."
export const NITIDA = "La sombra sale más nítida con una vela de un solo foco chico y el cuarto oscuro."

/** Hasta dónde llega la figura desde el centro en la dirección (x, y). */
export function alcance(fig: P[][], x: number, y: number): number {
  let R = 0
  for (const p of fig) for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const [ax, ay] = p[j], dx = p[i][0] - ax, dy = p[i][1] - ay, det = x * dy - y * dx
    if (Math.abs(det) < 1e-12) continue
    const t = (ax * dy - ay * dx) / det, s = (ax * y - ay * x) / det
    if (s >= 0 && s <= 1 && t > R) R = t
  }
  return R
}
/** Mete puntos para que las rectas se curven bien al deformarlas. */
export const tupir = (p: P[], paso: number): P[] => p.flatMap(([x, y], i) => { const [a, b] = p[(i + 1) % p.length], n = Math.max(1, Math.ceil(Math.hypot(a - x, b - y) / paso)); return Array.from({ length: n }, (_, j): P => [x + ((a - x) * j) / n, y + ((b - y) * j) / n]) })
/** El punto de la figura desde donde mejor se ve toda su orilla: ahí va la luz. */
const PECHOS = new WeakMap<P[][], P>()
export function pecho(fig: P[][]): P {
  const ya = PECHOS.get(fig)
  if (ya) return ya
  const k = caja(fig), A = Math.abs(fig.reduce((s, p) => s + area(p), 0)), N = 72
  let mejor: P = [(k.x0 + k.x1) / 2, (k.y0 + k.y1) / 2], menos = Infinity
  for (let i = 1; i < 16; i++) for (let j = 1; j < 16; j++) {
    const x = k.x0 + ((k.x1 - k.x0) * i) / 16, y = k.y0 + ((k.y1 - k.y0) * j) / 16
    if (fig.filter((p) => dentro([x, y], p)).length !== 1) continue
    const f = fig.map((p) => p.map(([a, b]) => [a - x, b - y] as P)), R = Array.from({ length: N }, (_, t) => alcance(f, Math.cos((t * 2 * Math.PI) / N), Math.sin((t * 2 * Math.PI) / N)))
    const barre = (R.reduce((s, r) => s + r * r, 0) * Math.PI) / N / A, costo = barre + (0.06 * Math.max(...R)) / Math.min(...R)
    if (costo < menos) { menos = costo; mejor = [x, y] }
  }
  PECHOS.set(fig, mejor)
  return mejor
}

/** La base que sube la vela: dos tablas cruzadas, un disco y el aro donde asienta. */
export function pedestal(c: Ctx, dia: number, Do: number, t: number, alto: number): { piezas: Pieza2D[]; ranuras: P[][] } {
  const e = c.e, W = Do - 6, p0 = W / 2 - 4 - t
  const espiga: Tramo[] = [[W / 2 - p0 - t, W / 2 - p0], [W / 2 + p0, W / 2 + p0 + t]], s = e / 2 + c.h
  const cruzada = (arriba: boolean) => aliviar(c, restarC(unirFiguras([rect(0, 0, W, alto), ...espiga.flatMap(([a, b]) => [rect(a, -e, b, 1), rect(a, alto - 1, b, alto + e)])]), [arriba ? rect(W / 2 - s, alto / 2 - c.h, W / 2 + s, alto + e + 1) : rect(W / 2 - s, -e - 1, W / 2 + s, alto / 2 + c.h)]))
  const ranuras = [-1, 1].flatMap((q) => { const a = q > 0 ? p0 : -p0 - t; return [c.hueco(a, -e / 2, a + t, e / 2), c.hueco(-e / 2, a, e / 2, a + t)] })
  return {
    ranuras,
    piezas: [
      { nombre: "Apoyo de la vela A", corte: cruzada(true), en: [deFrente(-W / 2, e / 2, 0)], tono: "fondo" }, { nombre: "Apoyo de la vela B", corte: cruzada(false), en: [deLado(-e / 2, -W / 2, 0)], tono: "fondo" },
      { nombre: "Plato de la vela", corte: restarC([circulo(0, 0, Do / 2, 90)], ranuras), en: [acostada(0, 0, alto)], tono: "madera" },
      { nombre: "Aro de la vela", corte: restarC([circulo(0, 0, Do / 2, 90)], [circulo(0, 0, dia / 2 + 0.5, 90)]), en: [acostada(0, 0, alto + e)], tono: "frente" },
    ],
  }
}

/** Las medidas de la vela y su base, y si caben bajo la luz. `Do`: lo que ocupa la base de ancho. */
export function luzDe(c: Ctx) {
  const e = c.e, dia = c.n("vela"), H = c.n("luz"), t = Math.max(6, 2 * e, 2.5 * c.m.minimo), Do = Math.max(dia + Math.max(8, 4 * c.m.minimo), 2 * (4 + t + 1.5 * e) + 6)
  const pie = H - 2 * e - c.n("foco"), pieMin = Math.max(10, 5 * c.m.minimo)
  if (pie < pieMin) noSale(`Sube la luz a ${Math.ceil(H - pie + pieMin)} mm o más, para que quepa la base de la vela.`)
  return { H, dia, t, Do, pie }
}
export const secLuz = (luz: number) => sec("Luz", [num("vela", "Diámetro de la vela LED", 38, [20, 90]), num("foco", "De la base de la vela a su luz", 35, [20, 80]), num("luz", "Altura de la luz sobre la mesa", luz, [60, 180])], "Mide tu vela LED: la altura de la luz es lo que da la forma a la sombra.")
/** La vela, sólo para verla en el armado. */
export const velaDe = (c: Ctx, dia: number, pie: number): Ajena[] => [
  { corte: [circulo(0, 0, dia / 2, 60)], grueso: c.n("foco") * 0.45, en: [acostada(0, 0, pie + c.e)], tono: "papel" },
  { corte: [circulo(0, 0, Math.min(5, dia * 0.14), 24)], grueso: c.n("foco") * 0.55, en: [acostada(0, 0, pie + c.e + c.n("foco") * 0.45)], tono: "acento" },
]
/** Hasta dónde llega en la mesa la sombra del plato y el aro de la vela: ahí nada se ilumina. */
export const sombraDelPlato = (c: Ctx, H: number, Do: number) => ((Do / 2) * H) / Math.max(c.n("foco") - c.e, 0.5)
export const TAPA_EL_PLATO = "El plato de la vela tapa parte de la sombra: baja la luz, o usa una vela más angosta o con el foco más alto."
/** Lo más bajo que puede quedar una pared, y con eso qué parte de la sombra tapa la caja. */
export function bajaDe(c: Ctx, H: number) {
  const zMin = Math.max(10, 2.5 * c.e, 5 * c.m.minimo), corta = 1 - (zMin + c.e) / H
  if (corta < 0.45) noSale(`Sube la luz a ${Math.ceil((zMin + c.e) / 0.55)} mm o más: con tan poca altura la sombra sale muy grande.`)
  return corta
}

/**
 * La caja completa. `V`: contorno de las paredes por afuera, contra las manecillas. `llega`: hasta dónde debe llegar
 * la sombra en la dirección de un punto de la orilla. Las esquinas van con dedos (sólo a escuadra) o a tope, pegadas.
 */
export function armarCaja(c: Ctx, V: P[], llega: (x: number, y: number) => number, op: { dedos?: boolean; nombre?: string } = {}): Salida {
  const { e, h } = c, { H, dia, t, Do, pie } = luzDe(c), n = V.length, alto = 2 * H
  /** altura de la pared sobre el piso para que su sombra acabe en la orilla de la figura */
  const altura = (x: number, y: number) => H * (1 - Math.hypot(x, y) / llega(x, y)) - e
  const lado = V.map((a, i) => { const b = V[(i + 1) % n], L = Math.hypot(b[0] - a[0], b[1] - a[1]), dx = (b[0] - a[0]) / L, dy = (b[1] - a[1]) / L; return { a, b, L, dx, dy, lejos: a[0] * dy - a[1] * dx, z: (s: number) => altura(a[0] + dx * s, a[1] + dy * s) } })
  if (Do / 2 + e + 1.5 > Math.min(...lado.map((q) => q.lejos))) noSale("La vela no cabe adentro: haz la base más ancha.")
  // cuánto se recorta cada pared en la esquina, para que se junten por adentro
  const recorte = lado.map((q, i) => { const p = lado[(i + n - 1) % n], g = Math.atan2(p.dx * q.dy - p.dy * q.dx, p.dx * q.dx + p.dy * q.dy), r = g > 0 ? e * Math.tan(g / 2) : 0; return op.dedos ? r : r + h / 2 })
  const dedos = V.map(([x, y]) => { const z = altura(x, y); return { z, n: Math.max(2, Math.round(z / Math.max(9, 3 * e, 4 * c.m.minimo))) } })
  // el nombre va en la pared que mira al frente y deja la letra más grande
  const letra = lado.map((q) => q.dx * Math.min(q.L * 0.12, 22, ...[0.15, 0.3, 0.5, 0.7, 0.85].map((f) => q.z(q.L * f) - 6)))
  const conNombre = op.nombre ? letra.indexOf(Math.max(...letra)) : -1

  const paredes: Pieza2D[] = [], ranuras: P[][] = [], numeros: P[][] = []
  // los números del piso van por adentro; si la vela no les deja lugar, en una ceja más ancha por afuera
  const adentro = lado.every((q, i) => { const s = (recorte[i] + q.L - recorte[(i + 1) % n]) / 2, d = e + 6; return Math.hypot(q.a[0] + q.dx * s - q.dy * d, q.a[1] + q.dy * s + q.dx * d) > Do / 2 + 5 })
  const o = Math.max(adentro ? 4 : 11, e, 2 * c.m.minimo)
  let romo = false
  for (const [i, q] of lado.entries()) {
    const { a, b, L, dx, dy, z } = q, j = (i + 1) % n, s0 = recorte[i], s1 = L - recorte[j]
    if (s1 - s0 < Math.max(20, 6 * e)) noSale("Las paredes quedan muy cortas: haz la base más ancha.")
    // en la esquina se turnan: esta pared lleva los dedos nones al empezar y los pares al acabar
    const dedo = (v: number, par: number, x0: number, x1: number) => Array.from({ length: op.dedos ? dedos[v].n : 0 }, (_, k) => k).filter((k) => k % 2 === par).map((k) => {
      const p = dedos[v].z / dedos[v].n
      return rect(x0, k ? k * p + h / 2 : 0, x1, k === dedos[v].n - 1 ? alto : (k + 1) * p - h / 2)
    })
    const tr = espigas(s1 - s0, e).map(([x, y]) => [x + s0, y + s0] as Tramo), m = Math.ceil(L / 0.5)
    const tabla = aliviar(c, unirFiguras([rect(s0, 0, s1, alto), ...dedo(i, 0, s0 - e, s0 + 1), ...dedo(j, 1, s1 - 1, s1 + e), ...tr.map(([x, y]) => rect(x, -e, y, 1))]))
    // lo que queda bajo la orilla, sin puntas ni rincones que la máquina no pueda cortar
    const ideal: P[] = [[-30, -60], [L + 30, -60], ...[[L + 30, z(L)] as P, ...Array.from({ length: m + 1 }, (_, k): P => [(L * k) / m, z((L * k) / m)]).reverse(), [-30, z(0)] as P]]
    const bajoOrilla = entera(c, [ideal]), mide = (p: P[][]) => p.reduce((s, q) => s + area(q), 0)
    romo ||= mide(restarC([ideal], bajoOrilla)) + mide(restarC(bajoOrilla, [ideal])) > 30
    const partes = restarC(tabla, restarC([rect(-40, -70, L + 40, alto + 5)], bajoOrilla)).sort((p, q) => area(q) - area(p))
    const corte = [simplificar(partes[0], 0.04)], cx = (s0 + s1) / 2
    const bajo = (g: number) => Math.min(...Array.from({ length: 25 }, (_, k) => z(cx + (k / 12 - 1) * g)))
    if (i === conNombre) {
      const w = (s1 - s0) * 0.42, tope = bajo(w), g = Math.min(tope - 6, 22)
      paredes.push({ nombre: "Pared del nombre", corte, grabado: c.t(op.nombre!, { x0: cx - w, x1: cx + w, y0: (tope - g) / 2, y1: (tope + g) / 2 }), en: [{ o: [a[0] - dy * e, a[1] + dx * e, 0], u: [dx, dy, 0], v: [0, 0, 1] } as Lugar], tono: "frente" })
    } else {
      // el número va grabado por adentro: la pieza se dibuja vista desde la vela
      const tope = bajo(5), g = Math.min(9, tope * 0.6), x = L - cx
      paredes.push({ nombre: `Pared ${i + 1}`, corte: corte.map((p) => p.map(([s, y]) => [L - s, y] as P).reverse()), grabado: c.t(String(i + 1), { x0: x - 8, x1: x + 8, y0: (tope - g) / 2, y1: (tope + g) / 2 }), en: [{ o: [b[0], b[1], 0], u: [-dx, -dy, 0], v: [0, 0, 1] } as Lugar], tono: i % 2 ? "madera" : "frente" })
    }
    const pon = ([s, d]: P): P => [a[0] + dx * s - dy * d, a[1] + dy * s + dx * d]
    for (const [x, y] of tr) ranuras.push(c.hueco(x, 0, y, e).map(pon))
    const [nx, ny] = pon([cx, adentro ? e + 6 : -o / 2])
    if (i !== conNombre) numeros.push(...c.t(String(i + 1), { x0: nx - 5, x1: nx + 5, y0: ny - 3, y1: ny + 3 }))
  }
  const base = pedestal(c, dia, Do, t, pie), piso = desplazarC([V], o), K = caja(piso)
  // la sombra que va a dar, para verla en el armado
  const orilla = lado.flatMap((q) => Array.from({ length: 70 }, (_, k): P => { const x = q.a[0] + (q.dx * q.L * k) / 70, y = q.a[1] + (q.dy * q.L * k) / 70, s = llega(x, y) / Math.hypot(x, y); return [x * s, y * s] })), S = caja([orilla])
  if (Math.max(S.x1 - S.x0, S.y1 - S.y0) > 4000) noSale("La sombra mediría más de 4 metros: bájale el tamaño o usa otra imagen.")
  const plato = sombraDelPlato(c, H, Do), tapado = orilla.filter(([x, y]) => Math.hypot(x, y) < plato).length / orilla.length
  if (tapado > 0.25) noSale(TAPA_EL_PLATO)
  if (tapado > 0.01) c.avisa(TAPA_EL_PLATO)
  if (romo) c.avisa("Algunas puntas de la figura son muy delgadas para tu máquina: salen redondeadas.")
  const altos = paredes.map((p) => caja(p.corte).y1)
  return {
    piezas: [{ nombre: "Piso", corte: restarC(piso, [...ranuras, ...base.ranuras]), grabado: numeros, en: [acostada(0, 0, -e)], tono: "fondo" }, ...paredes, ...base.piezas],
    ajenas: [{ corte: [orilla], grueso: 0.4, en: [acostada(0, 0, -e - 0.4)], tono: "oscuro" }, ...velaDe(c, dia, pie)],
    avisos: [SOLO_LED, "Cada pared entra en las ranuras que tienen su número. El número queda hacia la vela.", ...(op.dedos ? [] : ["Las paredes se juntan a tope: pégalas al piso y entre sí."]), NITIDA],
    datos: [["Base", `${r1(K.x1 - K.x0)} × ${r1(K.y1 - K.y0)} mm`], ["Sombra", `${r1(S.x1 - S.x0)} × ${r1(S.y1 - S.y0)} mm`], ["Altura de las paredes", `${r1(Math.min(...altos))} – ${r1(Math.max(...altos))} mm`]],
  }
}
