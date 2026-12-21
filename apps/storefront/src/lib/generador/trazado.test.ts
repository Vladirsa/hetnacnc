// Vectorizador: el suavizado no se aleja del contorno de la imagen.
//   npx tsx --tsconfig tsconfig.json --test src/lib/generador/trazado.test.ts
import assert from "node:assert/strict"
import { test } from "node:test"

import { type Curva, type Pt, contornos, curvasDeMascara } from "./trazado"

const mascara = (w: number, h: number, f: (x: number, y: number) => boolean) => {
  const m = new Uint8Array(w * h)
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (f(x + 0.5, y + 0.5)) m[y * w + x] = 1
  return m
}
const puntos = (c: Curva, n = 40): Pt[] => {
  const s: Pt[] = []
  let a = c.inicio
  for (const t of c.tramos) {
    const b = t.p, c1 = "c1" in t ? t.c1 : a, c2 = "c1" in t ? t.c2 : b
    for (let i = 1; i <= n; i++) {
      const u = i / n, v = 1 - u
      s.push([0, 1].map((k) => v * v * v * a[k] + 3 * v * v * u * c1[k] + 3 * v * u * u * c2[k] + u * u * u * b[k]) as Pt)
    }
    a = b
  }
  return s
}
const aSegmento = (p: Pt, a: Pt, b: Pt) => {
  const dx = b[0] - a[0], dy = b[1] - a[1]
  const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1)))
  return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy)
}
/** Lo más que se aleja la curva del borde de píxeles de la máscara. */
const desvio = (m: Uint8Array, w: number, h: number, tolerancia: number) => {
  const bordes = contornos(m, w, h, 4).map((l) => l.pts)
  let peor = 0
  for (const c of curvasDeMascara(m, w, h, { tolerancia, manchas: 4, suave: true })) for (const p of puntos(c)) {
    let d = Infinity
    for (const l of bordes) for (let i = 0; i < l.length; i++) d = Math.min(d, aSegmento(p, l[i], l[(i + 1) % l.length]))
    peor = Math.max(peor, d)
  }
  return peor
}
const redondeado = (x: number, y: number, x0: number, y0: number, x1: number, y1: number, r: number) => {
  const dx = Math.max(x0 + r - x, 0, x - (x1 - r)), dy = Math.max(y0 + r - y, 0, y - (y1 - r))
  return x > x0 && x < x1 && y > y0 && y < y1 && Math.hypot(dx, dy) <= r
}

for (const [nombre, r] of [["esquinas vivas", 0], ["esquinas apenas redondeadas", 3], ["esquinas redondas", 14]] as const)
  for (const tol of [0.6, 1.2])
    test(`marco grande con ${nombre}, tolerancia ${tol}: los lados salen rectos`, () => {
      const m = mascara(500, 340, (x, y) => redondeado(x, y, 10, 10, 490, 330, r) && !redondeado(x, y, 60, 60, 440, 280, r))
      const d = desvio(m, 500, 340, tol)
      assert.ok(d <= 2 * tol + 0.75, `se aleja ${d.toFixed(2)} px`)
    })

test("un círculo sigue saliendo redondo y sin quiebres", () => {
  const R = 120
  const m = mascara(280, 280, (x, y) => Math.hypot(x - 140, y - 140) <= R)
  const [c] = curvasDeMascara(m, 280, 280, { tolerancia: 0.6, manchas: 4, suave: true })
  assert.ok(c.tramos.every((t) => "c1" in t))
  for (const p of puntos(c)) assert.ok(Math.abs(Math.hypot(p[0] - 140, p[1] - 140) - R) < 1)
  // en cada nodo, la curva entra y sale en la misma dirección
  c.tramos.forEach((t, i) => {
    const s = c.tramos[(i + 1) % c.tramos.length]
    if (!("c1" in t) || !("c1" in s)) return
    const g = Math.atan2(t.p[1] - t.c2[1], t.p[0] - t.c2[0]) - Math.atan2(s.c1[1] - t.p[1], s.c1[0] - t.p[0])
    assert.ok(Math.abs(Math.sin(g)) < 1e-6 && Math.cos(g) > 0)
  })
})
