import { expect, test } from "bun:test"

import { lienzoDesplegado, normalizarCampo } from "./proyecto-campos"

test("el lienzo desplegado mide π × diámetro por el largo", () => {
  // la columna de la guía del taller: 600 de largo × 90 de diámetro -> 282.74 × 600
  expect(lienzoDesplegado({ largoCilindro: 600, diametro: 90 })).toEqual({ ancho: 282.74, alto: 600, perimetro: 282.74 })
  expect(lienzoDesplegado({ largoCilindro: 700, diametro: 95, ejeGiro: "Y" })!.ancho).toBe(298.45)
})

test("con el rotativo a lo largo de X el largo va en X", () => {
  expect(lienzoDesplegado({ largoCilindro: 600, diametro: 90, ejeGiro: "X" })).toEqual({ ancho: 600, alto: 282.74, perimetro: 282.74 })
})

test("sin largo o sin diámetro no hay lienzo", () => {
  expect(lienzoDesplegado({ largoCilindro: 600 })).toBeNull()
  expect(lienzoDesplegado({ diametro: 90 })).toBeNull()
  expect(lienzoDesplegado({})).toBeNull()
})

test("valida largo, diámetro y eje", () => {
  expect(normalizarCampo("diametro", "90.456")).toBe(90.46)
  expect(normalizarCampo("diametro", 0)).toBeUndefined()
  expect(normalizarCampo("diametro", 5000)).toBeUndefined()
  expect(normalizarCampo("largoCilindro", 600)).toBe(600)
  expect(normalizarCampo("largoCilindro", -1)).toBeUndefined()
  expect(normalizarCampo("ejeGiro", "X")).toBe("X")
  expect(normalizarCampo("ejeGiro", "Z")).toBeUndefined()
})
