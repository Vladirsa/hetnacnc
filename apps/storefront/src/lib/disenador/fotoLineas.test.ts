import { describe, expect, test } from "bun:test"

import { FOTO_LINEAS_FABRICA, MAX_VERTICES_FOTO, formasDeFotoLineas, fotoLineas } from "./fotoLineas"
import { aDibujo, cajaDe } from "./geometria"

const liso = (w: number, h: number, v: number) => new Uint8Array(w * h).fill(v)
const op = { ...FOTO_LINEAS_FABRICA, ancho: 100, separacion: 4, anchoMax: 3, anchoMin: 0.25 }

describe("foto en V (líneas de ancho variable)", () => {
  test("negro = un surco al máximo por renglón, de orilla a orilla; blanco = nada", () => {
    const r = fotoLineas(liso(200, 100, 0), 200, 100, op)
    expect(r.cintas.length).toBe(12) // 50 mm de alto ÷ 4
    for (const c of r.cintas) {
      expect(c.pts[0][0]).toBe(0)
      expect(c.pts[c.pts.length - 1][0]).toBe(100)
      expect(Math.max(...c.pts.map((p) => p[1]))).toBe(3)
      expect(c.pts.length).toBeLessThanOrEqual(4) // ancho parejo: sólo las puntas y los dos extremos del tramo
    }
    expect(fotoLineas(liso(200, 100, 255), 200, 100, op).cintas.length).toBe(0)
  })
  test("el ancho va directo con el tono (gris medio = medio ancho)", () => {
    const r = fotoLineas(liso(200, 100, 128), 200, 100, op)
    expect(Math.max(...r.cintas[0].pts.map((p) => p[1]))).toBeCloseTo(3 * (1 - 128 / 255), 2)
  })
  test("invertir talla lo claro", () => {
    expect(fotoLineas(liso(200, 100, 255), 200, 100, { ...op, invertir: true }).cintas.length).toBe(12)
    expect(fotoLineas(liso(200, 100, 0), 200, 100, { ...op, invertir: true }).cintas.length).toBe(0)
  })
  test("una zona blanca corta la línea en dos cintas", () => {
    const g = liso(200, 100, 0)
    for (let y = 0; y < 100; y++) for (let x = 80; x < 120; x++) g[y * 200 + x] = 255
    const r = fotoLineas(g, 200, 100, op)
    expect(r.cintas.length).toBe(24)
    const fila = r.cintas.filter((c) => c.y === r.cintas[0].y).sort((a, b) => a.pts[0][0] - b.pts[0][0])
    expect(fila[0].pts[fila[0].pts.length - 1][0]).toBeLessThan(42)
    expect(fila[1].pts[0][0]).toBeGreaterThan(58)
  })
  test("lo de arriba de la foto queda arriba en el dibujo", () => {
    const g = liso(200, 100, 255)
    for (let y = 0; y < 30; y++) for (let x = 0; x < 200; x++) g[y * 200 + x] = 0
    const r = fotoLineas(g, 200, 100, op)
    expect(r.cintas.length).toBeGreaterThan(0)
    expect(Math.min(...r.cintas.map((c) => c.y))).toBeGreaterThan(r.alto / 2)
  })
  test("las figuras son cintas simétricas: dos orillas por estación, centro recto, más largas que anchas", () => {
    const g = new Uint8Array(300 * 60)
    for (let y = 0; y < 60; y++) for (let x = 0; x < 300; x++) g[y * 300 + x] = Math.round(127 + 120 * Math.sin(x / 20))
    const r = fotoLineas(g, 300, 60, { ...op, ancho: 150 })
    const f = formasDeFotoLineas(r.cintas, "foto", "g1", 10, 20)
    expect(f.length).toBe(r.cintas.length)
    for (const [i, forma] of f.entries()) {
      const n = forma.nodos.length
      expect(n % 2).toBe(0)
      for (let k = 0; k < n / 2; k++) {
        const a = forma.nodos[k].p, b = forma.nodos[n - 1 - k].p
        expect(a[0]).toBeCloseTo(b[0], 6) // misma estación en las dos orillas
        expect((a[1] + b[1]) / 2).toBeCloseTo(r.cintas[i].y + 20, 6) // centro recto
        expect(a[1] - b[1]).toBeGreaterThanOrEqual(0.05 - 1e-9) // nunca se juntan en un punto
      }
      const c = cajaDe([forma])!
      expect(c.x1 - c.x0).toBeGreaterThanOrEqual(3 * (c.y1 - c.y0) - 1e-6)
      expect(forma.capa).toBe("foto")
      expect(forma.grupo).toBe("g1")
    }
    // al CAM viajan con los mismos vértices (son rectas: no se aplanan)
    const capas = [{ id: "foto", nombre: "Foto", color: "#fff", visible: true, maquinar: true, operacion: "foto" as const }]
    const d = aDibujo({ capas, formas: f })
    expect(d.trazos[0].pts.length).toBe(f[0].nodos.length)
    expect(d.trazos[0].capa).toBe("foto")
  })
  test("no pasa del ancho pedido ni encima un renglón con otro", () => {
    const r = fotoLineas(liso(200, 100, 0), 200, 100, { ...op, anchoMax: 9 }) // pide más que la separación
    expect(Math.max(...r.cintas.flatMap((c) => c.pts.map((p) => p[1])))).toBe(4)
  })
  test("demasiado detalle: no genera nada y lo dice", () => {
    const g = new Uint8Array(1000 * 1000)
    for (let i = 0; i < g.length; i++) g[i] = (i * 7919) % 251 // ruido: nada se simplifica
    const r = fotoLineas(g, 1000, 1000, { ...op, ancho: 1000, separacion: 1, anchoMax: 1, anchoMin: 0.01 })
    expect(r.demasiado).toBe(true)
    expect(r.cintas.length).toBe(0)
    expect(MAX_VERTICES_FOTO).toBeGreaterThan(1000)
  })
})
