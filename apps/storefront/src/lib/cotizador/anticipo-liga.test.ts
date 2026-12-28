import { readFileSync } from "fs"
import { join } from "path"
import { describe, expect, test } from "bun:test"

import { anticipoYSaldo } from "./anticipo-liga"

type Caso = {
  caso: string; moneda: string; total: number; anticipo_pagado: number; anticipo_estado: string
  pide: number; anticipo: number | null; resta: number | null
}
// La misma tabla con la que se prueban el servidor y el Cotizador
const { casos }: { casos: Caso[] } = JSON.parse(readFileSync(join(__dirname, "../../../../../packages/api/src/lib/__tests__/casos-anticipo.json"), "utf8"))
/** Lo que manda el servidor en `anticipo` (paginaPublica, revisado en cotizacion-anticipo.unit.spec.ts) */
const delServidor = (c: Caso) => ({ monto: c.pide, pagado: c.anticipo_pagado, estado: c.pide > 0 ? c.anticipo_estado : "sin_anticipo" })

describe("anticipo y saldo de la liga", () => {
  for (const c of casos)
    test(c.caso, () => {
      const r = anticipoYSaldo(delServidor(c), c.total, c.moneda)
      expect(r && { anticipo: r.anticipo, resta: r.saldo }).toEqual(c.anticipo == null ? null : { anticipo: c.anticipo, resta: c.resta })
    })
  test("el renglón dice si ya pagó, si pagó una parte o si falta", () => {
    const renglon = (pagado: number, estado: string, monto = 580) => anticipoYSaldo({ monto, pagado, estado }, 1160)?.renglon
    expect(renglon(0, "pendiente")).toBe("Anticipo para iniciar (pendiente de pago)")
    expect(renglon(300, "pendiente")).toBe("Anticipo (pago parcial)")
    expect(renglon(580, "pagado")).toBe("Anticipo pagado ✓")
    expect(renglon(580, "sin_anticipo", 0)).toBe("Anticipo pagado ✓") // pagó y después cambió a crédito
  })
  test("los dos renglones suman el total", () => {
    for (let i = 1; i <= 3000; i++) {
      const total = Math.round((50 + i * 7.31) * 100) / 100
      const r = anticipoYSaldo({ monto: Math.round(total * (10 + (i % 80))) / 100, pagado: 0, estado: "pendiente" }, total)!
      expect(Math.round((r.anticipo + r.saldo) * 100) / 100).toBe(total)
    }
  })
})
