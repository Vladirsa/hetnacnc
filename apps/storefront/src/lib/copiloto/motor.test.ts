import { describe, expect, test } from "bun:test"
import { calcCO2 } from "../calculadora/laser-co2"
import { calcFibraCorte } from "../calculadora/laser-fibra"
import { calcPlasma } from "../calculadora/plasma"
import { calcRouter } from "../calculadora/router"
import { calcTorno } from "../calculadora/torno"
import { CALCULADORAS, ejecutar } from "./motor"

// La app y la web deben dar el mismo número: las dos salen del motor de lib/calculadora.
describe("Un solo motor: la app da lo mismo que la Calculadora CNC de la web", () => {
  test("plasma: misma velocidad, y es la de la tabla del fabricante", () => {
    for (const [amp, esp] of [[45, 6], [65, 6], [65, 12], [85, 12], [105, 20]]) {
      const app = ejecutar("plasma", { material: "acero_dulce", amperaje: amp, espesor: esp })
      const web = calcPlasma({ fuente: "aire_calidad", amperaje: amp, material: "acero_dulce", espesor: esp })
      expect(app.datos.velocidad_mm_min).toBe(web.datos.velocidad_mm_min)
    }
    expect(ejecutar("plasma", { material: "acero_dulce", amperaje: 65, espesor: 6 }).datos.velocidad_mm_min).toBe(3240)
  })
  test("router: mismas RPM, avance y pasadas con los mismos límites de máquina", () => {
    const app = ejecutar("router_parametros", { material: "mdf", diametro: 6, filos: 2, tipo_fresa: "upcut", operacion: "perfil", profundidad_total: 18, rpm_max: 24000, avance_max: 8000 })
    const web = calcRouter({ material: "mdf", diametro: 6, filos: 2, tipo_fresa: "upcut", operacion: "perfil", espesor: 18, rpm_max: 24000, rpm_min: 6000, avance_max: 8000 })
    expect(app.datos.rpm).toBe(web.datos.rpm)
    expect(app.datos.avance).toBe(web.datos.avance)
    expect(app.datos.pasadas).toBe(web.datos.pasadas)
  })
  test("láser CO₂ y corte por fibra: misma velocidad", () => {
    expect(ejecutar("laser_co2", { material: "mdf", operacion: "corte", espesor: 3, potencia_w: 80 }).datos.velocidad_mm_s).toBe(calcCO2({ tubo: "80", lente: "2", operacion: "corte", material: "mdf", espesor: 3 }).datos.velocidad_mm_s)
    expect(ejecutar("laser_fibra", { operacion: "corte", material_corte: "inoxidable", potencia_kw: 3, espesor: 6 }).datos.velocidad_m_min).toBe(calcFibraCorte({ potencia_kw: 3, material: "inoxidable", espesor: 6 }).datos.velocidad_m_min)
  })
  test("la forma del resultado que conoce la app no cambia", () => {
    for (const c of CALCULADORAS) {
      const R = ejecutar(c.id, { material: c.id === "impresion_3d" ? "pla" : c.id.startsWith("laser_fibra") ? "inox" : "mdf", operacion: c.id === "laser_fibra" ? "marcado" : "corte", diametro: 6, filos: 2, rpm: 18000, avance: 3000, espesor: 3, amperaje: 45, volumen_cm3: 20, tiempo_min: 10, potencia_w: 20 })
      expect(Array.isArray(R.filas)).toBe(true)
      expect(Array.isArray(R.avisos)).toBe(true)
      expect(Array.isArray(R.faltan)).toBe(true)
      expect(typeof R.datos).toBe("object")
      for (const f of R.filas) expect(Object.keys(f).every((k) => ["etiqueta", "valor", "nota"].includes(k))).toBe(true)
    }
  })
  test("sigue pidiendo lo que falta (para el asistente de IA)", () => {
    expect(ejecutar("plasma", { material: "acero_dulce" }).faltan.length).toBeGreaterThan(0)
    expect(ejecutar("router_parametros", { material: "mdf", diametro: 6 }).faltan.some((x) => x.includes("filos"))).toBe(true)
  })
  test("el torno de la app da el mismo número que el de la web", () => {
    const entrada = { maquina: "taller", material: "acero_dulce", herramienta: "carburo", operacion: "cilindrado", diametro: 30, diametro_final: 24, longitud: 80 }
    const web = calcTorno(entrada)
    const app = ejecutar("torno", entrada)
    expect(app.filas.length).toBeGreaterThan(0)
    expect(app.datos.rpm).toBe(web.datos.rpm)
    expect(app.datos.tiempo_min).toBe(web.datos.tiempo_min)
  })
  test("el torno de la app pide lo que falta", () => {
    const R = ejecutar("torno", { material: "aluminio", operacion: "cilindrado" })
    expect(R.filas.length).toBe(0)
    expect(R.faltan.length).toBeGreaterThan(0)
  })
  test("el formulario del torno para la app no trae campos de texto ni opciones vacías", () => {
    const t = CALCULADORAS.find((c) => c.id === "torno")!
    expect(t.maquina).toBe("torno")
    for (const c of t.campos) {
      expect(["numero", "opcion"]).toContain(c.tipo)
      if (c.tipo === "opcion") expect((c.opciones || []).length).toBeGreaterThan(0)
    }
  })
})
