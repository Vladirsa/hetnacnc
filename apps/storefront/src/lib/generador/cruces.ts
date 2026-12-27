// Cruces en varios estilos, en partes que se enciman (quien las usa las une): las comparten los
// diseños 2D y los modelos 3D. Puro y sin librerías, en mm. Pie en y = 0, centradas en x = 0.
import type { P } from "./geo2d"

export const ESTILOS_CRUZ = [["recta", "Recta"], ["redonda", "Redondeada"], ["trebol", "De trébol"], ["abierta", "De puntas anchas"], ["punta", "Con puntas"], ["celta", "Celta"]] as const
export type EstiloCruz = (typeof ESTILOS_CRUZ)[number][0]

const barra = (x0: number, y0: number, x1: number, y1: number): P[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]
const disco = (x: number, y: number, r: number, n = 48): P[] => Array.from({ length: n }, (_, i): P => [x + r * Math.cos((2 * Math.PI * i) / n), y + r * Math.sin((2 * Math.PI * i) / n)])

/** Lo que mide una cruz de `H` de alto con barras de `t`: ancho de punta a punta de los brazos y altura donde se cruzan. */
export const medidasCruz = (H: number, W = H * 0.66) => ({ W, yc: H - W / 2 })
/** Las partes de la cruz. `t`: ancho de sus barras. Todas miden justo H de alto. */
export function partesCruz(estilo: EstiloCruz, H: number, t: number, ancho?: number): P[][] {
  const { W, yc } = medidasCruz(H, ancho), a = W / 2, q = t / 2
  // cada punta: hacia dónde sale del centro y a qué distancia termina
  const puntas: [number, number, number][] = [[1, 0, a], [-1, 0, a], [0, 1, H - yc], [0, -1, yc]]
  /** de (a lo largo, a lo ancho) de un brazo a (x, y), sin voltear el sentido */
  const en = ([dx, dy]: readonly number[], l: number, w: number): P => [dx * l - dy * w, yc + dy * l + dx * w]
  const brazo = (d: readonly number[], fin: number) => [en(d, 0, -q), en(d, fin, -q), en(d, fin, q), en(d, 0, q)]
  if (estilo === "redonda") return puntas.flatMap((d) => [brazo(d, d[2] - q), disco(...en(d, d[2] - q, 0), q)])
  if (estilo === "trebol") { const r = q * 0.72; return puntas.flatMap((d) => [brazo(d, d[2] - r), disco(...en(d, d[2] - r, 0), r), ...[-1, 1].map((s) => disco(...en(d, d[2] - 2.15 * r, s * q * 0.98), r))]) }
  if (estilo === "abierta") {
    const curva = (d: readonly number[], fin: number): P[] => { const m = Array.from({ length: 13 }, (_, i): [number, number] => { const s = i / 12; return [q * 0.6 + (fin - q * 0.6) * s, q * 0.72 + q * 0.95 * s ** 2.4] }); return [en(d, 0, -q * 0.72), ...m.map(([l, w]) => en(d, l, -w)), ...[...m].reverse().map(([l, w]) => en(d, l, w)), en(d, 0, q * 0.72)] }
    return [...puntas.map((d) => curva(d, d[2])), [en([1, 0], q * 0.72, -q * 0.72), en([1, 0], q * 0.72, q * 0.72), en([1, 0], -q * 0.72, q * 0.72), en([1, 0], -q * 0.72, -q * 0.72)]]
  }
  if (estilo === "punta") return puntas.flatMap((d) => [brazo(d, d[2] - t * 0.9), [en(d, d[2] - t * 1.25, 0), en(d, d[2] - t * 0.75, -t * 0.82), en(d, d[2], 0), en(d, d[2] - t * 0.75, t * 0.82)]])
  const cruz = puntas.map((d) => brazo(d, d[2]))
  if (estilo === "recta") return cruz
  // celta: el aro, en tramos cortos
  const R = a * 0.7, g = t * 0.17, n = 48
  return [...cruz, ...Array.from({ length: n }, (_, i): P[] => { const [u, v] = [i, i + 1.02].map((k) => (2 * Math.PI * k) / n), p = (r: number, z: number): P => [r * Math.cos(z), yc + r * Math.sin(z)]; return [p(R - g, u), p(R + g, u), p(R + g, v), p(R - g, v)] })]
}
