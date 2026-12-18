import { describe, expect, test } from "bun:test"

import { leerDXF } from "./vectores"
import { armarEscena, ESCENA_INICIO, escenaInicio } from "./escenaMuebles"
import { muebleCompleto } from "./componentes"
import { TABLEROS_INICIO } from "./tableros"
import { hojasParaFabricar, materialReferencia, textoHojas } from "./hojasFabricar"
import { estimadoDeParams } from "@/lib/cotizador/datos-3d"

const cocina = () => {
  const e = armarEscena(escenaInicio(), { ...ESCENA_INICIO })
  return muebleCompleto(e.tableros, { ...TABLEROS_INICIO, union: "confirmat", grosor: 16, varios: true })
}

describe("mandar a maquilar por hojas", () => {
  test("un DXF por hoja, cada uno del tamaño de su hoja (no una tira de metros)", () => {
    const m = cocina()
    const hp = hojasParaFabricar(m.piezas, { proyecto: "Mi cocina" })
    expect(hp.hojas).toBeGreaterThan(1)
    expect(hp.archivos.length).toBe(hp.hojas)
    for (const a of hp.archivos) {
      expect(a.nombre).toMatch(/^mi-cocina-.+-hoja-\d+-de-\d+\.dxf$/)
      const d = leerDXF(a.contenido)
      const xs = d.trazos.flatMap((t) => t.pts.map((p) => p[0])), ys = d.trazos.flatMap((t) => t.pts.map((p) => p[1]))
      expect(Math.max(...xs) - Math.min(...xs)).toBeLessThanOrEqual(2440 + 1)
      expect(Math.max(...ys) - Math.min(...ys)).toBeLessThanOrEqual(1830 + 1)
    }
    expect(hp.estimado && hp.estimado.max >= hp.estimado.min && hp.estimado.min > 0).toBe(true)
    expect(textoHojas(hp)).toMatch(/hojas? de .+ mm \(2440 × (1830|1220)\)/)
  })

  test("material de referencia por nombre y grosor", () => {
    expect(materialReferencia("Melamina nogal", 16).nombre).toBe("Melamina 16 mm")
    expect(materialReferencia("HDF / fibracel", 3).nombre).toBe("MDF 3 mm")
    expect(materialReferencia("Triplay de pino", 15).nombre).toBe("Triplay 15 mm")
  })

  test("estimado de la URL: sólo números válidos", () => {
    expect(estimadoDeParams({ est_min: "12000", est_max: "15000" })).toEqual({ estimado: { min: 12000, max: 15000 } })
    expect(estimadoDeParams({ est_min: "15000", est_max: "100" })).toEqual({})
    expect(estimadoDeParams({ est_min: "abc", est_max: "1" })).toEqual({})
  })
})
