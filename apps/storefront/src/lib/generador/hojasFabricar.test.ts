import { describe, expect, test } from "bun:test"

import { leerDXF } from "./vectores"
import { armarEscena, ESCENA_INICIO, escenaInicio } from "./escenaMuebles"
import { MATERIALES, materialDe, muebleCompleto } from "./componentes"
import { TABLEROS_INICIO } from "./tableros"
import { piezasTendidas } from "./piezasTendidas"
import { seVoltea } from "./caraArriba"
import { avisosHojas, hojasParaFabricar, materialReferencia, textoHojas } from "./hojasFabricar"
import { bloquesDeVeta } from "@/lib/muebles/vetaContinua"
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

describe("veta y canto al fabricar", () => {
  const conMaterial = (material: string) => {
    const e = armarEscena(escenaInicio(), { ...ESCENA_INICIO })
    return muebleCompleto(e.tableros, { ...TABLEROS_INICIO, union: "confirmat", grosor: 16, varios: true, material } as Parameters<typeof muebleCompleto>[1])
  }
  const opciones = { proyecto: "Cocina", numeros: true, conVeta: (x: string) => materialDe(x).veta }
  const nogal = MATERIALES.find((x) => x.veta && x.canto)!.id

  test("con canto de 1 mm las piezas del archivo son más chicas y la lista conserva la medida final", () => {
    const m = conMaterial("melamina-blanca")
    const sin = hojasParaFabricar(m.piezas, opciones), con = hojasParaFabricar(m.piezas, { ...opciones, canto: 1 })
    expect(con.lista.length).toBe(sin.lista.length)
    const porNombre = (l: typeof sin.lista) => l.map((x) => `${x.nombre} ${x.largo}x${x.ancho}`).sort()
    expect(porNombre(con.lista)).toEqual(porNombre(sin.lista))
    expect(sin.lista.every((x) => !x.corte)).toBe(true)
    for (const x of con.lista) {
      if (!x.canto) expect([x.nombre, x.corte]).toEqual([x.nombre, undefined])
      // puertas y frentes llevan canto en las cuatro orillas: 2 mm menos por lado
      if (/\(todo\)/.test(x.canto)) expect([x.nombre, x.corte]).toEqual([x.nombre, { largo: x.largo - 2, ancho: x.ancho - 2 }])
    }
    expect(con.lista.some((x) => x.corte)).toBe(true)
    expect(avisosHojas(con)).toContain("1 mm más chicas")
    expect(avisosHojas(sin)).not.toContain("más chicas")
  })
  test("con veta, los frentes vecinos van juntos sin gastar más hojas ni perder piezas", () => {
    const m = conMaterial(nogal)
    const con = hojasParaFabricar(m.piezas, opciones)
    // sin veta en ningún material no hay grupos
    expect(hojasParaFabricar(m.piezas, { ...opciones, conVeta: false }).vetaContinua).toBe(0)
    expect(con.vetaContinua).toBeGreaterThan(0)
    expect(con.lista.length).toBe(m.piezas.length)
    expect(new Set(con.lista.map((x) => x.n)).size).toBe(m.piezas.length)
    expect(con.noCaben).toEqual([])
    expect(avisosHojas(con)).toContain("no los separes")
  })
  test("una fila de puertas más larga que la hoja se parte en grupos que sí caben", () => {
    const m = conMaterial(nogal)
    const p = m.piezas.find((x) => x.rol === "puerta")!
    const us = p.contorno.map((q) => q[0]), an = Math.max(...us) - Math.min(...us)
    const fila = Array.from({ length: 9 }, (_, k) => ({ ...p, nombre: `Puerta ${k + 1}`, contorno: p.contorno.map(([u, v]) => [u + k * (an + 3), v] as [number, number]) }))
    const util = { largo: 2420, ancho: 1810 }
    const bloques = bloquesDeVeta({ piezas: fila }, 8, undefined, util)
    expect(bloquesDeVeta({ piezas: fila }, 8).length).toBe(1)
    expect(bloques.length).toBeGreaterThan(1)
    for (const b of bloques) expect(Math.max(...b.pos.map((q) => q.x)) + an).toBeLessThanOrEqual(util.ancho)
  })
})
