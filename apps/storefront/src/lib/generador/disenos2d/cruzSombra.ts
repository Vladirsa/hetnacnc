// Diseños 2D › Cruz con sombra: caja en forma de cruz con una vela LED al centro. La orilla de cada
// pared sube y baja para que, al prender la luz, la sombra en la mesa dibuje una figura alrededor.
// Puro (sin DOM), en mm. El centro de los brazos, donde va la luz, es (0, 0).
import type { P } from "../geo2d"
import { bez, caja, circulo, rect, restarC, unirFiguras } from "../poligonos"
import { capsula, elipse, fundir } from "./figuras"
import { type Ajena, type Ctx, type Diseno2D, type Lugar, MOLDE, type Pieza2D, type Tramo, aliviar, espigas, img, noSale, num, op, r1, redondear, sec } from "./kit"
import { acostada, deFrente, deLado } from "./solido"

const dosLados = (p: P[]): P[][] => [p, p.map(([x, y]) => [-x, y] as P)]
/** Las figuras, dibujadas para una cruz de 280 mm: miden unos 425 de alto y rodean los cuatro brazos. */
export const FIGURAS: Record<string, () => P[][]> = {
  jesus: () => fundir([
    elipse(0, 151, 41, 43), [[-36, 150], [-45, 98], [45, 98], [36, 150]],
    ...dosLados([[0, 104], ...bez([26, 104], [58, 92], [88, 66], [146, 47], 14), ...bez([146, 47], [156, 10], [160, -30], [156, -68], 10), ...bez([156, -68], [120, -58], [84, -62], [50, -78], 10), [0, -78]]),
    ...dosLados([[0, 60], [52, 40], ...bez([48, -60], [54, -130], [66, -180], [80, -226], 12), [0, -232]]),
    ...dosLados(capsula(140, 10, 15, 172, 19, 12)), ...dosLados(capsula(180, 24, 15, 204, 35, 8.5)),
    ...dosLados(elipse(20, -230, 15, 9)),
  ], 2),
  angel: () => fundir([
    elipse(0, 151, 40, 41), [[-32, 145], [-40, 98], [40, 98], [32, 145]],
    ...dosLados([[0, 100], ...bez([30, 96], [70, 130], [120, 190], [178, 196], 14), ...bez([178, 196], [196, 120], [194, 40], [176, -20], 14), ...bez([176, -20], [160, -70], [130, -104], [92, -122], 12), ...bez([92, -122], [70, -100], [54, -90], [40, -84], 8), [0, -84]]),
    ...dosLados([[0, 80], [48, 60], ...bez([46, -40], [52, -120], [70, -180], [92, -228], 12), [0, -234]]),
  ], 2),
}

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
/** Quita los puntos que no cambian la línea más de `tol`. */
export function aligerar(p: P[], tol: number): P[] {
  if (p.length < 3) return p
  const [ax, ay] = p[0], [bx, by] = p[p.length - 1], L = Math.hypot(bx - ax, by - ay) || 1
  let k = 0, lejos = tol
  for (let i = 1; i < p.length - 1; i++) { const d = Math.abs((bx - ax) * (p[i][1] - ay) - (by - ay) * (p[i][0] - ax)) / L; if (d > lejos) { lejos = d; k = i } }
  return k ? [...aligerar(p.slice(0, k + 1), tol).slice(0, -1), ...aligerar(p.slice(k), tol)] : [p[0], p[p.length - 1]]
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
export const secLuz = (luz: number) => sec("Luz", [num("vela", "Diámetro de la vela LED", 38, [20, 90]), num("foco", "De la base de la vela a su luz", 35, [8, 120]), num("luz", "Altura de la luz sobre la mesa", luz, [60, 300])], "Mide tu vela LED: la altura de la luz es lo que da la forma a la sombra.")
/** La vela, sólo para verla en el armado. */
export const velaDe = (c: Ctx, dia: number, pie: number): Ajena[] => [
  { corte: [circulo(0, 0, dia / 2, 60)], grueso: c.n("foco") * 0.45, en: [acostada(0, 0, pie + c.e)], tono: "papel" },
  { corte: [circulo(0, 0, Math.min(5, dia * 0.14), 24)], grueso: c.n("foco") * 0.55, en: [acostada(0, 0, pie + c.e + c.n("foco") * 0.45)], tono: "acento" },
]
/** Lo más bajo que puede quedar una pared, y con eso qué parte de la sombra tapa la caja. */
export function bajaDe(c: Ctx, H: number) {
  const zMin = Math.max(10, 2.5 * c.e, 5 * c.m.minimo), corta = 1 - (zMin + c.e) / H
  if (corta < 0.45) noSale(`Sube la luz a ${Math.ceil((zMin + c.e) / 0.55)} mm o más: con tan poca altura la sombra sale muy grande.`)
  return corta
}

export const cruzSombra: Diseno2D = {
  icono: "M10 3h4v5h5v4h-5v9h-4v-9H5V8h5zM3 20l3-2M21 20l-3-2",
  letras: MOLDE("anton", "Letra de los números"), inicioMaquina: { proceso: "co2", grueso: "3" }, grueso: [2, 6.5],
  secciones: [
    sec("Sombra", [op("sombra", [["jesus", "Jesús"], ["angel", "Ángel"]]), img("foto", "Tu propia silueta"), num("tamano", "Tamaño de la sombra", 100, [70, 220], { sufijo: "%" })], "Con tu imagen sale mejor una figura de cuerpo entero, de frente y con los brazos abiertos."),
    sec("Cruz", [num("alto", "Alto", 280, [160, 900]), num("ancho", "Ancho de los brazos", 60, [44, 150])]),
    secLuz(75),
  ],
  hacer: (c) => {
    const { e, h } = c, A = c.n("alto"), w = c.n("ancho") / 2, { H, dia, t, Do, pie } = luzDe(c), g = A * 0.4, y1 = A * 0.38, y0 = -A * 0.62
    if (g - w < Math.max(28, 6 * e) || y1 - w < Math.max(28, 6 * e)) noSale("Los brazos quedan muy cortos: haz la cruz más alta o los brazos más angostos.")
    if (Do / 2 > Math.SQRT2 * (w - e) - 1) noSale(`La vela no cabe: los brazos deben medir al menos ${Math.ceil(2 * ((Do / 2 + 1) / Math.SQRT2 + e))} mm de ancho.`)
    // la figura, a la escala de la cruz; la tuya se centra en el pecho
    const k = (A / 280) * (c.n("tamano") / 100), q = c.figura ? caja(c.figura.silueta) : null, kq = q ? (425 * k) / (q.y1 - q.y0) : 1
    const fig = q ? c.figura!.silueta.map((p) => p.map(([x, y]) => [(x - (q.x0 + q.x1) / 2) * kq, (y - q.y0) * kq - 235 * k] as P)) : FIGURAS[c.s("sombra")]().map((p) => p.map(([x, y]) => [x * k, y * k] as P))
    // lo más bajo que puede quedar una pared; de ahí sale lo menos que mide la sombra
    const corta = bajaDe(c, H)
    let falta = 1
    const llega = (x: number, y: number) => {
      const r = Math.hypot(x, y), R = alcance(fig, x / r, y / r), menos = r / corta
      falta = Math.max(falta, menos / Math.max(R, r * 0.2))
      return Math.max(R, menos)
    }
    /** altura de la pared sobre el piso para que su sombra acabe en la orilla de la figura */
    const altura = (x: number, y: number) => H * (1 - Math.hypot(x, y) / llega(x, y)) - e

    const V: P[] = [[-w, y0], [w, y0], [w, -w], [g, -w], [g, w], [w, w], [w, y1], [-w, y1], [-w, w], [-g, w], [-g, -w], [-w, -w]]
    const adentro = (i: number) => i % 3 === 2, m = c.m.minimo, paredes: Pieza2D[] = [], ranuras: P[][] = [], numeros: P[][] = []
    const dedos = V.map(([x, y]) => { const z = altura(x, y); return { z, n: Math.max(2, Math.round(z / Math.max(9, 3 * e, 4 * m))) } })
    for (let i = 0; i < 12; i++) {
      const j = (i + 1) % 12, [ax, ay] = V[i], L = Math.hypot(V[j][0] - ax, V[j][1] - ay), dx = (V[j][0] - ax) / L, dy = (V[j][1] - ay) / L
      const s0 = adentro(i) ? 0 : e, s1 = adentro(j) ? L : L - e, n = Math.ceil(L / 0.5), alto = 2 * H
      const perfil = aligerar(Array.from({ length: n + 1 }, (_, t): P => { const s = (L * t) / n; return [s, altura(ax + dx * s, ay + dy * s)] }), 0.04)
      // en la esquina se turnan: esta pared lleva los dedos nones al empezar y los pares al acabar
      const dedo = (v: number, par: number, a: number, b: number) => Array.from({ length: dedos[v].n }, (_, t) => t).filter((t) => t % 2 === par).map((t) => {
        const p = dedos[v].z / dedos[v].n
        return rect(a, t ? t * p + h / 2 : 0, b, t === dedos[v].n - 1 ? alto : (t + 1) * p - h / 2)
      })
      const tr = espigas(s1 - s0, e).map(([a, b]) => [a + s0, b + s0] as Tramo)
      const entera = aliviar(c, unirFiguras([rect(s0, 0, s1, alto), ...dedo(i, 0, s0 - e, s0 + 1), ...dedo(j, 1, s1 - 1, s1 + e), ...tr.map(([a, b]) => rect(a, -e, b, 1))]))
      const corte = restarC(entera, [[[-e - 1, perfil[0][1]], ...perfil, [L + e + 1, perfil[perfil.length - 1][1]], [L + e + 1, alto + 1], [-e - 1, alto + 1]]])
      // el número va grabado por adentro: la pieza se dibuja vista desde la vela
      const cx = (s0 + s1) / 2, tope = Math.min(...[-5, 0, 5].map((d) => altura(ax + dx * (cx + d), ay + dy * (cx + d)))), hn = Math.min(9, tope * 0.6), zona = { x0: L - cx - 8, x1: L - cx + 8, y0: (tope - hn) / 2, y1: (tope + hn) / 2 }
      paredes.push({ nombre: `Pared ${i + 1}`, corte: corte.map((p) => p.map(([x, y]) => [L - x, y] as P).reverse()), grabado: c.t(String(i + 1), zona), en: [{ o: [V[j][0], V[j][1], 0], u: [-dx, -dy, 0], v: [0, 0, 1] } as Lugar], tono: i % 2 ? "madera" : "frente" })
      const mancha = (a: number, b: number, d0: number, d1: number) => { const X = [ax + dx * a - dy * d0, ax + dx * b - dy * d1], Y = [ay + dy * a + dx * d0, ay + dy * b + dx * d1]; return [Math.min(...X), Math.min(...Y), Math.max(...X), Math.max(...Y)] as const }
      for (const [a, b] of tr) ranuras.push(c.hueco(...mancha(a, b, 0, e)))
      const [nx, ny] = [ax + dx * cx - dy * (e + 8), ay + dy * cx + dx * (e + 8)]
      if (Math.hypot(nx, ny) > Do / 2 + 5) numeros.push(...c.t(String(i + 1), { x0: nx - 6, x1: nx + 6, y0: ny - 3.5, y1: ny + 3.5 }))
    }
    const o = Math.max(4, e, 2 * m), base = pedestal(c, dia, Do, t, pie), contorno = V.map(([x, y]) => [x + Math.sign(x) * o, y + Math.sign(y) * o] as P)
    const piso: Pieza2D = { nombre: "Piso", corte: restarC(redondear([contorno], 2), [...ranuras, ...base.ranuras]), grabado: numeros, en: [acostada(0, 0, -e)], tono: "fondo" }
    if (falta > 1.03) c.avisa(`La cruz tapa parte de la figura: sube la sombra a ${Math.ceil((c.n("tamano") * falta) / 5) * 5} %, o pon la luz más alta.`)

    // la sombra que va a dar, para verla en el armado
    const orilla: P[] = V.flatMap(([ax, ay], i) => { const [bx, by] = V[(i + 1) % 12]; return Array.from({ length: 60 }, (_, t): P => { const x = ax + ((bx - ax) * t) / 60, y = ay + ((by - ay) * t) / 60, s = llega(x, y) / Math.hypot(x, y); return [x * s, y * s] }) }), S = caja([orilla])
    const ajenas: Ajena[] = [
      { corte: [orilla], grueso: 0.4, en: [acostada(0, 0, -e - 0.4)], tono: "oscuro" },
      ...velaDe(c, dia, pie),
    ]
    return {
      piezas: [piso, ...paredes, ...base.piezas], ajenas,
      avisos: ["Usa sólo vela LED: una vela de flama puede quemar la madera.", "Cada pared entra en las ranuras que tienen su número. El número queda hacia la vela.", "La sombra sale más nítida con una vela de un solo foco chico y el cuarto oscuro."],
      datos: [["Cruz", `${r1(2 * g + 2 * o)} × ${r1(A + 2 * o)} mm`], ["Sombra", `${r1(S.x1 - S.x0)} × ${r1(S.y1 - S.y0)} mm`], ["Altura de las paredes", `${r1(Math.min(...paredes.map((p) => caja(p.corte).y1)))} a ${r1(Math.max(...paredes.map((p) => caja(p.corte).y1)))} mm`]],
    }
  },
}
