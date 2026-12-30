import { describe, expect, test } from "bun:test"

import { muebleCompleto } from "@/lib/generador/componentes"
import { CUARTO_INICIO, ESCENA_INICIO, PLANTILLAS, type Plantilla, armarEscena, plantilla } from "@/lib/generador/escenaMuebles"
import { herrajeDe } from "@/lib/generador/herrajes"
import { TABLEROS_INICIO } from "@/lib/generador/tableros"

import { cortesDe } from "./excelMueble"
import { type DatosSierra, SIERRA_INICIO, ajustesSierra, htmlPlanSierra, planDeMueble, svgHoja, textoPaso } from "./planSierra"

const datos = (id: Plantilla, union: "biblioteca" | "espiga" = "biblioteca", extra: Partial<DatosSierra> = {}): DatosSierra => {
  const pl = plantilla(id), e = armarEscena(pl.items, { ...ESCENA_INICIO, cuarto: { ...CUARTO_INICIO, ...pl.cuarto } })
  const m = muebleCompleto(e.tableros, { ...TABLEROS_INICIO, union, herraje: herrajeDe("confirmat"), herrajes: [], grosor: 16, varios: true, material: "melamina-blanca", tirador: "jaladera", disenoFrente: "liso" } as Parameters<typeof muebleCompleto>[1])
  return { nombre: "Cocina <Ana>", piezas: m.piezas, numeros: (i) => [i + 1], veta: () => "libre", canto: 1, ...extra }
}
const puestas = (p: ReturnType<typeof planDeMueble>) => p.hojas.flatMap((h) => h.hoja.tiras.flatMap((t) => t.tramos.flatMap((r) => r.piezas.map((q) => ({ n: q.p.n, w: r.w, h: q.h })))))

describe("plan de sierra", () => {
  for (const [id] of PLANTILLAS)
    test(`${id}: cada pieza sale una vez, con la medida del Excel, y los pasos suman los cortes`, () => {
      const d = datos(id), p = planDeMueble(d, SIERRA_INICIO), x = puestas(p)
      expect(x.length + p.noCaben.length).toBe(d.piezas.length)
      expect(new Set(x.map((q) => q.n)).size).toBe(x.length)
      const medida = new Map(cortesDe({ ...d, copias: 1 }).flatMap((c) => c.numeros.map((n) => [n, c.corte] as const)))
      for (const q of x) {
        const [a, b] = medida.get(q.n)!
        expect(Math.abs(Math.max(q.w, q.h) - a) + Math.abs(Math.min(q.w, q.h) - b)).toBeLessThan(0.21)
      }
      let suma = 0
      for (const h of p.hojas) {
        const suyas = h.hoja.tiras.flatMap((t) => t.tramos.flatMap((r) => r.piezas.map((q) => q.p.n))).sort((a, b) => a - b)
        for (const tipo of ["tira", "largo"] as const) expect(h.pasos.filter((s) => s.tipo === tipo).flatMap((s) => s.piezas.map((q) => q.n)).sort((a, b) => a - b)).toEqual(suyas)
        // la última medida que se corta en cada pieza es la suya
        for (const t of h.hoja.tiras) for (const r of t.tramos) for (const q of r.piezas) {
          const angosto = h.pasos.find((s) => s.tipo === "angosto" && s.piezas.some((z) => z.id === q.p.id)), tira = h.pasos.find((s) => s.tipo === "tira" && s.piezas.some((z) => z.id === q.p.id))!
          expect(Math.abs((angosto ?? tira).tope - q.h)).toBeLessThan(0.11)
        }
        suma += h.pasos.filter((s) => s.tipo !== "canteo").reduce((t, s) => t + s.veces, 0)
      }
      expect(suma).toBe(p.cortes)
    })

  test("sin canteo también salen todas", () => {
    const d = datos("recta"), p = planDeMueble(d, { disco: 3.2, canteo: 0 })
    expect(puestas(p).length).toBe(d.piezas.length)
    expect(p.hojas.every((h) => h.pasos.every((s) => s.tipo !== "canteo"))).toBe(true)
  })
  test("varios muebles iguales: cada copia con su número", () => {
    const d = datos("bano", "biblioteca", { copias: 2, numeros: (i) => [i + 1, i + 1001] }), p = planDeMueble(d, SIERRA_INICIO)
    expect(new Set(puestas(p).map((q) => q.n)).size).toBe(d.piezas.length * 2)
  })
  test("las piezas con espigas o recortes se avisan; con herraje van lisas", () => {
    expect(planDeMueble(datos("bano", "espiga"), SIERRA_INICIO).aMano.length).toBeGreaterThan(0)
    expect(planDeMueble(datos("recta"), SIERRA_INICIO).aMano.map((p) => p.nombre)).toEqual([])
  })
  test("lo que no cabe se dice", () => {
    const p = planDeMueble(datos("recta", "biblioteca", { hojas: [{ nombre: "Melamina blanca 16 mm", largo: 700, ancho: 600 }] }), SIERRA_INICIO)
    expect(p.noCaben.length).toBeGreaterThan(0)
  })
  test("ajustes raros no rompen la cuenta", () => {
    expect(ajustesSierra(null)).toEqual(SIERRA_INICIO)
    expect(ajustesSierra({ disco: 99, canteo: -4 })).toEqual({ disco: 8, canteo: 0 })
    expect(ajustesSierra({ disco: "x", canteo: NaN })).toEqual(SIERRA_INICIO)
  })
  test("el plano para imprimir: una página por hoja, sin huecos y sin colar etiquetas", () => {
    const d = datos("recta"), p = planDeMueble(d, SIERRA_INICIO), h = htmlPlanSierra(d, p, SIERRA_INICIO)
    expect(h.match(/<section>/g)!.length).toBe(p.hojas.length)
    expect(h).toContain("Cocina &lt;Ana&gt;")
    expect(h).not.toMatch(/NaN|undefined|Infinity/)
    for (const x of p.hojas) for (const s of x.pasos) { expect(svgHoja(x, s)).toContain("stroke-dasharray"); expect(textoPaso(s).detalle.length).toBeGreaterThan(3) }
  })
})
