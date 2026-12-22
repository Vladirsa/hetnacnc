import { describe, expect, test } from "bun:test"
import { LLAVE_PANTALLA, PANTALLA_DE_FABRICA, guardarPantalla, leerPantalla, pantallaValida } from "./pantalla"

const almacen = () => {
  const m = new Map<string, string>()
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), m }
}

describe("pantalla de Diseñar", () => {
  test("lo que se guarda es lo que se lee", () => {
    const a = almacen()
    const p = { ...PANTALLA_DE_FABRICA, verModo: "ambos" as const, cuadricula: false, paso: "2.5", imanes: ["fin" as const, "tangente" as const], orto: true, panelOculto: true }
    guardarPantalla(a, p)
    expect(leerPantalla(a)).toEqual(p)
  })
  test("sin nada guardado no inventa: regresa null", () => {
    expect(leerPantalla(almacen())).toBeNull()
    expect(leerPantalla(null)).toBeNull()
  })
  test("un dato dañado o viejo se cambia por el de fábrica, campo por campo", () => {
    const p = pantallaValida({ verModo: "4d", cuadricula: "sí", paso: "-3", imanes: ["fin", "inventado"], orto: true })
    expect(p.verModo).toBe("2d")
    expect(p.cuadricula).toBe(true)
    expect(p.paso).toBe("10")
    expect(p.imanes).toEqual(["fin"])
    expect(p.orto).toBe(true)
    expect(pantallaValida("basura")).toEqual(PANTALLA_DE_FABRICA)
  })
  test("texto que no es JSON no truena", () => {
    const a = almacen()
    a.m.set(LLAVE_PANTALLA, "{roto")
    expect(leerPantalla(a)).toBeNull()
  })
  test("se pueden apagar todos los imanes y se respeta", () => {
    expect(pantallaValida({ imanes: [] }).imanes).toEqual([])
  })
})
