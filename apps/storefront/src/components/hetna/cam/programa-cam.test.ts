import { describe, expect, test } from "bun:test"
import { HERRAMIENTAS_CAM, herramientaDeRuta, irAHerramientaCam } from "./activa-cam"

describe("programa único del CAM", () => {
  test("cada liga de siempre abre su herramienta", () => {
    for (const h of HERRAMIENTAS_CAM) {
      expect(herramientaDeRuta(`/mx/cam/${h}`)).toBe(h)
      expect(herramientaDeRuta(`/us/cam/${h}/`)).toBe(h)
    }
  })
  test("rutas que no son herramienta no se confunden", () => {
    expect(herramientaDeRuta("/mx/cam")).toBeNull()
    expect(herramientaDeRuta("/mx/cam/simulador/constancia")).toBeNull()
    expect(herramientaDeRuta("/mx/cam/otra")).toBeNull()
  })
  test("sin programa abierto no pide cambiar de herramienta (se navega normal)", () => {
    expect(irAHerramientaCam("subir")).toBe(false)
  })
})
