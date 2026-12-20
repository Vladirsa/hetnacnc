import { describe, expect, test } from "bun:test"
import { HERRAMIENTAS_CAM, herramientaDeRuta, irAHerramientaCam } from "./activa-cam"
import { PESTANAS, SECCIONES_MAQUINAR, SECCIONES_RELIEVE_ACCESORIOS, entradaActiva, seccionesDe } from "./herramientas-cam"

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
  test("Maquinar junta el 2D, los 3-4-5 ejes, el torno y el simulador; Diseñar va solo", () => {
    const entradas = (ruta: string) => PESTANAS.filter((p) => entradaActiva(p, ruta)).map((p) => p.corto)
    expect(entradas("/mx/cam/disenar")).toEqual(["Diseñar"])
    for (const r of ["/mx/cam/subir", "/us/cam/subir/", "/mx/cam/lab", "/mx/cam/torno", "/mx/cam/simulador"]) expect(entradas(r)).toEqual(["Maquinar"])
    expect(PESTANAS.map((p) => p.corto)).toEqual(["Diseñar", "Muebles", "Relieve", "Maquinar"])
  })
  test("las secciones de Maquinar apuntan a herramientas reales y cubren todas sus ligas", () => {
    for (const s of SECCIONES_MAQUINAR) expect(HERRAMIENTAS_CAM).toContain(s.herramienta)
    expect(SECCIONES_MAQUINAR.map((s) => s.herramienta)).toEqual(["subir", "lab", "torno", "simulador"])
    const maquinar = PESTANAS.find((p) => p.corto === "Maquinar")!
    expect(SECCIONES_MAQUINAR.map((s) => s.href).sort()).toEqual([maquinar.href, ...(maquinar.tambien || [])].sort())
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
    for (const h of ["subir", "lab", "torno", "simulador"]) expect(seccionesDe(h)).toBe(SECCIONES_MAQUINAR)
    expect(seccionesDe("disenar")).toBeNull()
    expect(seccionesDe("muebles")).toBeNull()
    expect(seccionesDe(null)).toBeNull()
  })
})
