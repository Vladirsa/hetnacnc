import { describe, expect, test } from "bun:test"

import { enrollar } from "./enrollar"

const R = 20, hojaY = { ancho: 2 * Math.PI * R, alto: 300 }, hojaX = { ancho: 300, alto: 2 * Math.PI * R }
const cerca = (a: number[], b: number[]) => a.forEach((v, i) => expect(v).toBeCloseTo(b[i], 6))

describe("enrollar: la hoja desenrollada sobre el cilindro", () => {
  test("el centro de la hoja queda arriba del cilindro", () => {
    cerca(enrollar(hojaY.ancho / 2, 100, hojaY, { radio: R, eje: "Y" }), [hojaY.ancho / 2, 100, 2 * R])
    cerca(enrollar(50, hojaX.alto / 2, hojaX, { radio: R, eje: "X" }), [50, hojaX.alto / 2, 2 * R])
  })
  test("los dos bordes de la hoja se juntan abajo (una vuelta completa)", () => {
    const a = enrollar(0, 10, hojaY, { radio: R, eje: "Y" }), b = enrollar(hojaY.ancho, 10, hojaY, { radio: R, eje: "Y" })
    cerca(a, b)
    expect(a[2]).toBeCloseTo(0, 6)
  })
  test("todo punto queda a un radio del eje y no se mueve a lo largo", () => {
    for (const x of [0, 13, 60, 111]) {
      const [px, py, pz] = enrollar(x, 77, hojaY, { radio: R, eje: "Y" })
      expect(Math.hypot(px - hojaY.ancho / 2, pz - R)).toBeCloseTo(R, 6)
      expect(py).toBe(77)
    }
  })
  test("un cuarto de vuelta hacia la derecha queda al costado derecho (no en espejo)", () => {
    cerca(enrollar(hojaY.ancho / 2 + (Math.PI * R) / 2, 0, hojaY, { radio: R, eje: "Y" }), [hojaY.ancho / 2 + R, 0, R])
  })
})
