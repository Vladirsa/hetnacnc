// Figuras para los diseños 2D: personas y avisos, animales y plantas. Se arman con círculos y
// cápsulas que se funden, así salen de una pieza y sin puntas delgadas. Puras (sin DOM).
// Cada una se dibuja en un cuadro de unas 100 unidades; `figura` la lleva a su tamaño en mm.
import { calaverita, engranito, florecita } from "../fiestas"
import type { P } from "../geo2d"
import { bez, caja, circulo, corazon, desplazarC, engrosar, estrella, exteriores, girar, moverC, rect, restarC, unirC, unirFiguras } from "../poligonos"

export type Figura =
  | "hombre" | "mujer" | "silla" | "bebe" | "cigarro" | "camara" | "corre" | "extintor" | "basura" | "celular" | "casco" | "taza" | "wifi" | "flecha"
  | "perro" | "gato" | "caballo" | "gallo" | "toro" | "venado" | "pez" | "mariposa" | "pajaro" | "conejo" | "colibri" | "vaca" | "borrego" | "chivo"
  | "arbol" | "pino" | "hoja" | "cactus" | "agave" | "sol" | "luna" | "casa" | "flor" | "corazon" | "estrella" | "huella" | "hueso" | "cruz" | "tuerca" | "calavera"
  | "corredor" | "ciclista" | "nadador" | "futbolista" | "karate" | "gimnasta" | "pesas" | "balon" | "basquet" | "montana"
  | "paloma" | "angel" | "jesus" | "virgen" | "caliz" | "iglesia" | "piramide" | "sombrero" | "ajolote" | "birrete"
export const NOMBRE_FIGURA: Record<Figura, string> = {
  hombre: "Hombre", mujer: "Mujer", silla: "Silla de ruedas", bebe: "Bebé", cigarro: "Cigarro", camara: "Cámara", corre: "Persona que sale", extintor: "Extintor", basura: "Bote de basura", celular: "Celular", casco: "Casco", taza: "Taza", wifi: "Wifi", flecha: "Flecha",
  perro: "Perro", gato: "Gato", caballo: "Caballo", gallo: "Gallo", toro: "Toro", venado: "Venado", pez: "Pez", mariposa: "Mariposa", pajaro: "Pájaro", conejo: "Conejo", colibri: "Colibrí", vaca: "Vaca", borrego: "Borrego", chivo: "Chivo",
  arbol: "Árbol", pino: "Pino", hoja: "Hoja", cactus: "Cactus", agave: "Agave", sol: "Sol", luna: "Luna", casa: "Casa", flor: "Flor", corazon: "Corazón", estrella: "Estrella", huella: "Huella", hueso: "Hueso", cruz: "Cruz", tuerca: "Tuerca", calavera: "Calavera",
  corredor: "Corredor", ciclista: "Ciclista", nadador: "Nadador", futbolista: "Futbolista", karate: "Artes marciales", gimnasta: "Gimnasta", pesas: "Pesas", balon: "Balón de futbol", basquet: "Balón de basquetbol", montana: "Montaña",
  paloma: "Paloma", angel: "Ángel", jesus: "Jesús", virgen: "Virgen", caliz: "Cáliz", iglesia: "Iglesia", piramide: "Pirámide", sombrero: "Sombrero charro", ajolote: "Ajolote", birrete: "Birrete",
}
export const opcionesFigura = (ids: Figura[]): [string, string][] => ids.map((i) => [i, NOMBRE_FIGURA[i]])

const c = circulo
const elipse = (cx: number, cy: number, rx: number, ry: number, a = 0): P[] => girar(circulo(0, 0, 1, 48).map(([x, y]) => [x * rx, y * ry] as P), a).map(([x, y]) => [x + cx, y + cy] as P)
/** Cápsula que cambia de grueso: de (x0, y0) con radio r0 a (x1, y1) con radio r1. */
function capsula(x0: number, y0: number, r0: number, x1: number, y1: number, r1: number): P[] {
  const d = Math.hypot(x1 - x0, y1 - y0), a = Math.atan2(y1 - y0, x1 - x0), b = Math.acos(Math.max(-1, Math.min(1, (r0 - r1) / (d || 1))))
  const arco = (cx: number, cy: number, r: number, de: number, hasta: number) => Array.from({ length: 17 }, (_, i): P => { const t = de + ((hasta - de) * i) / 16; return [cx + r * Math.cos(t), cy + r * Math.sin(t)] })
  return [...arco(x1, y1, r1, a - b, a + b), ...arco(x0, y0, r0, a + b, a - b + 2 * Math.PI)]
}
/** Varias cápsulas seguidas: [x, y, radio]. */
const tira = (...q: [number, number, number][]): P[][] => q.slice(1).map((b, i) => capsula(q[i][0], q[i][1], q[i][2], b[0], b[1], b[2]))
/** Funde las partes: rellena los rincones y quita las puntas. */
const fundir = (p: P[][], r = 2.5): P[][] => exteriores(desplazarC(desplazarC(unirFiguras(p), r), -r))
const redondo = (x0: number, y0: number, x1: number, y1: number, r = 3): P[] => unirFiguras([rect(x0 + r, y0, x1 - r, y1), rect(x0, y0 + r, x1, y1 - r), c(x0 + r, y0 + r, r), c(x1 - r, y0 + r, r), c(x0 + r, y1 - r, r), c(x1 - r, y1 - r, r)])[0]
const espejo = (p: P[][], x = 50): P[][] => p.map((q) => q.map(([a, b]) => [2 * x - a, b] as P).reverse())

const dosLados = (p: P[]): P[][] => [p, p.map(([x, y]) => [-x, y] as P)]
/** Las figuras, dibujadas para una cruz de 280 mm: miden unos 425 de alto y rodean los cuatro brazos. */
export const FIGURAS_CRUZ: Record<string, () => P[][]> = {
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

const DIBUJOS: Record<Figura, () => P[][]> = {
  hombre: () => [c(50, 91, 9), ...unirFiguras([capsula(37, 73, 6, 63, 73, 6), rect(37, 45, 63, 73), capsula(33, 72, 4.5, 33, 46, 4.5), capsula(67, 72, 4.5, 67, 46, 4.5), capsula(43.5, 45, 6, 43.5, 6, 6), capsula(56.5, 45, 6, 56.5, 6, 6)])],
  mujer: () => [c(50, 91, 9), ...unirFiguras([capsula(41, 73, 6, 59, 73, 6), [[40, 77], [60, 77], [73, 32], [27, 32]], capsula(35, 72, 4.3, 26, 46, 4.3), capsula(65, 72, 4.3, 74, 46, 4.3), capsula(44, 34, 5.5, 44, 6, 5.5), capsula(56, 34, 5.5, 56, 6, 5.5)])],
  silla: () => [c(41, 91, 8.5), ...restarC(unirFiguras([...tira([42, 74, 7], [44, 48, 7], [66, 47, 5.5], [76, 16, 5], [86, 18, 4]), capsula(43, 62, 4, 64, 61, 4), c(44, 30, 28)]), [c(44, 30, 20.5)]).filter((p) => Math.abs(caja([p]).x1 - caja([p]).x0) > 3)],
  bebe: () => [c(50, 80, 17), ...unirFiguras([capsula(50, 52, 13, 50, 36, 16), capsula(42, 58, 5, 20, 68, 5), capsula(58, 58, 5, 80, 68, 5), capsula(42, 28, 6, 26, 10, 6), capsula(58, 28, 6, 74, 10, 6)])],
  cigarro: () => [rect(6, 40, 68, 54), rect(73, 40, 80, 54), rect(85, 40, 92, 54), ...engrosar([bez([76, 60], [76, 72], [62, 68], [62, 82])], 5.5), ...engrosar([bez([88, 60], [90, 78], [74, 76], [76, 92])], 5.5)],
  camara: () => [...restarC(unirFiguras([girar(rect(18, 50, 82, 78), -0.28, 50, 64), girar(rect(80, 53, 90, 75), -0.28, 50, 64)]), [c(70, 58, 6)]), ...unirFiguras([capsula(34, 44, 4.5, 26, 26, 4.5), capsula(26, 26, 4.5, 8, 26, 4.5), rect(4, 12, 12, 40)])],
  corre: () => [c(60, 90, 8.5), ...unirFiguras([...tira([54, 74, 7.5], [44, 48, 7.5]), ...tira([44, 48, 6.5], [62, 38, 6], [58, 14, 5], [68, 12, 4.5]), ...tira([44, 48, 6.5], [34, 28, 6], [12, 26, 5]), ...tira([54, 76, 5], [72, 62, 4.5], [86, 68, 4]), ...tira([52, 76, 5], [32, 72, 4.5], [24, 56, 4])])],
  extintor: () => [...unirFiguras([capsula(46, 62, 16, 46, 22, 16), rect(30, 6, 62, 40), rect(40, 74, 52, 88), rect(34, 84, 62, 90), girar(rect(34, 92, 66, 97), 0.12, 34, 92)]), ...engrosar([bez([56, 84], [84, 86], [84, 60], [78, 36])], 5), [[73, 38], [83, 36], [86, 18], [74, 20]]],
  basura: () => restarC(unirFiguras([[[24, 74], [76, 74], [70, 6], [30, 6]], rect(18, 78, 82, 86), rect(40, 84, 60, 93)]), [[[36, 66], [41, 66], [43, 14], [39, 14]], rect(47.5, 14, 52.5, 66), [[59, 66], [64, 66], [61, 14], [57, 14]]]),
  celular: () => restarC(unirFiguras([capsula(34, 88, 7, 34, 12, 7), capsula(66, 88, 7, 66, 12, 7), rect(34, 5, 66, 95)]), [rect(33, 22, 67, 84), c(50, 13.5, 4)]),
  casco: () => [...restarC([c(48, 34, 38)], [rect(0, -10, 100, 34), rect(33, 34, 37, 62), rect(59, 34, 63, 62)]), ...unirFiguras([rect(4, 22, 86, 30), capsula(80, 26, 4, 96, 24, 3)])],
  taza: () => [...restarC(unirFiguras([[[18, 62], [70, 62], [64, 18], [24, 18]], elipse(70, 42, 17, 15)]), [restarC([elipse(70, 42, 9.5, 8)], [[[0, 62], [71.5, 62], [66, 18], [0, 18]]])[0]]), rect(12, 6, 76, 13), ...engrosar([bez([34, 68], [28, 78], [42, 82], [36, 94]), bez([54, 68], [48, 78], [62, 82], [56, 94])], 5)],
  wifi: () => [c(50, 20, 8), ...[24, 42, 60].flatMap((r) => engrosar([Array.from({ length: 25 }, (_, i): P => { const a = Math.PI / 4 + ((Math.PI / 2) * i) / 24; return [50 + r * Math.cos(a), 20 + r * Math.sin(a)] })], 8.5))],
  flecha: () => [[[5, 40], [55, 40], [55, 18], [95, 50], [55, 82], [55, 60], [5, 60]]],

  perro: () => fundir([elipse(47, 44, 24, 12.5, 0.05), capsula(30, 44, 11, 30, 30, 8), ...tira([67, 48, 12], [77, 70, 9], [80, 76, 9.5]), ...tira([82, 76, 7.5], [95, 72, 5]), ...tira([74, 84, 4.5], [66, 78, 5], [64, 66, 4]), ...tira([29, 40, 8], [24, 24, 5], [28, 6, 4], [32, 4, 3.4]), ...tira([36, 38, 7], [38, 22, 4.6], [38, 6, 4], [43, 4, 3.4]), ...tira([64, 40, 8], [64, 22, 4.6], [64, 6, 4], [69, 4, 3.4]), ...tira([72, 42, 7], [73, 22, 4.4], [73, 6, 4], [78, 4, 3.4]), ...tira([25, 48, 5], [12, 58, 4], [8, 74, 3])]),
  gato: () => fundir([elipse(48, 26, 21, 22), capsula(56, 34, 13, 60, 58, 9), c(62, 74, 13.5), [[50, 80], [52, 97], [63, 86]], [[62, 87], [74, 97], [75, 79]], ...tira([60, 40, 7], [63, 18, 5], [63, 6, 4.4], [68, 5, 3.8]), ...tira([52, 14, 9], [54, 6, 5], [62, 5, 3.6]), ...tira([32, 10, 6], [16, 8, 4.4], [9, 20, 4], [14, 34, 3.6], [9, 44, 3.4])], 2),
  caballo: () => fundir([elipse(44, 50, 25, 12), c(26, 52, 13), c(63, 52, 12.5), ...tira([64, 56, 11], [74, 72, 7.5], [80, 84, 6.5]), ...tira([81, 84, 6.5], [92, 73, 4.5], [95, 70, 4]), [[76, 88], [77, 99], [83, 91]], ...tira([72, 88, 4], [66, 78, 4.5], [60, 66, 4]), ...tira([22, 46, 9], [19, 30, 5], [23, 17, 3.6], [20, 5, 3.2], [24, 3, 3]), ...tira([32, 42, 7], [33, 28, 4.6], [31, 16, 3.5], [33, 5, 3.2], [37, 3, 3]), ...tira([60, 44, 8], [61, 28, 4.6], [60, 16, 3.5], [60, 5, 3.2], [64, 3, 3]), ...tira([68, 46, 7], [78, 34, 4.4], [73, 20, 3.4], [76, 13, 3]), ...tira([16, 58, 5], [7, 50, 5], [5, 32, 4], [9, 20, 2.8])]),
  gallo: () => fundir([elipse(46, 42, 22, 17, -0.15), ...tira([58, 48, 12], [68, 66, 7], [70, 76, 7.5]), [[75, 80], [88, 74], [75, 71]], c(64, 85, 4.5), c(70, 88, 5), c(76, 85, 4), ...tira([75, 69, 3], [76, 62, 3.6]), ...tira([32, 48, 10], [16, 62, 6], [12, 78, 4], [20, 86, 3]), ...tira([30, 44, 8], [10, 52, 5], [2, 64, 3.4], [5, 72, 2.6]), ...tira([32, 52, 8], [26, 72, 5], [30, 86, 3.6], [38, 88, 2.6]), ...tira([44, 28, 6], [44, 8, 2.8], [54, 5, 2.6]), ...tira([44, 9, 2.8], [35, 5, 2.4]), ...tira([54, 28, 6], [57, 9, 2.8], [67, 6, 2.6]), ...tira([57, 9, 2.8], [49, 5, 2.4])], 2),
  toro: () => fundir([elipse(42, 46, 26, 12.5), c(60, 54, 17), c(23, 47, 11.5), ...tira([66, 54, 13], [80, 44, 8], [86, 34, 5.5]), ...tira([74, 57, 4], [84, 60, 3.4], [92, 57, 2.8], [97, 64, 1.8]), ...tira([72, 58, 3.6], [76, 68, 3], [84, 74, 2]), ...tira([18, 42, 8], [15, 25, 4.2], [17, 13, 3.2], [17, 5, 3], [21, 4, 2.8]), ...tira([28, 38, 7], [30, 22, 4], [29, 12, 3.2], [30, 5, 3], [34, 4, 2.8]), ...tira([54, 42, 9], [54, 22, 4.2], [53, 12, 3.2], [54, 5, 3], [58, 4, 2.8]), ...tira([64, 44, 9], [66, 24, 4.2], [65, 12, 3.2], [67, 5, 3], [71, 4, 2.8]), ...tira([14, 52, 4], [6, 60, 2.6], [2, 48, 2.2], [4, 38, 2.2], [3, 32, 3.4])], 1.5),
  venado: () => fundir([elipse(42, 42, 21, 10.5), c(28, 43, 10.5), c(57, 44, 10.5), ...tira([58, 48, 9], [66, 62, 5.6], [68, 67, 6]), ...tira([68, 67, 6], [80, 62, 3.8]), ...tira([62, 70, 3.4], [54, 74, 2.8]), ...tira([24, 38, 7], [21, 24, 3.6], [24, 13, 2.7], [22, 4, 2.6]), ...tira([32, 36, 6], [33, 22, 3.4], [32, 12, 2.7], [33, 4, 2.6]), ...tira([54, 38, 6.4], [54, 22, 3.4], [54, 12, 2.7], [54, 4, 2.6]), ...tira([61, 38, 6.4], [63, 22, 3.4], [62, 12, 2.7], [63, 4, 2.6]), ...tira([19, 48, 4], [13, 45, 3]), ...tira([68, 72, 2.8], [66, 82, 2.4], [72, 95, 2]), ...tira([67, 80, 2.2], [58, 90, 2]), ...tira([69, 88, 2.2], [62, 97, 1.9]), ...tira([71, 71, 2.8], [77, 80, 2.4], [87, 90, 2]), ...tira([77, 80, 2.2], [79, 93, 2]), ...tira([80, 83, 2.2], [92, 82, 1.9])], 1.6),
  pez: () => restarC(fundir([elipse(56, 50, 34, 21), [[30, 50], [4, 78], [12, 50], [4, 22]], [[46, 68], [66, 68], [52, 84]], [[50, 33], [64, 32], [50, 20]]], 3), [c(76, 55, 3.6)]),
  mariposa: () => fundir([capsula(50, 72, 4, 50, 26, 3), ...[[1, 0], [-1, 0]].flatMap(([s]) => { const x = (a: number) => 50 + s * (a - 50); return [elipse(x(72), 66, 25, 17, s * 0.65), elipse(x(68), 32, 18, 13, -s * 0.6), ...tira([x(51), 74, 2], [x(58), 86, 1.8], [x(66), 91, 2.4])] })], 1.5),
  pajaro: () => fundir([elipse(48, 46, 25, 16, 0.25), c(72, 64, 12.5), [[82, 70], [97, 63], [82, 58]], ...tira([30, 40, 9], [12, 30, 6], [3, 24, 4]), ...tira([50, 32, 3.4], [50, 14, 2.6], [58, 12, 2.4]), ...tira([58, 33, 3.4], [60, 14, 2.6], [68, 12, 2.4])], 2),
  conejo: () => fundir([elipse(42, 30, 26, 22), c(68, 52, 15), ...tira([64, 62, 5.5], [56, 82, 5.5], [52, 92, 4]), ...tira([71, 64, 5.5], [72, 84, 5.5], [72, 95, 4]), c(13, 26, 8), ...tira([60, 26, 8], [64, 9, 5], [72, 6, 4.4]), ...tira([34, 12, 7], [46, 7, 5.4], [54, 6, 4.4])], 2),
  colibri: () => fundir([elipse(56, 46, 17, 9, 0.6), c(70, 62, 8), ...tira([74, 64, 3.6], [86, 69, 2], [98, 73, 1.5]), ...tira([46, 38, 6], [34, 22, 4], [24, 8, 2.6]), ...tira([48, 36, 5], [42, 18, 3.4], [40, 5, 2.4]), ...tira([56, 52, 6], [40, 72, 7], [22, 92, 3]), ...tira([54, 50, 5], [32, 62, 6], [8, 76, 3]), ...tira([60, 54, 4], [50, 78, 5], [40, 96, 2.6])], 1.4),
  vaca: () => fundir([rect(18, 38, 66, 64), c(22, 52, 13), c(64, 52, 13), ...tira([68, 58, 9], [80, 64, 8.5], [92, 57, 6]), ...tira([76, 71, 3.4], [68, 74, 3]), ...tira([79, 71, 2.8], [80, 80, 2]), ...tira([84, 70, 2.8], [88, 78, 2]), ...tira([20, 42, 7], [19, 24, 4.6], [19, 5, 4]), ...tira([30, 40, 6], [31, 24, 4.4], [31, 5, 4]), ...tira([56, 40, 6], [57, 24, 4.4], [57, 5, 4]), ...tira([66, 42, 6], [68, 24, 4.4], [68, 5, 4]), elipse(40, 35, 9, 7), ...tira([11, 58, 3.4], [6, 44, 2.6], [6, 28, 2.6], [6, 22, 3.8])]),
  borrego: () => fundir([...Array.from({ length: 12 }, (_, i): P[] => { const a = (i * Math.PI) / 6; return c(42 + 25 * Math.cos(a), 48 + 15 * Math.sin(a), 9.5) }), elipse(42, 48, 26, 16), ...tira([72, 60, 8], [84, 52, 6]), ...tira([70, 66, 3], [62, 68, 2.8]), c(70, 66, 7), ...[24, 34, 54, 63].flatMap((x) => tira([x, 34, 4.6], [x, 6, 3.6]))], 1.4),
  chivo: () => fundir([elipse(42, 45, 25, 12), c(24, 46, 12), c(60, 47, 12), ...tira([62, 52, 9], [72, 68, 6.5]), ...tira([73, 70, 7], [87, 64, 5]), ...tira([85, 60, 3], [84, 50, 2]), ...tira([70, 75, 3.2], [64, 86, 2.8], [54, 92, 2.2]), ...tira([68, 70, 3], [58, 68, 2.4]), ...tira([20, 40, 7], [19, 22, 4], [20, 5, 3.6]), ...tira([30, 38, 6], [30, 22, 4], [30, 5, 3.6]), ...tira([56, 38, 6], [56, 22, 4], [56, 5, 3.6]), ...tira([64, 40, 6], [66, 22, 4], [66, 5, 3.6]), ...tira([14, 52, 4], [8, 62, 3])]),

  arbol: () => fundir([...tira([50, 40, 5], [50, 4, 7.5]), c(50, 74, 21), c(30, 60, 17), c(70, 60, 17), c(38, 80, 14), c(63, 81, 14), ...tira([50, 30, 4], [36, 48, 3.4]), ...tira([50, 30, 4], [64, 48, 3.4])]),
  pino: () => unirFiguras([[[50, 98], [70, 68], [30, 68]], [[50, 84], [78, 44], [22, 44]], [[50, 64], [86, 18], [14, 18]], rect(44, 3, 56, 20)]),
  hoja: () => [...unirFiguras([[...bez([50, 97], [92, 72], [82, 30], [50, 14]), ...bez([50, 14], [18, 30], [8, 72], [50, 97]).slice(1, -1)], rect(47, 2, 53, 20)])],
  cactus: () => fundir([capsula(50, 86, 11, 50, 6, 11), ...tira([50, 38, 6.5], [24, 38, 6.5], [22, 62, 6.5]), ...tira([50, 50, 6.5], [76, 50, 6.5], [78, 74, 6.5])], 3),
  agave: () => unirFiguras([-78, -56, -36, -17, 0, 17, 36, 56, 78].map((g) => girar([[50, 4], [57, 26], [55, 58], [50, 88 - Math.abs(g) * 0.22], [45, 58], [43, 26]], (-g * Math.PI) / 180, 50, 8))),
  sol: () => unirFiguras([c(50, 50, 22), ...Array.from({ length: 12 }, (_, i) => girar(i % 2 ? [[66, 45], [90, 50], [66, 55]] : [[66, 43], [97, 50], [66, 57]], (i * Math.PI) / 6, 50, 50))]),
  luna: () => restarC([c(48, 50, 44)], [c(66, 60, 36)]),
  casa: () => restarC(unirFiguras([[[50, 94], [96, 52], [4, 52]], rect(16, 6, 84, 56), rect(68, 64, 78, 90)]), [rect(42, 6, 58, 36)]),
  flor: () => [florecita(50, 50, 94)],
  corazon: () => [corazon(50, 50, 94)],
  estrella: () => [estrella(50, 47, 50, 22, 5)],
  huella: () => [...fundir([elipse(50, 30, 22, 17), c(38, 26, 11), c(62, 26, 11)]), elipse(19, 54, 9, 13, 0.35), elipse(39, 74, 9.5, 14, 0.1), elipse(61, 74, 9.5, 14, -0.1), elipse(81, 54, 9, 13, -0.35)],
  hueso: () => unirFiguras([rect(20, 41, 80, 59), c(17, 61, 13), c(17, 39, 13), c(83, 61, 13), c(83, 39, 13)]),
  cruz: () => unirC([rect(41, 4, 59, 96), rect(18, 58, 82, 76)]),
  tuerca: () => [engranito(50, 50, 94), c(50, 50, 17).reverse()],
  calavera: () => calaverita(50, 50, 80),

  corredor: () => fundir([c(66, 89, 8.5), ...tira([64, 80, 4.6], [58, 72, 8], [47, 50, 7]), ...tira([48, 49, 7], [70, 40, 6], [62, 18, 4.4], [71, 14, 3.4]), ...tira([46, 48, 7], [36, 30, 5.6], [12, 30, 4.2], [8, 38, 3.2]), ...tira([60, 74, 4.6], [76, 58, 4], [92, 66, 3.6]), ...tira([57, 74, 4.6], [36, 70, 4], [27, 54, 3.4])], 2),
  ciclista: () => unirC([...restarC([c(20, 21, 19), c(80, 21, 19)], [c(20, 21, 14.6), c(80, 21, 14.6)]), ...fundir([c(20, 21, 4), c(80, 21, 4), rect(18.4, 3, 21.6, 39), rect(78.4, 3, 81.6, 39), ...tira([20, 21, 2.4], [40, 47, 2.4], [68, 47, 2.4], [48, 20, 2.6], [20, 21, 2.4]), ...tira([48, 20, 2.6], [38, 53, 2.6]), ...tira([80, 21, 2.4], [70, 56, 2.6]), ...tira([70, 56, 2.6], [78, 58, 2.6]), ...tira([38, 58, 6.5], [56, 77, 6.5]), ...tira([56, 77, 4.4], [66, 64, 3.8], [76, 59, 3.4]), ...tira([38, 57, 6], [57, 45, 5], [50, 20, 3.6], [57, 17, 3]), ...tira([56, 78, 4], [65, 86, 4.4]), elipse(67, 88, 9.5, 7.6, -0.2)], 0.7)]),
  nadador: () => [...moverC(fundir([c(72, 50, 9), ...tira([60, 48, 7], [36, 44, 7], [10, 40, 4.6]), ...tira([56, 50, 5.5], [44, 72, 5], [66, 82, 4], [80, 74, 3.6])], 3), 0, 9), ...[28, 12].flatMap((y) => engrosar([bez([4, y], [22, y + 13], [30, y - 13], [50, y]).concat(bez([50, y], [70, y + 13], [78, y - 13], [96, y]).slice(1))], 6.5))],
  futbolista: () => [...fundir([c(44, 90, 8), ...tira([44, 82, 4.4], [43, 72, 8], [44, 52, 7]), ...tira([45, 50, 7], [62, 40, 6], [80, 28, 4.4], [87, 34, 3.6]), ...tira([43, 50, 7], [36, 28, 5.4], [28, 6, 4], [36, 4, 3.4]), ...tira([48, 76, 4.6], [64, 70, 4], [74, 80, 3.4]), ...tira([38, 76, 4.6], [22, 68, 4], [14, 54, 3.4])], 2), c(92, 14, 7.8)],
  karate: () => fundir([c(26, 82, 8), ...tira([29, 74, 4.6], [34, 65, 8], [44, 48, 7.4]), ...tira([44, 48, 7.4], [64, 62, 6], [90, 80, 4.4], [96, 76, 3.4]), ...tira([44, 48, 7], [46, 26, 5.6], [42, 5, 4.4], [50, 4, 3.4]), ...tira([36, 68, 4.6], [52, 74, 4], [48, 86, 3.6]), ...tira([32, 66, 4.6], [18, 56, 4], [26, 46, 3.6])], 2),
  gimnasta: () => fundir([c(50, 78, 7.6), ...tira([50, 70, 4], [50, 62, 6.6], [50, 42, 6]), ...tira([50, 40, 6], [72, 36, 5], [97, 34, 3]), ...tira([50, 40, 6], [28, 36, 5], [3, 34, 3]), ...tira([54, 65, 4], [68, 80, 3.4], [76, 97, 2.8]), ...tira([46, 65, 4], [32, 80, 3.4], [24, 97, 2.8])], 2),
  pesas: () => unirFiguras([rect(10, 45, 90, 55), ...[14, 86].map((x) => redondo(x - 5, 33, x + 5, 67)), ...[26, 74].map((x) => redondo(x - 6, 22, x + 6, 78))]),
  balon: () => { const lados = Array.from({ length: 5 }, (_, i) => Math.PI / 2 + (i * 2 * Math.PI) / 5), p = (r: number, a: number): P => [50 + r * Math.cos(a), 50 + r * Math.sin(a)]; return restarC([c(50, 50, 47)], restarC([c(50, 50, 41)], unirFiguras([lados.map((a) => p(15.5, a)), ...lados.flatMap((a) => [capsula(...p(14, a), 2.6, ...p(29, a), 2.6), capsula(...p(29, a), 2.6, ...p(33, a + 0.63), 2.6), capsula(...p(29, a), 2.6, ...p(33, a - 0.63), 2.6), [p(47, a + 0.3), p(47, a + 0.96), p(33, a + 0.63)]])]))) },
  basquet: () => restarC([c(50, 50, 47)], restarC(unirC([rect(0, 47.4, 100, 52.6), rect(47.4, 0, 52.6, 100), ...[-1, 1].flatMap((s) => restarC([c(50 + s * 56, 50, 38.6)], [c(50 + s * 56, 50, 33.4)]))]), restarC([c(50, 50, 60)], [c(50, 50, 42)]))),
  montana: () => restarC(unirFiguras([[[2, 12], [38, 82], [58, 44], [70, 62], [98, 12]]]), [[[38, 74], [48, 55], [43, 58], [38, 52], [33, 58], [29, 56]]]),
  paloma: () => fundir([
    // cuerpo de lado, un ala arriba, otra atrás y la cola en abanico
    ...tira([30, 34, 7], [48, 42, 13], [66, 54, 10], [77, 65, 7.5]), [[82, 70], [96, 65], [82, 60]], ...tira([36, 36, 7], [14, 24, 6], [4, 16, 4]), ...tira([34, 34, 6], [16, 14, 5], [10, 6, 3.4]),
    [...bez([64, 56], [62, 78], [48, 92], [26, 97], 14), ...bez([26, 97], [34, 88], [32, 84], [22, 82], 5), ...bez([22, 82], [31, 76], [30, 72], [22, 68], 5), ...bez([22, 68], [32, 64], [32, 60], [28, 54], 5), [38, 40]],
  ], 1.6),
  angel: () => FIGURAS_CRUZ.angel(), jesus: () => FIGURAS_CRUZ.jesus(),
  virgen: () => {
    // el manto dentro de su resplandor; se agarra por los pies
    const rayos = Array.from({ length: 56 }, (_, i): P => { const a = (i * Math.PI) / 28, k = i % 2 ? 0.88 : 1; return [50 + 33 * k * Math.cos(a), 50 + 49 * k * Math.sin(a)] })
    const manto: P[] = [...bez([50, 84], [59, 84], [60, 74], [60, 68], 10), ...bez([60, 68], [66, 60], [68, 44], [64, 28], 10), ...bez([64, 28], [62, 18], [60, 14], [58, 4], 6)], cuerpo = [...manto, ...[...manto].reverse().map(([x, y]): P => [100 - x, y])]
    const cara = elipse(50, 73.5, 4.6, 6), manos: P[] = [[50, 60], [53.6, 49], [50, 46], [46.4, 49]]
    return restarC([rayos], [...restarC([elipse(50, 51, 22, 38)], [cuerpo]), cara, manos])
  },
  caliz: () => {
    const m: P[] = [...bez([24, 62], [22, 40], [18, 30], [8, 28], 10), ...bez([8, 28], [4, 26], [4, 16], [6, 12], 6), ...bez([6, 12], [9, 7], [18, 7], [18, 1], 8)]
    return fundir([[...m.map(([x, y]): P => [50 + x, y]).reverse(), ...m.map(([x, y]): P => [50 - x, y])], c(50, 78, 16), rect(47, 58, 53, 70)], 0.8)
  },
  iglesia: () => restarC(unirFiguras([rect(8, 4, 92, 40), [[4, 40], [96, 40], [80, 56], [20, 56]], rect(34, 4, 66, 66), [[30, 66], [70, 66], [50, 86]], rect(48, 80, 52, 99), rect(43, 90, 57, 94)]), [unirFiguras([rect(43, 4, 57, 20), c(50, 20, 7)])[0], c(50, 48, 6), rect(16, 14, 24, 28), rect(76, 14, 84, 28)]),
  piramide: () => restarC(unirFiguras([...Array.from({ length: 5 }, (_, i) => [[4 + i * 8, 4 + i * 13], [96 - i * 8, 4 + i * 13], [92 - i * 8, 17.4 + i * 13], [8 + i * 8, 17.4 + i * 13]] as P[]), rect(36, 66, 64, 86), rect(32, 84, 68, 90)]), [rect(46, 69, 54, 80), ...Array.from({ length: 4 }, (_, i) => rect(44, 8 + i * 13, 56, 13 + i * 13))]),
  sombrero: () => fundir([elipse(50, 28, 47, 13), ...tira([9, 32, 5], [3, 42, 3]), ...tira([91, 32, 5], [97, 42, 3]), [...bez([28, 30], [32, 56], [36, 84], [50, 84], 12), ...bez([50, 84], [64, 84], [68, 56], [72, 30], 12).slice(1)]], 2),
  ajolote: () => restarC(fundir([elipse(50, 62, 27, 21), ...[1, -1].flatMap((s) => { const x = (a: number) => 50 + s * a; return [...tira([x(22), 70, 5], [x(37), 88, 3.6]), ...tira([x(24), 63, 5], [x(44), 68, 3.6]), ...tira([x(22), 55, 5], [x(41), 47, 3.6]), ...tira([x(12), 34, 5.5], [x(26), 24, 4.4]), ...tira([x(9), 14, 5], [x(20), 6, 4.2])] }), capsula(50, 42, 14, 50, 14, 9), ...tira([50, 10, 7], [54, 2, 3.5])], 1.6), [c(36, 63, 3.4), c(64, 63, 3.4), ...engrosar([bez([42, 55], [46, 50], [54, 50], [58, 55])], 2.4)]),
  birrete: () => fundir([[[50, 86], [97, 64], [50, 42], [3, 64]], [...bez([24, 58], [24, 40], [24, 34], [26, 30], 4), ...bez([26, 30], [38, 20], [62, 20], [74, 30], 10), [76, 58]], ...tira([88, 64, 2.4], [88, 36, 2.4]), capsula(88, 34, 4, 88, 22, 5)], 1),
}

const hechas = new Map<Figura, P[][]>()
const cruda = (id: Figura): P[][] => {
  let p = hechas.get(id)
  if (!p) hechas.set(id, (p = DIBUJOS[id]()))
  return p
}
/** La figura metida en una caja de `ancho` × `alto` mm, centrada en (cx, cy). */
export function figura(id: Figura, cx: number, cy: number, ancho: number, alto = ancho): P[][] {
  const p = cruda(id), k = caja(p), s = Math.min(ancho / (k.x1 - k.x0), alto / (k.y1 - k.y0)), mx = (k.x0 + k.x1) / 2, my = (k.y0 + k.y1) / 2
  return p.map((q) => q.map(([x, y]) => [cx + (x - mx) * s, cy + (y - my) * s] as P))
}
/** Parada en y = y0, de `alto` mm; mira a la derecha (o a la izquierda con `volteada`). */
export function parada(id: Figura, cx: number, y0: number, alto: number, volteada = false): P[][] {
  const k = caja(cruda(id)), s = alto / (k.y1 - k.y0), p = cruda(id).map((q) => q.map(([x, y]) => [(x - (k.x0 + k.x1) / 2) * s, (y - k.y0) * s] as P))
  return moverC(volteada ? espejo(p, 0) : p, cx, y0)
}
export const proporcion = (id: Figura) => { const k = caja(cruda(id)); return (k.x1 - k.x0) / (k.y1 - k.y0) }
export { capsula, elipse, fundir, tira }
