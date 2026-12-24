import { describe, expect, test } from "bun:test"

import { aDibujo, cajaDe, circulo, puntoLigero } from "./geometria"
import { MAX_PUNTOS_SEMITONO, SEMITONO_FABRICA, formasDeSemitono, profundidadDePunto, rejillaSemitono, semitono } from "./semitono"

const liso = (w: number, h: number, v: number) => new Uint8Array(w * h).fill(v)
const op = { ...SEMITONO_FABRICA, ancho: 100, paso: 5, puntoMax: 4, puntoMin: 0.3, tresbolillo: false }

describe("semitono", () => {
  test("negro = puntos al máximo; blanco = ningún punto", () => {
    const negro = semitono(liso(200, 100, 0), 200, 100, op)
    expect(negro.puntos.length).toBe(20 * 10)
    expect(negro.puntos.every((p) => p.d === 4)).toBe(true)
    expect(semitono(liso(200, 100, 255), 200, 100, op).puntos.length).toBe(0)
  })
  test("el área del punto sigue al tono: gris al 25 % de oscuro da la mitad del diámetro", () => {
    const r = semitono(liso(200, 100, 191), 200, 100, op) // 191/255 ≈ 75 % claro
    expect(r.puntos[0].d).toBeCloseTo(4 * Math.sqrt(1 - 191 / 255), 2)
  })
  test("invertir talla lo claro", () => {
    expect(semitono(liso(200, 100, 255), 200, 100, { ...op, invertir: true }).puntos.length).toBe(200)
    expect(semitono(liso(200, 100, 0), 200, 100, { ...op, invertir: true }).puntos.length).toBe(0)
  })
  test("lo de arriba de la foto queda arriba en el dibujo (Y crece hacia arriba)", () => {
    const g = liso(200, 100, 255)
    for (let y = 0; y < 30; y++) for (let x = 0; x < 200; x++) g[y * 200 + x] = 0 // franja negra arriba
    const r = semitono(g, 200, 100, op)
    expect(r.puntos.length).toBeGreaterThan(0)
    expect(Math.min(...r.puntos.map((p) => p.y))).toBeGreaterThan(r.alto / 2)
  })
  test("los puntos caben en la medida pedida y no se enciman", () => {
    const r = semitono(liso(300, 300, 0), 300, 300, { ...op, puntoMax: 9 }) // pide más que el paso: se limita al paso
    expect(Math.max(...r.puntos.map((p) => p.d))).toBe(5)
    for (const p of r.puntos) {
      expect(p.x - p.d / 2).toBeGreaterThanOrEqual(-1e-6)
      expect(p.x + p.d / 2).toBeLessThanOrEqual(r.ancho + 1e-6)
      expect(p.y - p.d / 2).toBeGreaterThanOrEqual(-1e-6)
      expect(p.y + p.d / 2).toBeLessThanOrEqual(r.alto + 1e-6)
    }
  })
  test("tresbolillo: renglones alternados medio paso y más juntos", () => {
    const r = semitono(liso(200, 200, 0), 200, 200, { ...op, tresbolillo: true })
    const ys = [...new Set(r.puntos.map((p) => p.y))].sort((a, b) => a - b)
    expect(ys[1] - ys[0]).toBeCloseTo((5 * Math.sqrt(3)) / 2, 2)
    const fila = (y: number) => r.puntos.filter((p) => p.y === y).map((p) => p.x).sort((a, b) => a - b)
    expect(Math.abs(fila(ys[0])[0] - fila(ys[1])[0])).toBeCloseTo(2.5, 2)
  })
  test("demasiados puntos: no genera nada y lo dice", () => {
    const r = semitono(liso(400, 400, 0), 400, 400, { ...op, ancho: 600, paso: 2 })
    expect(r.demasiados).toBe(true)
    expect(r.puntos.length).toBe(0)
    expect(rejillaSemitono(400, 400, { ancho: 600, paso: 2, tresbolillo: false }).columnas * 300).toBeGreaterThan(MAX_PUNTOS_SEMITONO)
  })
  test("los círculos del dibujo miden lo que el punto y van en su capa y grupo", () => {
    const f = formasDeSemitono([{ x: 10, y: 20, d: 3 }], "semi", "g1", 100, 50)
    const c = cajaDe(f)!
    expect(c.x1 - c.x0).toBeCloseTo(3, 3)
    expect((c.x0 + c.x1) / 2).toBeCloseTo(110, 3)
    expect((c.y0 + c.y1) / 2).toBeCloseTo(70, 3)
    expect(f[0].capa).toBe("semi")
    expect(f[0].grupo).toBe("g1")
    expect(f[0].cerrada).toBe(true)
  })
  test("profundidad del punto según la V", () => {
    expect(profundidadDePunto(4, 90)).toBeCloseTo(2, 6)
    expect(profundidadDePunto(4, 60)).toBeCloseTo(2 / Math.tan(Math.PI / 6), 6)
  })
  test("al CAM cada punto viaja ligero (10 lados) y con la misma área que su círculo", () => {
    const capas = [{ id: "s1", nombre: "Semitono", color: "#f0f", visible: true, maquinar: true, operacion: "semitono" as const }, { id: "corte", nombre: "Corte", color: "#f00", visible: true, maquinar: true }]
    const d = aDibujo({ capas, formas: [circulo(50, 40, 1.8, "s1"), circulo(10, 10, 5, "corte")] })
    const punto = d.trazos.find((t) => t.capa === "semitono")!
    expect(punto.pts.length).toBe(10)
    let a2 = 0
    punto.pts.forEach(([x0, y0], i) => { const [x1, y1] = punto.pts[(i + 1) % 10]; a2 += x0 * y1 - x1 * y0 })
    expect(Math.abs(a2) / 2).toBeCloseTo(Math.PI * 1.8 * 1.8, 1)
    expect(punto.pts.reduce((s, q) => s + q[0], 0) / 10).toBeCloseTo(50, 2)
    // lo que no es semitono conserva su curva completa
    expect(d.trazos.find((t) => t.capa === "corte")!.pts.length).toBeGreaterThan(20)
    expect(puntoLigero([[0, 0], [1, 1]]).length).toBe(2)
  })
})
