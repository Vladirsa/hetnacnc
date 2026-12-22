import { normalizarDiseno, normalizarTarifas, sugeridos } from "../mis-precios"

describe("Mis precios del taller", () => {
  it("los sugeridos salen del estimador de referencia y sólo de materiales que esa máquina corta", () => {
    const s = sugeridos()
    expect(s["Corte láser"].map((x) => x.familia)).toEqual(expect.arrayContaining(["mdf", "acrilico"]))
    expect(s["Corte láser"].some((x) => x.familia === "acero")).toBe(false)
    expect(s["Corte plasma"].map((x) => x.familia).sort()).toEqual(["acero", "aluminio", "inox"])
    for (const lista of Object.values(s)) for (const x of lista) expect(x.m2).toBeGreaterThan(0)
    // el acrílico cuesta más que el MDF: por eso un solo $/m² era "muy general"
    const laser = Object.fromEntries(s["Corte láser"].map((x) => [x.familia, x.m2]))
    expect(laser.acrilico).toBeGreaterThan(laser.mdf)
  })

  it("guarda sólo procesos, materiales y números válidos", () => {
    const t = normalizarTarifas({
      tarifas: {
        "Corte láser": { m2: "650", metro: "", minimo: "150", materiales: { acrilico: "1,800", mdf: 0, plutonio: 9 } },
        "Corte plasma": { materiales: { acero: 900 } },
        "Corte CNC": { m2: "", minimo: 500 },
        "Impresión 3D": { cm3: 6, minimo: 150 },
        "Torno CNC": { preparacion: 600 },
        Hackeo: { m2: 1 },
      },
      descuentos: [{ desde: 10, pct: 5 }, { desde: 1, pct: 5 }, { desde: 50, pct: 80 }],
    })
    expect(Object.keys(t).sort()).toEqual(["Corte láser", "Corte plasma", "Impresión 3D"])
    expect(t["Corte láser"]).toEqual({ m2: 650, minimo: 150, materiales: { acrilico: 1800 }, descuentos: [{ desde: 10, pct: 5 }] })
    expect(t["Corte plasma"].materiales).toEqual({ acero: 900 })
    expect(t["Impresión 3D"]).toMatchObject({ m2: 0, cm3: 6, minimo: 150 })
  })

  it("sin precios no guarda nada raro", () => {
    expect(normalizarTarifas({ tarifas: {} })).toEqual({})
    expect(() => normalizarTarifas({})).toThrow()
  })

  it("cobro del dibujo: sólo valores conocidos y sin monto si no cobra", () => {
    expect(normalizarDiseno(undefined)).toBeNull()
    expect(normalizarDiseno({ cobra: "tal vez" })).toBeNull()
    expect(normalizarDiseno({ cobra: "no", desde: 500 })).toEqual({ cobra: "no" })
    expect(normalizarDiseno({ cobra: "descuenta", desde: "1,500" })).toEqual({ cobra: "descuenta", desde: 1500 })
    expect(normalizarDiseno({ cobra: "si" })).toEqual({ cobra: "si" })
  })
})
