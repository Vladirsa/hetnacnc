import { nombreCorto } from "../clientes-taller"

describe("nombre del cliente que ve el taller", () => {
  it("primer nombre e inicial del apellido", () => {
    expect(nombreCorto("Ana María", "López")).toBe("Ana L.")
  })

  it("no enseña un teléfono o correo escrito como nombre", () => {
    expect(nombreCorto("5512345678", "Pérez")).toBe("P.")
    expect(nombreCorto("ana@correo.com", null)).toBe("Cliente")
  })
})
