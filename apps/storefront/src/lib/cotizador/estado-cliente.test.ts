import { expect, test } from "bun:test"

import { estadoEnTexto, normalizarEstado } from "../../../../../packages/api/src/lib/estado-mx"
import { ESTADOS } from "./asistente"
import { ESTADOS_EUA, estadoDesdeUs } from "./estado-cliente"

test("estados de Estados Unidos: nombre o abreviatura, con el país para el taller", () => {
  expect(estadoDesdeUs("Texas")).toBe("Texas, EE. UU.")
  expect(estadoDesdeUs(" tx ")).toBe("Texas, EE. UU.")
  expect(estadoDesdeUs("new  york")).toBe("New York, EE. UU.")
  expect(estadoDesdeUs("Washington DC")).toBe("Washington, D.C., EE. UU.")
})

test("quien está en México y usa la página en inglés queda en su estado", () => {
  expect(estadoDesdeUs("nuevo leon")).toBe("Nuevo León")
  for (const e of ESTADOS) expect(estadoDesdeUs(e)).toBe(e)
})

test("lo que no se reconoce va como lo escribió; vacío sigue vacío", () => {
  expect(estadoDesdeUs("Ontario, Canada")).toBe("Ontario, Canada")
  expect(estadoDesdeUs("  ")).toBe("")
})

test("el servidor no confunde un estado de Estados Unidos con uno de México", () => {
  expect(ESTADOS_EUA.length).toBe(52)
  for (const e of ESTADOS_EUA) {
    const v = estadoDesdeUs(e)
    expect([v, normalizarEstado(v), estadoEnTexto(v)]).toEqual([v, null, null])
  }
})
