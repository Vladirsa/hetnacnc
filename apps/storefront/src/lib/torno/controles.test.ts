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

describe("Mach3 con «Use Radius for Feedrate» encendido", () => {
  const bloques = (g: string) => {
    let y = 0, z = 0, a = 0
    const sal: { dl: number; dz: number; da: number; f: number; zm: number }[] = []
    for (const l of codigo(g)) {
      if (/^G92 A0/.test(l)) a = 0
      const m = /^G[01] (?:Y(-?[\d.]+))? ?(?:Z(-?[\d.]+))? ?(?:A(-?[\d.]+))? ?(?:F([\d.]+))?/.exec(l)
      if (!m) continue
      const ny = m[1] !== undefined ? Number(m[1]) : y, nz = m[2] !== undefined ? Number(m[2]) : z, na = m[3] !== undefined ? Number(m[3]) : a
      if (l.startsWith("G1") && m[3] !== undefined && m[4] !== undefined) sal.push({ dl: ny - y, dz: nz - z, da: na - a, f: Number(m[4]), zm: (nz + z) / 2 })
      y = ny; z = nz; a = na
    }
    return sal
  }
  test("cada bloque dura lo mismo que con el ajuste apagado: sólo cambia la F", () => {
    const apagado = bloques(generar({ control: "mach3" }).gcode)
    const R = 7
    const encendido = bloques(generar({ control: "mach3", radioMach3: R }).gcode)
    expect(encendido.length).toBe(apagado.length)
    expect(encendido.length).toBeGreaterThan(50)
    let revisados = 0
    for (let i = 0; i < apagado.length; i++) {
      const a = apagado[i], e = encendido[i]
      // minutos según cada forma de medir de Mach3: encendido suma su Rotation Radius y la Z
      const tApagado = Math.hypot(a.dl, a.dz, a.da) / a.f
      const tEncendido = Math.hypot(e.dl, e.dz, ((R + e.zm) * e.da * Math.PI) / 180) / e.f
      if (a.f >= 200) { expect(Math.abs(tEncendido / tApagado - 1)).toBeLessThan(0.01); revisados++ } // F entera chica redondea más
    }
    expect(revisados).toBeGreaterThan(30)
  })
  test("con Rotation Radius casi cero la F es la velocidad en la superficie de la pieza, a cualquier diámetro", () => {
    // girando a 60 rpm la superficie de un cilindro de radio r corre a 2π·r·60 mm/min
    for (const r of [8, 25]) {
      const g = generar({ control: "mach3", radioMach3: 0.001, segmentos: [{ id: "a", tipo: "cilindro", inicioY: 0, finY: 100, radioInicio: r, radioFin: r }], maquina: { stockWidthMm: 50, startOffsetMm: 10, endOffsetMm: 10, safeZClearanceMm: 20 } }).gcode
      const enLaPieza = bloques(g).filter((x) => Math.abs(x.zm - r) < 0.01 && Math.abs(x.da) > 1)
      expect(enLaPieza.length).toBeGreaterThan(5)
      for (const x of enLaPieza) expect(x.f).toBeLessThan(2 * Math.PI * r * 60 * 1.02)
      // con hipot(mm, arco): lo que recorre la punta por minuto es exactamente la F
      for (const x of enLaPieza) {
        const vueltas = Math.abs(x.da) / 360, t = Math.hypot(x.dl, x.dz, 2 * Math.PI * r * vueltas) / x.f
        expect(vueltas / t).toBeLessThanOrEqual(60.7)
      }
      expect(g).toContain("Use Radius for Feedrate ENCENDIDO y Rotation Radius del eje A = 0.001 ***)")
    }
  })
  test("sin radio (o con otro control) no cambia nada; un radio absurdo se rechaza", () => {
    expect(generar({ control: "mach3", radioMach3: 0 }).gcode).toBe(generar({ control: "mach3" }).gcode)
    expect(generar({ control: "linuxcnc", radioMach3: 25 }).gcode).toBe(generar({ control: "linuxcnc" }).gcode)
    expect(generar({ control: "mach3" }).gcode).toContain("Use Radius for Feedrate APAGADO")
    expect(validarEntrada(pedido({ control: "mach3", radioMach3: 9000 })).ok).toBe(false)
    expect(validarEntrada(pedido({ control: "mach3", radioMach3: 0.001 })).ok).toBe(true)
  })
})
