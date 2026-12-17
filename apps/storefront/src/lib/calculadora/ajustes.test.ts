// Pruebas de "Ajustes con tus datos": el taller corrige tiempo y velocidad con sus cortes reales
import { describe, expect, test } from "bun:test"
import { PROCESOS } from "./index"
import { factorFrenado } from "./movimiento"
import { calcPlasma } from "./plasma"
import { calcCO2 } from "./laser-co2"
import { calcFibraCorte } from "./laser-fibra"

const plasma = { fuente: "aire_calidad", amperaje: 65, material: "acero_dulce", espesor: 12, longitud_corte: 3 }
const co2 = { tubo: "80", lente: "2", operacion: "corte", material: "mdf", espesor: 3, longitud_corte: 5 }

describe("Ajustes con tus datos", () => {
  test("todas las calculadoras (menos Revisar router) traen los campos de ajuste", () => {
    for (const p of PROCESOS)
      for (const m of p.modos) {
        const ft = m.campos.some((c) => c.k === "factor_tiempo")
        const fv = m.campos.some((c) => c.k === "factor_velocidad")
        if (m.id.includes("revisar")) continue
        expect(ft).toBe(true)
        // el router no lleva ajuste de velocidad: su avance depende de la fresa y de los límites de la máquina
        expect(fv).toBe(p.id !== "router")
      }
  })

  test("los campos de ajuste no están en modo fácil", () => {
    for (const p of PROCESOS)
      for (const m of p.modos)
        for (const c of m.campos.filter((c) => c.k === "factor_tiempo" || c.k === "factor_velocidad")) expect(c.basico).toBeFalsy()
  })

  test("sin ajuste el resultado no cambia; con ×1,2 el tiempo sube 20 %", () => {
    const base = calcPlasma(plasma).datos.tiempo_min as number
    expect(calcPlasma({ ...plasma, factor_tiempo: 1 }).datos.tiempo_min).toBe(base)
    const aj = calcPlasma({ ...plasma, factor_tiempo: 1.2 }).datos.tiempo_min as number
    expect(aj / base).toBeGreaterThan(1.19)
    expect(aj / base).toBeLessThan(1.21)
  })

  test("plasma: velocidad ×1,1 sube la velocidad", () => {
    const v0 = calcPlasma(plasma).datos.velocidad_mm_min as number
    const v1 = calcPlasma({ ...plasma, factor_velocidad: 1.1 }).datos.velocidad_mm_min as number
    expect(v1).toBeGreaterThan(v0)
  })

  test("CO₂ corte: velocidad ×1,1 sube la velocidad y baja el tiempo", () => {
    const a = calcCO2(co2)
    const b = calcCO2({ ...co2, factor_velocidad: 1.1 })
    expect(b.datos.velocidad_mm_s as number).toBeGreaterThan(a.datos.velocidad_mm_s as number)
    expect(b.datos.tiempo_min as number).toBeLessThan(a.datos.tiempo_min as number)
  })

  test("fibra corte: tiempo ×1,5", () => {
    const e = { potencia_kw: 3, material: "acero_dulce", espesor: 3, longitud_corte: 5 }
    const a = calcFibraCorte(e).datos.tiempo_min as number
    const b = calcFibraCorte({ ...e, factor_tiempo: 1.5 }).datos.tiempo_min as number
    expect(b / a).toBeGreaterThan(1.45)
    expect(b / a).toBeLessThan(1.55)
  })

  test("los valores absurdos se limitan (0,3 a 3)", () => {
    const base = calcPlasma(plasma).datos.tiempo_min as number
    const loco = calcPlasma({ ...plasma, factor_tiempo: 50 }).datos.tiempo_min as number
    expect(loco / base).toBeLessThan(3.05)
  })

  test("frenado en esquinas coincide con la app (≈1,10 a 5500 mm/min y 450 mm/s²)", () => {
    const f = factorFrenado(5500, 450)
    expect(f).toBeGreaterThan(1.1)
    expect(f).toBeLessThan(1.11)
  })
})
