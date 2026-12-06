import { dejarPropios, idsEnRespuesta, idsPedidos } from "../middlewares"

describe("catálogo compartido", () => {
  it("junta los productos de add/remove de body y validatedBody", () => {
    expect(idsPedidos([{ add: ["p1"], remove: ["p2"] }, { remove: ["p2", "p3", 7] }], ["add", "remove"]).sort()).toEqual(["p1", "p2", "p3"])
    expect(idsPedidos([{ add: ["p1"], remove: ["p2"] }], ["remove"])).toEqual(["p2"])
    expect(idsPedidos([null, "x"], ["add"])).toEqual([])
  })
  it("deja sólo los productos propios en la respuesta", () => {
    const r = { product_category: { id: "c", products: [{ id: "p1" }, { id: "p2" }], category_children: [{ products: [{ id: "p3" }] }] } }
    expect([...idsEnRespuesta(r)].sort()).toEqual(["p1", "p2", "p3"])
    dejarPropios(r, new Set(["p2"]))
    expect(r.product_category.products).toEqual([{ id: "p2" }])
    expect(r.product_category.category_children[0].products).toEqual([])
  })
})
