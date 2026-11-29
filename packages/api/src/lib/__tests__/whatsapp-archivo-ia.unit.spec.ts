import { resumenDxf } from "../whatsapp-archivo-ia"

// Rectángulo de 100 × 50 mm con un círculo de r=5 (una perforación)
const dxf = [
  "0", "SECTION", "2", "HEADER", "9", "$INSUNITS", "70", "4", "0", "ENDSEC",
  "0", "SECTION", "2", "ENTITIES",
  "0", "LWPOLYLINE", "8", "0", "90", "4", "70", "1",
  "10", "0", "20", "0", "10", "100", "20", "0", "10", "100", "20", "50", "10", "0", "20", "50",
  "0", "CIRCLE", "8", "0", "10", "50", "20", "25", "40", "5",
  "0", "ENDSEC", "0", "EOF",
].join("\n")

describe("planos por WhatsApp", () => {
  it("mide un DXF en el servidor", () => {
    const t = resumenDxf(dxf)
    expect(t).toMatch(/^plano DXF de 100 × 50 mm/)
    expect(t).toMatch(/1 perforaciones/)
  })
  it("un archivo que no es DXF no truena", () => {
    expect(resumenDxf("hola")).toBe(null)
  })
})
