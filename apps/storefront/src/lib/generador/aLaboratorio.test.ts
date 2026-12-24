import { describe, expect, test } from "bun:test"

import { trabajoLabDe } from "./aLaboratorio"

describe("trabajoLabDe: de «Nuevo trabajo» a lo que abre el laboratorio", () => {
  test("placa plana lleva ancho, alto y espesor", () => {
    expect(trabajoLabDe({ tipoTrabajo: "un_lado", ancho: 600, alto: 400, espesor: 18 })).toEqual({ tipo: "plano", ancho: 600, alto: 400, espesor: 18 })
  })
  test("frente y reverso abre la placa en dos caras", () => {
    expect(trabajoLabDe({ tipoTrabajo: "doble_cara", ancho: 600, alto: 400, espesor: 18 })).toEqual({ tipo: "plano", ancho: 600, alto: 400, espesor: 18, dosCaras: true })
  })
  test("giratorio redondo lleva diámetro y largo", () => {
    expect(trabajoLabDe({ tipoTrabajo: "giratorio", diametro: 40, largoCilindro: 300 })).toEqual({ tipo: "giratorio", diametro: 40, largo: 300, cuadrado: false })
  })
  test("giratorio con tocho cuadrado usa el lado", () => {
    expect(trabajoLabDe({ tipoTrabajo: "giratorio", tocho: "cuadrado", tochoLado: 50, diametro: 40, largoCilindro: 300 })).toMatchObject({ diametro: 50, cuadrado: true })
  })
  test("medidas vacías o en cero no se mandan", () => {
    expect(trabajoLabDe({ tipoTrabajo: "giratorio", diametro: 0 })).toEqual({ tipo: "giratorio", diametro: undefined, largo: undefined, cuadrado: false })
  })
})
