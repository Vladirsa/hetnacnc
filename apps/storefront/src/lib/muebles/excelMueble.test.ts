import { describe, expect, test } from "bun:test"
import { unzipSync } from "fflate"

import { muebleCompleto } from "@/lib/generador/componentes"
import { CUARTO_INICIO, ESCENA_INICIO, PLANTILLAS, type Plantilla, armarEscena, plantilla } from "@/lib/generador/escenaMuebles"
import { herrajeDe } from "@/lib/generador/herrajes"
import { TABLEROS_INICIO } from "@/lib/generador/tableros"

import { guardarCobro, sumarCobros } from "./cobros"
import { costoEditor } from "./costoEditor"
import { type DatosExcel, cortesDe, excelDeMueble, hojasExcel, renglonesDeEditor } from "./excelMueble"
import { precioCliente } from "./precioCliente"

const datos = (id: Plantilla, extra: Partial<DatosExcel> = {}): DatosExcel => {
  const pl = plantilla(id), e = armarEscena(pl.items, { ...ESCENA_INICIO, cuarto: { ...CUARTO_INICIO, ...pl.cuarto } })
  const m = muebleCompleto(e.tableros, { ...TABLEROS_INICIO, union: "biblioteca", herraje: herrajeDe("confirmat"), herrajes: [], grosor: 16, varios: true, material: "melamina-blanca", tirador: "jaladera", disenoFrente: "liso" } as Parameters<typeof muebleCompleto>[1])
  let g: Record<string, unknown> = guardarCobro({}, "mo", { tarifa: 500 }, "mueble")
  g = guardarCobro(guardarCobro(g, "flete", { si: true, tarifa: 600 }, "fijo"), "inst", { si: true, tarifa: 850 }, "metro")
  return { nombre: "Cocina <Ana> & Co", medidas: "x", piezas: m.piezas, numeros: (i) => [i + 1], veta: () => "libre", canto: 0, renglones: renglonesDeEditor(costoEditor(m, { "encino|28": "4500" }, { acomodo: null })), notas: m.compras, cobros: sumarCobros(g, { muebles: 6, metros: 2.2, metrosCubierta: 2.2 }), margen: 30, iva: true, ...extra }
}

describe("Excel del mueble", () => {
  for (const [id] of PLANTILLAS)
    test(`${id}: están todas las piezas y el precio es el de la pantalla`, () => {
      const d = datos(id), cortes = cortesDe(d)
      expect(cortes.reduce((t, c) => t + c.cantidad, 0)).toBe(d.piezas.length)
      expect(cortes.flatMap((c) => c.numeros).sort((a, b) => a - b)).toEqual(d.piezas.map((_, i) => i + 1))
      const filas = hojasExcel(d, true)[2].filas, fin = filas.find((f) => f.celdas[0] === "Precio al cliente")!.celdas[4] as { v: number }
      const material = d.renglones.reduce((t, r) => t + r.cantidad * r.precio, 0)
      expect(Math.abs(fin.v - precioCliente(material, { manoObra: d.cobros.manoObra, margen: 30, iva: true }, d.cobros).total)).toBeLessThan(0.02)
    })

  test("el de la maderería no lleva ni un precio ni la hoja de costos", () => {
    const h = hojasExcel(datos("recta"), false)
    expect(h.map((x) => x.nombre)).toEqual(["Lista de corte", "Compras"])
    expect(JSON.stringify(h)).not.toMatch(/precio|ganancia|costo|\$/i)
  })

  test("con descuento de canto, la medida de corte es menor y la final no cambia", () => {
    const sin = cortesDe(datos("recta")), con = cortesDe(datos("recta", { canto: 1 }))
    const total = (c: typeof sin, k: "corte" | "final") => c.reduce((t, x) => t + x.cantidad * (x[k][0] + x[k][1]), 0)
    const cantos = (c: typeof sin) => c.reduce((t, x) => t + x.cantidad * (x.cantos[0] + x.cantos[1]), 0)
    expect(total(con, "final")).toBeCloseTo(total(sin, "final"), 3)
    expect(total(con, "corte")).toBeCloseTo(total(sin, "corte") - cantos(sin), 1)
    for (const c of con) expect([c.final[1] - c.corte[1], c.final[0] - c.corte[0]].map((v) => Math.round(v * 10) / 10)).toEqual([c.cantos[0], c.cantos[1]])
  })

  test("las compras dicen la medida de la hoja y lo que lleva cada herraje", () => {
    const f = hojasExcel(datos("recta", { hojas: [{ nombre: "Melamina blanca 16 mm", largo: 2440, ancho: 1830 }] }), false)[1].filas
    expect(f.find((x) => x.celdas[0] === "Melamina blanca 16 mm")!.celdas[3]).toBe("Hoja de 2440 × 1830 mm")
    expect(f.find((x) => /^Jaladera/.test(String(x.celdas[0])))!.celdas[3]).toMatch(/128 mm/)
  })

  test("lo que no tiene precio se dice", () => {
    const d = datos("recta"); d.renglones = d.renglones.map((r) => (/encino/.test(r.nombre) ? { ...r, precio: 0 } : r))
    expect(hojasExcel(d, true)[2].filas.at(-1)!.celdas[0]).toMatch(/Precio sin terminar.*encino/)
  })

  test("el archivo es un libro válido y los nombres raros no lo rompen", () => {
    const z = unzipSync(excelDeMueble(datos("recta"), true)), leer = (k: string) => new TextDecoder().decode(z[k])
    expect(Object.keys(z)).toContain("xl/worksheets/sheet3.xml")
    expect(leer("xl/worksheets/sheet1.xml")).toContain("Cocina &lt;Ana&gt; &amp; Co")
    expect(leer("xl/worksheets/sheet3.xml")).not.toMatch(/NaN|Infinity|undefined/)
  })
})
