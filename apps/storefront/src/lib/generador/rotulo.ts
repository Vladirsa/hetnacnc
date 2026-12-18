// Letra de un solo trazo (palitos) para rótulos en los dibujos de corte: el material
// al costado de cada hoja ("MELAMINA BLANCA 16 MM · HOJA 1 DE 3"). Es síncrona y sale
// igual en DXF, SVG y PDF; mayúsculas sin acentos, números y unos signos.
// Cada letra mide 4 × 6 unidades (Y hacia arriba) y avanza 6.
import type { P, Trazo } from "@/lib/generador/vectores"

type Glifo = P[][]
const O: Glifo = [[[1, 0], [0, 1], [0, 5], [1, 6], [3, 6], [4, 5], [4, 1], [3, 0], [1, 0]]]
const PP: Glifo = [[[0, 0], [0, 6], [3, 6], [4, 5], [4, 4], [3, 3], [0, 3]]]
const GLIFOS: Record<string, Glifo> = {
  A: [[[0, 0], [0, 4], [2, 6], [4, 4], [4, 0]], [[0, 3], [4, 3]]],
  B: [[[0, 0], [0, 6], [3, 6], [4, 5], [4, 4], [3, 3], [0, 3]], [[3, 3], [4, 2], [4, 1], [3, 0], [0, 0]]],
  C: [[[4, 5], [3, 6], [1, 6], [0, 5], [0, 1], [1, 0], [3, 0], [4, 1]]],
  D: [[[0, 0], [0, 6], [3, 6], [4, 5], [4, 1], [3, 0], [0, 0]]],
  E: [[[4, 6], [0, 6], [0, 0], [4, 0]], [[0, 3], [3, 3]]],
  F: [[[4, 6], [0, 6], [0, 0]], [[0, 3], [3, 3]]],
  G: [[[4, 5], [3, 6], [1, 6], [0, 5], [0, 1], [1, 0], [3, 0], [4, 1], [4, 3], [2, 3]]],
  H: [[[0, 0], [0, 6]], [[4, 0], [4, 6]], [[0, 3], [4, 3]]],
  I: [[[1, 6], [3, 6]], [[2, 6], [2, 0]], [[1, 0], [3, 0]]],
  J: [[[4, 6], [4, 1], [3, 0], [1, 0], [0, 1]]],
  K: [[[0, 0], [0, 6]], [[4, 6], [0, 2]], [[1, 3], [4, 0]]],
  L: [[[0, 6], [0, 0], [4, 0]]],
  M: [[[0, 0], [0, 6], [2, 3], [4, 6], [4, 0]]],
  N: [[[0, 0], [0, 6], [4, 0], [4, 6]]],
  Ñ: [[[0, 0], [0, 6], [4, 0], [4, 6]], [[0.5, 7], [1.5, 7.6], [2.5, 7], [3.5, 7.6]]],
  O,
  P: PP,
  Q: [...O, [[2, 2], [4, 0]]],
  R: [...PP, [[2, 3], [4, 0]]],
  S: [[[4, 5], [3, 6], [1, 6], [0, 5], [0, 4], [1, 3], [3, 3], [4, 2], [4, 1], [3, 0], [1, 0], [0, 1]]],
  T: [[[0, 6], [4, 6]], [[2, 6], [2, 0]]],
  U: [[[0, 6], [0, 1], [1, 0], [3, 0], [4, 1], [4, 6]]],
  V: [[[0, 6], [2, 0], [4, 6]]],
  W: [[[0, 6], [1, 0], [2, 3], [3, 0], [4, 6]]],
  X: [[[0, 6], [4, 0]], [[4, 6], [0, 0]]],
  Y: [[[0, 6], [2, 3], [4, 6]], [[2, 3], [2, 0]]],
  Z: [[[0, 6], [4, 6], [0, 0], [4, 0]]],
  "0": [...O, [[1, 1], [3, 5]]],
  "1": [[[1, 5], [2, 6], [2, 0]], [[1, 0], [3, 0]]],
  "2": [[[0, 5], [1, 6], [3, 6], [4, 5], [4, 4], [0, 0], [4, 0]]],
  "3": [[[0, 5], [1, 6], [3, 6], [4, 5], [4, 4], [3, 3], [1, 3]], [[3, 3], [4, 2], [4, 1], [3, 0], [1, 0], [0, 1]]],
  "4": [[[3, 0], [3, 6], [0, 2], [4, 2]]],
  "5": [[[4, 6], [0, 6], [0, 3], [3, 3], [4, 2], [4, 1], [3, 0], [0, 0]]],
  "6": [[[4, 5], [3, 6], [1, 6], [0, 5], [0, 1], [1, 0], [3, 0], [4, 1], [4, 2], [3, 3], [0, 3]]],
  "7": [[[0, 6], [4, 6], [1, 0]]],
  "8": [[[1, 3], [0, 4], [0, 5], [1, 6], [3, 6], [4, 5], [4, 4], [3, 3], [1, 3], [0, 2], [0, 1], [1, 0], [3, 0], [4, 1], [4, 2], [3, 3]]],
  "9": [[[4, 3], [1, 3], [0, 4], [0, 5], [1, 6], [3, 6], [4, 5], [4, 1], [3, 0], [1, 0]]],
  ".": [[[1.6, 0], [2.4, 0], [2.4, 0.8], [1.6, 0.8], [1.6, 0]]],
  ",": [[[2.4, 0.8], [2, -1]]],
  "·": [[[1.6, 2.6], [2.4, 2.6], [2.4, 3.4], [1.6, 3.4], [1.6, 2.6]]],
  "-": [[[1, 3], [3, 3]]],
  "/": [[[0, 0], [4, 6]]],
  "×": [[[1, 1], [3, 5]], [[3, 1], [1, 5]]],
  "(": [[[3, 6], [2, 5], [2, 1], [3, 0]]],
  ")": [[[1, 6], [2, 5], [2, 1], [1, 0]]],
}

/** Pasa el texto a mayúsculas sin acentos (la Ñ se queda) y quita lo que la letra no tiene. */
export function textoRotulo(t: string) {
  return t
    .toUpperCase()
    .replace(/Ñ/g, "\u0000")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\u0000/g, "Ñ")
    .replace(/\s+/g, " ")
    .split("")
    .filter((c) => c === " " || GLIFOS[c])
    .join("")
    .trim()
}

/** Largo del rótulo en mm para un alto de letra dado. */
export const largoRotulo = (t: string, alto: number) => Math.max(0, textoRotulo(t).length * 6 - 2) * (alto / 6)

/** Rótulo en trazos abiertos, con la esquina de abajo a la izquierda en (0, 0). */
/** Capa del rótulo de material: se lee, no se maquina. */
export const CAPA_ROTULO = "MATERIAL"
/** ¿Es una anotación para leer (no va a la máquina ni al taller)? */
export const esAnotacion = (capa: string) => capa === CAPA_ROTULO

export function rotulo(texto: string, alto: number, capa = CAPA_ROTULO): Trazo[] {
  const s = alto / 6
  const out: Trazo[] = []
  ;[...textoRotulo(texto)].forEach((ch, i) => {
    for (const linea of GLIFOS[ch] || []) out.push({ pts: linea.map(([x, y]) => [(i * 6 + x) * s, y * s] as P), cerrado: false, capa })
  })
  return out
}
