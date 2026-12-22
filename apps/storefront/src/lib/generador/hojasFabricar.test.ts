import { describe, expect, test } from "bun:test"

import { leerDXF } from "./vectores"
import { armarEscena, ESCENA_INICIO, escenaInicio } from "./escenaMuebles"
import { muebleCompleto } from "./componentes"
import { TABLEROS_INICIO } from "./tableros"
import { piezasTendidas } from "./piezasTendidas"
import { seVoltea } from "./caraArriba"
import { avisosHojas, hojasParaFabricar, materialReferencia, textoHojas } from "./hojasFabricar"
import { estimadoDeParams } from "@/lib/cotizador/datos-3d"

const cocina = () => {
  const e = armarEscena(escenaInicio(), { ...ESCENA_INICIO })
  return muebleCompleto(e.tableros, { ...TABLEROS_INICIO, union: "confirmat", grosor: 16, varios: true })
}

describe("mandar a maquilar por hojas", () => {
  test("las hojas llevan cada pieza con su cara de trabajo arriba: sólo se voltean las de dos caras", () => {
    const m = cocina()
    const abajo = (capas: string[]) => capas.filter((c) => /_ABAJO/.test(c)).length
    const hp = hojasParaFabricar(m.piezas, { proyecto: "Mi cocina" })
    const enHojas = abajo(hp.archivos.flatMap((a) => leerDXF(a.contenido).trazos.map((t) => t.capa)))
    const esperado = abajo(m.piezas.filter(seVoltea).flatMap((p) => piezasTendidas([p], { caraArriba: true }).map((t) => t.capa)))
    const antes = abajo(piezasTendidas(m.piezas, { caraArriba: false }).map((t) => t.capa))
    expect(enHojas).toBe(esperado)
    expect(antes).toBeGreaterThan(esperado)
  })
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
    expect(materialReferencia("Melamina nogal", 16)?.nombre).toBe("Melamina 16 mm")
    expect(materialReferencia("HDF / fibracel", 3)?.nombre).toBe("MDF 3 mm")
    expect(materialReferencia("Triplay de pino", 15)?.nombre).toBe("Triplay 15 mm")
  })

  test("estimado de la URL: sólo números válidos", () => {
    expect(estimadoDeParams({ est_min: "12000", est_max: "15000" })).toEqual({ estimado: { min: 12000, max: 15000 } })
    expect(estimadoDeParams({ est_min: "15000", est_max: "100" })).toEqual({})
    expect(estimadoDeParams({ est_min: "abc", est_max: "1" })).toEqual({})
  })
})

describe("lo que no cabe y lo que no se estima", () => {
  test("la madera maciza no entra al estimado y se dice", () => {
    expect(materialReferencia("Madera de encino", 28)).toBeNull()
    const hp = hojasParaFabricar(cocina().piezas, { proyecto: "c" })
    expect(hp.sinEstimar.some((n) => /encino/i.test(n))).toBe(true)
    expect(avisosHojas(hp)).toMatch(/Sin estimar/)
  })
  test("una pieza más grande que la hoja va en su propio archivo", () => {
    const m = cocina()
    const hp = hojasParaFabricar(m.piezas, { proyecto: "c", largo: 900, ancho: 600 })
    expect(hp.noCaben.length).toBeGreaterThan(0)
    for (const n of hp.noCaben) expect(hp.archivos.some((a) => a.nombre.includes("no-cabe"))).toBe(true)
    expect(avisosHojas(hp)).toMatch(/No caben en una hoja/)
  })
})
