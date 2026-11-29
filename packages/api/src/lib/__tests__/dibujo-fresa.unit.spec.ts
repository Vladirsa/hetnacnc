import { problemaMedidas, pulgadas, svgFresa, TIPOS_FRESA } from "../dibujo-fresa"

describe("dibujo con medidas de fresas", () => {
  it("convierte a pulgadas con fracciones comunes", () => {
    expect(pulgadas(3.175)).toBe('1/8"')
    expect(pulgadas(6.35)).toBe('1/4"')
    expect(pulgadas(38.1)).toBe('1-1/2"')
    expect(pulgadas(6)).toBe('0.236"')
  })

  it("no dibuja sin las medidas necesarias", () => {
    expect(problemaMedidas({ tipo: "plana", zanco: 6, total: 50, corte: 22 })).toMatch(/diámetro/)
    expect(problemaMedidas({ tipo: "v", zanco: 6, total: 50, corte: 10, diametro: 17 })).toMatch(/ángulo/)
    expect(problemaMedidas({ tipo: "bola", zanco: 4, total: 30, corte: 40, radio: 1 })).toMatch(/menor/)
    expect(problemaMedidas({ tipo: "plana", zanco: 6, total: 50, corte: 22, diametro: 6 })).toBeNull()
  })

  it("dibuja todos los tipos con sus medidas", () => {
    for (const tipo of TIPOS_FRESA) {
      const s = svgFresa({ tipo, zanco: 6, total: 50, corte: 15, diametro: 6, radio: 1, angulo: 60, filos: 2 })
      expect(s).toContain("50 mm")
      expect(s).toContain("zanco Ø 6 mm")
    }
  })
})
