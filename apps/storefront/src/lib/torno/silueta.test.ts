import { describe, expect, test } from "bun:test"

import { LIMITES, generarGCode, validarEntrada } from "./gcode"
import { radioEn } from "./pieza"
import { LIMITES_SILUETA, elegirSilueta, siluetaASegmentos, type PuntoSilueta } from "./silueta"

describe("torneado desde una silueta dibujada", () => {
  test("recta inclinada: un cono con sus radios", () => {
    const r = siluetaASegmentos([[100, 20], [400, 35]])
    if (!r.ok) throw new Error(r.error)
    expect(r.segmentos).toEqual([{ id: "silueta-1", tipo: "cono", inicioY: 0, finY: 300, radioInicio: 20, radioFin: 35 }])
    expect(r.largo).toBe(300)
    expect(r.radioMax).toBe(35)
  })
  test("la altura del eje se resta y da igual en qué sentido se dibujó", () => {
    const a = siluetaASegmentos([[0, 120], [200, 140]], 100)
    const b = siluetaASegmentos([[200, 140], [0, 120]], 100)
    if (!a.ok || !b.ok) throw new Error("falló")
    expect(a.segmentos).toEqual(b.segmentos)
    expect(a.segmentos[0].radioInicio).toBe(20)
    expect(a.segmentos[0].radioFin).toBe(40)
  })
  test("el radio del torno sigue a la silueta (curva con muchos puntos)", () => {
    const pts: PuntoSilueta[] = Array.from({ length: 301 }, (_, i) => [i * 2, 30 + 12 * Math.sin(i / 25)])
    const r = siluetaASegmentos(pts)
    if (!r.ok) throw new Error(r.error)
    expect(r.segmentos.length).toBeLessThanOrEqual(60)
    expect(r.desviacion).toBeLessThan(0.3)
    for (const x of [0, 77, 150, 333, 599]) expect(Math.abs(radioEn(x, r.segmentos) - (30 + 12 * Math.sin(x / 50)))).toBeLessThan(0.3)
    // los tramos van pegados uno tras otro, sin huecos
    r.segmentos.forEach((s, i) => { if (i) expect(s.inicioY).toBe(r.segmentos[i - 1].finY) })
  })
  test("un escalón vertical se conserva como salto de radio", () => {
    const r = siluetaASegmentos([[0, 30], [100, 30], [100, 15], [200, 15]])
    if (!r.ok) throw new Error(r.error)
    expect(r.segmentos.map((s) => [s.tipo, s.inicioY, s.finY, s.radioInicio, s.radioFin])).toEqual([["cilindro", 0, 100, 30, 30], ["cilindro", 100, 200, 15, 15]])
  })
  test("si regresa sobre sí misma toma el contorno de afuera y avisa", () => {
    const r = siluetaASegmentos([[0, 20], [100, 20], [100, 40], [60, 40], [60, 45], [200, 45]])
    if (!r.ok) throw new Error(r.error)
    expect(r.avisos.some((a) => a.includes("contorno de afuera"))).toBe(true)
    expect(radioEn(80, r.segmentos)).toBeGreaterThan(44)
    expect(radioEn(30, r.segmentos)).toBeCloseTo(20, 0)
  })
  test("rechaza lo que no se puede tornear", () => {
    expect(siluetaASegmentos([[0, 10]]).ok).toBe(false)
    expect(siluetaASegmentos([[0, 10], [2, 10]]).ok).toBe(false) // muy corta
    expect(siluetaASegmentos([[0, 10], [100, 0]]).ok).toBe(false) // toca el eje
    expect(siluetaASegmentos([[0, 10], [100, 10]], 50).ok).toBe(false) // queda debajo del eje
    expect(siluetaASegmentos([[0, 10], [100, 900]]).ok).toBe(false) // radio enorme
  })
  test("avisa si queda muy delgada", () => {
    const r = siluetaASegmentos([[0, 20], [100, 2], [200, 20]])
    if (!r.ok) throw new Error(r.error)
    expect(r.avisos.some((a) => a.includes("delgada"))).toBe(true)
  })
  test("lo que sale lo acepta el generador del Torno", () => {
    const pts: PuntoSilueta[] = Array.from({ length: 200 }, (_, i) => [i * 3, 25 + 10 * Math.cos(i / 12)])
    const r = siluetaASegmentos(pts)
    if (!r.ok) throw new Error(r.error)
    const v = validarEntrada({
      segmentos: r.segmentos, material: "pino",
      maquina: { stockWidthMm: 80, startOffsetMm: 10, endOffsetMm: 10, safeZClearanceMm: 20 },
      herramienta: { toolDiameterMm: 6, tipo: "bola" }, rpm: { rpmCilindrado: 60, rpmDesbaste: 40, rpmAcabado: 30 },
    })
    if (!v.ok) throw new Error(v.error)
    const g = generarGCode(v.entrada)
    expect(g.gcode.length).toBeGreaterThan(1000)
    expect(g.gcode).toContain("M30")
  })
  test("los topes son los mismos que los del generador", () => {
    expect(LIMITES_SILUETA.maxSegmentos).toBe(LIMITES.maxSegmentos)
    expect(LIMITES_SILUETA.maxLargoMm).toBe(LIMITES.maxLargoMm)
    expect(LIMITES_SILUETA.maxRadioMm).toBe(LIMITES.maxRadioMm)
  })
  test("elige la línea abierta más larga del dibujo", () => {
    const corta: PuntoSilueta[] = [[0, 0], [10, 5]], larga: PuntoSilueta[] = [[0, 10], [300, 30]]
    expect(elegirSilueta([{ pts: corta, cerrada: false }, { pts: larga, cerrada: false }, { pts: [[0, 0], [900, 0], [900, 9]], cerrada: true }])).toBe(larga)
    expect(elegirSilueta([{ pts: larga, cerrada: true }])).toBeNull()
  })
})
