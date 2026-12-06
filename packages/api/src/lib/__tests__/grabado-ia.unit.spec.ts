import { fotoValida, urlResultadoValida } from "../grabado-ia"

const jpeg = (bytes: number) => "data:image/jpeg;base64," + "A".repeat(Math.ceil((bytes * 4) / 3))

describe("grabado con IA", () => {
  it("acepta sólo fotos JPG, PNG o WebP de tamaño razonable", () => {
    expect(fotoValida(jpeg(200_000))).toBeTruthy()
    expect(fotoValida(jpeg(500))).toBeNull() // demasiado chica
    expect(fotoValida(jpeg(4 * 1024 * 1024))).toBeNull() // demasiado grande
    expect(fotoValida("data:image/svg+xml;base64,AAAA")).toBeNull()
    expect(fotoValida("https://ejemplo.com/foto.jpg")).toBeNull()
    expect(fotoValida(123)).toBeNull()
  })

  it("sólo baja el dibujo de los servidores de fal", () => {
    expect(urlResultadoValida("https://v3.fal.media/files/abc/dibujo.png")).toBe("https://v3.fal.media/files/abc/dibujo.png")
    expect(urlResultadoValida("https://fal.media/x.png")).toBeTruthy()
    expect(urlResultadoValida("http://v3.fal.media/x.png")).toBeNull()
    expect(urlResultadoValida("https://fal.media.ejemplo.com/x.png")).toBeNull()
    expect(urlResultadoValida("https://169.254.169.254/latest")).toBeNull()
    expect(urlResultadoValida(undefined)).toBeNull()
  })
})
