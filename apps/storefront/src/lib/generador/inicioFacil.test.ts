/** Prueba de las propuestas de «Tres preguntas y listo» */
import { describe, expect, test } from "bun:test"

import { ESCENA_INICIO, armarEscena, filaDe, paredDe } from "./escenaMuebles"
import { HOLGURA, TIPOS_INICIO, propuestasInicio } from "./inicioFacil"

describe("tres preguntas y listo", () => {
  for (const t of TIPOS_INICIO)
    test(`${t.nombre}: siempre hay de dónde escoger, caben y no estorban`, () => {
      for (let k = 0; k <= 16; k++) {
        const med = Object.fromEntries(t.medidas.map((m, i) => { const f = ((k + i * 5) % 17) / 16; return [m.k, Math.round(m.min + (m.max - m.min) * f)] })) as Record<string, number>
        const ps = propuestasInicio(t.id, med)
        expect(ps.length).toBeGreaterThanOrEqual(2)
        for (const p of ps) {
          const e = armarEscena(p.items, { ...ESCENA_INICIO, cuarto: p.cuarto })
          // sólo se vale el aviso de la cubierta en dos piezas
          expect(e.avisos.filter((a) => !/^La cubierta/.test(a))).toEqual([])
          expect(new Set(p.items.map((i) => i.id)).size).toBe(p.items.length)
          for (const fila of ["piso", "pared"] as const) {
            const fin = Math.max(0, ...p.items.filter((i) => paredDe(i) === "A" && filaDe(i) === fila).map((i) => e.lugar[i.id].s1))
            expect(fin).toBeLessThanOrEqual(p.cuarto.ancho - HOLGURA + 0.5)
          }
        }
      }
    }, 60000)
  test("una medida fuera de lo que se puede no rompe nada", () => {
    for (const t of TIPOS_INICIO) for (const v of [0, -5, NaN, 99999]) expect(propuestasInicio(t.id, { ancho: v, izq: v, der: v }).length).toBeGreaterThan(0)
  })
})
