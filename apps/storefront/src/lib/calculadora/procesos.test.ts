import { describe, expect, test } from "bun:test"
import { PROCESOS } from "./index"
import { calcCO2 } from "./laser-co2"
import { calcFibraMarcado } from "./laser-fibra"
import { amperajeRecomendado, calcPlasma } from "./plasma"

const fila = (R: { bloques: { filas: { etiqueta: string; valor: string }[] }[] }, etiqueta: string) => R.bloques.flatMap((b) => b.filas).find((f) => f.etiqueta === etiqueta)?.valor

describe("Plasma: amperaje recomendado y física del arco", () => {
  test("lámina delgada pide poco amperaje; placa gruesa, mucho", () => {
    expect(amperajeRecomendado(1.5)).toBe("30")
    expect(amperajeRecomendado(6)).toBe("45")
    expect(amperajeRecomendado(12)).toBe("65")
    expect(amperajeRecomendado(25)).toBe("125")
    expect(amperajeRecomendado(60)).toBe("125")
  })
  test("el amperaje recomendado nunca baja al subir el espesor", () => {
    let previo = 0
    for (let esp = 1; esp <= 50; esp += 0.5) {
      const a = Number(amperajeRecomendado(esp))
      expect(a).toBeGreaterThanOrEqual(previo)
      previo = a
    }
  })
  test("potencia del arco = voltaje × amperaje; calor = potencia ÷ velocidad", () => {
    const R = calcPlasma({ fuente: "aire_calidad", amperaje: 65, material: "acero_dulce", espesor: 12 })
    const V = Number(R.datos.voltaje_estimado)
    expect(V).toBeGreaterThanOrEqual(120)
    expect(V).toBeLessThanOrEqual(140)
    expect(Number(R.datos.potencia_arco_kw)).toBeCloseTo((V * 65) / 1000, 1)
    expect(Number(R.datos.calor_j_mm)).toBeCloseTo((V * 65 * 60) / Number(R.datos.velocidad_mm_min), 0)
    expect(R.recomendacion?.aplicada).toBe(true)
  })
  test("el voltaje estimado sube con el espesor", () => {
    const v = (esp: number) => Number(calcPlasma({ amperaje: 65, material: "acero_dulce", espesor: esp }).datos.voltaje_estimado)
    expect(v(20)).toBeGreaterThan(v(6))
  })
})

describe("Fibra: física del pulso", () => {
  test("energía = potencia media ÷ frecuencia; fluencia sobre el área del punto", () => {
    const R = calcFibraMarcado({ fuente: "q20", lente: "110", material: "inox", efecto: "marcado" })
    // 20 W al 70% = 14 W; a 40 kHz = 0.35 mJ; punto de 30 µm → 0.35e-3 J ÷ (π × 0.0015² cm²) ≈ 49.5 J/cm²
    expect(Number(R.datos.energia_pulso_mj)).toBeCloseTo(0.35, 2)
    expect(Number(R.datos.fluencia_j_cm2)).toBeCloseTo(49.5, 0)
    // 1000 mm/s ÷ 40 000 Hz = 25 µm entre pulsos contra 30 µm de punto → 16.7 % de traslape
    expect(Number(R.datos.traslape_pulso_pct)).toBe(17)
  })
})

describe("CO₂: energía", () => {
  test("energía por milímetro = potencia ÷ velocidad", () => {
    const R = calcCO2({ tubo: "80", lente: "2", operacion: "corte", material: "mdf", espesor: 3 })
    // 75 W reales al 85% = 63.75 W; 15 mm/s → 4.25 J/mm
    expect(Number(R.datos.energia_j_mm)).toBeCloseTo(63.75 / Number(R.datos.velocidad_mm_s), 1)
    expect(fila(R, "Energía por milímetro")).toContain("J/mm")
  })
})

describe("Modo fácil", () => {
  test("cada proceso tiene campos básicos y ninguno obligatorio queda escondido sin valor", () => {
    for (const p of PROCESOS) {
      const c = p.modos[0]
      const basicos = c.campos.filter((f) => f.basico)
      expect(basicos.length).toBeGreaterThan(0)
      const auto = c.auto ? c.auto(Object.fromEntries(c.campos.filter((f) => f.inicial !== undefined).map((f) => [f.k, f.inicial]))) : {}
      for (const f of c.campos) if (f.req && !f.basico) expect(f.inicial !== undefined || f.k in auto).toBe(true)
    }
  })
  test("con sólo los datos básicos de inicio, todos los procesos dan un resultado", () => {
    for (const p of PROCESOS) {
      const c = p.modos[0]
      const e: Record<string, unknown> = Object.fromEntries(c.campos.filter((f) => f.inicial !== undefined).map((f) => [f.k, f.inicial]))
      const R = c.calcular({ ...e, ...(c.auto ? c.auto(e) : {}) })
      expect(R.faltan).toEqual([])
      expect(R.bloques.length).toBeGreaterThan(0)
    }
  })
})

describe("Plasma 65 A contra la ficha oficial de Hypertherm (Powermax65, producción)", () => {
  // https://www.hypertherm.com/hypertherm/powermax/powermax65/ (revisada el 16 dic 2026)
  const v = (material: string, espesor: number) => Number(calcPlasma({ fuente: "aire_calidad", amperaje: 65, material, espesor }).datos.velocidad_mm_min)
  test("acero al carbón: los cinco puntos de la tabla, exactos", () => {
    for (const [esp, vel] of [[3, 6100], [6, 3240], [10, 1500], [12, 1140], [16, 650]]) expect(v("acero_dulce", esp)).toBe(vel)
  })
  test("inoxidable y aluminio: dentro de ±15% de la tabla de 6 a 12 mm", () => {
    for (const [esp, vel] of [[6, 2850], [10, 1250], [12, 920]]) expect(Math.abs(v("inoxidable", esp) / vel - 1)).toBeLessThan(0.15)
    for (const [esp, vel] of [[6, 4400], [10, 1650], [12, 1330]]) expect(Math.abs(v("aluminio", esp) / vel - 1)).toBeLessThan(0.15)
  })
})
