import { nombreMedida, validar, validarMedidas } from "../publicar-rapido"

const base = { titulo: "Fresa plana de carburo 2 filos zanco 6 mm", fotos: ["https://x/f.jpg"], categoria_id: "pcat_1", peso_kg: 0.1, largo_cm: 15, ancho_cm: 4, alto_cm: 3 }

describe("publicar con varias medidas", () => {
  it("nombra la medida", () => {
    expect(nombreMedida({ tipo: "plana", diametro: 6, corte: 22, total: 50 })).toBe("Ø 6 mm · corte 22 mm · total 50 mm")
    expect(nombreMedida({ tipo: "bola", radio: 0.5, corte: 20.5, total: 75 })).toBe("R 0.5 mm · corte 20.5 mm · total 75 mm")
    expect(nombreMedida({ tipo: "v", angulo: 30, corte: 6, total: 38 })).toBe("30° · corte 6 mm · total 38 mm")
  })

  it("acepta varias medidas sin precio general", () => {
    const d = validar({ ...base, medidas: [
      { precio: 150, existencias: 5, medidas_fresa: { tipo: "plana", zanco: 6, diametro: 6, corte: 22, total: 50, filos: 2 } },
      { precio: 180, existencias: 0, medidas_fresa: { tipo: "plana", zanco: 6, diametro: 6, corte: 32, total: 60, filos: 2 } },
    ] })
    expect(d.medidas).toHaveLength(2)
    expect(d.medidas![0].valor).toBe("Ø 6 mm · corte 22 mm · total 50 mm")
    expect(d.precio).toBe(150)
  })

  it("rechaza medidas repetidas o sin existencias", () => {
    const m = { precio: 100, existencias: 1, medidas_fresa: { tipo: "plana", diametro: 6, corte: 22, total: 50 } }
    expect(() => validarMedidas([m, m])).toThrow(/repetida/)
    expect(() => validarMedidas([{ ...m, existencias: 0 }])).toThrow(/existencias/)
  })

  it("sin medidas sigue igual que antes", () => {
    expect(validar({ ...base, precio: 99, existencias: 3 }).medidas).toBeUndefined()
  })
})

describe("cargo extra por personalizar", () => {
  const { validar } = require("../publicar-rapido")
  const base = { titulo: "Llavero grabado de madera", fotos: ["https://hetnacnc.com/a.jpg"], categoria_id: "pcat_1", precio: 80, existencias: 10, peso_kg: 0.2, largo_cm: 10, ancho_cm: 8, alto_cm: 2 }
  it("acepta un cargo positivo y lo redondea a centavos", () => {
    expect(validar({ ...base, cargo_personalizacion: "50.555" }).cargo_personalizacion).toBe(50.56)
    expect(validar({ ...base }).cargo_personalizacion).toBeUndefined()
    expect(validar({ ...base, cargo_personalizacion: 0 }).cargo_personalizacion).toBeUndefined()
  })
  it("no se combina con varias medidas", () => {
    const medidas = [{ precio: 100, existencias: 1, medidas_fresa: { tipo: "plana", zanco: 6, diametro: 6, corte: 22, total: 50, filos: 2 } }]
    expect(() => validar({ ...base, medidas, cargo_personalizacion: 30 })).toThrow()
  })
})
