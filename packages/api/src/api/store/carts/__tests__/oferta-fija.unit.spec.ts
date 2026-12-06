import { fijarOferta } from "../oferta-fija"

describe("offer_id del renglón del carrito", () => {
  it("lo regresa al guardado", () => {
    const b = { quantity: 2, metadata: { offer_id: "offer_ajena", nota: "x" } }
    fijarOferta(b, "offer_real")
    expect(b.metadata).toEqual({ offer_id: "offer_real", nota: "x" })
  })
  it("lo quita si el renglón no tenía", () => {
    const b: any = { metadata: { offer_id: "offer_ajena" } }
    fijarOferta(b, undefined)
    expect(b.metadata.offer_id).toBeUndefined()
  })
  it("no toca cuerpos sin metadata", () => {
    const b = { quantity: 1 }
    fijarOferta(b, "o")
    expect(b).toEqual({ quantity: 1 })
  })
  it("metadata null no borra la oferta guardada", () => {
    const b: any = { metadata: null }
    fijarOferta(b, "offer_real")
    expect(b.metadata).toEqual({ offer_id: "offer_real" })
  })
})
