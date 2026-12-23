import { describe, expect, test } from "bun:test"

import { datos3d, estimadoDeParams, partesDeParams } from "../cotizador/datos-3d"
import { notaPlano, rutaCotizarPlano } from "./cotizar"
import { redimensionarQueQuepa } from "./medidas"
import { PLANOS } from "./modelos"
import { cotizarPlano, IVA } from "./precio"

const params = (ruta: string) => Object.fromEntries(new URLSearchParams(ruta.split("?")[1]))
// lo que el API les oculta a los talleres (packages/api/src/lib/licitacion.ts)
const OCULTO = [/\+?\d(?:[\s.-]?\d){7,}/, /\b(?:https?:\/\/|www\.)\S+/i]

describe("pedir que fabriquen un plano", () => {
  test("todos los planos llegan completos a /cotizar", () => {
    for (const pl of PLANOS) {
      const cot = cotizarPlano(pl)
      const q = params(rutaCotizarPlano(pl, cot, { consulta: "ancho=1200&fondo=600&alto=900" }))
      expect(q.desde && q.pieza && q.medidas && q.material && q.proceso).toBeTruthy()
      expect(q.nota.length).toBeLessThanOrEqual(1500)
      expect(q.nota).toContain(`hetnacnc.com/mx/planos/${pl.slug}?ancho=1200`)
      for (const r of OCULTO) expect(q.nota).not.toMatch(r)
      // el formulario muestra el mismo rango que la página del plano
      const e = estimadoDeParams(q).estimado!
      expect(Math.round(e.min * (1 + IVA))).toBe(cot.min)
      expect(Math.round(e.max * (1 + IVA))).toBe(cot.max)
      expect(partesDeParams(q).partes?.muebles).toBe(pl.juego?.cantidad ?? 1)
      expect(datos3d(q)).toEqual({})
    }
  })

  test("lleva las medidas cambiadas y el tipo de unión", () => {
    const base = PLANOS.find((p) => p.slug === "librero-alto")!
    const { plano } = redimensionarQueQuepa(base, { ancho: 900 })
    const nota = notaPlano(plano, null, { ranurado: true })
    expect(nota).toContain("900 ×")
    expect(nota).toContain("Uniones: con ranuras")
    expect(nota).toContain("Lista de corte (mm):\nA. ")
  })

  test("sin estimado no manda precio", () => {
    expect(params(rutaCotizarPlano(PLANOS[0], null)).est_min).toBeUndefined()
  })
})
