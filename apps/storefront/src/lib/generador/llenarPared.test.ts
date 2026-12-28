import { describe, expect, test } from "bun:test"

import { muebleCompleto } from "./componentes"
import { type Abertura, CUARTO_INICIO, type Cuarto, ESCENA_INICIO, ESTUFA, armarEscena, filaDe } from "./escenaMuebles"
import { herrajeDe } from "./herrajes"
import { type Propuesta, propuestasPared, tramoLibre } from "./llenarPared"
import { TABLEROS_INICIO } from "./tableros"

const cuarto = (ancho: number, aberturas: Abertura[] = []): Cuarto => ({ ...CUARTO_INICIO, ancho, aberturas })
const ab = (tipo: "ventana" | "puerta", desde: number, ancho: number): Abertura => ({ id: `${tipo}${desde}`, pared: "A", tipo, desde, ancho, alto: tipo === "puerta" ? 2100 : 1000, sobrePiso: tipo === "puerta" ? 0 : 1100 })
const armada = (p: Propuesta, c: Cuarto) => {
  const e = armarEscena(p.items, { ...ESCENA_INICIO, cuarto: c })
  const m = muebleCompleto(e.tableros, { ...TABLEROS_INICIO, union: "biblioteca", herraje: herrajeDe("confirmat"), herrajes: [], grosor: 16, varios: true, material: "melamina-blanca", tirador: "jaladera", disenoFrente: "liso" } as Parameters<typeof muebleCompleto>[1])
  const de = (fila: string) => p.items.filter((i) => filaDe(i) === fila).map((i) => ({ modelo: i.modelo, ...e.lugar[i.id] }))
  return { e, m, piso: de("piso"), altos: de("pared") }
}
const PS = (c: Cuarto) => propuestasPared(c, ESCENA_INICIO.alturaAltos)

describe("llenar la pared", () => {
  test("de 1.40 a 12 m: cada propuesta llena la pared justo, sin empalmes, sin errores y con medidas que se fabrican", () => {
    for (let L = 1400; L <= 12000; L += L < 4000 ? 37 : 410) {
      const c = cuarto(L), ps = PS(c)
      expect(ps.length).toBeGreaterThan(0)
      for (const p of ps) {
        const { e, m, piso, altos } = armada(p, c)
        const q = `${L} ${p.id}`
        expect([q, Math.round(e.largo.A)]).toEqual([q, L])
        expect([q, m.errores]).toEqual([q, []])
        for (const fila of [piso, altos]) fila.slice(1).forEach((x, i) => expect([q, x.s0 >= fila[i].s1 - 0.5]).toEqual([q, true]))
        for (const i of p.items) expect([q, i.modelo, i.ancho >= 300 && i.ancho <= 1100]).toEqual([q, i.modelo, true])
        expect(p.items.filter((i) => i.modelo === "fregadero")).toHaveLength(1)
        // cada alto queda encima de su bajo
        for (const a of altos) expect([q, piso.some((b) => Math.abs(b.s0 - a.s0) < 0.5 && Math.abs(b.s1 - a.s1) < 0.5)]).toEqual([q, true])
      }
    }
  }, 120000)
  test("3.60 m: salen las tres", () => {
    expect(PS(cuarto(3600)).map((p) => p.id)).toEqual(["estufa", "cajones", "alacena"])
  })
  test("la estufa no queda junto al fregadero si hay lugar, y lleva su campana encima", () => {
    for (const L of [1900, 2400, 3600, 5000]) {
      const { piso, altos } = armada(PS(cuarto(L)).find((p) => p.id === "estufa")!, cuarto(L))
      const i = piso.findIndex((x) => x.modelo === ESTUFA), f = piso.findIndex((x) => x.modelo === "fregadero")
      expect(Math.abs(i - f)).toBeGreaterThan(1)
      expect(altos.find((x) => x.modelo === "campana")!.s0).toBe(piso[i].s0)
    }
  })
  test("con ventana: el fregadero queda debajo o cerca y no hay altos enfrente", () => {
    const v = ab("ventana", 1300, 1000), c = cuarto(3600, [v])
    for (const p of PS(c)) {
      const { piso, altos } = armada(p, c)
      const f = piso.find((x) => x.modelo === "fregadero")!
      expect(Math.abs((f.s0 + f.s1) / 2 - 1800)).toBeLessThanOrEqual(700)
      expect(altos.some((x) => x.s0 < 2295 && x.s1 > 1305)).toBe(false)
      for (const a of altos) expect(piso.some((b) => Math.abs(b.s0 - a.s0) < 0.5)).toBe(true)
    }
  })
  test("con puerta: usa el tramo libre más largo y no la tapa", () => {
    const c = cuarto(4500, [ab("puerta", 300, 900)])
    expect(tramoLibre(c)).toEqual([1230, 4500])
    for (const p of PS(c)) {
      const { piso, altos } = armada(p, c)
      for (const x of [...piso, ...altos]) expect(x.s0).toBeGreaterThanOrEqual(1230)
    }
  })
  test("pared chueca: manda la medida real más corta", () => {
    expect(tramoLibre({ ...cuarto(3600), reales: { A: { abajo: 3590, arriba: 3572 } } })).toEqual([0, 3572])
  })
  test("pared muy chica: no propone nada", () => {
    expect(PS(cuarto(1300))).toEqual([])
    expect(PS(cuarto(3000, [ab("puerta", 1100, 900)]))).toEqual([])
  })
})
