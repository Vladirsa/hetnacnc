import { correoDeCarrito } from "../carritos-correo"

describe("correoDeCarrito", () => {
  it("usa el correo del carrito si lo tiene", () => {
    expect(correoDeCarrito({ email: "a@b.mx", customer: { email: "c@d.mx" } })).toBe("a@b.mx")
  })
  it("si el carrito no tiene correo, usa el de la cuenta", () => {
    expect(correoDeCarrito({ email: null, customer: { email: "c@d.mx" } })).toBe("c@d.mx")
  })
  it("ignora correos inválidos o vacíos", () => {
    expect(correoDeCarrito({ email: "  ", customer: { email: "c@d.mx" } })).toBe("c@d.mx")
    expect(correoDeCarrito({ email: "nada", customer: null })).toBeNull()
    expect(correoDeCarrito({})).toBeNull()
  })
})
