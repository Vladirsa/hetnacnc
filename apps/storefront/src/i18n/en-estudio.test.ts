import { describe, expect, test } from "bun:test"
import { LENTES, MAT_CO2 } from "../lib/calculadora/laser-co2"
import { MATERIALES_FAB } from "../lib/generador/fabricacion"
import { MODULOS } from "../lib/hetna/disenar"
import { EN, REGLAS } from "./diccionario"
import { traducirTexto } from "./traducir"

const en = (t: string) => traducirTexto(t, EN, REGLAS)
// iguales en los dos idiomas
const IGUALES = /^(MDF|PET-G|ABS)$/

describe("panel del 2D Studio en inglés", () => {
  test("módulos, materiales, notas y lentes", () => {
    const t = [...MODULOS["2d"], ...MODULOS["3d"]].map((m) => m.nombre)
    for (const m of MATERIALES_FAB) t.push(m.nombre, m.nota)
    for (const l of Object.values(LENTES)) t.push(l.nombre)
    for (const m of Object.values(MAT_CO2)) t.push(m.nombre, m.aviso ?? "", m.prohibido ?? "")
    expect(t.filter((x) => x && !IGUALES.test(x) && en(x) === null)).toEqual([])
  })
  test("frases con medidas, sin dejar español", () => {
    const nota = MATERIALES_FAB[0].nota
    const casos: [string, string][] = [
      [`Tu hoja de 3 mm suele medir 2.7 a 2.9 mm. ${nota}`, `Your 3 mm sheet usually measures 2.7 to 2.9 mm. ${en(nota)}`],
      ["40+ por revisar", "40+ to check"],
      ["⚠ 1 agujero de menos de 1.5 mm: la fresa no entra.", "⚠ 1 hole under 1.5 mm: the bit doesn't fit."],
      ["Marcando (paso 2 de 14)…", "Marking (step 2 of 14)…"],
      ["Para madera sólida con láser:", "For solid wood with a laser:"],
      ["Para mdf con router:", "For MDF with a router:"],
      [" (12 piezas)", " (12 pieces)"],
      ["Pedido mínimo: $150. Con más piezas aprovechas mejor ese mínimo.", "Minimum order: $150. With more parts you make better use of that minimum."],
    ]
    for (const [es, ing] of casos) expect(en(es)).toBe(ing)
    const sin = [
      "⚠ más de 40 zonas de menos de 2 mm de material: se puede romper o quemar. Ensancha el puente o usa material más delgado.",
      "⚠ 3 zonas de menos de 2 mm de material: se puede romper o quemar. Ensancha el puente o usa material más delgado.",
      "✓ Ningún puente de menos de 2 mm.",
      "✓ Ningún agujero de menos de 1.5 mm.",
      "Si tu diseño encaja piezas: holgura de 0.05 mm (apretado) a 0.15 mm (deslizante) sobre el grueso que mediste. Haz una prueba de encaje en un recorte.",
      "La pieza sale a la medida dibujada: el contorno crece 0.075 mm por lado y los huecos se achican 0.075 mm. Mide tu kerf con la prueba de kerf.",
      "Apagado: el archivo sale tal cual y el láser se come 0.075 mm por lado. Actívalo para que la pieza salga a la medida dibujada.",
      "Con kerf compensado (0.15 mm).",
      "Cortando contorno (paso 3 de 3)…",
      "Cortando hueco interior (paso 1 de 3)…",
      "Grabado · 120 líneas",
      "Ancho real del corte (0.15 mm)",
    ].filter((x) => en(x) === null)
    expect(sin).toEqual([])
  })
})
