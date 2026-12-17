import { frenoTablas, normalizarLecturaTabla, revisarFila } from "../tabla-maquina-ia"

describe("tabla de la máquina desde foto", () => {
  it("convierte la velocidad a mm/min y pasa una fila normal", () => {
    const f = revisarFila({ material: "MDF", espesor_mm: 3, velocidad: 20, unidad_velocidad: "mm/s", potencia_pct: 60 }, "laser_co2")
    expect(f.velocidad_mm_min).toBe(1200)
    expect(f.revisar).toEqual([])
  })
  it("marca una velocidad imposible (plasma a 90,000 mm/min)", () => {
    const f = revisarFila({ material: "Acero", espesor_mm: 6, velocidad: 90000, unidad_velocidad: "mm/min", amperaje: 65 }, "plasma")
    expect(f.revisar.join(" ")).toMatch(/no es posible/)
  })
  it("detecta el error típico de unidades: m/min leído como mm/min", () => {
    const f = revisarFila({ material: "Acero", espesor_mm: 3, velocidad: 2.5, unidad_velocidad: "m/min", amperaje: 45 }, "plasma")
    expect(f.velocidad_mm_min).toBe(2500)
    expect(f.revisar).toEqual([])
    const g = revisarFila({ material: "Acero", espesor_mm: 3, velocidad: 2.5, unidad_velocidad: "mm/min", amperaje: 45 }, "plasma")
    expect(g.revisar.join(" ")).toMatch(/no es posible/)
  })
  it("pide la unidad cuando no se leyó y no inventa la conversión", () => {
    const f = revisarFila({ material: "MDF", velocidad: 20, unidad_velocidad: null }, "laser_co2")
    expect(f.velocidad_mm_min).toBeNull()
    expect(f.revisar.join(" ")).toMatch(/unidad/)
  })
  it("plasma sin amperaje se marca; potencia fuera de 0–100 % también", () => {
    expect(revisarFila({ material: "Acero", velocidad: 2000, unidad_velocidad: "mm/min" }, "plasma").revisar.join(" ")).toMatch(/amperaje/)
    expect(revisarFila({ material: "MDF", velocidad: 20, unidad_velocidad: "mm/s", potencia_pct: 140 }, "laser_co2").revisar.join(" ")).toMatch(/%/)
  })
  it("normaliza basura sin romperse y respeta es_tabla", () => {
    const l = normalizarLecturaTabla({ es_tabla: true, proceso: "teletransporte", filas: [{ material: "  MDF  ", velocidad: "1200", unidad_velocidad: "mm/min" }, null], confianza: "súper" })
    expect(l.proceso).toBe("otro")
    expect(l.confianza).toBe("baja")
    expect(l.filas[0].material).toBe("MDF")
    expect(normalizarLecturaTabla({ es_tabla: false, filas: [{ material: "x" }] }).filas).toEqual([])
    expect(normalizarLecturaTabla({ es_tabla: true, filas: [] }).es_tabla).toBe(false)
  })
  it("frena a la misma IP después de 4 lecturas en una hora", () => {
    const t = Date.now()
    for (let i = 0; i < 4; i++) expect(frenoTablas("9.9.9.9", t + i)).toBeNull()
    expect(frenoTablas("9.9.9.9", t + 10)).toMatch(/varias tablas/)
  })
})
