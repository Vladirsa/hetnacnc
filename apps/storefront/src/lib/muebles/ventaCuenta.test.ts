import { describe, expect, test } from "bun:test"
import { diferencia } from "./preciosCuenta"
import { juntarConVenta, separar, ventaACuenta, ventaDeCuenta } from "./ventaCuenta"

const presu = { taller: "Maderas Luna", telefono: "246", manoObra: 2000, manoObraTxt: "2,000", margen: 40, margenTxt: "40", iva: false, enPdf: true }
const enCuenta = { "v:manoObra": "2000", "v:margen": "40", "v:iva": "0", "v:enPdf": "1" }

describe("mano de obra y ganancia en la cuenta", () => {
  test("viaja lo del precio al cliente y no los datos del taller", () => {
    expect(ventaACuenta(presu)).toEqual(enCuenta)
    expect(ventaACuenta(null)).toEqual({})
    expect(ventaACuenta({ taller: "X" })).toEqual({})
  })
  test("ida y vuelta da lo mismo y conserva taller y teléfono", () => {
    const otro = ventaDeCuenta({ taller: "Otro", telefono: "1", manoObra: 5 }, enCuenta)
    expect(otro).toEqual({ taller: "Otro", telefono: "1", manoObra: 2000, manoObraTxt: "2000", margen: 40, margenTxt: "40", iva: false, enPdf: true })
    expect(ventaACuenta(otro)).toEqual(enCuenta)
  })
  test("mano de obra 0 y ganancia 0 % también viajan", () => {
    const c = ventaACuenta({ manoObra: 0, margen: 0, iva: true })
    expect(c).toEqual({ "v:manoObra": "0", "v:margen": "0", "v:iva": "1" })
    expect(ventaACuenta(ventaDeCuenta({}, c))).toEqual(c)
  })
  test("números largos caben en lo que acepta el servidor (20 letras) y no se quedan cambiando", () => {
    const c = ventaACuenta({ manoObra: 1234.56789012345678, margen: 33.333333333333336 })
    for (const v of Object.values(c)) expect(v.length).toBeLessThanOrEqual(20)
    expect(diferencia(c, ventaACuenta(ventaDeCuenta({ manoObra: 1 }, { ...c, "v:iva": "1" })))).toEqual({ "v:iva": "1" })
  })
  test("no se mezcla con los precios del material", () => {
    expect(separar({ canto: "5", ...enCuenta })).toEqual({ precios: { canto: "5" }, venta: enCuenta })
  })
  test("primera vez en un segundo equipo: vale la de la cuenta, y un precio sin subir no se pierde", () => {
    const r = juntarConVenta({ nota: { cuenta: "a", base: { canto: "5" } }, cuenta: "a", aqui: { canto: "6", "v:manoObra": "1" }, alla: { canto: "5", ...enCuenta } })
    expect(r).toEqual({ canto: "6", ...enCuenta })
  })
  test("la cuenta no la tenía: se queda la de este equipo", () => {
    expect(juntarConVenta({ nota: { cuenta: "a", base: {} }, cuenta: "a", aqui: enCuenta, alla: { canto: "5" } })).toEqual({ canto: "5", ...enCuenta })
  })
  test("ya sincronizado: lo cambiado aquí sin subir manda", () => {
    const r = juntarConVenta({ nota: { cuenta: "a", base: enCuenta }, cuenta: "a", aqui: { ...enCuenta, "v:margen": "50" }, alla: { ...enCuenta, "v:manoObra": "3000" } })
    expect(r).toEqual({ ...enCuenta, "v:margen": "50", "v:manoObra": "3000" })
  })
  test("entra otra cuenta: no hereda la ganancia de la anterior", () => {
    const r = juntarConVenta({ nota: { cuenta: "a", base: enCuenta }, cuenta: "b", aqui: enCuenta, alla: {} })
    expect(r).toEqual({})
    expect(ventaDeCuenta(presu, r)).toEqual({ taller: "Maderas Luna", telefono: "246" })
  })
})
