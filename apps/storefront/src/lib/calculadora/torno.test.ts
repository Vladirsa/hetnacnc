import { describe, expect, test } from "bun:test"
import { PROCESOS } from "./index"
import { MAT_TORNO, OPERACIONES, TORNO, TORNOS, calcTorno } from "./torno"

const base = { maquina: "cnc_chico", material: "acero_dulce", herramienta: "carburo", operacion: "cilindrado", diametro: 30, diametro_final: 20, longitud: 100, acabado: "no", apoyo: "ninguno" }
const d = (e: Record<string, unknown>) => calcTorno({ ...base, ...e }).datos as Record<string, number>

describe("torno: velocidad y giro", () => {
  test("RPM = 1000·Vc ÷ (π·D) y tope del husillo", () => {
    // aluminio, carburo, Ø50: 350 m/min → 2 228 rpm; el torno de taller sólo llega a 2 000
    expect(d({ material: "aluminio", diametro: 50, diametro_final: 40, maquina: "cnc_chico" }).rpm).toBe(2228)
    const tope = d({ material: "aluminio", diametro: 50, diametro_final: 40, maquina: "taller" })
    expect(tope.rpm).toBe(2000)
    expect(tope.velocidad_corte).toBe(314) // π·50·2000/1000: baja la velocidad real
  })
  test("mini torno: acero Ø20 queda en el tope de 2 500 rpm", () => {
    const x = d({ maquina: "mini", diametro: 20, diametro_final: 18 })
    expect(x.rpm).toBe(2500)
    expect(x.velocidad_corte).toBe(157)
  })
  test("el acero rápido (HSS) gira mucho más lento que el carburo", () => {
    const c = d({ herramienta: "carburo" })
    const h = d({ herramienta: "hss" })
    expect(h.rpm).toBeLessThan(c.rpm / 4)
  })
  test("las RPM que el usuario escribe mandan sobre las del tipo de torno", () => {
    expect(d({ material: "aluminio", diametro: 50, diametro_final: 40, rpm_max: 1200 }).rpm).toBe(1200)
  })
})

describe("torno: profundidad, pasadas y potencia", () => {
  test("el mini torno se limita por potencia: pasadas finas y muchas", () => {
    const x = d({ maquina: "mini" })
    expect(x.profundidad_pasada).toBeLessThanOrEqual(0.5)
    expect(x.pasadas).toBeGreaterThanOrEqual(8)
    expect(x.potencia_kw).toBeLessThanOrEqual(0.5)
  })
  test("el torno CNC de 5.5 kW hace el mismo trabajo en 2 pasadas", () => {
    expect(d({}).pasadas).toBe(2)
  })
  test("el tiempo es pasadas × (largo + 2) ÷ (avance × RPM)", () => {
    const x = d({})
    const esperado = (2 * 102) / (x.avance_mm_vuelta * x.rpm)
    expect(Math.abs(x.tiempo_min - esperado)).toBeLessThan(0.02)
  })
  test("la pasada de acabado usa el avance que da el Ra pedido (≈ 0.143 mm/vuelta para 1.6 µm con punta de 0.4)", () => {
    const R = calcTorno({ ...base, acabado: "si", ra_objetivo: 1.6, radio_punta: "0.4" })
    const fila = R.bloques.flatMap((b) => b.filas).find((f) => f.etiqueta === "Pasada de acabado")
    expect(fila?.valor).toMatch(/0[.,]14/)
  })
  test("sin sobrante para el acabado no quedan pasadas negativas", () => {
    const x = d({ diametro: 20.4, diametro_final: 20, acabado: "si" })
    expect(x.pasadas).toBe(0)
  })
})

describe("torno: la pieza se dobla", () => {
  test("pieza esbelta sin apoyo: baja la profundidad y avisa del contrapunto", () => {
    const delgada = { diametro: 12, diametro_final: 10, longitud: 120 }
    const sin = calcTorno({ ...base, ...delgada, apoyo: "ninguno" })
    const con = calcTorno({ ...base, ...delgada, apoyo: "contrapunto" })
    expect((sin.datos.pasadas as number)).toBeGreaterThan(con.datos.pasadas as number)
    expect(sin.avisos.join(" ")).toMatch(/contrapunto/)
    expect(con.avisos.join(" ")).not.toMatch(/sólo la sostiene el chuck/)
  })
  test("pieza corta y gruesa no se limita por flecha", () => {
    const R = calcTorno({ ...base, diametro: 60, diametro_final: 50, longitud: 60 })
    expect(R.avisos.join(" ")).not.toMatch(/se dobla/)
  })
})

describe("torno: otras operaciones", () => {
  test("tronzado avanza mucho menos que el cilindrado y a menor velocidad", () => {
    const cil = d({})
    const tro = d({ operacion: "tronzado", diametro: 30 })
    expect(tro.avance_mm_vuelta).toBeLessThan(cil.avance_mm_vuelta / 2)
    expect(tro.velocidad_corte).toBeLessThan(cil.velocidad_corte)
  })
  test("refrentado en CNC usa velocidad constante: t = π·R² ÷ (1000·Vc·f)", () => {
    const x = d({ operacion: "refrentado", diametro: 50, sobrante: 1 })
    const esperado = (Math.PI * 25 * 25) / (1000 * x.velocidad_corte * x.avance_mm_vuelta) * x.pasadas
    expect(Math.abs(x.tiempo_min - esperado)).toBeLessThan(0.004)
  })
  test("barrenado trabaja más suave que el cilindrado y avisa de la barra", () => {
    const R = calcTorno({ ...base, operacion: "barrenado", diametro: 16, diametro_final: 20, longitud: 80 })
    const cil = d({})
    expect(R.datos.avance_mm_vuelta as number).toBeLessThan(cil.avance_mm_vuelta)
    expect(R.avisos.join(" ")).toMatch(/barra/)
  })
  test("barrenado con diámetro final menor avisa del error", () => {
    const R = calcTorno({ ...base, operacion: "barrenado", diametro: 20, diametro_final: 16, longitud: 40 })
    expect(R.avisos.join(" ")).toMatch(/sólo se puede agrandar/)
  })
})

describe("torno: datos que faltan y registro", () => {
  test("sin diámetro pide el diámetro y no inventa números", () => {
    const R = calcTorno({ maquina: "taller", material: "aluminio", operacion: "cilindrado" })
    expect(R.faltan.join(" ")).toMatch(/Diámetro de la pieza/)
    expect(R.bloques.length).toBe(0)
  })
  test("cilindrado sin diámetro final ni largo los pide", () => {
    const R = calcTorno({ maquina: "taller", material: "aluminio", operacion: "cilindrado", diametro: 30 })
    expect(R.faltan.length).toBe(2)
  })
  test("ningún material, operación ni torno da NaN o textos vacíos", () => {
    for (const m of Object.keys(TORNOS)) {
      for (const mat of Object.keys(MAT_TORNO)) {
        for (const op of Object.keys(OPERACIONES)) {
          for (const herramienta of ["carburo", "hss"]) {
            const R = calcTorno({ maquina: m, material: mat, operacion: op, herramienta, diametro: 40, diametro_final: op === "barrenado" ? 48 : 32, longitud: 80, sobrante: 1 })
            for (const v of Object.values(R.datos)) expect(Number.isFinite(v as number)).toBe(true)
            const texto = JSON.stringify(R.bloques)
            expect(texto).not.toMatch(/NaN|undefined|Infinity/)
            expect(R.bloques.length).toBeGreaterThan(0)
          }
        }
      }
    }
  })
  test("está registrada en la página y sus campos dependientes existen", () => {
    expect(PROCESOS.some((p) => p.id === "torno" && p.modos.some((m) => m.id === TORNO.id))).toBe(true)
    const claves = new Set(TORNO.campos.map((c) => c.k))
    expect(claves.size).toBe(TORNO.campos.length)
    for (const c of TORNO.campos) if (c.si) expect(claves.has(c.si.k)).toBe(true)
  })
})
