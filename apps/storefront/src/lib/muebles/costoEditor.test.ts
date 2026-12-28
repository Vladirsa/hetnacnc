import { describe, expect, test } from "bun:test"

import { type MuebleCompleto, muebleCompleto } from "@/lib/generador/componentes"
import { CUARTO_INICIO, ESCENA_INICIO, PLANTILLAS, type Plantilla, armarEscena, plantilla, sinCaja } from "@/lib/generador/escenaMuebles"
import { herrajeDe } from "@/lib/generador/herrajes"
import { cuentaDeHojas } from "@/lib/generador/hojasFabricar"
import { type DatosPresupuesto, partidasPresupuesto } from "@/lib/generador/planosTaller"
import { PRESUPUESTO_INICIO } from "@/lib/generador/presupuestoMueble"
import { TABLEROS_INICIO } from "@/lib/generador/tableros"

import { cobraCubierta, metrosDeCubierta, partidasCobros, sumarCobros } from "./cobros"
import { costoEditor, partidasDeCosto } from "./costoEditor"
import { pedidoCotizador, ventaValida } from "./precioCliente"
import { opcionesCuarto, precioCuarto } from "./precioCuarto"

/** El cuarto de una plantilla, armado igual que en la pantalla (ProgramaMuebles.tsx), y su tamaño para cobrar. */
const cuarto = (cual: Plantilla, alto?: number) => {
  const pl = plantilla(cual)
  const items = alto ? pl.items.map((x) => ({ ...x, alto })) : pl.items
  const e = armarEscena(items, { ...ESCENA_INICIO, cuarto: { ...CUARTO_INICIO, ...pl.cuarto, ...(alto ? { alto: alto + 100 } : {}) } })
  const m = muebleCompleto(e.tableros, { ...TABLEROS_INICIO, union: "biblioteca", herraje: herrajeDe("confirmat"), herrajes: [], grosor: 16, varios: true, material: "melamina-blanca", tirador: "jaladera", disenoFrente: "liso" } as Parameters<typeof muebleCompleto>[1])
  return { m, base: { muebles: items.filter((x) => !sinCaja(x.modelo)).length, metros: 3.4, metrosCubierta: metrosDeCubierta(e.cubiertas) } }
}
/** Las hojas como las acomoda el editor: un grupo por tablero (material|grosor). */
const acomodoDe = (m: MuebleCompleto) => (m.errores.length ? null : { grupos: cuentaDeHojas(m.piezas, opcionesCuarto({})).tableros.map((t) => ({ k: `${t.material}|${t.grosor}`, r: { hojas: Array(t.hojas).fill(0), noCaben: t.noCaben } })) })

/** Todo con precio del taller, también lo que ya trae uno de referencia. */
const conPrecios = (m: MuebleCompleto) => ({ "encino|28": "2500", ...Object.fromEntries(precioCuarto(m, {}).renglones.filter((r) => r.origen === "falta" || r.unidad !== "hoja").map((r) => [r.k, r.unidad === "hoja" ? "2500" : "12.35"])) })
const GUARDADO = {
  ...PRESUPUESTO_INICIO,
  margen: 35,
  iva: true,
  cobros: { "mo.si": "1", "mo.como": "mueble", "mo.mueble": "600.55", "cub.si": "1", "cub.como": "granito", "cub.granito": "2350.5", "inst.si": "1", "inst.como": "metro", "inst.metro": "850", "flete.si": "1", "flete.fijo": "500" },
}
const con = (cobros: Record<string, string>, mas = {}) => ({ ...GUARDADO, ...mas, cobros: { ...GUARDADO.cobros, ...cobros } })
const centavos = (n: number) => Math.round(n * 100) / 100
const cual = PLANTILLAS.map(([id]) => id)

/** Las partidas que manda cada paso, con lo mismo guardado (useEditorMueble.tsx y PrecioCliente.tsx). */
function cotizar(c: ReturnType<typeof cuarto>, guardado: typeof GUARDADO, precios: Record<string, string>) {
  const cobros = sumarCobros(guardado, c.base), sinCubierta = cobraCubierta(guardado) && c.base.metrosCubierta > 0
  const uno = precioCuarto(c.m, precios, { sinCubierta })
  const dos = costoEditor(c.m, precios, { acomodo: acomodoDe(c.m), sinCubierta })
  const margen = ventaValida(guardado).margen
  const datos: DatosPresupuesto = { ...PRESUPUESTO_INICIO, ...guardado, manoObra: cobros.manoObra, cliente: "", nota: "", material: dos.total, partidas: partidasDeCosto(dos) }
  return {
    uno, dos,
    paso1: pedidoCotizador("Cocina", uno.total, guardado, "", { ...cobros, partidas: partidasCobros(cobros, margen) })?.partidas,
    paso2: [...partidasPresupuesto("Cocina", datos), ...partidasCobros(cobros, margen)],
  }
}

describe("el paso 2 de Cuarto completo cobra igual que «Diseñar»", () => {
  test("mismo costo y mismas partidas en las 8 plantillas, con y sin otra cubierta", () => {
    expect(cual).toHaveLength(8)
    let conCubierta = 0
    for (const id of cual) {
      const c = cuarto(id), precios = conPrecios(c.m)
      for (const g of [GUARDADO, con({ "cub.si": "0" }), con({ "mo.si": "0", "cub.si": "0", "inst.si": "0", "flete.si": "0" })]) {
        const { uno, dos, paso1, paso2 } = cotizar(c, g, precios)
        expect(centavos(dos.total)).toBe(centavos(uno.total))
        expect(dos.faltan).toBe(uno.faltan > 0)
        expect(paso2).toEqual(paso1!)
      }
      if (c.base.metrosCubierta > 0) conCubierta++
    }
    expect(conCubierta).toBe(6) // las otras dos son closets
  })

  test("sin precios del taller, los dos pasos usan los mismos de referencia y lo dicen", () => {
    for (const id of cual) {
      const { uno, dos, paso1, paso2 } = cotizar(cuarto(id), GUARDADO, {})
      expect([id, centavos(dos.total), dos.faltan]).toEqual([id, centavos(uno.total), false])
      expect(paso2).toEqual(paso1!)
      expect(dos.cantos.length + dos.otras.length).toBeGreaterThan(0)
      expect(dos.cantos.every((c) => c.inicio === String(c.precio))).toBe(true)
      expect(dos.otras.every((o) => o.inicio === String(o.unit))).toBe(true)
      expect([...dos.filas.filter((f) => !f.sinSumar), ...dos.cantos, ...dos.otras].filter((x) => x.inicio).length).toBe(uno.renglones.filter((r) => r.origen === "inicio").length)
    }
  })

  test("la madera de la cubierta sigue en la lista, pero ni suma ni le falta precio", () => {
    const c = cuarto("recta"), sinMadera = conPrecios(c.m)
    delete (sinMadera as Record<string, string>)["encino|28"]
    const { dos, paso1, paso2 } = cotizar(c, GUARDADO, sinMadera)
    const madera = dos.filas.filter((f) => f.k.startsWith("encino|28"))
    expect(madera).toHaveLength(1)
    expect(madera[0]).toMatchObject({ sinSumar: true, total: 0, hojas: 1 })
    expect(dos.faltan).toBe(false)
    expect(paso2).toEqual(paso1!)
    // sin cobrar otra, la madera sí se compra: falta su precio
    expect(cotizar(c, con({ "cub.si": "0" }), sinMadera).dos.faltan).toBe(true)
  })

  test("con «Desglosar materiales» tampoco sale la madera, y el total es el mismo", () => {
    const c = cuarto("L"), precios = conPrecios(c.m)
    const suma = (ps: { precio: number; cantidad: number }[]) => centavos(ps.reduce((t, p) => t + p.precio * p.cantidad, 0))
    const { dos, paso1, paso2 } = cotizar(c, con({}, { desglose: true }), precios)
    expect(partidasDeCosto(dos).some((p) => /encino/i.test(p.concepto))).toBe(false)
    expect(paso2.some((p) => /encino/i.test(p.concepto))).toBe(false)
    expect(paso2.length).toBeGreaterThan(paso1!.length)
    expect(suma(paso2)).toBe(suma(paso1!))
    expect(partidasDeCosto(cotizar(c, con({ "cub.si": "0" }), precios).dos).some((p) => /encino/i.test(p.concepto))).toBe(true)
  })

  test("si de esa madera también salen otras piezas, se compra", () => {
    const c = cuarto("recta"), precios = conPrecios(c.m)
    const m = { ...c.m, piezas: c.m.piezas.map((p, i) => (i === 0 ? { ...p, material: "encino", grosor: 28 } : p)) }
    const d = costoEditor(m, precios, { acomodo: acomodoDe(m), sinCubierta: true })
    expect(d.filas.some((f) => f.sinSumar)).toBe(false)
    expect(centavos(d.total)).toBe(centavos(precioCuarto(m, precios, { sinCubierta: true }).total))
  })
})

describe("el editor solo (Diseño libre, Editar pieza por pieza, Desde una foto)", () => {
  test("sin cubierta aparte todo suma, como antes", () => {
    const { m } = cuarto("bano"), precios = conPrecios(m)
    const d = costoEditor(m, precios, { acomodo: acomodoDe(m) })
    expect(d.filas.every((f) => !f.sinSumar)).toBe(true)
    expect(centavos(d.total)).toBe(centavos([...d.filas, ...d.cantos, ...d.herr, ...d.otras].reduce((t, r) => t + r.total, 0)))
    expect(centavos(d.total)).toBe(centavos(precioCuarto(m, precios).total))
  })

  test("dos veces el mismo mueble lleva el doble de herrajes", () => {
    const { m } = cuarto("bano"), precios = conPrecios(m)
    const uno = costoEditor(m, precios, { acomodo: acomodoDe(m) }), dos = costoEditor(m, precios, { acomodo: acomodoDe(m), veces: 2 })
    expect(dos.otras.map((o) => o.cantidad)).toEqual(uno.otras.map((o) => o.cantidad * 2))
  })

  test("con errores no hay acomodo: las hojas se estiman por superficie, en hoja de 1.22 × 2.44 al 80 %", () => {
    const { m } = cuarto("closet", 2600)
    expect(m.errores.length).toBeGreaterThan(0)
    const d = costoEditor(m, conPrecios(m), { acomodo: null })
    const blanca = d.filas.find((f) => f.k.startsWith("melamina-blanca|16"))!
    const area = m.piezas.filter((p) => p.material === "melamina-blanca" && p.grosor === 16).reduce((t, p) => t + Math.abs(p.contorno.reduce((s, [x, y], i) => { const [a, b] = p.contorno[(i + 1) % p.contorno.length]; return s + (x * b - a * y) / 2 }, 0)) / 1e6, 0)
    expect(blanca.hojas).toBe(Math.ceil(area / (1.22 * 2.44) / 0.8))
    expect(d.filas.every((f) => !f.exacto)).toBe(true)
  })

  test("las piezas que no caben en su hoja se dicen, menos las de la madera que no se compra", () => {
    const { m } = cuarto("recta")
    const grupos = [{ k: "melamina-blanca|16", r: { hojas: [0], noCaben: ["Costado"] } }, { k: "encino|28", r: { hojas: [0], noCaben: ["Cubierta"] } }]
    expect(costoEditor(m, {}, { acomodo: { grupos } }).noCaben).toEqual(["Costado", "Cubierta"])
    expect(costoEditor(m, {}, { acomodo: { grupos }, sinCubierta: true }).noCaben).toEqual(["Costado"])
  })
})
