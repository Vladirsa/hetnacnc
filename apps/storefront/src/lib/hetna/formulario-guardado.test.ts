import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test"

import { borrarGuardado, campoSeguro, claveDe, filtrarSeguro, guardar, leerGuardado } from "./formulario-guardado"

// sessionStorage de mentiras para correr fuera del navegador (se quita al
// terminar: otras pruebas revisan si existe window)
const mapa = new Map<string, string>()
const g = globalThis as { window?: unknown }

describe("formulario guardado", () => {
  beforeAll(() => {
    g.window = {
      sessionStorage: {
        getItem: (k: string) => mapa.get(k) ?? null,
        setItem: (k: string, v: string) => void mapa.set(k, v),
        removeItem: (k: string) => void mapa.delete(k),
      },
    }
  })
  afterAll(() => {
    delete g.window
  })
  beforeEach(() => mapa.clear())

  test("nunca guarda contraseñas, tarjetas ni el campo trampa", () => {
    expect(campoSeguro("password")).toBe(false)
    expect(campoSeguro("contrasena")).toBe(false)
    expect(campoSeguro("numero_tarjeta")).toBe(false)
    expect(campoSeguro("cvv")).toBe(false)
    expect(campoSeguro("sitio_web")).toBe(false)
    expect(campoSeguro("email")).toBe(true)
    const d = filtrarSeguro({ email: "a@b.mx", password: "x", archivo: new Uint8Array(2), acabados: ["pintura"], cantidad: 3, ok: true })
    expect(d).toEqual({ email: "a@b.mx", acabados: ["pintura"], cantidad: "3", ok: true })
  })

  test("guarda, lee, caduca y se borra", () => {
    const t0 = 1_000_000
    guardar("x", { material: "MDF 18 mm", nombre: "" }, t0)
    expect(leerGuardado("x", t0 + 1000)).toEqual({ material: "MDF 18 mm", nombre: "" })
    // A las 2 horas ya no está
    expect(leerGuardado("x", t0 + 2 * 60 * 60 * 1000 + 1)).toBeNull()
    guardar("y", { material: "Acrílico" }, t0)
    borrarGuardado("y")
    expect(leerGuardado("y", t0)).toBeNull()
  })

  test("un formulario vacío no se guarda", () => {
    guardar("z", { a: "", b: false, c: [] })
    expect(leerGuardado("z")).toBeNull()
  })

  test("la clave cambia con lo que trae la URL", () => {
    expect(claveDe("cotizar", "Maquinado")).toBe(claveDe("cotizar", "Maquinado"))
    expect(claveDe("cotizar", "Maquinado")).not.toBe(claveDe("cotizar", "Corte láser"))
  })
})
