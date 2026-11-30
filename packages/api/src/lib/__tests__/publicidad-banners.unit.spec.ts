import { elegirFotos, htmlBanner, puntajeFoto } from "../publicidad-banners"

const fotos = [
  { id: "1", nombre: "UCHEER 3.png", mime: "image/png" },
  { id: "2", nombre: "broca de espiral 1.png", mime: "image/png" },
  { id: "3", nombre: "resina aqua.png", mime: "image/png" },
  { id: "4", nombre: "MEDIDAS BROCAS.png", mime: "image/png" },
  { id: "5", nombre: "tarjeta.png", mime: "image/png" },
]
const herramientas = { etiqueta: "Herramientas e insumos", titulo: "¿Necesitas fresas o brocas?", texto: "", boton: "Pedir", liga: "/cotizar/suministro", tono: "verde" }
const navidad = { etiqueta: "Navidad", titulo: "Regalos de Navidad", texto: "", boton: "Ver", liga: "/", busqueda: "navidad", tono: "rojo" }

describe("banners del mes con fotos de Drive", () => {
  it("elige una herramienta para el banner de herramientas y evita las tablas de medidas", () => {
    expect(puntajeFoto(fotos[1], herramientas)).toBeGreaterThan(0)
    expect(puntajeFoto(fotos[3], herramientas)).toBeLessThan(0)
    const [f] = elegirFotos(fotos, [herramientas], new Set(), 202612)
    expect(["1", "2"]).toContain(f?.id)
  })
  it("no repite foto entre los dos banners", () => {
    const [a, b] = elegirFotos(fotos, [herramientas, herramientas], new Set(), 202612)
    expect(a?.id).not.toBe(b?.id)
  })
  it("entre fotos igual de buenas, prefiere la que no se usó el mes pasado", () => {
    const iguales = [
      { id: "a", nombre: "UCHEER 1.png", mime: "image/png" },
      { id: "b", nombre: "UCHEER 2.png", mime: "image/png" },
    ]
    expect(elegirFotos(iguales, [herramientas], new Set(["a"]), 1)[0]?.id).toBe("b")
    expect(elegirFotos(iguales, [herramientas], new Set(["b"]), 1)[0]?.id).toBe("a")
  })
  it("el diseño lleva el texto y escapa lo raro", () => {
    const html = htmlBanner({ ...navidad, titulo: "Regalos <b>" }, null, "/tmp")
    expect(html).toContain("Regalos &lt;b&gt;")
    expect(html).toContain("hetnacnc.com")
  })
})
