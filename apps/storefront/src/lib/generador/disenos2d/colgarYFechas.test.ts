// Pruebas: `bun test ./colgarYFechas.test.ts` (desde esta carpeta)
import { describe, expect, test } from "bun:test"

import { hoyosColgar, margenColgar, pared, radioPlaca } from "./comunes"
import { momento } from "./familiaRegalos"
import type { Ctx } from "./kit"

const c = { d: (x: number) => x, m: { minimo: 1, fresa: 0 } } as unknown as Ctx

describe("barrenos para colgar", () => {
  test("en una esquina redonda les queda pared hacia la curva", () => {
    for (const [W, H] of [[150, 150], [230, 230], [400, 400], [400, 140], [900, 300], [200, 80]]) {
      const r = radioPlaca(W, H), q = margenColgar(c, r), libre = 4 / 2 + pared(c)
      // del centro del barreno a la orilla: por la curva si cae en la esquina, o al canto recto
      const aLaOrilla = q < r ? r - Math.hypot(r - q, r - q) : q
      expect(aLaOrilla).toBeGreaterThanOrEqual(libre + 1.99)
      const hoyos = hoyosColgar(c, W, H, r)
      expect(hoyos.length).toBe(2)
      for (const h of hoyos) for (const [x, y] of h) { expect(Math.abs(x)).toBeLessThan(W / 2 - libre); expect(y).toBeLessThan(H - libre) }
    }
  })
  test("sin esquina redonda quedan donde siempre", () => {
    expect(margenColgar(c)).toBe(9)
  })
})

describe("línea de tiempo: fecha / qué pasó", () => {
  test("una fecha con diagonales queda entera", () => {
    expect(momento("14/02/2015 / Nuestra boda")).toEqual({ fecha: "14∕02∕2015", que: "Nuestra boda" })
    expect(momento("14/02/2015")).toEqual({ fecha: "14∕02∕2015", que: "" })
    expect(momento("14/02/2015/Boda")).toEqual({ fecha: "14∕02∕2015", que: "Boda" })
  })
  test("lo de siempre no cambia", () => {
    expect(momento("2015 / Nos conocimos")).toEqual({ fecha: "2015", que: "Nos conocimos" })
    expect(momento("2015/Nos conocimos")).toEqual({ fecha: "2015", que: "Nos conocimos" })
    expect(momento("Nuestra boda")).toEqual({ fecha: "Nuestra boda", que: "" })
    expect(momento("2021 / Nuestra boda / en Oaxaca")).toEqual({ fecha: "2021", que: "Nuestra boda / en Oaxaca" })
  })
})
