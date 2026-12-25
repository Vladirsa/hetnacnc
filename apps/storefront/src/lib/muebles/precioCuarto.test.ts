import { describe, expect, test } from "bun:test"

import { HOJA_MELAMINA_16 } from "@/lib/cotizador/referencias-dueno"

import { precioCuarto } from "./precioCuarto"

const tabla = (material: string, grosor: number, w = 1000, h = 1000) => ({ material: material as never, grosor, contorno: [[0, 0], [w, 0], [w, h], [0, h]] as [number, number][] })
const cocina = {
  piezas: [tabla("melamina-blanca", 18), tabla("melamina-blanca", 18), tabla("melamina-blanca", 18), tabla("encino", 28)],
  compras: [{ nombre: "Canto de PVC 1 mm", cantidad: 11 }, { nombre: "Bisagra", cantidad: 4, precio: 20 }, { nombre: "Tirador raro", cantidad: 2 }],
  cantoMetros: 10,
}

describe("precio de Cuarto completo", () => {
  test("sin precios del taller usa la referencia y dice lo que falta", () => {
    const p = precioCuarto(cocina, {})
    // 3 m² entre 2.977 m² al 80 %: 2 hojas
    expect(p.tableros).toBe(2 * HOJA_MELAMINA_16)
    expect(p.herrajes).toBe(80)
    expect(p.canto).toBe(0)
    expect(p.total).toBe(2 * HOJA_MELAMINA_16 + 80)
    expect(p.hojas).toBe(3)
    expect(p.aparte).toHaveLength(3)
    expect(p.aparte).toContain("Canto")
    expect(p.aparte).toContain("Tirador raro")
  })

  test("los precios que guardó el taller mandan sobre la referencia", () => {
    const p = precioCuarto(cocina, { "melamina-blanca|18": "900", "encino|28": "3000", canto: "6", "h:Tirador raro": "50" })
    expect(p.tableros).toBe(2 * 900 + 3000)
    expect(p.canto).toBe(66)
    expect(p.herrajes).toBe(180)
    expect(p.total).toBe(5046)
    expect(p.aparte).toEqual([])
  })

  test("los renglones suman lo mismo que el total", () => {
    const p = precioCuarto(cocina, { canto: "6" })
    expect(p.renglones.reduce((t, r) => t + r.importe, 0)).toBe(p.total)
  })
})
