import { describe, expect, test } from "bun:test"
import { debeRecargar, esAccionVieja, mensajeAmable, VENTANA_RECARGA_MS } from "./accion-vieja"

describe("esAccionVieja", () => {
  test("detecta el mensaje de Next", () => {
    expect(esAccionVieja(new Error('Server Action "406e81c9bc" was not found on the server. Read more: https://nextjs.org/docs/messages/failed-to-find-server-action'))).toBe(true)
  })
  test("detecta por nombre", () => {
    const e = new Error("x"); e.name = "UnrecognizedActionError"
    expect(esAccionVieja(e)).toBe(true)
  })
  test("cadena suelta", () => expect(esAccionVieja("failed-to-find-server-action")).toBe(true))
  test("otros errores no", () => {
    expect(esAccionVieja(new Error("Sin existencias"))).toBe(false)
    expect(esAccionVieja(null)).toBe(false)
    expect(esAccionVieja(undefined)).toBe(false)
  })
})

describe("debeRecargar", () => {
  test("primera vez sí", () => expect(debeRecargar(null, 1000)).toBe(true))
  test("dentro de la ventana no", () => expect(debeRecargar(1000, 1000 + VENTANA_RECARGA_MS - 1)).toBe(false))
  test("después de la ventana sí", () => expect(debeRecargar(1000, 1000 + VENTANA_RECARGA_MS + 1)).toBe(true))
  test("valor corrupto sí", () => expect(debeRecargar(NaN, 5)).toBe(true))
})

describe("mensajeAmable", () => {
  test("acción vieja", () => expect(mensajeAmable(new Error('Server Action "a" was not found on the server'))).toBe("Actualizamos el sitio. Recargando…"))
  test("técnico en inglés se oculta", () => expect(mensajeAmable(new Error("Internal Server Error: status 500"), "No se pudo agregar")).toBe("No se pudo agregar"))
  test("mensaje en español se respeta", () => expect(mensajeAmable(new Error("Ya no hay piezas disponibles."))).toBe("Ya no hay piezas disponibles."))
  test("inventario en inglés", () => expect(mensajeAmable(new Error("Variant var_1 does not have the required inventory"))).toBe("Ya no hay piezas suficientes de esta oferta."))
  test("inglés genérico", () => expect(mensajeAmable(new Error("Error retrieving or creating cart"), "Y")).toBe("Y"))
  test("vacío", () => expect(mensajeAmable(undefined, "X")).toBe("X"))
})
