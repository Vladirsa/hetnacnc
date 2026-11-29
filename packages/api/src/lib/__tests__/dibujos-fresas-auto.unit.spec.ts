import { huella, imagenesConDibujos, leerMedidas } from "../dibujos-fresas-auto"
import { medidasDelRenglon } from "../importar-productos/plantilla"

describe("dibujos automáticos de fresas", () => {
  it("lee las medidas del renglón del Excel", () => {
    const m = medidasDelRenglon({ broca_tipo: "Cónica bola", broca_zanco: "3,175", broca_radio: "R 0.25", broca_corte: 15, broca_total: "38.1", broca_filos: 2 })
    expect(m).toEqual({ tipo: "conica_bola", zanco: 3.175, radio: 0.25, corte: 15, total: 38.1, filos: 2 })
    expect(medidasDelRenglon({ broca_zanco: 6 })).toBeNull()
  })

  it("sólo acepta medidas completas", () => {
    expect(leerMedidas({ tipo: "plana", zanco: 6, total: 50, corte: 22, diametro: 6 })).not.toBeNull()
    expect(leerMedidas({ tipo: "plana", zanco: 6, total: 50 })).toBeNull()
    expect(leerMedidas({ tipo: "inventada", zanco: 6, total: 50, corte: 20, diametro: 6 })).toBeNull()
  })

  it("mismas medidas = mismo dibujo (se reutiliza entre talleres)", () => {
    const a = leerMedidas({ tipo: "plana", zanco: 6, total: 50, corte: 22, diametro: 6, filos: 2 })!
    const b = leerMedidas({ tipo: "plana", zanco: "6", total: "50.0", corte: 22, diametro: 6, filos: 2 })!
    const c = leerMedidas({ tipo: "plana", zanco: 6, total: 50, corte: 22, diametro: 6, filos: 4 })!
    expect(huella(a)).toBe(huella(b))
    expect(huella(a)).not.toBe(huella(c))
  })

  it("los dibujos van al final y reemplazan a los viejos, sin tocar las fotos", () => {
    const r = imagenesConDibujos(["https://x/foto1.jpg", "https://x/dibujo-fresa-viejo.png", "https://x/foto2.jpg"], ["https://x/dibujo-fresa-nuevo.png"])
    expect(r).toEqual(["https://x/foto1.jpg", "https://x/foto2.jpg", "https://x/dibujo-fresa-nuevo.png"])
  })
})
