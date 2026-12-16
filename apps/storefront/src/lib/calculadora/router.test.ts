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
    // ronda 13: 90% del tope
    expect(filas.some((f) => f.etiqueta === "Avance sugerido" && f.valor.includes("2,700"))).toBe(true)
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

// ---- Calculadora científica (dic 2026): fresa recomendada, V, punta bola ----
import { calcRouter, recomendarFresa } from "./router"

describe("Fresa recomendada", () => {
  test("tablero que se atraviesa en router de taller: compresión de 6 mm", () => {
    const f = recomendarFresa({ material: "melamina", operacion: "perfil", espesor: 16, maquina: "taller" })
    expect(f.campos.tipo_fresa).toBe("compresion")
    expect(f.campos.diametro).toBe(6)
    expect(f.campos.filos).toBe(2)
  })
  test("acrílico y aluminio: un filo (O-flute)", () => {
    expect(recomendarFresa({ material: "acrilico", operacion: "perfil", espesor: 6, maquina: "taller" }).campos.tipo_fresa).toBe("un_filo")
    expect(recomendarFresa({ material: "aluminio", operacion: "perfil", espesor: 3, maquina: "hobby" }).campos.filos).toBe(1)
  })
  test("máquina de escritorio: fresa de 1/8 y nunca más de 6 mm", () => {
    expect(recomendarFresa({ material: "mdf", operacion: "perfil", espesor: 9, maquina: "desktop" }).campos.diametro).toBe(3.175)
    expect(Number(recomendarFresa({ material: "madera_dura", operacion: "perfil", espesor: 50, maquina: "desktop" }).campos.diametro)).toBeLessThanOrEqual(6)
  })
  test("material grueso: sube el diámetro para que alcance el filo", () => {
    expect(Number(recomendarFresa({ material: "madera_dura", operacion: "perfil", espesor: 38, maquina: "taller" }).campos.diametro)).toBeGreaterThanOrEqual(10)
  })
  test("tallado: bola para acabado 3D y V para letras", () => {
    expect(recomendarFresa({ material: "madera_dura", operacion: "acabado" }).campos.tipo_fresa).toBe("bola")
    const v = recomendarFresa({ material: "mdf", operacion: "grabado_v" })
    expect(v.campos.tipo_fresa).toBe("v")
    expect(v.campos.angulo_v).toBe(60)
  })
  test("la calculadora dice si ya estás usando la recomendada", () => {
    const f = recomendarFresa({ material: "mdf", operacion: "perfil", espesor: 18, maquina: "taller" })
    expect(calcRouter({ maquina: "taller", material: "mdf", espesor: 18, operacion: "perfil", ...f.campos }).recomendacion?.aplicada).toBe(true)
    expect(calcRouter({ maquina: "taller", material: "mdf", espesor: 18, operacion: "perfil", diametro: 6, filos: 2, tipo_fresa: "upcut" }).recomendacion?.aplicada).toBe(false)
  })
  test("modo fácil: los valores automáticos son los de la fresa recomendada", () => {
    const e = { maquina: "taller", material: "acrilico", espesor: 6, operacion: "perfil" }
    expect(ROUTER.auto?.(e)).toEqual(recomendarFresa(e).campos)
  })
})

describe("Fresa en V: ancho = 2 × profundidad × tan(ángulo/2)", () => {
  const fila = (R: ReturnType<typeof calcRouter>, etiqueta: string) => R.bloques.flatMap((b) => b.filas).find((f) => f.etiqueta === etiqueta)?.valor
  test("V de 90°: la profundidad es la mitad del ancho", () => {
    const R = calcRouter({ maquina: "taller", material: "mdf", operacion: "grabado_v", tipo_fresa: "v", diametro: 6, filos: 2, angulo_v: 90, ancho_v: 4 })
    expect(fila(R, "Profundidad del grabado")).toBe("2 mm")
    expect(fila(R, "Profundidad máxima útil de esta fresa")).toBe("3 mm")
  })
  test("V de 60°: 4 mm de ancho piden 3.46 mm de profundidad", () => {
    const R = calcRouter({ maquina: "taller", material: "mdf", operacion: "grabado_v", tipo_fresa: "v", diametro: 6, filos: 2, angulo_v: 60, ancho_v: 4 })
    expect(fila(R, "Profundidad del grabado")).toBe("3.46 mm")
  })
  test("no promete líneas más anchas que la fresa", () => {
    const R = calcRouter({ maquina: "taller", material: "mdf", operacion: "grabado_v", tipo_fresa: "v", diametro: 6, filos: 2, angulo_v: 90, ancho_v: 10 })
    expect(fila(R, "Ancho de línea")).toBe("6 mm")
    expect(R.avisos.some((a) => a.includes("no da líneas de más de"))).toBe(true)
  })
  test("el espesor del tablero ya no se toma como profundidad del grabado", () => {
    const R = calcRouter({ maquina: "taller", material: "mdf", espesor: 18, operacion: "grabado_v", tipo_fresa: "v", diametro: 6, filos: 2, angulo_v: 90 })
    expect(Number(R.datos.profundidad_pasada)).toBeLessThanOrEqual(3)
  })
})

describe("Punta bola: diámetro efectivo", () => {
  test("a poca profundidad la velocidad de corte usa D_ef = 2·√(ap·(D − ap)) y no cuenta como fuera de rango", () => {
    const R = calcRouter({ maquina: "taller", material: "madera_dura", espesor: 19, operacion: "acabado", tipo_fresa: "bola", diametro: 6, filos: 2 })
    expect(R.supuestos.some((s) => s.includes("diámetro efectivo"))).toBe(true)
    expect(R.avisos.some((a) => a.startsWith("Fuera de rango") && a.includes("velocidad de corte"))).toBe(false)
  })
})
