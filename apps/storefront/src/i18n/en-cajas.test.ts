import { describe, expect, test } from "bun:test"
import { calcularHojas, SEPARACION_HOJA, textoHojas } from "../lib/cotizador/hojas"
import { puntosRevision, type GeoParaRevisar } from "../lib/cotizador/revision-archivo"
import { generarCaja, type OpcionesCaja, type TipoCaja } from "../lib/generador/caja"
import { EN, REGLAS } from "./diccionario"
import { traducirTexto } from "./traducir"

const en = (t: string) => traducirTexto(t, EN, REGLAS)
// palabras que delatan una frase traducida a medias
const ESPANOL = /[áéíóúñ¿¡]|(^|[\s(])(de|la|el|los|las|con|que|para|una?|en|y|por|al|del|sin|más|muy|hoja|pieza)(?=[\s,.:)]|$)/i
const malas = (textos: Iterable<string>) => [...new Set(textos)].filter((x) => en(x) === null || ESPANOL.test(en(x)!)).map((x) => `${x} → ${en(x)}`)

const TIPOS: TipoCaja[] = ["cerrada", "abierta", "sobrepuesta", "cajonera", "corrediza", "bisagra", "apilable", "separadores"]
const BASE: OpcionesCaja = { ancho: 200, fondo: 150, alto: 100, espesor: 3, dedo: 0, kerf: 0.15, fresa: 0, medidas: "exteriores", altoTapa: 40, perno: 3 }

describe("caja con juntas en inglés", () => {
  test("ningún error ni aviso de la caja se queda en español", () => {
    const cambios: Partial<OpcionesCaja>[] = [
      {}, { ancho: 0 }, { ancho: 3500 }, { ancho: 14, fondo: 14 }, { ancho: 40, fondo: 40, alto: 40 }, { alto: 20 }, { alto: 8 }, { alto: 30, espesor: 6 }, { fondo: 25 },
      { kerf: 0 }, { kerf: 5 }, { kerf: -1 }, { fresa: -1 }, { fresa: 3.175 }, { fresa: 20 }, { dedo: 2 }, { dedo: 5 }, { dedo: 40 },
      { asas: true, ranura: true }, { asas: true, ranura: true, ancho: 50, fondo: 30 }, { asas: true, ancho: 60, fondo: 60, alto: 30 }, { columnas: 3, filas: 2 }, { columnas: 30 },
      { proporcionesAncho: [1, 1, 40], proporcionesFondo: [1, 1] }, { altoTapa: 5 }, { altoTapa: 12, dedo: 12 }, { altoTapa: 200 }, { perno: 8 },
    ]
    const textos = new Set<string>()
    for (const tipo of TIPOS)
      for (const medidas of ["exteriores", "interiores"] as const)
        for (const c of cambios) {
          const r = generarCaja({ ...BASE, tipo, medidas, ...c })
          for (const x of [...r.errores, ...r.avisos]) textos.add(x)
        }
    expect(textos.size).toBeGreaterThan(25)
    expect(malas(textos)).toEqual([])
  })

  test("piezas por hoja, con una o varias hojas", () => {
    const textos = [1, 2, 8, 9, 10, 17, 40].flatMap((piezas) => [[300, 200], [700, 700], [3000, 100]].map(([pzL, pzA]) => textoHojas(calcularHojas({ pzL, pzA, piezas, ...SEPARACION_HOJA }))))
    textos.push(textoHojas(calcularHojas({ pzL: 300, pzA: 200, piezas: 4, matL: 2440, matA: 1830, ...SEPARACION_HOJA })))
    expect(malas(textos)).toEqual([])
    expect(en("Caben 17 por hoja de 1.22 × 2.44 m (dejando 1 cm de orilla y 6 mm entre piezas para la herramienta) · tu pedido usa 1 hoja (4.9% aprovechado, quedan 16 lugares libres en la última)")).toBe(
      "17 fit per 1.22 × 2.44 m sheet (leaving 1 cm of edge and 6 mm between parts for the tool) · your order uses 1 sheet (4.9% used, 16 free spots left on the last one)"
    )
    expect(en("Caben 9 por hoja de 1.22 × 2.44 m (dejando 1 cm de orilla y 6 mm entre piezas para la herramienta) · tu pedido usa 2 hojas (80% aprovechado, queda 1 lugar libre en la última)")).toContain("your order uses 2 sheets (80% used, 1 free spot left on the last one)")
  })

  test("revisión del archivo: cada punto, en singular y plural", () => {
    const limpia = { casi_cerrados: 0, hueco_max_mm: 0, lineas_sueltas: 0, duplicados: 0, duplicado_mm: 0, agujero_min_mm: 8, agujeros_chicos: 0, diminutos: 0, textos: 0, rellenos: 0, cotas: 0, otros_omitidos: 0 }
    const con = (n: number, agujeros_chicos = n) => ({ casi_cerrados: n, hueco_max_mm: 0.4, lineas_sueltas: n, duplicados: n, duplicado_mm: 1250 * n, agujero_min_mm: 1.5, agujeros_chicos, diminutos: n, textos: n, rellenos: n, cotas: n, otros_omitidos: n })
    const geo2 = { tipo: "2d", largo: 300, ancho: 200, alto: 0, volumen_cm3: 0 }
    const geo3 = { ...geo2, tipo: "3d", alto: 50 }
    const lamina = (n: number, barrenos: number) => ({ esLamina: true, espesor: 3, dobleces: Array.from({ length: n }, () => ({ angulo: 90 })), radioInteriorMin: 1, areaPlana: 1, corte: 1, barrenos })
    const casos = [
      { ...geo2, revision: limpia }, { ...geo2, revision: con(1) }, { ...geo2, revision: con(3) },
      { ...geo2, largo: 4, ancho: 3, revision: limpia }, { ...geo2, largo: 2800, revision: limpia }, { ...geo2, largo: 25000, ancho: 9000, revision: limpia },
      geo3, { ...geo3, volumen_cm3: 20 }, { ...geo3, largo: 900, volumen_cm3: 20 },
      ...[0, 1, 2].map((n) => ({ ...geo3, volumen_cm3: 5, lamina: lamina(n, n) })),
    ] as unknown as GeoParaRevisar[]
    const textos = new Set<string>()
    for (const g of casos)
      for (const proceso of ["laser", "plasma", "router", "impresion3d", "otro"] as const)
        for (const textosDeAnotacion of [false, true])
          for (const p of puntosRevision(g, { proceso: proceso as never, espesor_mm: 3, textosDeAnotacion })) {
            textos.add(p.titulo)
            if (p.detalle) textos.add(p.detalle)
          }
    expect(textos.size).toBeGreaterThan(35)
    expect(malas(textos)).toEqual([])
  })

  test("frases del panel que antes salían a medias", () => {
    const casos: [string, string][] = [
      ["Ver cómo se arma", "See how it goes together"],
      ["Gratis, sin cuenta · no gasta créditos", "Free, no account needed · uses no credits"],
      ["Dedos automáticos (12 mm)", "Automatic fingers (12 mm)"],
      ["6 · 6 compartimentos", "6 · 6 compartments"],
      ["Menos: Divisiones a lo ancho", "Fewer: Divisions across the width"],
      ["⚠ 3 cosas por corregir", "⚠ 3 things to fix"],
      ["Plano de corte de Caja de regalo", "Cutting plan: Gift box"],
    ]
    for (const [es, ing] of casos) expect(en(es)).toBe(ing)
  })
})
