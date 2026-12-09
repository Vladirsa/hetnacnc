import { describe, expect, test } from "bun:test"
import { calcRouter, REVISAR_ROUTER } from "./router"

const base = { material: "mdf", diametro: 6, filos: 2, maquina: "taller", tipo_fresa: "upcut", material_fresa: "carburo" }

describe("ronda 13: revisor = calculadora", () => {
  test("usa las mismas RPM y profundidad que calcRouter", () => {
    const ref = calcRouter(base)
    const R = REVISAR_ROUTER.calcular({ ...base, rpm: 18000, avance: 2000, profundidad: 20 })
    const filas = R.bloques.flatMap((b) => b.filas)
    expect(filas.find((f) => f.etiqueta === "RPM de la calculadora para este caso")?.valor).toBe(Number(ref.datos.rpm).toLocaleString("es-MX"))
    const prof = filas.find((f) => f.etiqueta === "Profundidad por pasada")
    expect(String(prof?.nota)).toContain(String(Number(ref.datos.profundidad_pasada).toFixed(1)).replace(/\.0$/, ""))
  })
  test("sin fila Veredicto duplicada", () => {
    const R = REVISAR_ROUTER.calcular({ ...base, rpm: 18000, avance: 300 })
    expect(R.bloques.flatMap((b) => b.filas).some((f) => f.etiqueta === "Veredicto")).toBe(false)
  })
  test("aplicar deja margen ≤90% del tope", () => {
    const R = REVISAR_ROUTER.calcular({ ...base, rpm: 24000, avance: 500 })
    const c = R.sugerencia?.campos || {}
    if (c.avance !== undefined) expect(Number(c.avance)).toBeLessThanOrEqual(8000 * 0.9)
    if (c.rpm !== undefined) expect(Number(c.rpm)).toBeLessThanOrEqual(24000 * 0.9)
  })
  test("profundidad excesiva entra en la sugerencia", () => {
    const R = REVISAR_ROUTER.calcular({ ...base, rpm: 18000, avance: 2000, profundidad: 20 })
    expect(R.sugerencia?.campos.profundidad).toBeDefined()
  })
  test("Vc baja sugiere subir RPM antes que bajar avance", () => {
    const R = REVISAR_ROUTER.calcular({ ...base, rpm: 6000, avance: 1000 })
    expect(R.avisos.some((a) => a.includes("sube las RPM"))).toBe(true)
    expect(Number(R.sugerencia?.campos.rpm)).toBeGreaterThan(6000)
  })
  test("tras aplicar, la sugerencia ya no cambia (Aplicado ✓ estable)", () => {
    const R1 = REVISAR_ROUTER.calcular({ ...base, rpm: 18000, avance: 300, profundidad: 20 })
    const R2 = REVISAR_ROUTER.calcular({ ...base, rpm: 18000, avance: 300, profundidad: 20, ...R1.sugerencia!.campos })
    expect(R2.sugerencia?.campos.profundidad).toBeUndefined()
    expect(R2.estado).not.toBe("mal")
  })
})
