import { describe, expect, test } from "bun:test"

import { escalaParaMaterial, girar, loQueNoCabe, medidasDeSTL, medidasGiradas, secuenciaDeGiro } from "./orientar-modelo"

const cerca = (a: number[], b: number[]) => a.forEach((v, i) => expect(v).toBeCloseTo(b[i], 6))

describe("orientación inicial: la cara elegida queda viendo hacia arriba (+Z)", () => {
  const caras = { arriba: [0, 0, 1], abajo: [0, 0, -1], frente: [0, -1, 0], atras: [0, 1, 0], derecha: [1, 0, 0], izquierda: [-1, 0, 0] } as const
  for (const [cara, normal] of Object.entries(caras))
    test(cara, () => cerca(girar([...normal] as [number, number, number], secuenciaDeGiro(cara as keyof typeof caras, 0)), [0, 0, 1]))
  test("el giro sobre Z no cambia qué cara ve hacia arriba y gira X hacia Y", () => {
    cerca(girar([1, 0, 0], secuenciaDeGiro("arriba", 90)), [0, 1, 0])
    cerca(girar([1, 0, 0], secuenciaDeGiro("arriba", -90)), [0, -1, 0])
    cerca(girar([1, 0, 0], secuenciaDeGiro("arriba", 180)), [-1, 0, 0])
    cerca(girar([0, -1, 0], secuenciaDeGiro("frente", 90)), [0, 0, 1])
  })
})

describe("medidas y escala", () => {
  test("al girar, las medidas de la caja se intercambian", () => {
    expect(medidasGiradas([78, 38, 6], secuenciaDeGiro("arriba", 90))).toEqual([38, 78, 6])
    expect(medidasGiradas([78, 38, 6], secuenciaDeGiro("frente", 0))).toEqual([78, 6, 38])
  })
  test("ajustar a una placa: manda la medida más apretada", () => {
    expect(escalaParaMaterial([100, 50, 30], { tipo: "plano", ancho: 600, alto: 400, espesor: 18 })).toBeCloseTo(0.6, 6)
  })
  test("ajustar a una barra: largo sobre X y la diagonal Y–Z como diámetro", () => {
    expect(escalaParaMaterial([100, 30, 40], { tipo: "giratorio", diametro: 25, largo: 300 })).toBeCloseTo(0.5, 6)
  })
  test("sin medidas del material no hay escala", () => {
    expect(escalaParaMaterial([10, 10, 10], { tipo: "giratorio" })).toBeNull()
  })
  test("dice qué no cabe", () => {
    expect(loQueNoCabe([100, 50, 30], { tipo: "plano", ancho: 600, alto: 400, espesor: 18 })).toEqual(["espesor"])
    expect(loQueNoCabe([60, 50, 18], { tipo: "plano", ancho: 600, alto: 400, espesor: 18 })).toEqual([])
    expect(loQueNoCabe([400, 30, 40], { tipo: "giratorio", diametro: 40, largo: 300 })).toEqual(["largo", "diámetro"])
  })
})

describe("medidasDeSTL", () => {
  test("binario", () => {
    const buf = new ArrayBuffer(84 + 50), dv = new DataView(buf)
    dv.setUint32(80, 1, true)
    ;[0, 0, 0, 78, 0, 0, 0, 38, 6].forEach((v, k) => dv.setFloat32(84 + 12 + k * 4, v, true))
    cerca(medidasDeSTL(buf)!, [78, 38, 6])
  })
  test("texto", () => {
    const txt = "solid a\nfacet normal 0 0 1\nouter loop\nvertex 0 0 0\nvertex 10 0 0\nvertex 0 20 5\nendloop\nendfacet\nendsolid a"
    cerca(medidasDeSTL(new TextEncoder().encode(txt).buffer as ArrayBuffer)!, [10, 20, 5])
  })
  test("basura", () => expect(medidasDeSTL(new ArrayBuffer(10))).toBeNull())
})

describe("barra cuadrada en giratorio", () => {
  test("ajustar: manda el lado contra el alto y el ancho del modelo, no la diagonal", () => {
    // modelo 100 × 30 × 40 en barra de 50 de lado y 300 de largo: 50/40 = 1.25 (con diagonal sería 50/50 = 1)
    expect(escalaParaMaterial([100, 30, 40], { tipo: "giratorio", lado: 50, largo: 300 })).toBeCloseTo(1.25, 6)
  })
  test("dice si no cabe por el lado", () => {
    expect(loQueNoCabe([100, 30, 60], { tipo: "giratorio", lado: 50, largo: 300 })).toEqual(["lado de la barra"])
    expect(loQueNoCabe([100, 50, 50], { tipo: "giratorio", lado: 50, largo: 300 })).toEqual([])
  })
})
