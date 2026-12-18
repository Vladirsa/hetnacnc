// Letra de una línea (de un solo trazo) para grabar con fresa en V o láser, y para escribir rápido sin
// que la fresa dé la vuelta al contorno de cada letra. Cada letra mide 4 de ancho por 6 de alto en
// una rejilla; las curvas son tramos rectos cortos. Todo en mayúsculas (las minúsculas se escriben
// como mayúsculas) y con las vocales acentuadas, la Ñ y la Ü.
import type { P } from "@/lib/disenador/geometria"

const AC = "1.4,6.6 2.7,7.9" // acento
const G: Record<string, string> = {
  A: "0,0 2,6 4,0/1,2 3,2",
  B: "0,0 0,6 2.6,6 3.6,5.4 3.6,4.2 2.6,3.2 0,3.2/2.6,3.2 3.8,2.6 3.8,0.8 2.8,0 0,0",
  C: "4,5 3,6 1,6 0,5 0,1 1,0 3,0 4,1",
  D: "0,0 0,6 2.5,6 3.8,5 4,3 3.8,1 2.5,0 0,0",
  E: "4,6 0,6 0,0 4,0/0,3 3,3",
  F: "4,6 0,6 0,0/0,3 3,3",
  G: "4,5 3,6 1,6 0,5 0,1 1,0 3,0 4,1 4,3 2.2,3",
  H: "0,0 0,6/4,0 4,6/0,3 4,3",
  I: "0.5,6 3.5,6/2,6 2,0/0.5,0 3.5,0",
  J: "4,6 4,1 3,0 1,0 0,1",
  K: "0,0 0,6/4,6 0,2.6/1.2,3.6 4,0",
  L: "0,6 0,0 4,0",
  M: "0,0 0,6 2,3 4,6 4,0",
  N: "0,0 0,6 4,0 4,6",
  O: "1,0 0,1 0,5 1,6 3,6 4,5 4,1 3,0 1,0",
  P: "0,0 0,6 3,6 4,5 4,4 3,3 0,3",
  Q: "1,0 0,1 0,5 1,6 3,6 4,5 4,1 3,0 1,0/2.6,1.8 4,0",
  R: "0,0 0,6 3,6 4,5 4,4 3,3 0,3/2.2,3 4,0",
  S: "4,5 3,6 1,6 0,5 0,4 1,3 3,3 4,2 4,1 3,0 1,0 0,1",
  T: "0,6 4,6/2,6 2,0",
  U: "0,6 0,1 1,0 3,0 4,1 4,6",
  V: "0,6 2,0 4,6",
  W: "0,6 1,0 2,3 3,0 4,6",
  X: "0,0 4,6/0,6 4,0",
  Y: "0,6 2,3 4,6/2,3 2,0",
  Z: "0,6 4,6 0,0 4,0",
  "0": "1,0 0,1 0,5 1,6 3,6 4,5 4,1 3,0 1,0/0.6,0.6 3.4,5.4",
  "1": "1,5 2,6 2,0/0.8,0 3.2,0",
  "2": "0,5 1,6 3,6 4,5 4,4 0,0 4,0",
  "3": "0,5 1,6 3,6 4,5 4,4 3,3 1.5,3/3,3 4,2 4,1 3,0 1,0 0,1",
  "4": "3,0 3,6 0,2 4,2",
  "5": "4,6 0.5,6 0.2,3.4 2.6,3.6 4,2.6 4,1 3,0 1,0 0,1",
  "6": "3.6,6 1,5 0,3 0,1 1,0 3,0 4,1 4,2 3,3 1,3 0,2",
  "7": "0,6 4,6 1.5,0",
  "8": "1,3 0.2,4 0.2,5 1,6 3,6 3.8,5 3.8,4 3,3 1,3 0.2,2 0.2,1 1,0 3,0 3.8,1 3.8,2 3,3",
  "9": "0.4,0 3,1 4,3 4,5 3,6 1,6 0,5 0,4 1,3 3,3 4,4",
  "-": "0.5,3 3.5,3",
  _: "0,0 4,0",
  ".": "1.8,0 2.2,0 2.2,0.4 1.8,0.4 1.8,0",
  ",": "2,0.6 1.5,-1",
  ":": "1.8,1 2.2,1/1.8,4 2.2,4",
  "/": "0,0 4,6",
  "+": "0.5,3 3.5,3/2,1.5 2,4.5",
  "!": "2,6 2,2/2,0 2,0.3",
  "?": "0,5 1,6 3,6 4,5 4,4 2,3 2,2/2,0 2,0.3",
  "'": "2,6 2,4.5",
  "(": "3,7 1.5,5 1.5,1 3,-1",
  ")": "1,7 2.5,5 2.5,1 1,-1",
  "#": "1,0 1.6,6/2.4,0 3,6/0,2 4,2/0,4 4,4",
  "%": "0,0 4,6/0.4,5 1,5.6/3,0.4 3.6,1",
  "&": "4,0 1,4 1,5.4 2,6 3,5.4 3,4.4 0,1 1,0 2.5,0 4,2",
}
const ACENTOS: Record<string, [string, string]> = {
  Á: ["A", AC], É: ["E", AC], Í: ["I", AC], Ó: ["O", AC], Ú: ["U", AC],
  Ñ: ["N", "0.8,7 1.6,7.7 2.4,7 3.2,7.7"], Ü: ["U", "1,7.3 1,7.5/3,7.3 3,7.5"],
}
const NORMALES: Record<string, string> = { á: "Á", é: "É", í: "Í", ó: "Ó", ú: "Ú", ñ: "Ñ", ü: "Ü" }
const trazos = (s: string): P[][] => s.split("/").map((t) => t.trim().split(/\s+/).map((par) => par.split(",").map(Number) as P))

const ANCHO = 4
const ESPACIO_PALABRA = 3

/** Texto de una línea: trazos abiertos en mm, centrados en (0,0). alto = altura de la letra mayúscula; espaciado = mm extra entre letras. */
export function textoUnaLinea(texto: string, alto: number, espaciado = 0): P[][] {
  if (!(alto > 0)) return []
  const k = alto / 6
  const sep = 2 * k + espaciado
  const renglones = texto.split("\n")
  const salida: P[][] = []
  let y = 0
  for (const r of renglones) {
    let x = 0
    for (const ch0 of r) {
      const ch = NORMALES[ch0] ?? ch0.toUpperCase()
      if (ch === " ") {
        x += ESPACIO_PALABRA * k + espaciado
        continue
      }
      const ac = ACENTOS[ch]
      const base = ac ? G[ac[0]] : G[ch]
      if (!base) continue
      for (const tr of [...trazos(base), ...(ac ? trazos(ac[1]) : [])]) salida.push(tr.map(([px, py]) => [x + px * k, y + py * k] as P))
      x += ANCHO * k + sep
    }
    y -= 10 * k
  }
  if (!salida.length) return []
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity
  for (const tr of salida) for (const [px, py] of tr) {
    x0 = Math.min(x0, px); x1 = Math.max(x1, px); y0 = Math.min(y0, py); y1 = Math.max(y1, py)
  }
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2
  return salida.map((tr) => tr.map(([px, py]) => [px - cx, py - cy] as P))
}

/** Letras que esta fuente sabe escribir (para avisar de las que se omiten). */
export const sabeLetra = (ch: string) => ch === " " || ch === "\n" || !!(G[NORMALES[ch] ?? ch.toUpperCase()] || ACENTOS[NORMALES[ch] ?? ch.toUpperCase()])
