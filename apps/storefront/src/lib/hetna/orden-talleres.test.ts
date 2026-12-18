import { describe, expect, test } from "bun:test"
import { aTaller, type Taller } from "./talleres"
import { calificacionBayes, compararTalleres, desdeHoja, haceMuebles, puntoRespuesta, puntajeTaller } from "./orden-talleres"

const taller = (handle: string, perfil: Record<string, unknown> = {}, metadata: Record<string, unknown> = {}): Taller =>
  aTaller({ id: handle, handle, name: handle, metadata: { perfil, ...metadata } })

const ordenar = (xs: Taller[], muebles = false) => [...xs].sort((a, b) => compararTalleres(a, b, muebles)).map((t) => t.handle)

describe("talleres rankeados (B2)", () => {
  test("una sola reseña de 5 no gana a 30 de 4.8", () => {
    expect(calificacionBayes(5, 1)!).toBeLessThan(calificacionBayes(4.8, 30)!)
    expect(calificacionBayes(undefined, 3)).toBeNull()
    expect(calificacionBayes(5, 0)).toBeNull()
  })
  test("responder rápido suma; sin dato queda en medio", () => {
    expect(puntoRespuesta(1)).toBe(1)
    expect(puntoRespuesta(24)).toBeCloseTo(0.5)
    expect(puntoRespuesta(100)).toBe(0)
    expect(puntoRespuesta(null)).toBe(0.3)
    expect(puntoRespuesta(NaN)).toBe(0.3)
  })
  test("ordena por calificación, respuesta y trabajos terminados", () => {
    const lento = taller("lento", { calificacion: 4.8, resenas: 20, medido: { respuesta_horas: 70, terminados: 2 } })
    const rapido = taller("rapido", { calificacion: 4.8, resenas: 20, medido: { respuesta_horas: 1, terminados: 40 } })
    const nuevo = taller("nuevo", {})
    expect(ordenar([nuevo, lento, rapido])).toEqual(["rapido", "lento", "nuevo"])
    expect(puntajeTaller(rapido)).toBeLessThanOrEqual(1)
  })
  test("en un proyecto de muebles van primero los que hacen muebles", () => {
    const laser = taller("laser", { calificacion: 5, resenas: 50, servicios: ["Corte láser"], materiales: ["MDF"] })
    const carpintero = taller("carpintero", { oficios: ["Carpintero"] })
    const cocinas = taller("cocinas", { capacidades: ["Cocinas integrales"] })
    const industria = taller("industria", { tecnica: { industrias: ["Muebles y carpintería"] } })
    expect(haceMuebles(laser)).toBe(false)
    expect([carpintero, cocinas, industria].every(haceMuebles)).toBe(true)
    expect(ordenar([laser, carpintero])[0]).toBe("laser")
    expect(ordenar([laser, carpintero], true)[0]).toBe("carpintero")
  })
  test("corte desde por hoja con su tarifa de Corte CNC", () => {
    expect(desdeHoja(taller("a", { tarifas: { "Corte CNC": { m2: 100, minimo: 0 } } }))).toBe(300)
    expect(desdeHoja(taller("b", { tarifas: { "Corte CNC": { m2: 100, minimo: 500 } } }))).toBe(500)
    expect(desdeHoja(taller("c", { tarifas: { "Corte láser": { m2: 100, minimo: 0 } } }))).toBeNull()
    expect(desdeHoja(taller("d", {}))).toBeNull()
  })
})
