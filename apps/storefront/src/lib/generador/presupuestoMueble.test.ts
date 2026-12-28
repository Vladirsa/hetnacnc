import { describe, expect, test } from "bun:test"
import { MATERIALES } from "@/lib/cotizador/estimador"
import { HOJA_MELAMINA_16, HOJA_TRIPLAY_15 } from "@/lib/cotizador/referencias-dueno"

import { costoMaterial, datosPresupuestoMueble, grupoHoja, precioHojaReferencia, precioInicialHoja, renglonesCosto } from "./presupuestoMueble"

const m = {
  piezas: [
    { material: "melamina-blanca", grosor: 16 },
    { material: "melamina-blanca", grosor: 16 },
    { material: "mdf", grosor: 3 },
  ],
  compras: [
    { nombre: "Canto de PVC 19 mm", cantidad: 12 },
    { nombre: "Bisagra cierre suave", cantidad: 4, precio: 35 },
    { nombre: "Jaladera", cantidad: 2 },
  ],
}

describe("presupuesto de Un mueble", () => {
  test("la melamina trae el precio inicial del dueño", () => {
    expect(Number(precioInicialHoja("melamina-blanca|16"))).toBeGreaterThan(0)
  })

  test("un solo precio de referencia para todas las pantallas: el del dueño y, para MDF, fibracel y triplay, el del cotizador", () => {
    expect(precioHojaReferencia("melamina-nogal", 18)).toBe(HOJA_MELAMINA_16)
    expect(precioHojaReferencia("triplay-pino", 15)).toBe(HOJA_TRIPLAY_15)
    const ref = (clave: string, espesor: number) => MATERIALES.find((x) => x.clave === clave && x.espesor === espesor)!.precio
    expect(precioInicialHoja("mdf|3")).toBe(String(ref("mdf", 3)))
    expect(precioInicialHoja("hdf|3")).toBe(String(ref("mdf", 3)))
    expect(precioInicialHoja("mdf|15")).toBe(String(ref("mdf", 15)))
    expect(precioInicialHoja("triplay-pino|18")).toBe(String(ref("triplay", 18)))
    // medido con vernier: vale el del grosor de catálogo si está a 1 mm o menos
    expect(precioInicialHoja("mdf|14.6")).toBe(String(ref("mdf", 15)))
    // sin referencia: un grosor que no se vende, la madera maciza, el MDF de alto brillo y los tableros propios
    for (const k of ["mdf|4.5", "encino|28", "mdf-alto-brillo|18", "propio-nogal001|18.3"]) expect(precioInicialHoja(k)).toBeUndefined()
    // y el costo lo usa: el fibracel ya no sale «sin precio»
    const r = renglonesCosto(m, { [grupoHoja(m.piezas[2]).nombre]: 2 }, 0, {}).find((x) => x.k === "mdf|3")!
    expect(r).toMatchObject({ precio: ref("mdf", 3), importe: 2 * ref("mdf", 3), origen: "inicio" })
  })

  test("suma hojas, canto y herrajes con los precios guardados", () => {
    const blanca = grupoHoja(m.piezas[0]).nombre
    const mdf = grupoHoja(m.piezas[2]).nombre
    const c = costoMaterial(m, { [blanca]: 2, [mdf]: 1 }, 12, { "melamina-blanca|16": "1000", "mdf|3": "$300", canto: "5", "h:Jaladera": "40" })
    expect(c.total).toBe(2 * 1000 + 300 + 12 * 5 + 4 * 35 + 2 * 40)
    expect(c.faltan).toBe(false)
    expect(c.partidas.map((p) => p.concepto)).toContain("Herrajes")
  })

  test("el canto sale de la compra de canto (con su extra), como en el panel de costos", () => {
    const blanca = grupoHoja(m.piezas[0]).nombre
    const mdf = grupoHoja(m.piezas[2]).nombre
    const c = costoMaterial(m, { [blanca]: 1, [mdf]: 1 }, 3, { "mdf|3": "100", canto: "$5", "h:Jaladera": "40" })
    expect(c.partidas.find((p) => p.concepto.startsWith("Canto"))?.importe).toBe(12 * 5)
  })

  test("sin precio se marca como faltante y no suma", () => {
    const mdf = grupoHoja(m.piezas[2]).nombre
    const c = costoMaterial(m, { [mdf]: 1 }, 12, { canto: "0" })
    expect(c.faltan).toBe(true)
    expect(c.partidas.some((p) => p.concepto.startsWith("Canto"))).toBe(false)
  })

  test("usa los datos del taller guardados y limita el anticipo", () => {
    const p = datosPresupuestoMueble(m, {}, 0, {}, { taller: "Mi taller", margen: 25, anticipo: 150, manoObra: 800 })
    expect(p.taller).toBe("Mi taller")
    expect(p.margen).toBe(25)
    expect(p.anticipo).toBe(100)
    expect(p.manoObra).toBe(800)
    expect(p.iva).toBe(true)
  })

  test("los renglones de la pantalla suman lo mismo que el presupuesto", () => {
    const blanca = grupoHoja(m.piezas[0]).nombre
    const hojas = { [blanca]: 2, [grupoHoja(m.piezas[2]).nombre]: 1 }
    for (const p of [{}, { canto: "5" }, { "mdf|3": "$300", "h:Jaladera": "40" }, { "melamina-blanca|16": "0" }, { "melamina-blanca|16": "1,000", "mdf|3": "300", canto: "5", "h:Jaladera": "40" }] as Record<string, string>[]) {
      const r = renglonesCosto(m, hojas, 12, p)
      const c = costoMaterial(m, hojas, 12, p)
      expect(r.reduce((s, x) => s + x.importe, 0)).toBe(c.total)
      expect(r.some((x) => x.origen === "falta")).toBe(c.faltan)
    }
    // tablero medido (17.6 de un «18»): el precio se guarda y se lee en la hoja «de 18»
    const medido = { piezas: [{ material: "mdf", grosor: 17.6 }], compras: [] }
    const h = { [grupoHoja(medido.piezas[0]).nombre]: 3 }
    const [x] = renglonesCosto(medido, h, 0, { "mdf|18": "700" }, 18)
    expect([x.k, x.importe]).toEqual(["mdf|18", 2100])
    expect(costoMaterial(medido, h, 0, { "mdf|18": "700" }, 18).total).toBe(2100)
  })
})
