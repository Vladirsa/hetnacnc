import { describe, expect, test } from "bun:test"

import { envolverDibujo, gradosDe } from "./envolver"
import { generarGCode, validarEntrada } from "./gcode"

const R = 30, C = 2 * Math.PI * R // radio 30 → vuelta de 188.5 mm

/** A qué punto real (mm a lo largo, grados) va un punto del resultado. */
const real = (z: { yDesde: number; largo: number; arco: number; anguloInicio: number }, p: [number, number]) => [z.yDesde + p[0] * z.largo, z.anguloInicio + p[1] * z.arco]

describe("envolver un dibujo 2D en el cilindro a su medida real", () => {
  test("los milímetros del dibujo son milímetros sobre la pieza", () => {
    // un cuadro de 40 × 40 mm colocado en X 50–90, Y 20–60 del lienzo desplegado
    const r = envolverDibujo([{ pts: [[50, 20], [90, 20], [90, 60], [50, 60]], cerrado: true }], R, 200)
    if (!r.ok) throw new Error(r.error)
    expect(r.zona.yDesde).toBeCloseTo(50, 3)
    expect(r.zona.largo).toBeCloseTo(40, 3)
    expect(r.zona.arco).toBeCloseTo((40 / C) * 360, 3) // 76.39°
    expect(r.zona.anguloInicio).toBeCloseTo((20 / C) * 360, 3)
    // sobre la superficie mide lo mismo de alto que de ancho: no se deformó
    expect(((r.zona.arco * Math.PI) / 180) * R).toBeCloseTo(40, 2)
    expect(r.zona.trazos[0].length).toBe(5) // cerrado: regresa al inicio
  })

  test("costura: lo que está en Y = 0 y en Y = vuelta completa cae en el mismo lugar de la pieza", () => {
    const r = envolverDibujo([{ pts: [[10, 0], [60, 0]] }, { pts: [[10, C], [60, C]] }, { pts: [[35, 0], [35, C]] }], R, 100)
    if (!r.ok) throw new Error(r.error)
    expect(r.zona.arco).toBeCloseTo(360, 3)
    const abajo = real(r.zona, r.zona.trazos[0][0]), arriba = real(r.zona, r.zona.trazos[1][0])
    expect(abajo[0]).toBeCloseTo(arriba[0], 3)
    expect(arriba[1] - abajo[1]).toBeCloseTo(360, 3) // misma posición física, una vuelta después
    expect(r.avisos.length).toBe(1)
  })

  test("en el programa, las dos orillas de la costura se cortan sobre la misma línea y a la misma altura", () => {
    const r = envolverDibujo([{ pts: [[20, 0], [60, 0]] }, { pts: [[20, C], [60, C]] }], R, 100)
    if (!r.ok) throw new Error(r.error)
    const v = validarEntrada({
      segmentos: [{ id: "a", tipo: "cilindro", inicioY: 0, finY: 100, radioInicio: R, radioFin: R }], material: "pino", origenPunto: "mandril",
      maquina: { stockWidthMm: 60, startOffsetMm: 10, endOffsetMm: 10, safeZClearanceMm: 10 }, herramienta: { toolDiameterMm: 3, tipo: "bola" }, rpm: { rpmCilindrado: 60, rpmDesbaste: 40, rpmAcabado: 30 },
      tallados: { grabado: { activo: true, ...r.zona, profundidad: 0.5, espejo: false } },
    })
    if (!v.ok) throw new Error(v.error)
    const g = generarGCode(v.entrada).gcode
    const etapa = g.slice(g.indexOf("ETAPA 6"))
    const cortes = [...etapa.matchAll(/^G1 X([\d.-]+) Z([\d.-]+) A([\d.-]+)/gm)].map((m) => [Number(m[1]), Number(m[2]), Number(m[3])])
    // el generador llega a cada trazo por el camino corto: 360° es el mismo lugar que 0°
    const angulos = [...new Set(cortes.map((c) => Math.round((((c[2] % 360) + 360) % 360) * 100) / 100))]
    expect(angulos).toEqual([0]) // los dos trazos se cortan exactamente sobre la misma línea de la pieza
    expect(cortes.length).toBe(80) // 2 trazos × 40 mm a un punto por milímetro
    // misma profundidad (radio 30 − 0.5) en las dos orillas: sin escalón
    for (const c of cortes) expect(c[1]).toBeCloseTo(R - 0.5, 3)
    // y recorren el mismo tramo a lo largo
    expect(Math.min(...cortes.map((c) => c[0]))).toBeCloseTo(21, 3)
    expect(Math.max(...cortes.map((c) => c[0]))).toBeCloseTo(60, 3)
  })

  test("un dibujo chico conserva su tamaño aunque la zona mínima sea más grande", () => {
    const r = envolverDibujo([{ pts: [[50, 30], [52, 31]] }], R, 200) // 2 × 1 mm
    if (!r.ok) throw new Error(r.error)
    expect(r.zona.largo).toBe(5)
    expect(r.zona.arco).toBe(5)
    const a = real(r.zona, r.zona.trazos[0][0]), b = real(r.zona, r.zona.trazos[0][1])
    expect(a[0]).toBeCloseTo(50, 2)
    expect(b[0]).toBeCloseTo(52, 2)
    expect(a[1]).toBeCloseTo(gradosDe(30, R), 2)
    expect(b[1]).toBeCloseTo(gradosDe(31, R), 2)
  })

  test("rechaza lo que no cabe, con las medidas", () => {
    const fuera = envolverDibujo([{ pts: [[150, 0], [260, 10]] }], R, 200)
    expect(fuera.ok).toBe(false)
    if (!fuera.ok) expect(fuera.error).toContain("260.0")
    const alto = envolverDibujo([{ pts: [[10, 0], [20, C + 5]] }], R, 200)
    expect(alto.ok).toBe(false)
    if (!alto.ok) expect(alto.error).toContain("188.5")
    expect(envolverDibujo([], R, 200).ok).toBe(false)
    expect(envolverDibujo([{ pts: [[1, 1]] }], R, 200).ok).toBe(false)
  })
})
