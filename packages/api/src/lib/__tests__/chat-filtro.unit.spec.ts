import { revisarMensaje } from "../chat-filtro"

const bloquea = (t: string) => revisarMensaje(t).bloqueado

describe("filtro del chat", () => {
  it("caza cifras y letras disfrazadas (NFKC)", () => {
    expect(bloquea("mi numero es ５５１２３４５６７８")).toBe(true)
    expect(bloquea("llámame al 𝟓𝟓𝟏𝟐𝟑𝟒𝟓𝟔𝟕𝟖")).toBe(true)
    expect(bloquea("escríbeme a juan@ｇｍａｉｌ")).toBe(true)
    expect(bloquea("٥٥١٢٣٤٥٦٧٨٩")).toBe(true)
  })
  it("caza correos con at/dot", () => {
    expect(bloquea("juan at empresa dot mx")).toBe(true)
    expect(bloquea("juan (arroba) empresa (punto) mx")).toBe(true)
    expect(bloquea("ventas en empresa dot com")).toBe(true)
  })
  it("deja pasar mensajes normales", () => {
    expect(bloquea("¿Me lo puedes cortar en MDF de 6 mm, 1220 x 2440? Necesito 3 piezas.")).toBe(false)
    expect(bloquea("Lo quiero para el viernes, que esté bien lijado at the edges")).toBe(false)
    expect(bloquea("Hola, ¿qué precio tiene el ① de la lista?")).toBe(false)
  })
})
