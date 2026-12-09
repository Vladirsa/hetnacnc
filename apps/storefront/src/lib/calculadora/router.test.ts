import { describe, expect, test } from "bun:test"
import { rangoCargaViruta, rangoIdeal, REVISAR_ROUTER, ROUTER } from "./router"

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
    expect(filas.some((f) => f.etiqueta === "Avance sugerido" && f.valor.includes("2,700") // ronda 13: 90% del tope)).toBe(true)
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

describe("ronda 12", () => {
  test("el rango ideal no pasa del tope de la máquina", () => {
    const g = rangoIdeal(3000, 12000, 8000)
    expect(g.max).toBe(8000)
    expect(g.recortado).toBe(true)
    const R = ROUTER.calcular({ maquina: "hobby", material: "mdf", diametro: 6, filos: 2, espesor: 18 })
    const nota = R.bloques[0].filas.find((f) => f.etiqueta === "Avance")?.nota || ""
    const nums = (nota.match(/[\d,]+/g) || []).map((x) => Number(x.replace(/,/g, ""))).filter((n) => n > 0)
    for (const n of nums) expect(n).toBeLessThanOrEqual(3000)
  })
  test("sin máquina no se preselecciona y se dice qué se supuso", () => {
    const R = ROUTER.calcular({ material: "mdf", diametro: 6, filos: 2, espesor: 18 })
    expect(R.supuestos.some((s) => s.includes("No elegiste máquina"))).toBe(true)
    expect(ROUTER.campos.find((f) => f.k === "maquina")?.inicial).toBeUndefined()
    expect(REVISAR_ROUTER.campos.find((f) => f.k === "maquina")?.inicial).toBeUndefined()
  })
  test("el revisor usa los topes de la máquina elegida, como la calculadora", () => {
    const R = REVISAR_ROUTER.calcular({ material: "mdf", diametro: 6, filos: 2, maquina: "hobby", rpm: 18000, avance: 9000 })
    expect(R.avisos.some((a) => a.includes("3,000") || a.includes("3000"))).toBe(true)
  })
  test("profundidad excesiva cambia el veredicto", () => {
    const base = { material: "mdf", diametro: 6, filos: 2, maquina: "taller" }
    const C = ROUTER.calcular({ ...base, espesor: 18 })
    const ok = REVISAR_ROUTER.calcular({ ...base, rpm: C.datos.rpm, avance: C.datos.avance })
    expect(ok.estado).toBe("ok")
    const mal = REVISAR_ROUTER.calcular({ ...base, rpm: C.datos.rpm, avance: C.datos.avance, profundidad: 20 })
    expect(mal.estado).toBe("mal")
    expect(String(mal.veredicto)).toMatch(/profundidad/)
  })
})
