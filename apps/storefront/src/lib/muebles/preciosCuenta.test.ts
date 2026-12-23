import { describe, expect, it } from "bun:test"

import { aplicar, diferencia, juntarPrecios, notaPreciosValida, preciosValidos } from "./preciosCuenta"

const nadie = { cuenta: null, base: {} }

describe("precios en la cuenta", () => {
  it("la diferencia aplicada sobre lo de antes da lo de ahora", () => {
    const antes = { a: "1", b: "2", c: "" }, ahora = { a: "1", b: "3", d: "4" }
    const c = diferencia(antes, ahora)
    expect(c).toEqual({ b: "3", c: null, d: "4" })
    expect(aplicar(antes, c)).toEqual(ahora)
    expect(diferencia(ahora, ahora)).toEqual({})
  })
  it("primera vez con cuenta: sube lo que falta y respeta lo que la cuenta ya tenía", () => {
    expect(juntarPrecios({ nota: nadie, cuenta: "x", aqui: { canto: "7", "mdf|18": "500" }, alla: { canto: "9" } })).toEqual({ canto: "9", "mdf|18": "500" })
  })
  it("celular nuevo sin precios: recibe los de la cuenta", () => {
    expect(juntarPrecios({ nota: nadie, cuenta: "x", aqui: {}, alla: { canto: "9" } })).toEqual({ canto: "9" })
  })
  it("lo cambiado sin internet no se pierde, ni lo que cambió el otro equipo", () => {
    const nota = { cuenta: "x", base: { canto: "8", "mdf|18": "500", viejo: "1" } }
    const aqui = { canto: "10", "mdf|18": "500" } // aquí: subió el canto y quitó «viejo»
    const alla = { canto: "8", "mdf|18": "550", viejo: "1", nuevo: "3" } // allá: subió el MDF y puso «nuevo»
    expect(juntarPrecios({ nota, cuenta: "x", aqui, alla })).toEqual({ canto: "10", "mdf|18": "550", nuevo: "3" })
  })
  it("lo que quitaron en otro equipo no revive", () => {
    expect(juntarPrecios({ nota: { cuenta: "x", base: { canto: "8" } }, cuenta: "x", aqui: { canto: "8" }, alla: {} })).toEqual({})
  })
  it("no hereda los precios de otra cuenta que usó este navegador", () => {
    expect(juntarPrecios({ nota: { cuenta: "otro", base: {} }, cuenta: "x", aqui: { canto: "8" }, alla: { a: "1" } })).toEqual({ a: "1" })
  })
  it("limpia lo guardado a medias o de otra forma", () => {
    expect(preciosValidos({ canto: 8, a: null, b: "9".repeat(21), ["k".repeat(121)]: "1", ok: "12.5" })).toEqual({ canto: "8", ok: "12.5" })
    expect(preciosValidos([1])).toEqual({})
    expect(preciosValidos(JSON.parse('{"__proto__":"1","a":"2"}'))).toEqual({ a: "2" })
    expect(notaPreciosValida("x")).toEqual({ cuenta: null, base: {} })
  })
})
