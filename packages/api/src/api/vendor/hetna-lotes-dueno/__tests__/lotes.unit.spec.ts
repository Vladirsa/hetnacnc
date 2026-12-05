import { ajenos, campo, leerLote } from "../middlewares"

describe("lotes del taller", () => {
  it("junta body y validatedBody para que no se escape ningún id", () => {
    const l = leerLote({ body: { delete: ["a"] }, validatedBody: { delete: ["b"], update: [{ id: "c" }] } })
    expect(l.delete).toEqual(["a", "b"])
    expect(campo(l.update!, "id")).toEqual(["c"])
  })
  it("tolera cuerpos vacíos o raros", () => {
    const l = leerLote({ body: "x", validatedBody: { create: "no", delete: [1, "z"] } })
    expect(l.create).toEqual([])
    expect(l.delete).toEqual([1, "z"])
  })
  it("marca los ids que no son del taller", () => {
    expect(ajenos(["p1", "p2", "p2"], ["p1"])).toEqual(["p2"])
    expect(ajenos([], [])).toEqual([])
  })
})
