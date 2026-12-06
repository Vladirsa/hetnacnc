import { motivoArticulos } from "../middlewares"

describe("artículos de cambios y ediciones de pedido", () => {
  it("exige offer_id y rechaza offer_id escondido en metadata", () => {
    expect(motivoArticulos([{ items: [{ variant_id: "var_curso", quantity: 1, unit_price: 0, metadata: { offer_id: "offer_ajena" } }] }], true)).toMatch(/offer_id/)
    expect(motivoArticulos([{ items: [{ offer_id: "offer_mia", quantity: 1, metadata: { offer_id: "offer_ajena" } }] }], true)).toMatch(/metadata/)
    expect(motivoArticulos([{ items: [{ offer_id: "offer_mia", quantity: 1 }] }], true)).toBeNull()
  })
  it("no acepta precios negativos", () => {
    expect(motivoArticulos([{ items: [{ offer_id: "o", quantity: 1, unit_price: -5 }] }], true)).toMatch(/negativo/)
    expect(motivoArticulos([{ unit_price: -1 }], false)).toMatch(/negativo/)
    expect(motivoArticulos([{ unit_price: 0 }, undefined], false)).toBeNull()
  })
})
