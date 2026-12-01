// Pruebas: `npx tsx --tsconfig tsconfig.json --test src/lib/generador/grabado.test.ts`
import assert from "node:assert/strict"
import { describe, test } from "node:test"

import { grabar, type OpcionesGrabado } from "./grabado"

const op: OpcionesGrabado = { estilo: "boceto", difusion: "jarvis", brillo: 0, contraste: 0, gamma: 1, nitidez: 0, invertir: false, espejo: false, semitono: 6, umbral: 128 }

// foto de prueba: mitad izquierda clara, mitad derecha oscura, con un círculo medio
function foto(w: number, h: number) {
  const g = new Float32Array(w * h)
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const enCirculo = (x - w * 0.5) ** 2 + (y - h * 0.5) ** 2 < (h * 0.2) ** 2
    g[y * w + x] = enCirculo ? 130 : x < w / 2 ? 235 : 40
  }
  return g
}
const media = (r: Uint8Array, w: number, x0: number, x1: number, y0: number, y1: number) => {
  let s = 0, n = 0
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { s += r[y * w + x]; n++ }
  return s / n
}

describe("boceto a lápiz", () => {
  const w = 400, h = 300
  const r = grabar(foto(w, h), w, h, op)
  test("lo claro queda casi blanco y lo oscuro lleva sombra rayada", () => {
    const claro = media(r, w, 10, 80, 10, 80)
    const oscuro = media(r, w, w - 80, w - 10, 10, 80)
    assert.ok(claro > 235, `claro ${claro}`)
    assert.ok(oscuro < 200, `oscuro ${oscuro}`)
    // rayado: en lo oscuro hay a la vez píxeles muy claros y muy oscuros
    let blancos = 0, negros = 0
    for (let y = 10; y < 80; y++) for (let x = w - 80; x < w - 10; x++) { const v = r[y * w + x]; if (v > 200) blancos++; if (v < 90) negros++ }
    assert.ok(blancos > 200, `blancos ${blancos}`)
    assert.ok(negros > 200, `negros ${negros}`)
  })
  test("sale igual cada vez (vista previa = descarga)", () => {
    assert.ok(Buffer.from(grabar(foto(w, h), w, h, op)).equals(Buffer.from(r)))
  })
})
