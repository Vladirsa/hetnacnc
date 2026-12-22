import { describe, expect, test } from "bun:test"
import { HERRAMIENTAS_CAM, herramientaDeRuta, irAHerramientaCam } from "./activa-cam"
import { PESTANAS, SECCIONES_DISENAR, SECCIONES_MAQUINAR, entradaActiva, seccionesDe } from "./herramientas-cam"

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
  test("Maquinar junta el 2D, los 3-4-5 ejes, el torno y el simulador", () => {
    const entradas = (ruta: string) => PESTANAS.filter((p) => entradaActiva(p, ruta)).map((p) => p.corto)
    expect(entradas("/mx/cam/disenar")).toEqual(["Diseñar"])
    for (const r of ["/mx/cam/subir", "/us/cam/subir/", "/mx/cam/lab", "/mx/cam/torno", "/mx/cam/simulador"]) expect(entradas(r)).toEqual(["Maquinar"])
    expect(PESTANAS.map((p) => p.corto)).toEqual(["Diseñar", "Muebles", "Maquinar"])
  })
  test("las secciones de Maquinar apuntan a herramientas reales y cubren todas sus ligas", () => {
    for (const s of SECCIONES_MAQUINAR) expect(HERRAMIENTAS_CAM).toContain(s.herramienta)
    expect(SECCIONES_MAQUINAR.map((s) => s.herramienta)).toEqual(["subir", "lab", "torno", "simulador"])
    const maquinar = PESTANAS.find((p) => p.corto === "Maquinar")!
    expect(SECCIONES_MAQUINAR.map((s) => s.href).sort()).toEqual([maquinar.href, ...(maquinar.tambien || [])].sort())
  })
  test("Relieve ya no existe como pantalla (se maquina desde Diseñar); Accesorios va con Diseñar y su liga sigue viva", () => {
    const entradas = (ruta: string) => PESTANAS.filter((p) => entradaActiva(p, ruta)).map((p) => p.corto)
    expect(PESTANAS.some((p) => p.corto === "Relieve")).toBe(false)
    expect(herramientaDeRuta("/mx/cam/relieve")).toBeNull()
    expect(SECCIONES_MAQUINAR.some((s) => s.href === "/cam/relieve")).toBe(false)
    expect(entradas("/mx/cam/muebles")).toEqual(["Muebles"])
    expect(entradas("/mx/cam/accesorios")).toEqual(["Diseñar"])
    expect(herramientaDeRuta("/mx/cam/accesorios")).toBe("accesorios")
    // la tercera es sólo una liga: lleva al Diseño libre 3D de Muebles (la pantalla sigue siendo Muebles)
    expect(SECCIONES_DISENAR.map((s) => s.herramienta)).toEqual(["disenar", "accesorios", "armar3d"])
    expect(SECCIONES_DISENAR[2].href).toBe("/cam/muebles?modo=libre")
    expect(seccionesDe("armar3d")).toBe(SECCIONES_DISENAR)
  })
  test("cada herramienta unida sabe a qué pantalla pertenece", () => {
    expect(seccionesDe("accesorios")).toBe(SECCIONES_DISENAR)
    expect(seccionesDe("disenar")).toBe(SECCIONES_DISENAR)
    expect(seccionesDe("muebles")).toBeNull()
    for (const h of ["subir", "lab", "torno", "simulador"]) expect(seccionesDe(h)).toBe(SECCIONES_MAQUINAR)
    expect(seccionesDe(null)).toBeNull()
  })
})
