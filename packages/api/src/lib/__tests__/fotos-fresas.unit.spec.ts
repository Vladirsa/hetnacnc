import { FOTOS_FRESAS, imagenesConFotos, URL_FOTOS_FRESAS } from "../fotos-fresas"
import fs from "fs"
import path from "path"

describe("fotos de las fresas", () => {
  it("todas las fotos existen en la tienda", () => {
    const dir = path.resolve(__dirname, "../../../../../apps/storefront/public/productos/fresas/fotos")
    for (const fotos of Object.values(FOTOS_FRESAS)) for (const f of fotos) expect(fs.existsSync(path.join(dir, f))).toBe(true)
  })

  it("pone las fotos primero y deja el dibujo al final", () => {
    const h = Object.keys(FOTOS_FRESAS)[0]
    const r = imagenesConFotos(h, ["https://hetnacnc.com/static/1-dibujo.png"])!
    expect(r[0]).toBe(URL_FOTOS_FRESAS + FOTOS_FRESAS[h][0])
    expect(r[r.length - 1]).toBe("https://hetnacnc.com/static/1-dibujo.png")
  })

  it("no repite si ya tiene fotos, ni toca fresas sin fotos", () => {
    const h = Object.keys(FOTOS_FRESAS)[0]
    expect(imagenesConFotos(h, [URL_FOTOS_FRESAS + "x.jpg"])).toBeNull()
    expect(imagenesConFotos("no-existe", [])).toBeNull()
  })
})
