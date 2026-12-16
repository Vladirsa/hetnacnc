import { describe, expect, test } from "bun:test"
import { type PerfilEjes, alturaCresta, avanceAngular, avanceTiempoInverso, clasificarEjes, diametroEfectivoEsferica, pasoPorCresta, rpmParaVelocidad, tiempoMovimientoSimultaneo } from "./ejes"

// Ejemplo con los números del Mach3 de un taller de router (el rotativo A en °/min y °/s²).
const router4: PerfilEjes = {
  ejes: [
    { nombre: "X", tipo: "lineal", vMax: 5500, acel: 450 },
    { nombre: "Y", tipo: "lineal", vMax: 5500, acel: 450 },
    { nombre: "Z", tipo: "lineal", vMax: 3500, acel: 400 },
    { nombre: "A", tipo: "rotativo", vMax: 4500, acel: 450 },
  ],
}

describe("ejes de la máquina", () => {
  test("clasifica por cuántos ejes son lineales y rotativos", () => {
    expect(clasificarEjes({ ejes: router4.ejes.slice(0, 2) })).toBe("2 ejes")
    expect(clasificarEjes({ ejes: router4.ejes.slice(0, 3) })).toBe("3 ejes")
    expect(clasificarEjes(router4)).toBe("3+1 ejes (indexado o continuo)")
    expect(clasificarEjes({ ejes: [...router4.ejes, { nombre: "B", tipo: "rotativo", vMax: 3000, acel: 300 }] })).toBe("5 ejes")
  })
  test("en un movimiento simultáneo manda el eje más lento", () => {
    // X 100 mm: 100 ÷ 91.67 + 91.67 ÷ 450 = 1.295 s · A 90°: 90 ÷ 75 + 75 ÷ 450 = 1.367 s
    const r = tiempoMovimientoSimultaneo(router4, { X: 100, A: 90 })
    expect(r.ejeLimitante).toBe("A")
    expect(r.segundos).toBeCloseTo(1.3667, 3)
    expect(tiempoMovimientoSimultaneo(router4, { X: 100 }).ejeLimitante).toBe("X")
    expect(tiempoMovimientoSimultaneo(router4, {}).segundos).toBe(0)
  })
})

describe("fresa de punta esférica", () => {
  test("altura de cresta de una bola de Ø6 con paso de 0.5 mm ≈ 0.0104 mm", () => {
    expect(alturaCresta(3, 0.5)).toBeCloseTo(0.01043, 4)
  })
  test("paso y cresta son inversos", () => {
    for (const paso of [0.2, 0.5, 1, 2]) expect(pasoPorCresta(3, alturaCresta(3, paso))).toBeCloseTo(paso, 6)
  })
  test("casos límite: paso mayor al diámetro y valores no válidos", () => {
    expect(alturaCresta(3, 10)).toBe(3)
    expect(pasoPorCresta(3, 5)).toBe(6)
    expect(alturaCresta(0, 1)).toBe(0)
    expect(pasoPorCresta(3, 0)).toBe(0)
  })
  test("diámetro efectivo: sin inclinación es 2·√(ap·(D−ap)); inclinada corta con más diámetro", () => {
    expect(diametroEfectivoEsferica(6, 0.5)).toBeCloseTo(3.3166, 3)
    expect(diametroEfectivoEsferica(6, 0.5, 15)).toBeCloseTo(4.5, 2)
    expect(diametroEfectivoEsferica(6, 0.5, 15)).toBeGreaterThan(diametroEfectivoEsferica(6, 0.5, 0))
    // nunca pasa del diámetro nominal
    expect(diametroEfectivoEsferica(6, 4, 60)).toBeCloseTo(6, 6)
  })
  test("las RPM se calculan con el diámetro efectivo, no con el nominal", () => {
    const nominal = rpmParaVelocidad(200, 6)
    const efectiva = rpmParaVelocidad(200, diametroEfectivoEsferica(6, 0.5))
    expect(efectiva).toBeGreaterThan(nominal * 1.5)
  })
})

describe("ejes rotativos: conversión de avance", () => {
  test("1 000 mm/min en una superficie a 50 mm del eje son ≈ 1 146 °/min", () => {
    expect(avanceAngular(1000, 50)).toBeCloseTo(1145.9, 1)
    expect(avanceAngular(1000, 0)).toBe(0)
  })
  test("tiempo inverso: 200 mm a 1 000 mm/min → F = 5 (cada movimiento dura 12 s)", () => {
    expect(avanceTiempoInverso(1000, 200)).toBe(5)
  })
})
