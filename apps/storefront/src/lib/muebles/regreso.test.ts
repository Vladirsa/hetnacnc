import { describe, expect, test } from "bun:test"

import { VIGENCIA_REGRESO_MS, ligaCuenta, pasoPedido, regresoVigente, rutaAqui, vieneDeRegreso } from "./regreso"

describe("volver al diseño después de entrar o de pagar", () => {
  test("en Muebles la ruta lleva el modo y el paso en que se está, no los de la liga con la que se llegó", () => {
    const en = (search: string) => ({ pathname: "/mx/cam/muebles", search })
    expect(rutaAqui(en(""), { modo: "cuarto", pasos: { cuarto: 2, guiado: 4 } })).toBe("/mx/cam/muebles?modo=cuarto&paso=2&regreso=1")
    expect(rutaAqui(en("?modo=cuarto&paso=2&regreso=1"), { modo: "libre", pasos: { cuarto: 2 } })).toBe("/mx/cam/muebles?modo=libre&regreso=1")
    // ?mueble= volvería a abrir el mueble de fábrica encima del guardado
    expect(rutaAqui(en("?modo=guiado&mueble=ropero"), { modo: "guiado", pasos: { guiado: 4 } })).toBe("/mx/cam/muebles?modo=guiado&paso=4&regreso=1")
  })

  test("en otras herramientas la ruta queda como está", () => {
    expect(rutaAqui({ pathname: "/mx/cam/accesorios", search: "?tipo=moldura" }, { modo: "cuarto", pasos: { cuarto: 2 } })).toBe("/mx/cam/accesorios?tipo=moldura")
    expect(rutaAqui({ pathname: "/us/cam/muebles", search: "" }, { modo: "", pasos: {} })).toBe("/us/cam/muebles")
  })

  test("el paso sólo se obedece de regreso y en su modo", () => {
    expect(pasoPedido("cuarto", "?modo=cuarto&paso=2&regreso=1")).toBe(2)
    expect(pasoPedido("cuarto", "?modo=guiado&paso=2&regreso=1")).toBeNull()
    expect(pasoPedido("cuarto", "?modo=cuarto&paso=2")).toBeNull()
    expect(pasoPedido("guiado", "?modo=guiado&paso=9&regreso=1")).toBeNull()
    expect(vieneDeRegreso("?regreso=1")).toBe(true)
    expect(vieneDeRegreso("?modo=libre")).toBe(false)
  })

  test("la liga para entrar o crear cuenta regresa a la herramienta", () => {
    expect(ligaCuenta("mx", "login", "/mx/cam/muebles?modo=cuarto&paso=2")).toBe("/mx/login?volver=%2Fmx%2Fcam%2Fmuebles%3Fmodo%3Dcuarto%26paso%3D2")
    expect(ligaCuenta("us", "register", "/us/cam/muebles?modo=guiado")).toBe("/us/register?volver=%2Fus%2Fcam%2Fmuebles%3Fmodo%3Dguiado")
    expect(ligaCuenta("mx", "login")).toBe("/mx/login")
  })

  test("nunca arma una liga que saque del sitio", () => {
    for (const mala of ["https://otro.com/x", "//otro.com", "/\\otro.com", "javascript:alert(1)", "otro.com"]) {
      expect(ligaCuenta("mx", "login", mala)).toBe("/mx/login")
      expect(regresoVigente(JSON.stringify({ ruta: mala, t: 1000 }), 2000)).toBeNull()
    }
  })

  test("el regreso guardado vale mientras es reciente", () => {
    const ruta = "/mx/cam/muebles?modo=cuarto&paso=2"
    const t = 1_800_000_000_000
    expect(regresoVigente(JSON.stringify({ ruta, t }), t + 10 * 60 * 1000)).toEqual({ ruta, t })
    expect(regresoVigente(JSON.stringify({ ruta, t }), t + VIGENCIA_REGRESO_MS + 1)).toBeNull()
    // un reloj mal puesto (guardado «en el futuro») no deja un regreso eterno
    expect(regresoVigente(JSON.stringify({ ruta, t }), t - 2 * 60 * 1000)).toBeNull()
  })

  test("lo que no se entiende se ignora", () => {
    expect(regresoVigente(null, 1)).toBeNull()
    expect(regresoVigente("", 1)).toBeNull()
    expect(regresoVigente("{no es json", 1)).toBeNull()
    expect(regresoVigente(JSON.stringify({ ruta: 5, t: "x" }), 1)).toBeNull()
    expect(regresoVigente(JSON.stringify({ ruta: "/mx/cam/muebles" }), 1)).toBeNull()
  })
})
