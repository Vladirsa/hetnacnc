import { describe, expect, test } from "bun:test"
import { HERRAMIENTAS_CAM, herramientaDeRuta, irAHerramientaCam } from "./activa-cam"
import { PESTANAS, SECCIONES_MAQUINAR, SECCIONES_MUEBLES, entradaActiva, seccionesDe } from "./herramientas-cam"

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
  test("Maquinar junta el 2D, el relieve, los 3-4-5 ejes, el torno y el simulador; Diseñar va solo", () => {
    const entradas = (ruta: string) => PESTANAS.filter((p) => entradaActiva(p, ruta)).map((p) => p.corto)
    expect(entradas("/mx/cam/disenar")).toEqual(["Diseñar"])
    for (const r of ["/mx/cam/subir", "/us/cam/subir/", "/mx/cam/relieve", "/mx/cam/lab", "/mx/cam/torno", "/mx/cam/simulador"]) expect(entradas(r)).toEqual(["Maquinar"])
    expect(PESTANAS.map((p) => p.corto)).toEqual(["Diseñar", "Muebles", "Maquinar"])
  })
  test("las secciones de Maquinar apuntan a herramientas reales y cubren todas sus ligas", () => {
    for (const s of SECCIONES_MAQUINAR) expect(HERRAMIENTAS_CAM).toContain(s.herramienta)
    expect(SECCIONES_MAQUINAR.map((s) => s.herramienta)).toEqual(["subir", "relieve", "lab", "torno", "simulador"])
    const maquinar = PESTANAS.find((p) => p.corto === "Maquinar")!
    expect(SECCIONES_MAQUINAR.map((s) => s.href).sort()).toEqual([maquinar.href, ...(maquinar.tambien || [])].sort())
  })
  test("Relieve ya no es pestaña: es una sección de Maquinar; Accesorios va con Muebles y su liga sigue viva", () => {
    const entradas = (ruta: string) => PESTANAS.filter((p) => entradaActiva(p, ruta)).map((p) => p.corto)
    expect(PESTANAS.some((p) => p.corto === "Relieve")).toBe(false)
    expect(herramientaDeRuta("/mx/cam/relieve")).toBe("relieve")
    expect(entradas("/mx/cam/muebles")).toEqual(["Muebles"])
    expect(entradas("/mx/cam/accesorios")).toEqual(["Muebles"])
    expect(herramientaDeRuta("/mx/cam/accesorios")).toBe("accesorios")
    expect(SECCIONES_MUEBLES.map((s) => s.herramienta)).toEqual(["muebles", "accesorios"])
  })
  test("cada herramienta unida sabe a qué pantalla pertenece", () => {
    expect(seccionesDe("accesorios")).toBe(SECCIONES_MUEBLES)
    expect(seccionesDe("muebles")).toBe(SECCIONES_MUEBLES)
    expect(seccionesDe("relieve")).toBe(SECCIONES_MAQUINAR)
    for (const h of ["subir", "relieve", "lab", "torno", "simulador"]) expect(seccionesDe(h)).toBe(SECCIONES_MAQUINAR)
    expect(seccionesDe("disenar")).toBeNull()
    expect(seccionesDe(null)).toBeNull()
  })
})
