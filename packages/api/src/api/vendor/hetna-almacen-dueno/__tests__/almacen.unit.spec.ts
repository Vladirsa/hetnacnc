import { almacenesPedidos } from "../middlewares"

describe("almacenes que pide el taller", () => {
  it("encuentra el almacén en existencias de ofertas anidadas", () => {
    const cuerpo = { offers: [{ inventory_items: [{ stock_levels: [{ location_id: "sloc_A", stocked_quantity: 3 }, { location_id: "sloc_B", stocked_quantity: 1 }] }] }] }
    expect([...almacenesPedidos(cuerpo)].sort()).toEqual(["sloc_A", "sloc_B"])
  })
  it("junta lotes de niveles y cuerpos sin almacén", () => {
    expect([...almacenesPedidos([{ create: [{ inventory_item_id: "i", location_id: "sloc_C" }] }, { quantity: 2 }])]).toEqual(["sloc_C"])
    expect(almacenesPedidos({ items: [{ id: "x", quantity: 1 }] }).size).toBe(0)
    expect(almacenesPedidos(null).size).toBe(0)
  })
  it("ignora valores que no son texto", () => {
    expect(almacenesPedidos({ location_id: 5, otros: { location_id: "" } }).size).toBe(0)
  })
})
