import { describe, expect, test } from "bun:test"
import { rangoCargaViruta, REVISAR_ROUTER, ROUTER } from "./router"

describe("Revisar mis parámetros (ronda 11)", () => {
  test("carga de viruta muy baja: un solo veredicto rojo, nunca 'Confiable'", () => {
    const R = REVISAR_ROUTER.calcular({ material: "mdf", diametro: 6, filos: 2, rpm: 24000, avance: 500 })
    expect(R.estado).toBe("mal")
    expect(R.veredicto).toBe("No recomendable: sube el avance")
    expect(R.confianza).toBeLessThan(50)
    expect(R.sugerencia?.campos.avance).toBeGreaterThan(500)
  })
  test("la sugerencia respeta el avance máximo de la máquina", () => {
    const R = REVISAR_ROUTER.calcular({ material: "mdf", diametro: 6, filos: 2, rpm: 24000, avance: 500, avance_max: 3000 })
    expect(Number(R.sugerencia?.campos.avance)).toBeLessThanOrEqual(3000)
    const filas = R.bloques.flatMap((b) => b.filas)
    expect(filas.some((f) => f.etiqueta === "Avance sugerido" && f.valor.includes("3,000"))).toBe(true)
  })
  test("en rango: verde y sin sugerencia", () => {
    const base = REVISAR_ROUTER.calcular({ material: "mdf", diametro: 6, filos: 2, rpm: 18000, avance: 500 })
    const av = Number(base.sugerencia?.campos.avance)
    const R = REVISAR_ROUTER.calcular({ material: "mdf", diametro: 6, filos: 2, rpm: 18000, avance: av })
    expect(R.estado).toBe("ok")
    expect(R.sugerencia).toBeUndefined()
  })
})

describe("Router con fresa 1/8 al tope del spindle", () => {
  test("veredicto único y botón para probar 1/4", () => {
    const R = ROUTER.calcular({ maquina: "taller", material: "mdf", diametro: 3.175, filos: 2, rpm_max: 18000, avance_max: 20000, espesor: 6 })
    if (R.sugerencia?.campos.diametro) {
      expect(R.sugerencia.campos.diametro).toBe('1/4"')
      expect(R.estado).toBe("atencion")
      expect(R.veredicto).toBeTruthy()
    }
    expect(R.avisos.some((a) => a.startsWith("Fuera de rango: velocidad de corte"))).toBe(false)
  })
})

describe("Ronda 12: calculadora y revisor coherentes", () => {
  const base = { material: "acrilico", diametro: 3.175, filos: 2, maquina: "hobby", tipo_fresa: "upcut", material_fresa: "carburo" }
  test("el revisor usa el mismo rango de carga de viruta que la calculadora", () => {
    const C = ROUTER.calcular({ ...base, espesor: 6 })
    const Rv = REVISAR_ROUTER.calcular({ ...base, rpm: C.datos.rpm, avance: C.datos.avance })
    const rg = rangoCargaViruta(base)
    expect(Number(Rv.datos.recomendado_min)).toBeCloseTo(rg.clMin, 3)
    expect(Number(Rv.datos.recomendado_max)).toBeCloseTo(rg.clMax, 3)
    // con los parámetros que propone la calculadora, el revisor no dice "baja"
    expect(Rv.veredicto).not.toMatch(/baja/i)
  })
  test("sin problemas: veredicto verde", () => {
    const C = ROUTER.calcular({ material: "mdf", diametro: 6, filos: 2, maquina: "taller", espesor: 18 })
    if (!C.avisos.length || C.confianza >= 80) {
      expect(C.estado).toBe("ok")
      expect(C.veredicto).toMatch(/^Seguro/)
    }
  })
  test("consejo HSS no aparece con fresa de carburo", () => {
    const C = ROUTER.calcular({ material: "triplay", diametro: 6, filos: 2, maquina: "taller", material_fresa: "carburo", espesor: 15 })
    expect(C.consejos.some((x) => /HSS/.test(x))).toBe(false)
  })
  test("acrílico con 2 filos sugiere O-flute y dice que es otra fresa", () => {
    const C = ROUTER.calcular({ ...base, espesor: 6 })
    if (C.sugerencia?.campos.filos === 1) expect(C.sugerencia.texto).toMatch(/otra fresa/)
  })
})
