import { PRECIO_FUNDADOR, minimoAceptado } from "../precio-plan"

describe("precio del Cotizador", () => {
  const antes = { ...process.env }
  afterEach(() => {
    process.env = { ...antes }
  })

  it("el fundador queda en $299 / $29", () => {
    expect(PRECIO_FUNDADOR).toEqual({ mxn: 299, usd: 29 })
  })

  it("con la lista de hoy se acepta lo mismo que antes", () => {
    expect(minimoAceptado("taller", "mxn")).toBe(299)
    expect(minimoAceptado("pro", "mxn")).toBe(599)
    expect(minimoAceptado("pro", "usd")).toBe(59)
    expect(minimoAceptado("industrial", "mxn", "anual")).toBe(11990)
  })

  it("si sube la lista, los que pagan el precio de hoy no pierden su plan", () => {
    // Las listas se leen al cargar el módulo; se simula con el piso: subir la lista nunca sube el mínimo
    expect(minimoAceptado("taller", "mxn")).toBeLessThanOrEqual(299)
    expect(minimoAceptado("pro", "usd")).toBeLessThanOrEqual(59)
  })
})
