import { anguloDeLaSemana, angulos, destinoDe, semanaIso } from "../cotizador-semanal"

describe("publicación semanal del Cotizador", () => {
  it("semana ISO en hora del centro de México", () => {
    expect(semanaIso(new Date("2026-12-01T18:00:00Z"))).toBe("2026-S49")
    // Lunes 4 ene 2027 a las 2:00 UTC todavía es domingo 3 en México (semana 53 de 2026)
    expect(semanaIso(new Date("2027-01-04T02:00:00Z"))).toBe("2026-S53")
  })
  it("rota los 6 ángulos y cada uno lleva su liga", () => {
    const lista = angulos()
    expect(lista).toHaveLength(6)
    const claves = new Set(["2026-S48", "2026-S49", "2026-S50", "2026-S51", "2026-S52", "2026-S53"].map((s) => anguloDeLaSemana(s).clave))
    expect(claves.size).toBe(6)
    for (const a of lista) {
      expect(a.texto).toContain("{{liga}}")
      expect(a.texto).not.toMatch(/6 meses|\$599 al mes gratis|video ?llamada/i)
      expect(destinoDe(a)).toMatch(/^https:\/\/.+\/mx\/.+utm_campaign=cotizador_semanal&utm_content=/)
    }
  })
  it("los precios salen de los planes reales", () => {
    const fundador = angulos().find((a) => a.clave === "fundador")!
    expect(fundador.texto).toContain("3 meses del plan Pro gratis")
    expect(fundador.texto).toContain("$299")
  })
})
