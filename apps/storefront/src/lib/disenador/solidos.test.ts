import { describe, expect, test } from "bun:test"
import type { P } from "./geometria"
import { solidosDeDibujo } from "./solidos"

const r = (x: number, y: number, w: number, h: number): P[] => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]]
const hoja = { ancho: 600, alto: 400, espesor: 18 }
const f = (pts: P[], op: string, cerrada = true) => ({ pts, cerrada, op })

describe("solidosDeDibujo", () => {
  test("sin cortes, la hoja entera es la pieza", () => {
    const s = solidosDeDibujo([], hoja)
    expect(s.piezas).toBe(0)
    expect(s.solidos).toHaveLength(1)
    expect(s.solidos[0]).toMatchObject({ tipo: "pieza", z0: 0, z1: 18 })
  })

  test("un corte cerrado es una pieza y la hoja pasa a ser sobrante con su hueco", () => {
    const s = solidosDeDibujo([f(r(50, 50, 200, 100), "corte")], hoja)
    expect(s.piezas).toBe(1)
    const sobrante = s.solidos.find((x) => x.tipo === "sobrante")!
    expect(sobrante.huecos).toHaveLength(1)
    expect(s.solidos.filter((x) => x.tipo === "pieza")).toHaveLength(1)
  })

  test("un corte dentro de otro es un hueco, y dentro del hueco vuelve a haber pieza", () => {
    const s = solidosDeDibujo([f(r(50, 50, 300, 300), "corte"), f(r(100, 100, 200, 200), "corte"), f(r(150, 150, 50, 50), "corte")], hoja)
    expect(s.piezas).toBe(2)
    const grande = s.solidos.find((x) => x.tipo === "pieza" && x.contorno[0][0] === 50)!
    expect(grande.huecos).toHaveLength(1)
    // la hoja sólo pierde la pieza de fuera, no la que vive dentro del hueco
    expect(s.solidos.find((x) => x.tipo === "sobrante")!.huecos).toHaveLength(1)
  })

  test("el cajeado no atraviesa: abre la pieza y deja un fondo más bajo", () => {
    const s = solidosDeDibujo([f(r(50, 50, 300, 200), "corte"), f(r(100, 100, 80, 60), "cajeado")], hoja, 6)
    const pieza = s.solidos.find((x) => x.tipo === "pieza")!
    expect(pieza.huecos).toHaveLength(1)
    expect(s.solidos.find((x) => x.tipo === "fondo")).toMatchObject({ z0: 0, z1: 12 })
    expect(s.cajeados).toBe(1)
  })

  test("un cajeado dentro de otro es una isla que se queda arriba", () => {
    const s = solidosDeDibujo([f(r(100, 100, 200, 200), "cajeado"), f(r(150, 150, 50, 50), "cajeado")], hoja, 6)
    expect(s.cajeados).toBe(1)
    expect(s.solidos.find((x) => x.tipo === "isla")).toMatchObject({ z0: 12, z1: 18 })
  })

  test("el barreno atraviesa la pieza, o el fondo del cajeado si cae dentro", () => {
    const s = solidosDeDibujo([f(r(50, 50, 300, 200), "corte"), f(r(100, 100, 80, 60), "cajeado"), f(r(120, 120, 6, 6), "barrenos"), f(r(250, 200, 6, 6), "barrenos"), f(r(500, 300, 6, 6), "barrenos")], hoja)
    expect(s.barrenos).toBe(3)
    expect(s.solidos.find((x) => x.tipo === "fondo")!.huecos).toHaveLength(1)
    expect(s.solidos.find((x) => x.tipo === "pieza")!.huecos).toHaveLength(2) // el cajeado y un barreno
    expect(s.solidos.find((x) => x.tipo === "sobrante")!.huecos).toHaveLength(2) // la pieza y el barreno de fuera
  })

  test("grabados, guías y vectores abiertos no son cuerpo", () => {
    const s = solidosDeDibujo([f(r(50, 50, 100, 100), "grabado"), f(r(200, 50, 100, 100), "guia"), f([[0, 0], [10, 10], [20, 0]], "corte", false)], hoja)
    expect(s.usadas).toHaveLength(0)
    expect(s.piezas).toBe(0)
  })
})
