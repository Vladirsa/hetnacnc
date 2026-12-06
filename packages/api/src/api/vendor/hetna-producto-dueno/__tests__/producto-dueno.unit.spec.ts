import { puedeTocarProducto } from "../middlewares"

describe("dueño del producto", () => {
  it("un taller ajeno no edita ni borra", () => {
    const t = { asignados: ["sel_A"], autores: ["sel_A"] }
    expect(puedeTocarProducto("sel_B", t, { borrar: false })).toBe(false)
    expect(puedeTocarProducto("sel_B", t, { borrar: true })).toBe(false)
  })
  it("el autor sin asignaciones edita y borra", () => {
    const t = { asignados: [], autores: ["sel_A"] }
    expect(puedeTocarProducto("sel_A", t, { borrar: false })).toBe(true)
    expect(puedeTocarProducto("sel_A", t, { borrar: true })).toBe(true)
  })
  it("en un producto compartido el asignado edita pero no borra", () => {
    const t = { asignados: ["sel_A", "sel_B"], autores: ["sel_A"] }
    expect(puedeTocarProducto("sel_B", t, { borrar: false })).toBe(true)
    expect(puedeTocarProducto("sel_A", t, { borrar: true })).toBe(false)
  })
  it("un producto de HETNA sin asignar ni autor de taller no se toca", () => {
    expect(puedeTocarProducto("sel_B", { asignados: [], autores: [] }, { borrar: false })).toBe(false)
  })
})
