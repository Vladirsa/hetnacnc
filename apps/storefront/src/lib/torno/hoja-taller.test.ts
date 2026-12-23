import { describe, expect, test } from "bun:test"

import { generarGCode, validarEntrada } from "./gcode"
import { ajustesDeControl, etapasEjeA, gradosPorMinuto, htmlHojaTorno, siluetaSVG, zRetiro, type DatosHojaTorno } from "./hoja-taller"

const datos: DatosHojaTorno = {
  nombre: "Balaustre", taller: "Carpintería <López>", fecha: "22/12/2026", largo: 480, radioMax: 44.95, radioMin: 20.13, lineas: 5782, minutos: 189,
  bloque: 90, margenInicio: 20, margenFin: 20, retiroZ: 10, material: "Pino", fresa: "Fresa plana Ø6 mm",
  rpm: { cilindrado: 60, desbaste: 40, acabado: 30 }, ejeLargo: "Y", origen: "contrapunto", invertirGiro: true, control: "mach3", avisos: ["Aviso de prueba"],
  perfil: [[0, 30], [240, 44.95], [480, 20.13]],
}

describe("hoja de taller del torno", () => {
  test("grados por minuto del eje A = rpm de la pieza × 360", () => {
    expect(gradosPorMinuto(60)).toBe(21600)
    expect(etapasEjeA(datos.rpm).map((e) => e.gradosMin)).toEqual([21600, 14400, 10800])
  })
  test("imprime el radio exacto de la pieza, los grados por minuto y el montaje", () => {
    const h = htmlHojaTorno(datos)
    expect(h).toContain('data-dato="radio-max">44.95 mm')
    expect(h).toContain("20.13 mm")
    expect(h).toContain("21,600 °/min")
    expect(h).toContain("10,800 °/min")
    expect(h).toContain("En el contrapunto")
    expect(h).toContain("giro INVERTIDO")
    expect(h).toContain("Z 73.6 mm") // esquina del bloque de 90 (63.64) + retiro 10
    expect(h).toContain("3 h 9 min")
    expect(h).toContain("Aviso de prueba")
    expect(h).toContain("<svg")
  })
  test("Mach3: dice que «Use Radius for Feedrate» va apagado y da el radio por si está encendido", () => {
    const a = ajustesDeControl("mach3", 44.95, 20.13, 21600)
    expect(a[0]).toContain("APAGADO")
    expect(a[1]).toContain("20.13 a 44.95 mm")
    expect(a.some((x) => x.includes("21,600 °/min"))).toBe(true)
    expect(ajustesDeControl("linuxcnc", 44.95, 20.13, 21600).some((x) => x.includes("Use Radius"))).toBe(false)
    expect(ajustesDeControl("syntec", 44.95, 20.13, 21600).some((x) => x.includes("G92"))).toBe(true)
  })
  test("el nombre del taller se escapa y el logo es opcional", () => {
    const h = htmlHojaTorno(datos)
    expect(h).toContain("Carpintería &lt;López&gt;")
    expect(h).not.toContain("<img")
    expect(htmlHojaTorno({ ...datos, logo: "https://ejemplo.mx/logo.png" })).toContain('<img src="https://ejemplo.mx/logo.png"')
    expect(htmlHojaTorno({ ...datos, taller: undefined })).not.toContain('class="taller"')
  })
  test("el retiro impreso es el mismo que escribe el generador", () => {
    const v = validarEntrada({
      segmentos: [{ id: "a", tipo: "cilindro", inicioY: 0, finY: 100, radioInicio: 30, radioFin: 30 }], material: "pino", origenPunto: "mandril",
      maquina: { stockWidthMm: 90, startOffsetMm: 10, endOffsetMm: 10, safeZClearanceMm: 10 }, herramienta: { toolDiameterMm: 6 }, rpm: { rpmCilindrado: 60, rpmDesbaste: 40, rpmAcabado: 30 },
    })
    if (!v.ok) throw new Error(v.error)
    expect(generarGCode(v.entrada).gcode).toContain(`G0 Z${zRetiro(90, 10).toFixed(3)}`)
  })
  test("traduce los rótulos con la función que se le pase", () => {
    expect(htmlHojaTorno(datos, (s) => (s === "Hoja de taller" ? "Shop sheet" : s), true)).toContain("<title>Shop sheet · Balaustre</title>")
  })
  test("la silueta dibuja la pieza completa y su eje", () => {
    const s = siluetaSVG(datos.perfil, 90)
    expect(s).toContain("<polygon")
    expect(s).toContain("240,-44.95")
    expect(s).toContain("240,44.95")
    expect(siluetaSVG([[0, 1]], 90)).toBe("")
  })
})
