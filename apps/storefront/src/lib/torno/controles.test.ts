import { describe, expect, test } from "bun:test"

import { CONTROLES_TORNO, controlTornoDe } from "./controles"
import { generarGCode, invertirGiroA, paraControl, validarEntrada } from "./gcode"
import { verificarPrograma } from "./verificar"

const pedido = (extra: Record<string, unknown> = {}) => ({
  segmentos: [
    { id: "a", tipo: "cilindro", inicioY: 0, finY: 60, radioInicio: 25, radioFin: 25 },
    { id: "b", tipo: "cono", inicioY: 60, finY: 160, radioInicio: 25, radioFin: 15 },
  ],
  material: "pino", origenPunto: "mandril", ejeLargo: "Y",
  maquina: { stockWidthMm: 60, startOffsetMm: 10, endOffsetMm: 10, safeZClearanceMm: 20 },
  herramienta: { toolDiameterMm: 6, tipo: "bola" }, rpm: { rpmCilindrado: 60, rpmDesbaste: 40, rpmAcabado: 30 },
  ...extra,
})
const generar = (extra: Record<string, unknown> = {}) => {
  const v = validarEntrada(pedido(extra))
  if (!v.ok) throw new Error(v.error)
  return { entrada: v.entrada, ...generarGCode(v.entrada) }
}
const codigo = (g: string) => g.split(/\r?\n/).map((l) => l.replace(/\(.*?\)/g, "").trim()).filter(Boolean)

describe("controles del torno: G94 y tiempo inverso (G93)", () => {
  test("el control decide el avance; los diseños viejos siguen abriendo", () => {
    expect(CONTROLES_TORNO.map((c) => [c.id, c.avance])).toEqual([["mach3", "G94"], ["linuxcnc", "G93"], ["grblhal", "G93"], ["syntec", "G93"]])
    expect(controlTornoDe(undefined, "G93")).toBe("linuxcnc") // diseño guardado antes de esta fase
    expect(controlTornoDe(undefined, "G94")).toBe("mach3")
    expect(controlTornoDe("syntec", "G94")).toBe("syntec")
    expect(controlTornoDe("otro")).toBe("mach3")
    expect(generar({ control: "grblhal", avance: "G94" }).entrada.avance).toBe("G93")
    expect(generar({ control: "mach3", avance: "G93" }).entrada.avance).toBe("G94")
  })

  test("eje sobre Y con salida en A: en G93 cada bloque trae F = 1 / minutos del bloque", () => {
    const { gcode } = generar({ control: "linuxcnc" })
    const lineas = codigo(gcode)
    let enG93 = false, a = 0, revisados = 0
    for (const l of lineas) {
      if (l === "G93") { enG93 = true; continue }
      if (l === "G94") { enG93 = false; continue }
      if (/^G92 A0/.test(l)) a = 0
      const m = /^G1 Y(-?[\d.]+) Z(-?[\d.]+) A(-?[\d.]+) F([\d.]+)$/.exec(l)
      if (!m) continue
      expect(enG93).toBe(true) // ningún bloque simultáneo fuera del modo de tiempo inverso
      expect(l).not.toContain("X")
      const aNuevo = Number(m[3]), f = Number(m[4])
      const dA = aNuevo - a
      a = aNuevo
      // la pieza gira a sus rpm (60, 40 o 30): minutos del bloque = grados / (rpm × 360); F debe ser su inverso
      const tPosibles = [60, 40, 30].map((rpm) => dA / (rpm * 360))
      expect(tPosibles.some((t) => Math.abs(f * t - 1) < 0.01)).toBe(true)
      revisados++
    }
    expect(revisados).toBeGreaterThan(50)
    // los movimientos sin giro vuelven a G94 antes de retirarse
    expect(lineas.filter((l) => l === "G93").length).toBe(lineas.filter((l) => l === "G94").length - 1)
  })

  test("G93 y G94 mueven exactamente lo mismo: sólo cambia la F", () => {
    const sinF = (g: string) => codigo(g).filter((l) => l !== "G93" && l !== "G94").map((l) => l.replace(/ F[\d.]+$/, ""))
    expect(sinF(generar({ control: "linuxcnc" }).gcode)).toEqual(sinF(generar({ control: "mach3" }).gcode))
  })

  test("grblHAL: mismo programa con una nota arriba", () => {
    const { gcode } = generar({ control: "grblhal" })
    const r = paraControl(gcode, "grblhal")
    expect(codigo(r.gcode)).toEqual(codigo(gcode))
    expect(r.gcode.startsWith("(Control: grblHAL")).toBe(true)
    expect(r.avisos.length).toBe(1)
  })

  test("Syntec: % y número de programa, CR+LF, sin G92.1 y con los mismos movimientos", () => {
    const { gcode } = generar({ control: "syntec" })
    const r = paraControl(gcode, "syntec")
    const lineas = r.gcode.split("\r\n")
    expect(lineas[0]).toBe("%")
    expect(lineas[1].startsWith("O0001")).toBe(true)
    expect(lineas[lineas.length - 2]).toBe("%")
    expect(r.gcode.replace(/\r\n/g, "")).not.toContain("\n") // ningún salto suelto
    expect(r.gcode).not.toContain("G92.1")
    expect(r.gcode).toContain("G92 A0")
    expect(r.gcode).toContain("G93")
    const mov = (g: string) => codigo(g).filter((l) => /^G[01] /.test(l))
    expect(mov(r.gcode)).toEqual(mov(gcode))
    expect(r.avisos.length).toBe(2)
  })

  test("Mach3 y LinuxCNC se entregan tal cual", () => {
    const { gcode } = generar({ control: "mach3" })
    expect(paraControl(gcode, "mach3")).toEqual({ gcode, avisos: [] })
    expect(paraControl(gcode, "linuxcnc").gcode).toBe(gcode)
    expect(paraControl(gcode, undefined).gcode).toBe(gcode)
  })

  test("invertir el giro sigue funcionando sobre el formato Syntec y no toca el número de programa", () => {
    const { gcode } = generar({ control: "syntec" })
    const r = paraControl(invertirGiroA(gcode), "syntec").gcode
    expect(r).toContain("O0001")
    expect(/A-\d/.test(r)).toBe(true)
  })

  test("la revisión del programa corre igual en G93", () => {
    const { gcode, entrada } = generar({ control: "syntec" })
    const v = verificarPrograma(gcode, entrada)
    expect(v).toBeTruthy()
  })
})
