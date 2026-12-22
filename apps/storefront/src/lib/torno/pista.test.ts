import { describe, expect, test } from "bun:test"

import { generarGCode, type EntradaGCode } from "./gcode"
import type { Segmento, TipoSegmento } from "./pieza"
import { estadoPista, pistaSimulacion } from "./pista"

const seg = (tipo: TipoSegmento, inicioY: number, finY: number, radioInicio: number, radioFin: number): Segmento => ({ id: `${tipo}-${inicioY}`, tipo, inicioY, finY, radioInicio, radioFin })
const BALAUSTRE = [seg("cilindro", 0, 60, 28, 28), seg("cova", 60, 90, 28, 18), seg("esfera", 90, 150, 20, 27), seg("cono", 150, 330, 20, 14), seg("cova", 330, 360, 22, 13), seg("cilindro", 360, 420, 28, 28)]
const entrada = (mas: Partial<EntradaGCode> = {}): EntradaGCode => ({
  segmentos: BALAUSTRE,
  material: "pino",
  maquina: { stockWidthMm: 60, startOffsetMm: 20, endOffsetMm: 20, safeZClearanceMm: 10 },
  herramienta: { toolDiameterMm: 6, feed: 1200, tipo: "plana" },
  rpm: { rpmCilindrado: 30, rpmDesbaste: 40, rpmAcabado: 65 },
  origenPunto: "mandril",
  tallados: {},
  ...mas,
})

describe("pista para simular el torno", () => {
  test("resume cada pasada a pocos puntos y no lleva el programa", () => {
    const e = entrada()
    const g = generarGCode(e)
    const p = pistaSimulacion(g.gcode, e)!
    expect(p.etapas.length).toBeGreaterThan(3)
    for (const et of p.etapas) expect(et.pts.length).toBeLessThanOrEqual(700)
    const puntos = p.etapas.reduce((s, et) => s + et.pts.length, 0)
    expect(puntos).toBeLessThan(g.totalLineas) // mucho menos que las líneas del archivo
    expect(JSON.stringify(p)).not.toMatch(/G1|F\d{3}/)
    expect(p.desde).toBe(-20)
    expect(p.hasta).toBe(440)
    expect(p.tallados).toBe(false)
    // la última pasada (acabado) llega casi al radio más chico de la pieza: 13 mm en la cintura
    const ultima = p.etapas[p.etapas.length - 1]
    const fondo = Math.min(...ultima.pts.map((q) => q[1]))
    expect(fondo).toBeGreaterThanOrEqual(13) // la fresa plana de 6 no cabe hasta el fondo de la cintura
    expect(fondo).toBeLessThan(14)
  })

  test("con estrías avisa que hay tallados y sólo anima el torneado", () => {
    const e = entrada({ tallados: { estrias: { activo: true, cantidad: 8, yDesde: 170, yHasta: 320, profundidad: 2 } } })
    const p = pistaSimulacion(generarGCode(e).gcode, e)!
    expect(p.tallados).toBe(true)
    expect(p.etapas.every((et) => !/estria/i.test(et.titulo))).toBe(true)
  })

  test("desde el contrapunto la pista queda en coordenadas de la pieza (la cintura sigue cerca de los 345 mm)", () => {
    const e = entrada({ origenPunto: "contrapunto" })
    const p = pistaSimulacion(generarGCode(e).gcode, e)!
    const ultima = p.etapas[p.etapas.length - 1]
    const masHondo = ultima.pts.reduce((m, q) => (q[1] < m[1] ? q : m))
    expect(masHondo[0]).toBeGreaterThan(335)
    expect(masHondo[0]).toBeLessThan(355)
  })

  test("el material baja conforme avanza: al inicio nada, a la mitad algo, al final el perfil", () => {
    const e = entrada()
    const p = pistaSimulacion(generarGCode(e).gcode, e)!
    const cortadas = (v: number) => Array.from(estadoPista(p, v).radios).filter((r) => Number.isFinite(r)).length
    expect(cortadas(0)).toBeLessThan(5)
    const mitad = estadoPista(p, 0.5), fin = estadoPista(p, 1)
    expect(cortadas(0.5)).toBeGreaterThan(100)
    expect(fin.etapa).toBe(p.etapas.length - 1)
    expect(mitad.etapa).toBeLessThan(fin.etapa)
    // al final, el radio en la cintura (345 mm) es el del diseño y nunca sube respecto a la mitad
    const i = Math.round((345 - p.desde) / fin.paso)
    expect(fin.radios[i]).toBeGreaterThanOrEqual(13)
    expect(fin.radios[i]).toBeLessThan(14)
    for (let k = 0; k < fin.radios.length; k++) expect(fin.radios[k]).toBeLessThanOrEqual(mitad.radios[k])
    // la fresa termina al final de la pieza
    expect(fin.fresa[0]).toBeCloseTo(440, 0)
  })
})
