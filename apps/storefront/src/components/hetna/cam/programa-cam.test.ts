import { describe, expect, test } from "bun:test"
import { HERRAMIENTAS_CAM, herramientaDeRuta, irAHerramientaCam } from "./activa-cam"
import { PESTANAS, SECCIONES_DISENAR_FABRICAR, SECCIONES_RELIEVE_ACCESORIOS, entradaActiva, seccionesDe } from "./herramientas-cam"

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
  test("Diseñar y 2D son una sola entrada del menú; las demás no se enciman", () => {
    const entradas = (ruta: string) => PESTANAS.filter((p) => entradaActiva(p, ruta)).map((p) => p.corto)
    expect(entradas("/mx/cam/disenar")).toEqual(["Diseñar"])
    expect(entradas("/mx/cam/subir")).toEqual(["Diseñar"])
    expect(entradas("/us/cam/subir/")).toEqual(["Diseñar"])
    expect(entradas("/mx/cam/lab")).toEqual(["3D"])
    expect(entradas("/mx/cam/simulador")).toEqual(["Simulador"])
    // el 2D ya no tiene botón propio en el menú
    expect(PESTANAS.some((p) => p.href === "/cam/subir")).toBe(false)
  })
  test("las secciones de Diseñar y 2D apuntan a herramientas reales", () => {
    for (const s of SECCIONES_DISENAR_FABRICAR) expect(HERRAMIENTAS_CAM).toContain(s.herramienta)
    expect(SECCIONES_DISENAR_FABRICAR.map((s) => s.herramienta)).toEqual(["disenar", "subir"])
  })
  test("Relieve y Accesorios son una sola entrada del menú; /cam/accesorios sigue viva", () => {
    const entradas = (ruta: string) => PESTANAS.filter((p) => entradaActiva(p, ruta)).map((p) => p.corto)
    expect(entradas("/mx/cam/relieve")).toEqual(["Relieve"])
    expect(entradas("/mx/cam/accesorios")).toEqual(["Relieve"])
    expect(PESTANAS.some((p) => p.href === "/cam/accesorios")).toBe(false)
    expect(herramientaDeRuta("/mx/cam/accesorios")).toBe("accesorios")
    for (const s of SECCIONES_RELIEVE_ACCESORIOS) expect(HERRAMIENTAS_CAM).toContain(s.herramienta)
    expect(SECCIONES_RELIEVE_ACCESORIOS.map((s) => s.herramienta)).toEqual(["relieve", "accesorios"])
  })
  test("cada herramienta unida sabe a qué pantalla pertenece", () => {
    expect(seccionesDe("accesorios")).toBe(SECCIONES_RELIEVE_ACCESORIOS)
    expect(seccionesDe("subir")).toBe(SECCIONES_DISENAR_FABRICAR)
    expect(seccionesDe("lab")).toBeNull()
    expect(seccionesDe(null)).toBeNull()
  })
})
