import { afterEach, describe, expect, test } from "bun:test"

import { noContarAqui } from "./no-contar"

const g = globalThis as any
const antes = { document: g.document, navigator: g.navigator }
const poner = (cookie: string, webdriver = false) => {
  Object.defineProperty(g, "document", { value: { cookie }, configurable: true, writable: true })
  Object.defineProperty(g, "navigator", { value: { webdriver }, configurable: true, writable: true })
}
afterEach(() => {
  for (const k of ["document", "navigator"] as const) Object.defineProperty(g, k, { value: antes[k], configurable: true, writable: true })
})

describe("visitas que no se cuentan", () => {
  test("un aparato marcado no cuenta; uno normal sí", () => {
    poner("a=1; hetna_no_contar=1; b=2")
    expect(noContarAqui()).toBe(true)
    poner("a=1; b=2")
    expect(noContarAqui()).toBe(false)
    poner("hetna_no_contar=0")
    expect(noContarAqui()).toBe(false)
    poner("otra_hetna_no_contar=1")
    expect(noContarAqui()).toBe(false)
  })
  test("un navegador manejado por un programa no cuenta", () => {
    poner("", true)
    expect(noContarAqui()).toBe(true)
  })
})
