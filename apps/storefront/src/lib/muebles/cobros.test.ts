import { describe, expect, test } from "bun:test"

import { DOC_INICIO } from "@/components/hetna/generador/programa/docEstudio"
import { muebleCompleto } from "@/lib/generador/componentes"
import { ESCENA_INICIO, armarEscena } from "@/lib/generador/escenaMuebles"
import { herrajeDe } from "@/lib/generador/herrajes"
import { TABLEROS_INICIO } from "@/lib/generador/tableros"
import { cobraCubierta, cobrosGuardados, guardarCobro, metrosDe, metrosLineales, partidasCobros, sumarCobros } from "./cobros"
import { pedidoCotizador, precioCliente, ventaValida } from "./precioCliente"
import { precioCuarto } from "./precioCuarto"
import { diferencia } from "./preciosCuenta"
import { ventaACuenta, ventaDeCuenta } from "./ventaCuenta"

const base = { muebles: 6, metros: 2.2, metrosCubierta: 2.2 }
const poner = (g: unknown, id: "mo" | "cub" | "inst" | "flete", forma: string, tarifa: number) => guardarCobro(g, id, { si: true, forma, tarifa }, forma)
const completo = () => {
  let g: unknown = { margen: 30, iva: true, taller: "Luna" }
  g = poner(g, "mo", "mueble", 600)
  g = poner(g, "cub", "granito", 1100)
  g = poner(g, "inst", "metro", 850)
  return poner(g, "flete", "fijo", 600)
}

describe("cobros de la cotización", () => {
  test("el ejemplo de la maqueta: $19,854 con ganancia sólo en material, mano de obra y cubierta", () => {
    const s = sumarCobros(completo(), base)
    expect([s.manoObra, s.cubierta, s.instalacion, s.flete, s.faltan]).toEqual([3600, 2420, 1870, 600, 0])
    const p = precioCliente(5246, { margen: 30, iva: true, manoObra: s.manoObra }, s)
    expect(p.ganancia).toBe(3379.8)
    expect(p.total).toBe(19854.33)
  })
  test("las partidas que ve el cliente suman lo mismo que la pantalla y no enseñan la ganancia", () => {
    const g = completo(), s = sumarCobros(g, base)
    const p = pedidoCotizador("Mi cocina", 5246, g, "", { ...s, partidas: partidasCobros(s, 30) })!
    expect(p.partidas.map((x) => x.concepto)).toEqual(["Fabricación de Mi cocina, con materiales y herrajes", "Cubierta de granito, 2.2 m", "Instalación", "Flete"])
    expect(Math.abs(p.partidas.reduce((t, x) => t + x.precio, 0) * 1.16 - p.total)).toBeLessThan(0.03)
    expect(p.total).toBe(19854.33)
  })
  test("sin nada guardado sólo va la mano de obra, y avisa que falta su tarifa", () => {
    const s = sumarCobros(null, base)
    expect(s.lineas.filter((l) => l.si).map((l) => l.id)).toEqual(["mo"])
    expect(s.faltan).toBe(1)
    expect(sumarCobros(guardarCobro(null, "mo", { si: false }, "mueble"), base).faltan).toBe(0)
  })
  test("quien ya tenía mano de obra fija la conserva y su precio no cambia", () => {
    const g = { manoObra: 6000, margen: 30, iva: true }, s = sumarCobros(g, base)
    expect(s.lineas[0]).toMatchObject({ forma: "fijo", importe: 6000, falta: false })
    expect(precioCliente(5246, { ...ventaValida(g), manoObra: s.manoObra }, s).total).toBe(precioCliente(5246, ventaValida(g)).total)
  })
  test("cada forma recuerda su tarifa y apagar no la borra", () => {
    let g: unknown = poner(poner(null, "mo", "mueble", 600), "mo", "metro", 900)
    expect(sumarCobros(g, base).manoObra).toBe(1980)
    g = guardarCobro(g, "mo", { forma: "mueble" }, "metro")
    expect(sumarCobros(g, base).manoObra).toBe(3600)
    g = guardarCobro(guardarCobro(g, "mo", { si: false }, "mueble"), "mo", { si: true }, "mueble")
    expect(sumarCobros(g, base).manoObra).toBe(3600)
  })
  test("la mano de obra fija es la misma que usa el editor pieza por pieza", () => {
    expect(guardarCobro({ taller: "X" }, "mo", { forma: "fijo", tarifa: 5000 }, "mueble")).toMatchObject({ taller: "X", manoObra: 5000, manoObraTxt: "5000" })
  })
  test("sin cubierta en el diseño no se cobra, aunque esté prendida", () => {
    const s = sumarCobros(completo(), { muebles: 1, metros: 1.2, metrosCubierta: 0 })
    expect(s.cubierta).toBe(0)
    expect(s.faltan).toBe(0)
  })
  test("lo guardado con claves raras se ignora", () => {
    expect(cobrosGuardados({ cobros: { "mo.si": "1", malo: "x", "mo.mueble": 5, "inst.metro": "9".repeat(30) } })).toEqual({ "mo.si": "1" })
    expect(cobrosGuardados("x")).toEqual({})
  })
  test("viajan a la cuenta y regresan iguales", () => {
    const c = ventaACuenta(completo())
    expect(c["v:c:mo.mueble"]).toBe("600")
    const otro = ventaDeCuenta({ taller: "Otro", cobros: { "mo.mueble": "1" } }, c)
    expect(sumarCobros(otro, base)).toEqual(sumarCobros(completo(), base))
    expect(otro.taller).toBe("Otro")
    expect(Object.keys(diferencia(c, ventaACuenta(otro))).filter((k) => k.startsWith("v:c:"))).toEqual([])
    expect(ventaDeCuenta({ taller: "Otro", cobros: { "mo.mueble": "1" } }, {})).toEqual({ taller: "Otro" })
  })
  test("metros lineales: los altos sobre los bajos no cuentan doble y cada pared suma", () => {
    expect(metrosLineales([{ pared: "A", s0: 0, s1: 600 }, { pared: "A", s0: 600, s1: 2200 }, { pared: "A", s0: 0, s1: 2200 }, { pared: "izq", s0: 100, s1: 900 }])).toBe(3)
    expect(metrosLineales([])).toBe(0)
  })
  test("se sabe si se cobra otra cubierta, tenga o no tarifa", () => {
    expect([cobraCubierta(null), cobraCubierta({ cobros: { "cub.granito": "1100" } })]).toEqual([false, false])
    expect(cobraCubierta(completo())).toBe(true)
    expect(cobraCubierta(guardarCobro(completo(), "cub", { si: false }, "granito"))).toBe(false)
    expect(cobraCubierta(guardarCobro({}, "cub", { si: true }, "granito"))).toBe(true)
  })
  test("cocina de inicio: 2.2 m, y la tabla de madera se puede descontar sin tocar lo demás", () => {
    const D = DOC_INICIO()
    const e = armarEscena(D.items, { ...ESCENA_INICIO, cuarto: D.cuarto })
    const m = muebleCompleto(e.tableros, { ...TABLEROS_INICIO, union: "biblioteca", herraje: herrajeDe("confirmat"), herrajes: [], grosor: 16, varios: true, material: "melamina-blanca", tirador: "jaladera", disenoFrente: "liso" } as Parameters<typeof muebleCompleto>[1])
    expect(metrosLineales(Object.values(e.lugar))).toBe(2.2)
    expect(metrosDe(e.cubiertas.reduce((t, c) => t + c.s1 - c.s0, 0))).toBe(2.2)
    for (const [precios, importe, faltan] of [[{}, 0, 1], [{ "encino|28": "2000" }, 2000, 0]] as const) {
      const con = precioCuarto(m, precios), sin = precioCuarto(m, precios, { sinCubierta: true })
      expect([con.total - sin.total, con.faltan - sin.faltan]).toEqual([importe, faltan])
      expect([sin.hojas, sin.canto, sin.herrajes]).toEqual([con.hojas, con.canto, con.herrajes])
    }
  })
})
