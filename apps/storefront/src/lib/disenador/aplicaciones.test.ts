// Pruebas: `npx tsx --tsconfig tsconfig.json --test src/lib/disenador/aplicaciones.test.ts`
import { describe, test } from "node:test"
import { expect } from "./expect-nodo"
import { cajaDe, rectangulo, circulo } from "./geometria"
import { anidarPiezas, compensarVectores, copiarMallaCircular, copiarMatriz, matrizPorOmision } from "./aplicaciones"

const cuadro = () => rectangulo(0, 0, 20, 10)
const ancho = (fs: ReturnType<typeof cuadro>[]) => {
  const c = cajaDe(fs)!
  return [c.x1 - c.x0, c.y1 - c.y0]
}

describe("compensar vectores", () => {
  test("exterior agranda, interior achica y ambos da las dos", () => {
    const f = [cuadro()]
    const fuera = compensarVectores(f, { lado: "exterior", distancia: 2, esquinasAgudas: true })
    const dentro = compensarVectores(f, { lado: "interior", distancia: 2, esquinasAgudas: true })
    const ambos = compensarVectores(f, { lado: "ambos", distancia: 2, esquinasAgudas: true })
    expect(ancho(fuera).map(Math.round)).toEqual([24, 14])
    expect(ancho(dentro).map(Math.round)).toEqual([16, 6])
    expect(ambos.length).toBe(fuera.length + dentro.length)
  })
  test("esquinas agudas quedan en punta y las redondas se curvean", () => {
    const f = [cuadro()]
    const agudo = compensarVectores(f, { lado: "exterior", distancia: 3, esquinasAgudas: true })
    const redondo = compensarVectores(f, { lado: "exterior", distancia: 3, esquinasAgudas: false })
    expect(agudo[0].nodos.length).toBe(4)
    expect(redondo[0].nodos.length).toBeGreaterThan(4)
  })
  test("hacia adentro más que la forma no deja nada; distancia 0 tampoco", () => {
    expect(compensarVectores([cuadro()], { lado: "interior", distancia: 20, esquinasAgudas: true })).toEqual([])
    expect(compensarVectores([cuadro()], { lado: "exterior", distancia: 0, esquinasAgudas: true })).toEqual([])
  })
})

describe("copiar en matriz", () => {
  test("3 columnas × 2 filas dan 5 copias (la original es la sexta)", () => {
    const r = copiarMatriz([cuadro()], { ...matrizPorOmision, filas: 2, columnas: 3, x: 5, y: 5 })
    expect(r.length).toBe(5)
    const todas = cajaDe([cuadro(), ...r])!
    expect(todas.x1 - todas.x0).toBeCloseTo(3 * 20 + 2 * 5, 5)
    expect(todas.y1 - todas.y0).toBeCloseTo(2 * 10 + 5, 5)
  })
  test("modo desplazamiento usa la distancia de centro a centro", () => {
    const r = copiarMatriz([cuadro()], { ...matrizPorOmision, filas: 1, columnas: 2, modo: "desplazamiento", x: 50 })
    expect(cajaDe(r)!.x0).toBeCloseTo(50, 5)
  })
  test("escalonado: cada fila se corre", () => {
    const r = copiarMatriz([cuadro()], { ...matrizPorOmision, filas: 2, columnas: 1, y: 0, escalonX: 7 })
    expect(cajaDe(r)!.x0).toBeCloseTo(7, 5)
  })
  test("simetría voltea una de cada dos columnas sobre sí misma", () => {
    const triangulo = [{ ...cuadro(), nodos: [{ p: [0, 0] as [number, number] }, { p: [10, 0] as [number, number] }, { p: [0, 10] as [number, number] }], cerrada: true }]
    const r = copiarMatriz(triangulo, { ...matrizPorOmision, columnas: 2, x: 5, simetriaX: true })
    // original: ángulo recto abajo a la izquierda; la copia volteada lo tiene abajo a la derecha
    const xs = r[0].nodos.map((n) => n.p[0])
    const rect = r[0].nodos.find((n) => n.p[1] === 10)!
    expect(rect.p[0]).toBeCloseTo(Math.max(...xs), 5)
  })
  test("agrupar junta cada copia y se rechazan matrices enormes o de una sola pieza", () => {
    const r = copiarMatriz([cuadro(), circulo(5, 5, 3)], { ...matrizPorOmision, columnas: 3, agrupar: true })
    expect(new Set(r.map((f) => f.grupo)).size).toBe(2)
    expect(copiarMatriz([cuadro()], { ...matrizPorOmision, filas: 30, columnas: 30 })).toEqual([])
    expect(copiarMatriz([cuadro()], { ...matrizPorOmision, filas: 1, columnas: 1 })).toEqual([])
  })
})

describe("copiar en malla circular", () => {
  const base = { total: 4, centro: [0, 0] as [number, number], rotar: true, modo: "total" as const, grados: 360, agrupar: false }
  test("4 piezas a 360° son 3 copias a 90°", () => {
    const f = rectangulo(10, -1, 2, 2)
    const r = copiarMallaCircular([f], base)
    expect(r.length).toBe(3)
    const c = cajaDe([r[1]])!
    expect((c.x0 + c.x1) / 2).toBeCloseTo(-11, 5) // a 180°
  })
  test("sin rotar conserva la orientación y sólo cambia de lugar", () => {
    const f = rectangulo(10, -1, 10, 2) // largo en X
    const r = copiarMallaCircular([f], { ...base, rotar: false, total: 2, modo: "paso", grados: 90 })
    const c = cajaDe(r)!
    expect(c.x1 - c.x0).toBeCloseTo(10, 5) // sigue alargada en X
    expect(c.y1 - c.y0).toBeCloseTo(2, 5)
    expect((c.y0 + c.y1) / 2).toBeCloseTo(15, 5)
  })
  test("12 piezas cada 30° cierran el círculo: parejas y sin encimarse con la primera (fase 13)", () => {
    const original = circulo(100, 0, 3)
    const r = copiarMallaCircular([original], { ...base, total: 12, modo: "paso", grados: 30 })
    expect(r.length).toBe(11)
    const centros = [original, ...r].map((f) => { const c = cajaDe([f])!; return [(c.x0 + c.x1) / 2, (c.y0 + c.y1) / 2] })
    const angulos = centros.map(([x, y]) => (Math.atan2(y, x) * 180) / Math.PI).map((a) => (a + 360) % 360).sort((x, y) => x - y)
    angulos.forEach((a, i) => expect(a).toBeCloseTo(i * 30, 3))
    centros.forEach(([x, y]) => expect(Math.hypot(x, y)).toBeCloseTo(100, 4))
    // la que seguiría (la 13) caería exactamente sobre la primera: el círculo cierra
    const mismo = copiarMallaCircular([original], { ...base, total: 13, modo: "paso", grados: 30 })
    const ultimo = cajaDe([mismo[mismo.length - 1]])!
    expect((ultimo.x0 + ultimo.x1) / 2).toBeCloseTo(100, 4)
    expect((ultimo.y0 + ultimo.y1) / 2).toBeCloseTo(0, 4)
    // y «12 en total a 360°» da lo mismo que «12 cada 30°»
    const total = copiarMallaCircular([original], { ...base, total: 12, modo: "total", grados: 360 })
    expect(total.map((f) => cajaDe([f])!.x0.toFixed(3))).toEqual(r.map((f) => cajaDe([f])!.x0.toFixed(3)))
  })
  test("modo paso: 3 piezas cada 30° (no cierra el círculo)", () => {
    const r = copiarMallaCircular([circulo(10, 0, 0.5)], { ...base, total: 3, modo: "paso", grados: 30 })
    expect(r.length).toBe(2)
    const c = cajaDe([r[1]])!
    expect(Math.atan2((c.y0 + c.y1) / 2, (c.x0 + c.x1) / 2) * (180 / Math.PI)).toBeCloseTo(60, 3)
  })
})

describe("anidar piezas", () => {
  const opc = { hoja: { ancho: 200, alto: 100 }, diametro: 6, holgura: 0, margen: 5, girar: true, capaPorOmision: "corte", capasConocidas: ["corte"] }
  test("acomoda todas las piezas dentro de la hoja con la separación de la herramienta", () => {
    const piezas = Array.from({ length: 6 }, (_, i) => rectangulo(i * 300, 0, 40, 30))
    const r = anidarPiezas(piezas, opc)
    expect(r.piezas).toBe(6)
    expect(r.noCaben).toBe(0)
    expect(r.hojas).toBe(1)
    const c = cajaDe(r.nuevas)!
    expect(c.x0).toBeGreaterThanOrEqual(5 - 1e-6)
    expect(c.x1).toBeLessThanOrEqual(195 + 1e-6)
    expect(c.y1).toBeLessThanOrEqual(95 + 1e-6)
  })
  test("lo que no cabe en una hoja pasa a otra y lo que no cabe en ninguna se cuenta", () => {
    const r = anidarPiezas([rectangulo(0, 0, 150, 90), rectangulo(500, 0, 150, 90), rectangulo(900, 0, 400, 90)], opc)
    expect(r.hojas).toBe(2)
    expect(r.noCaben).toBe(1)
  })
})
