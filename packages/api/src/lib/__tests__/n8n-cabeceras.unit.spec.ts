import { cabecerasN8n } from "../n8n-cabeceras"

describe("cabecerasN8n", () => {
  const antes = process.env.N8N_REDES_TOKEN
  afterAll(() => {
    if (antes === undefined) delete process.env.N8N_REDES_TOKEN
    else process.env.N8N_REDES_TOKEN = antes
  })
  it("manda la contraseña sin comillas ni espacios", () => {
    process.env.N8N_REDES_TOKEN = ' "abc123" '
    expect(cabecerasN8n()).toEqual({ "Content-Type": "application/json", "x-hetna-token": "abc123" })
  })
  it("sin contraseña configurada no manda la cabecera", () => {
    process.env.N8N_REDES_TOKEN = ""
    expect(cabecerasN8n()).toEqual({ "Content-Type": "application/json" })
  })
})
