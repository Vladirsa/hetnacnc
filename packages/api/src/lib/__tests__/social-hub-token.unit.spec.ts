import { tokenValido } from "../social-hub-token"

describe("tokenValido", () => {
  const antes = process.env.N8N_REDES_TOKEN
  afterAll(() => {
    process.env.N8N_REDES_TOKEN = antes
  })
  it("acepta el token correcto y rechaza los demás", () => {
    process.env.N8N_REDES_TOKEN = "x".repeat(40)
    expect(tokenValido({ headers: { "x-hetna-token": "x".repeat(40) } })).toBe(true)
    expect(tokenValido({ headers: { "x-hetna-token": "y".repeat(40) } })).toBe(false)
    expect(tokenValido({ headers: {} })).toBe(false)
  })
  it("no truena con acentos del mismo largo en caracteres", () => {
    process.env.N8N_REDES_TOKEN = "abcd"
    jest.spyOn(console, "warn").mockImplementation(() => {})
    expect(tokenValido({ headers: { "x-hetna-token": "ábcd" } })).toBe(false)
  })
  it("sin token configurado, nada pasa", () => {
    process.env.N8N_REDES_TOKEN = ""
    expect(tokenValido({ headers: { "x-hetna-token": "" } })).toBe(false)
  })
})
