import { armarResumenAsistente, origenValido, pasoValido } from "../asistente-embudo"

describe("embudo del asistente", () => {
  it("valida pasos y limpia la página de entrada", () => {
    expect(pasoValido("datos")).toBe(true)
    expect(pasoValido("hackeo")).toBe(false)
    expect(origenValido("Corte plasma")).toBe("corte-plasma")
    expect(origenValido("Grabado láser ")).toBe("grabado-laser")
    expect(origenValido(undefined)).toBe("general")
    expect(origenValido("!!!")).toBe("general")
    expect(origenValido("x".repeat(90)).length).toBe(40)
  })

  it("suma por paso, arma el embudo y separa por página de entrada", () => {
    const r = armarResumenAsistente([
      { paso: "que", origen: "general", n: 80 },
      { paso: "que", origen: "corte-plasma", n: 20 },
      { paso: "cantidad", origen: "general", n: 50 },
      { paso: "idea", origen: "general", n: 40 },
      { paso: "datos", origen: "general", n: 30 },
      { paso: "datos", origen: "corte-plasma", n: 5 },
      { paso: "enviada", origen: "general", n: 9 },
      { paso: "enviada", origen: "corte-plasma", n: 1 },
      { paso: "foto_ia", origen: "general", n: 4 },
      { paso: "otra-cosa", origen: "general", n: 999 },
    ])
    expect(r.total.pasos.map((p) => p.n)).toEqual([100, 50, 40, 35, 10])
    expect(r.total.perdida).toEqual({ de: "Llegaron a sus datos", a: "Mandaron la solicitud", pct: 71 })
    expect(r.pasos.find((p) => p.paso === "foto_ia")?.n).toBe(4)
    expect(r.por_origen).toEqual([
      { origen: "general", abrieron: 80, datos: 30, enviadas: 9 },
      { origen: "corte-plasma", abrieron: 20, datos: 5, enviadas: 1 },
    ])
  })

  it("sin datos no marca pérdida", () => {
    const r = armarResumenAsistente([])
    expect(r.total.perdida).toBeNull()
    expect(r.por_origen).toEqual([])
  })
})
