import { idsPedidos, sinProductos } from "../middlewares"

describe("catálogo compartido", () => {
  it("junta los productos de add/remove de body y validatedBody", () => {
    expect(idsPedidos([{ add: ["p1"], remove: ["p2"] }, { remove: ["p2", "p3", 7] }], ["add", "remove"]).sort()).toEqual(["p1", "p2", "p3"])
    expect(idsPedidos([{ add: ["p1"], remove: ["p2"] }], ["remove"])).toEqual(["p2"])
    expect(idsPedidos([null, "x"], ["add"])).toEqual([])
  })
  it("quita de fields lo que pasa por productos", () => {
    expect(sinProductos(["id", "name", "products.id", "*products", "+products.metadata", "products_link.product.*", "handle"])).toEqual(["id", "name", "handle"])
  })
})
