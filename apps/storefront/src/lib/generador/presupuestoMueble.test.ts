import { describe, expect, test } from "bun:test"
import { costoMaterial, datosPresupuestoMueble, grupoHoja, precioInicialHoja } from "./presupuestoMueble"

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
    expect(precioInicialHoja("mdf|3")).toBeUndefined()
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
    const c = costoMaterial(m, { [mdf]: 1 }, 12, {})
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
})
