// Verificación del torno: se corre el programa sobre el bloque y se compara con la pieza.
import { describe, expect, test } from "bun:test"

import { generarGCode, type EntradaGCode } from "./gcode"
import type { Segmento, Tallados, TipoSegmento } from "./pieza"
import { verificarPrograma } from "./verificar"

const seg = (tipo: TipoSegmento, inicioY: number, finY: number, radioInicio: number, radioFin: number): Segmento => ({ id: `${tipo}-${inicioY}`, tipo, inicioY, finY, radioInicio, radioFin })
const entrada = (bloque: number, segmentos: Segmento[], tallados: Tallados = {}, mas: Partial<EntradaGCode> = {}): EntradaGCode => ({
  segmentos,
  material: "pino",
  maquina: { stockWidthMm: bloque, startOffsetMm: 20, endOffsetMm: 20, safeZClearanceMm: 10 },
  herramienta: { toolDiameterMm: 6, feed: 1200, tipo: "plana" },
  rpm: { rpmCilindrado: 30, rpmDesbaste: 40, rpmAcabado: 65 },
  origenPunto: "mandril",
  tallados,
  ...mas,
})
const BALAUSTRE = [seg("cilindro", 0, 60, 28, 28), seg("cova", 60, 90, 28, 18), seg("esfera", 90, 150, 20, 27), seg("cono", 150, 330, 20, 14), seg("cova", 330, 360, 22, 13), seg("cilindro", 360, 420, 28, 28)]
const PATA = [seg("cilindro", 0, 120, 35, 35), seg("cova", 120, 150, 35, 27), seg("cono", 150, 650, 30, 20), seg("esfera", 650, 700, 20, 24)]
const SALOMONICA = [seg("cilindro", 0, 60, 38, 38), seg("cova", 60, 85, 38, 30), seg("cilindro", 85, 515, 34, 34), seg("cova", 515, 540, 38, 30), seg("cilindro", 540, 600, 38, 38)]

describe("verificación del programa del torno", () => {
  test("el balaustre de ejemplo sale limpio: no corta de más y ningún rápido entra al material", () => {
    const e = entrada(60, BALAUSTRE)
    const v = verificarPrograma(generarGCode(e).gcode, e)
    expect(v.revisado).toBe(true)
    expect(v.cortoDeMas).toBe(0)
    expect(v.rapidos).toBe(0)
    expect(v.sobrante95).toBeLessThan(1)
  }, 60_000)

  test("con fresa de bola y origen en el contrapunto también", () => {
    const e = entrada(60, BALAUSTRE, {}, { origenPunto: "contrapunto", herramienta: { toolDiameterMm: 6, feed: 1200, tipo: "bola" } })
    const v = verificarPrograma(generarGCode(e).gcode, e)
    expect(v.revisado).toBe(true)
    expect(v.cortoDeMas).toBe(0)
    expect(v.rapidos).toBe(0)
  }, 60_000)

  test("la pata con estrías y la columna salomónica: los canales no cuentan como corte de más", () => {
    const e1 = entrada(75, PATA, { estrias: { activo: true, cantidad: 8, yDesde: 190, yHasta: 600, profundidad: 3 } })
    const v1 = verificarPrograma(generarGCode(e1).gcode, e1)
    expect(v1.revisado).toBe(true)
    expect(v1.cortoDeMas).toBe(0)
    expect(v1.rapidos).toBe(0)
    const e2 = entrada(80, SALOMONICA, { espiral: { activo: true, entradas: 2, paso: 140, yDesde: 105, yHasta: 495, profundidad: 6, sentido: "derecha" } })
    const v2 = verificarPrograma(generarGCode(e2).gcode, e2)
    expect(v2.revisado).toBe(true)
    expect(v2.cortoDeMas).toBe(0)
    expect(v2.rapidos).toBe(0)
  }, 120_000)

  test("un programa que baja 2 mm de más se reporta, con el lugar", () => {
    const e = entrada(60, [seg("cilindro", 0, 100, 25, 25)])
    const bueno = generarGCode(e).gcode
    expect(verificarPrograma(bueno, e).cortoDeMas).toBe(0)
    // se le agrega una pasada a radio 23 entre 40 y 60 mm
    const malo = bueno.replace(/\nM30/, "\nG0 Z60\nG0 X40\nG1 Z23 F250\nG1 X60 A720 F500\nG0 Z60\nM30")
    expect(malo).not.toBe(bueno)
    const v = verificarPrograma(malo, e)
    expect(v.cortoDeMas).toBeGreaterThan(1.7)
    expect(v.cortoDeMas).toBeLessThan(2.1)
    expect(v.cortoDeMasEn![0]).toBeGreaterThan(36)
    expect(v.cortoDeMasEn![0]).toBeLessThan(64)
  }, 60_000)

  test("un rápido que cruza por dentro del bloque se reporta con su línea", () => {
    const e = entrada(60, [seg("cilindro", 0, 100, 25, 25)])
    const lineas = ["G21 G90", "G0 Z60", "G0 X10", "G1 Z25 F250", "G1 X20 A360 F500", "G0 X80", "G0 Z60", "M30"]
    const v = verificarPrograma(lineas.join("\n"), e)
    expect(v.rapidos).toBeGreaterThanOrEqual(1) // el cruce y la retirada que le sigue, todavía dentro del bloque
    expect(v.rapidoLinea).toBe(6)
    expect(v.rapidoHondo).toBeGreaterThan(4) // el bloque de 60 mide 30 al lado y 42 en la esquina; la fresa va a 25
  })

  test("G92 mueve el contador sin girar la pieza: el corte sigue en el mismo lugar", () => {
    const e = entrada(60, [seg("cilindro", 0, 100, 25, 25)])
    // un canal a lo largo, sin girar: antes y después de un G92 debe caer en el mismo ángulo físico
    const a = ["G0 Z60", "G0 X10", "G0 A90", "G1 Z26 F250", "G1 X50 F500", "G0 Z60", "M30"]
    const b = ["G0 Z60", "G0 X10", "G0 A90", "G92 A0", "G1 Z26 F250", "G1 X50 F500", "G0 Z60", "G0 A0", "G1 Z20 F250", "G0 Z60", "M30"]
    const va = verificarPrograma(a.join("\n"), e), vb = verificarPrograma(b.join("\n"), e)
    expect(va.cortoDeMas).toBe(0)
    // en b, el último corte baja a 20 en el MISMO lugar físico (contador 0 = 90° reales): 5 mm de más ahí
    expect(vb.cortoDeMas).toBeGreaterThan(4.5)
    expect(vb.cortoDeMasEn![1]).toBeGreaterThan(80)
    expect(vb.cortoDeMasEn![1]).toBeLessThan(100)
  })
})
