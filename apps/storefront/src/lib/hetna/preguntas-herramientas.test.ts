import { describe, expect, test } from "bun:test"

import { HERRAMIENTAS_DISENO } from "./disenar"
import { EN_S_PREGUNTAS, PREGUNTAS_HERRAMIENTA, faqDeHerramienta, preguntasDe } from "./preguntas-herramientas"

describe("preguntas frecuentes de las herramientas", () => {
  test("cada herramienta con preguntas existe y es gratis (las respuestas dicen «es gratis»)", () => {
    for (const slug of Object.keys(PREGUNTAS_HERRAMIENTA)) {
      const h = HERRAMIENTAS_DISENO.find((x) => x.slug === slug)
      expect(h?.slug).toBe(slug)
      expect(h?.acceso).toBe("gratis")
    }
  })
  test("de 3 a 5 preguntas, sin repetir, con respuesta completa y traducción", () => {
    const vistas = new Set<string>()
    for (const [slug, lista] of Object.entries(PREGUNTAS_HERRAMIENTA)) {
      expect(lista.length).toBeGreaterThanOrEqual(3)
      expect(lista.length).toBeLessThanOrEqual(5)
      for (const q of lista) {
        expect(q.p.startsWith("¿") && q.p.endsWith("?")).toBe(true)
        expect(q.r.length).toBeGreaterThan(40)
        expect(q.r.endsWith(".")).toBe(true)
        expect(q.en[0].endsWith("?")).toBe(true)
        expect(q.en[1]).not.toBe(q.r)
        expect(vistas.has(`${slug}|${q.p}`)).toBe(false)
        vistas.add(`${slug}|${q.p}`)
      }
    }
  })
  test("lo que se afirma sale de la descripción de la herramienta", () => {
    const desc = (slug: string) => HERRAMIENTAS_DISENO.find((x) => x.slug === slug)!.descripcion
    expect(desc("letreros")).toContain("19 tipografías")
    expect(desc("vectorizador")).toContain("no se sube a ningún servidor")
    expect(desc("moldes-3d")).toContain("mililitros")
    expect(desc("moldes-3d")).toContain("Sin subir tu archivo")
    expect(desc("grabado-foto")).toContain("LightBurn")
    expect(desc("caja-con-juntas")).toContain("DXF, SVG o PDF")
    expect(desc("llaveros")).toContain("argolla")
    expect(desc("cortadores-galletas")).toContain("filo y ceja")
  })
  test("FAQPage: una pregunta por entrada; nada si la herramienta no tiene", () => {
    const faq = faqDeHerramienta("letreros", "https://hetnacnc.com/mx/disenar/letreros")!
    expect(faq["@type"]).toBe("FAQPage")
    expect(faq.mainEntity).toHaveLength(preguntasDe("letreros").length)
    expect(faq.mainEntity[0].acceptedAnswer.text).toBe(preguntasDe("letreros")[0].r)
    expect(faqDeHerramienta("no-existe", "x")).toBeNull()
    expect(preguntasDe("no-existe")).toEqual([])
  })
  test("el diccionario en inglés trae cada pregunta y cada respuesta", () => {
    for (const lista of Object.values(PREGUNTAS_HERRAMIENTA)) for (const q of lista) {
      expect(EN_S_PREGUNTAS[q.p]).toBe(q.en[0])
      expect(EN_S_PREGUNTAS[q.r]).toBe(q.en[1])
    }
  })
})
