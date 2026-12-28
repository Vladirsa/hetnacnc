import { describe, expect, test } from "bun:test"

import { metaPerfil, queHace } from "./meta-perfil"

const p = (nombre: string, servicios = "", mas: Record<string, string> = {}) => metaPerfil({ nombre, servicios, tipo: "taller", ...mas })

describe("título y descripción de los perfiles del directorio", () => {
  test("dice qué hace la empresa y dónde, sin pasar de 60 caracteres", () => {
    const m = p("Taller Prueba", "Corte láser y corte plasma, router CNC y herrería a la medida", { ciudad: "Celaya", estado: "Guanajuato" })
    expect(m.titulo).toBe("Taller Prueba en Celaya: corte láser y corte plasma | HETNA")
expect(m.descripcion).toBe("Taller Prueba (Celaya, Guanajuato): corte láser, corte plasma, router CNC y herrería. Cotiza gratis con los talleres de la red HETNA.")
    for (const x of [m, p("Otro", "Texto que no dice nada conocido ".repeat(12), { ciudad: "León" }), p("Un nombre de empresa larguísimo que casi llena el título", "torno", { ciudad: "San Luis Potosí" })]) {
      expect(x.titulo.length).toBeLessThanOrEqual(60)
      expect(x.descripcion.length).toBeLessThanOrEqual(160)
    }
  })
  test("no repite el lugar ni lo que ya dice el nombre", () => {
    expect(p("Corte Plasma Tijuana", "Corte CNC plasma y láser. Letreros", { ciudad: "Tijuana", estado: "Baja California" }).titulo).toBe("Corte Plasma Tijuana: corte láser y letreros | HETNA")
    expect(p("Grupo X", "", { ciudad: "Puebla", estado: "Puebla" }).descripcion).toStartWith("Grupo X (Puebla). Conoce")
  })
  test("si no se reconoce lo que hace, no lo inventa", () => {
    expect(queHace("A product of DSI")).toEqual([])
    const m = p("DSI", "Tornillos y sujetadores industriales.", { ciudad: "Durango" })
    expect(m.titulo).toBe("DSI en Durango: servicios y ubicación | HETNA")
    expect(m.descripcion).toStartWith("DSI (Durango): Tornillos y sujetadores industriales. Conoce")
  })
  test("no promete que la solicitud le llega a esa empresa: le llega a la red HETNA", () => {
    for (const m of [p("Taller Prueba", "torno"), p("DSI", "Tornillos"), p("Grupo X")]) expect(m.descripcion).toMatch(/los talleres de la red HETNA\.$/)
  })
  test("reconoce frases comunes sin contar dos veces", () => {
    expect(queHace("Servicio de torno y fresado CNC")).toEqual(["torno y fresado"])
    expect(queHace("Venta de impresoras 3D e impresión 3D")).toEqual(["impresión 3D"])
    expect(queHace("Grabado Laser de vasos")).toEqual(["grabado láser"])
    expect(queHace("tornillería")).toEqual([])
  })
})
