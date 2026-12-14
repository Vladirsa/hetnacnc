import { apellidoValido, nombreValido } from "../proteger-metadata"

describe("apellidoValido (registro con un solo campo de nombre)", () => {
  it("acepta apellidos vacíos o ausentes", () => {
    expect(apellidoValido("")).toBe(true)
    expect(apellidoValido("   ")).toBe(true)
    expect(apellidoValido(undefined)).toBe(true)
    expect(apellidoValido("Pérez López")).toBe(true)
  })
  it("si vienen, los revisa igual que el nombre", () => {
    expect(apellidoValido("12345")).toBe(false)
    expect(apellidoValido("visita https://spam.com")).toBe(false)
  })
})

describe("nombreValido (registro de clientes)", () => {
  it("acepta nombres reales, con acentos", () => {
    expect(nombreValido("José")).toBe(true)
    expect(nombreValido("  María Fernanda ")).toBe(true)
    expect(nombreValido("O'Connor")).toBe(true)
  })
  it("rechaza vacíos, sólo números, ligas y código", () => {
    expect(nombreValido("")).toBe(false)
    expect(nombreValido("   ")).toBe(false)
    expect(nombreValido(undefined)).toBe(false)
    expect(nombreValido("12345")).toBe(false)
    expect(nombreValido("visita https://spam.com")).toBe(false)
    expect(nombreValido("<script>")).toBe(false)
    expect(nombreValido("a".repeat(81))).toBe(false)
  })
})
