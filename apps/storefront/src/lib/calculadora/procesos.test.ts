import { describe, expect, test } from "bun:test"
import { PROCESOS } from "./index"
import { calcCO2 } from "./laser-co2"
import { calcFibraCorte, calcFibraMarcado } from "./laser-fibra"
import { amperajeRecomendado, calcPlasma } from "./plasma"
import { calcRouter } from "./router"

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

describe("Plasma 45, 85, 105 y 125 A contra las tablas de producción de Hypertherm", () => {
  const v = (amperaje: number, espesor: number) => Number(calcPlasma({ fuente: "aire_calidad", amperaje, material: "acero_dulce", espesor }).datos.velocidad_mm_min)
  const volt = (amperaje: number, espesor: number) => Number(calcPlasma({ fuente: "aire_calidad", amperaje, material: "acero_dulce", espesor }).datos.voltaje_estimado)
  test("45 A (Powermax45 XP)", () => {
    for (const [esp, vel] of [[3, 5590], [6, 2110], [10, 920], [12, 690]]) expect(v(45, esp)).toBe(vel)
  })
  test("85 A (Powermax85)", () => {
    for (const [esp, vel] of [[6, 4400], [12, 1600], [20, 680], [25, 450]]) expect(v(85, esp)).toBe(vel)
  })
  test("105 A (Powermax105)", () => {
    for (const [esp, vel] of [[6, 5090], [8, 3870], [12, 2060], [20, 940]]) expect(v(105, esp)).toBe(vel)
  })
  test("125 A (Powermax125)", () => {
    for (const [esp, vel] of [[10, 3330], [12, 2510], [20, 1140], [25, 780], [32, 500]]) expect(v(125, esp)).toBe(vel)
  })
  test("a más amperaje, más velocidad en el mismo espesor; a más espesor, menos velocidad", () => {
    for (const esp of [6, 10, 12, 16]) for (const [a, b] of [[45, 65], [65, 85], [85, 105]]) expect(v(b, esp)).toBeGreaterThan(v(a, esp))
    for (const amp of [30, 45, 65, 85, 105, 125]) {
      let previo = Infinity
      for (let esp = 3; esp <= 44; esp += 1) {
        const x = v(amp, esp)
        expect(x).toBeLessThanOrEqual(previo)
        previo = x
      }
    }
  })
  test("voltaje de arco dentro de ±6 V de la tabla del fabricante", () => {
    for (const [amp, esp, V] of [[65, 10, 127], [65, 20, 138], [85, 12, 130], [85, 25, 142], [105, 10, 145], [105, 25, 157], [125, 10, 158], [125, 32, 172]]) expect(Math.abs(volt(amp, esp) - V)).toBeLessThanOrEqual(6)
  })
})

describe("Corte por fibra contra las tablas de proceso Raycus (1 a 3 kW)", () => {
  const v = (kw: number, material: string, espesor: number) => Number(calcFibraCorte({ potencia_kw: kw, material, espesor }).datos.velocidad_m_min)
  test("acero al carbón con oxígeno: dentro del rango publicado", () => {
    // [kW, espesor, mínimo, máximo] m/min
    for (const [kw, esp, min, max] of [[1, 3, 2.5, 3.5], [1.5, 3, 3.5, 4.5], [1.5, 5, 1.5, 1.8], [3, 3, 4, 4.5], [3, 5, 3, 3.5], [3, 8, 1.8, 2.2], [3, 10, 1.4, 1.6]]) {
      expect(v(kw, "acero_dulce", esp)).toBeGreaterThanOrEqual(min)
      expect(v(kw, "acero_dulce", esp)).toBeLessThanOrEqual(max)
    }
  })
  test("inoxidable con nitrógeno: dentro del rango publicado", () => {
    for (const [kw, esp, min, max] of [[1, 1, 12, 14], [1, 3, 2.8, 3.2], [1.5, 2, 6.5, 7.5], [1.5, 5, 1.4, 1.6], [3, 2, 18, 24], [3, 3, 7, 10], [3, 5, 3, 3.6], [3, 6, 2, 2.7], [3, 8, 1, 1.2], [3, 10, 0.5, 0.6]]) {
      expect(v(kw, "inoxidable", esp)).toBeGreaterThanOrEqual(min)
      expect(v(kw, "inoxidable", esp)).toBeLessThanOrEqual(max)
    }
  })
  test("más grueso nunca corta más rápido; más potencia nunca corta más lento (1 a 3 kW)", () => {
    for (const material of ["acero_dulce", "inoxidable", "aluminio"]) {
      for (const kw of [1, 1.5, 2, 3]) {
        let previo = Infinity
        for (let esp = 1; esp <= 10; esp += 0.5) {
          const x = v(kw, material, esp)
          expect(x).toBeLessThanOrEqual(previo + 1e-9)
          previo = x
        }
      }
      for (const esp of [1, 2, 3]) for (const [a, b] of [[1, 1.5], [1.5, 2], [2, 3]]) expect(v(b, material, esp)).toBeGreaterThanOrEqual(v(a, material, esp))
    }
  })
})

describe("plasma: inversor genérico calibrado con cortes reales de taller", () => {
  const eco = (amperaje: number, espesor: number) => Number(calcPlasma({ fuente: "aire_economica", amperaje, material: "acero_dulce", espesor }).datos.velocidad_mm_min)
  const marca = (amperaje: number, espesor: number) => Number(calcPlasma({ fuente: "aire_calidad", amperaje, material: "acero_dulce", espesor }).datos.velocidad_mm_min)
  test("cal. 12 a 50 A: el taller corta a 2,200 mm/min (±15%)", () => {
    expect(Math.abs(eco(50, 2.7) / 2200 - 1)).toBeLessThan(0.15)
  })
  test("cal. 20 a 40 A: el taller corta a 3,500 mm/min (±15%)", () => {
    expect(Math.abs(eco(40, 0.9) / 3500 - 1)).toBeLessThan(0.15)
  })
  test("nunca pasa del catálogo y se le acerca en placa gruesa", () => {
    for (const esp of [1, 2, 3, 6, 10, 12, 16]) expect(eco(45, esp)).toBeLessThan(marca(45, esp))
    expect(eco(45, 3) / marca(45, 3)).toBeCloseTo(0.4, 2)
    expect(eco(45, 12) / marca(45, 12)).toBeCloseTo(0.85, 2)
  })
  test("más grueso = más lento, también en lámina delgada", () => {
    let antes = Infinity
    for (const esp of [0.9, 1.5, 2.7, 3, 4.8, 6, 10, 12]) { const v = eco(45, esp); expect(v).toBeLessThanOrEqual(antes); antes = v }
  })
  test("la fuente de marca no cambió", () => {
    expect(marca(65, 6)).toBe(3240)
    expect(marca(105, 20)).toBe(940)
  })
})

describe("router con motores a pasos", () => {
  test("el avance no pasa de 3,000 mm/min y la carga de viruta que se reporta es la real", () => {
    const w = calcRouter({ maquina: "taller_pasos", material: "mdf", espesor: 6, diametro: 6, filos: 2, tipo_fresa: "compresion", operacion: "perfil", potencia_kw: 3.5, rpm_max: 24000, rpm_min: 6000, avance_max: 3000 })
    expect(Number(w.datos.avance)).toBeLessThanOrEqual(3000)
    expect(Number(w.datos.carga_viruta)).toBeCloseTo(Number(w.datos.avance) / (Number(w.datos.rpm) * 2), 3)
  })
})

describe("router lento (motores a pasos): pasada honda calibrada con cortes de taller", () => {
  const corte = (material: string, espesor: number, avance_max: number) =>
    calcRouter({ maquina: "taller_pasos", material, espesor, diametro: 6, filos: 2, tipo_fresa: "compresion", operacion: "perfil", potencia_kw: 3.5, rpm_max: 24000, rpm_min: 6000, avance_max }).datos
  test("MDF de 3 a 18 mm sale en una pasada, como lo corta el taller", () => {
    for (const esp of [3, 6, 9, 12, 15, 18]) expect(Number(corte("mdf", esp, 2300).pasadas)).toBe(1)
  })
  test("madera sólida de 19 mm sale en dos pasadas", () => {
    expect(Number(corte("madera_dura", 19, 2300).pasadas)).toBe(2)
    expect(Number(corte("madera_blanda", 19, 2300).pasadas)).toBe(2)
  })
  test("la fresa nunca se flexiona más de 0.03 mm y el spindle no pasa de 24,000 RPM", () => {
    for (const [mat, esp] of [["mdf", 18], ["mdf", 12], ["madera_dura", 19]] as [string, number][]) for (const av of [1500, 2300, 3000, 4000]) {
      const d = corte(mat, esp, av)
      expect(Number(d.deflexion_mm)).toBeLessThanOrEqual(0.03)
      expect(Number(d.rpm)).toBeLessThanOrEqual(24000)
    }
  })
  test("no se extrapola a máquinas rápidas: con servos a 8,000 mm/min sigue en varias pasadas", () => {
    expect(Number(corte("mdf", 18, 8000).pasadas)).toBeGreaterThan(1)
  })
})

describe("perfil de la controladora (Mach3, GRBL…)", () => {
  const base = { maquina: "taller_pasos", material: "mdf", espesor: 18, diametro: 6, filos: 2, tipo_fresa: "compresion", operacion: "perfil", potencia_kw: 3.5, rpm_max: 24000, rpm_min: 6000 }
  test("sin datos de controladora el resultado no cambia", () => {
    const a = calcRouter({ ...base, avance_max: 2300 })
    expect(a.bloques.some((b) => b.titulo === "Tu controladora")).toBe(false)
  })
  test("taller real: tope 5,500 mm/min, 450 mm/s², corta a 2,300: hay margen y casi no pierde en esquinas", () => {
    const w = calcRouter({ ...base, avance_max: 2300, tope_controladora: 5500, aceleracion: 450 })
    expect(Number(w.datos.avance)).toBe(2300)
    expect(Number(w.datos.uso_tope_pct)).toBe(42)
    // (2300/60)² ÷ (2·450) = 1.6 mm
    expect(Number(w.datos.distancia_aceleracion_mm)).toBeCloseTo(1.6, 1)
    expect(Number(w.datos.velocidad_real_cuadro)).toBeGreaterThan(2300 * 0.95)
    expect(w.consejos.some((c) => c.includes("hay margen"))).toBe(true)
  })
  test("el avance nunca pasa del tope de la controladora", () => {
    const w = calcRouter({ ...base, avance_max: 8000, tope_controladora: 5500 })
    expect(Number(w.datos.avance)).toBeLessThanOrEqual(5500)
    expect(w.avisos.some((a) => a.includes("tope en 5,500"))).toBe(true)
  })
  test("con poca aceleración y avance alto, la pieza calada va mucho más lenta que el programa", () => {
    const w = calcRouter({ ...base, maquina: "taller", avance_max: 8000, aceleracion: 300 })
    expect(Number(w.datos.velocidad_real_calada)).toBeLessThan(Number(w.datos.avance) * 0.6)
  })
})

describe("Cópialo a tu programa (Aspire, ArtCAM, RhinoCAM)", () => {
  const base = { maquina: "taller_pasos", material: "mdf", espesor: 18, diametro: 6, filos: 2, tipo_fresa: "compresion", operacion: "perfil", potencia_kw: 3.5, rpm_max: 24000, rpm_min: 6000, avance_max: 2300 }
  const fila = (w: ReturnType<typeof calcRouter>, titulo: string, etiqueta: string) => w.bloques.find((b) => b.titulo.startsWith(titulo))?.filas.find((f) => f.etiqueta.startsWith(etiqueta))?.valor
  test("sin programa no aparece la tarjeta", () => {
    expect(calcRouter(base).bloques.some((b) => b.titulo.startsWith("Cópialo"))).toBe(false)
  })
  test("Aspire en mm/s: 2,300 mm/min se entregan como 38.3 mm/s", () => {
    const w = calcRouter({ ...base, programa: "aspire", unidades_cam: "mm_s" })
    expect(fila(w, "Cópialo a Aspire", "Tasa de avance")).toBe("38.3 mm/s")
    expect(fila(w, "Cópialo a Aspire", "Unidades avance")).toBe("mm/s")
    expect(fila(w, "Cópialo a Aspire", "N.º flautas")).toBe("2")
  })
  test("Aspire en mm/min conserva los 2,300", () => {
    const w = calcRouter({ ...base, programa: "aspire", unidades_cam: "mm_min" })
    expect(fila(w, "Cópialo a Aspire", "Tasa de avance")).toBe("2,300 mm/min")
  })
  test("ArtCAM: «Carga» es la velocidad de bajada", () => {
    const w = calcRouter({ ...base, programa: "artcam", unidades_cam: "mm_s" })
    const bajada = Number(w.datos.entrada) / 60
    expect(fila(w, "Cópialo a ArtCAM", "Carga")).toBe(`${bajada.toFixed(1)} mm/s`)
    expect(fila(w, "Cópialo a ArtCAM", "Avance")).toBe("38.3 mm/s")
  })
  test("RhinoCAM siempre en mm/min; el retiro no pasa del tope de la controladora", () => {
    const w = calcRouter({ ...base, programa: "rhinocam", unidades_cam: "mm_s" })
    expect(fila(w, "Cópialo a RhinoCAM", "Cut (Cf)")).toBe("2,300 mm/min")
    expect(fila(w, "Cópialo a RhinoCAM", "Approach")).toBe("1,500 mm/min")
    expect(fila(w, "Cópialo a RhinoCAM", "Departure")).toBe("2,990 mm/min")
    expect(fila(w, "Cópialo a RhinoCAM", "Cut Levels → Stepdown Control (dZ) → Distance")).toBe("18 mm")
    expect(fila(w, "Cópialo a RhinoCAM", "Cut Parameters → Stepover Distance → % Tool Dia.")).toBe("100")
    expect(fila(w, "Cópialo a RhinoCAM", "Engage/Retract → Ramp → Path → Angle (A)")).toBe("15°")
    const conTope = calcRouter({ ...base, programa: "rhinocam", tope_controladora: 2500 })
    expect(fila(conTope, "Cópialo a RhinoCAM", "Departure")).toBe("2,500 mm/min")
    const libre = calcRouter({ ...base, avance_max: 2300, programa: "rhinocam", maquina: "taller" })
    expect(fila(libre, "Cópialo a RhinoCAM", "Retract")).toBe(fila(libre, "Cópialo a RhinoCAM", "Cut (Cf)"))
  })
})

describe("láser CO₂ contra la tabla de capacidades de Stanser (40 y 60 W)", () => {
  const corte = (tubo: string, material: string, espesor: number) => { const d = calcCO2({ tubo, lente: "2", operacion: "corte", material, espesor }).datos; return { v: Number(d.velocidad_mm_s), pasadas: Number(d.pasadas), efectiva: Number(d.velocidad_mm_s) / Number(d.pasadas) } }
  // [tubo, espesor, velocidad máxima, velocidad óptima] en mm/s
  const MDF: [string, number, number, number][] = [["k40", 3, 9, 7], ["k40", 5, 5, 3.5], ["60", 3, 15, 12], ["60", 5, 10, 8]]
  const ACR: [string, number, number][] = [["k40", 3, 15], ["k40", 5, 8], ["60", 3, 20], ["60", 5, 10], ["60", 8, 3], ["60", 10, 2]]
  test("MDF: a 30% o menos de la velocidad óptima y sin pasar de la máxima", () => {
    for (const [tubo, esp, max, opt] of MDF) {
      const c = corte(tubo, "mdf", esp)
      expect(Math.abs(c.efectiva / opt - 1)).toBeLessThanOrEqual(0.3)
      expect(c.efectiva).toBeLessThanOrEqual(max)
    }
  })
  test("acrílico: nunca más rápido que la máxima del fabricante (15% de tolerancia)", () => {
    for (const [tubo, esp, max] of ACR) expect(corte(tubo, "acrilico", esp).efectiva).toBeLessThanOrEqual(max * 1.15)
  })
  test("acrílico grueso: entre la óptima y la máxima del fabricante con 50, 100 y 150 W", () => {
    // tabla de 50/100/150 W (óptima) y Stanser 60 W máxima escalada por potencia real
    for (const [tubo, opt8, opt10] of [["50", 2.5, 0.8], ["100", 5, 1.7], ["150", 7.5, 2.5]] as [string, number, number][]) {
      const real = Number(tubo) - 5
      expect(corte(tubo, "acrilico", 8).efectiva).toBeGreaterThanOrEqual(opt8 * 0.85)
      expect(corte(tubo, "acrilico", 8).efectiva).toBeLessThanOrEqual((3 * real) / 55)
      expect(corte(tubo, "acrilico", 10).efectiva).toBeGreaterThanOrEqual(opt10)
      expect(corte(tubo, "acrilico", 10).efectiva).toBeLessThanOrEqual((2 * real) / 55)
    }
  })
  test("acrílico de 8 y 10 mm con 60 W va en una pasada lenta, no en dos rápidas", () => {
    expect(corte("60", "acrilico", 8).pasadas).toBe(1)
    expect(corte("60", "acrilico", 10).pasadas).toBe(1)
  })
  test("el MDF grueso sigue yendo en varias pasadas: lento se quema", () => {
    expect(corte("60", "mdf", 10).pasadas).toBeGreaterThan(1)
  })
})
