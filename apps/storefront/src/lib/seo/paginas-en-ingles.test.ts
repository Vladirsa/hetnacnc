import { describe, expect, test } from "bun:test"

import { DISENOS_2D } from "@/lib/generador/disenos2d/catalogo"
import { MODELOS } from "@/lib/generador/modelos3d"
import { HERRAMIENTAS_DISENO } from "@/lib/hetna/disenar"
import { SECCIONES } from "@/lib/hetna/disenar-catalogo"
import { consejoImpresion } from "@/lib/generador/modelos3d"
import { aIngles, alternativas, entradasConIngles, datosEnIdioma, disenoEnIngles, enIngles, herramientaEnIngles, metaModelo3dEn, modeloEnIngles, pareceIngles, traducido } from "./paginas-en-ingles"

const S = "https://hetnacnc.com"

describe("páginas que se indexan también en inglés", () => {
  test("sin traducción completa no hay versión en inglés", () => {
    expect(traducido("Texto que nadie ha traducido jamás xyz")).toBe(false)
    expect(traducido(undefined)).toBe(false)
    expect(enIngles("Texto que nadie ha traducido jamás xyz", "Otro texto sin traducir xyz")).toBe(false)
  })
  test("una traducción a medias (sigue en español) no cuenta", () => {
    expect(pareceIngles("Caja Gridfinity: STL gratis a tu medida para imprimir en 3D")).toBe(false)
    expect(pareceIngles("Letter and Sign Generator for Laser Cutting and CNC")).toBe(true)
    expect(pareceIngles("Gridfinity box: free STL")).toBe(true)
    expect(pareceIngles('Make a word clock that tells the time in Spanish ("SON LAS TRES Y CUARTO")')).toBe(true)
  })
  test("la descripción recortada vale si el texto completo está traducido", () => {
    const h = HERRAMIENTAS_DISENO.find((x) => x.slug === "letreros")!
    expect(h.meta).toBeUndefined()
    expect(traducido(h.descripcion)).toBe(true)
    expect(herramientaEnIngles(h)).toBe(true)
  })
  test("casi todas las herramientas y diseños 2D ya están en inglés (si baja, se rompió el diccionario)", () => {
    expect(HERRAMIENTAS_DISENO.filter(herramientaEnIngles).length).toBeGreaterThanOrEqual(80)
    expect(DISENOS_2D.filter(disenoEnIngles).length).toBeGreaterThanOrEqual(140)
  })
  test("todos los modelos 3D están en inglés: nombre, texto, medidas y consejo", () => {
    expect(MODELOS.filter((m) => !modeloEnIngles(m)).map((m) => m.id)).toEqual([])
    // iguales en los dos idiomas
    const iguales = new Set(["Cactus", "Cables", "Agave", "Hexagonal"])
    const sin = MODELOS.flatMap((m) => [consejoImpresion(m), ...m.params.flatMap((p) => [p.nombre, ...(p.opciones || [])])]).filter((x) => /[a-z]{3}/i.test(x) && !iguales.has(x) && aIngles(x) === x)
    expect([...new Set(sin)]).toEqual([])
  })
  test("título y descripción de cada modelo en inglés, sin restos en español ni repetidos", () => {
    const metas = MODELOS.map(metaModelo3dEn)
    for (const { title, description } of metas) {
      expect(title).toContain("STL")
      expect(`${title} ${description}`).not.toMatch(/\b(para|con|gratis|del|una|medida|Ajusta|descarga)\b/)
      expect(pareceIngles(description)).toBe(true)
      expect(description.length).toBeLessThanOrEqual(300)
      // la página los vuelve a pasar por el traductor: no deben cambiar
      expect(aIngles(title)).toBe(title)
      expect(aIngles(description)).toBe(description)
    }
    expect(new Set(metas.map((m) => m.title)).size).toBe(MODELOS.length)
  })
  test("canonical y hreflang: cada idioma es su propia página principal y se apuntan una a otra", () => {
    expect(alternativas("/disenar/letreros", "mx", true)).toEqual({
      canonical: `${S}/mx/disenar/letreros`,
      languages: { es: `${S}/mx/disenar/letreros`, en: `${S}/us/disenar/letreros`, "x-default": `${S}/us/disenar/letreros` },
    })
    expect(alternativas("/disenar/letreros", "us", true).canonical).toBe(`${S}/us/disenar/letreros`)
    // los demás países (misma página en español) siguen apuntando a /mx
    expect(alternativas("/disenar/letreros", "bo", true).canonical).toBe(`${S}/mx/disenar/letreros`)
    // sin traducir: como antes, todo a /mx, también desde /us
    expect(alternativas("/disenar/x", "us", false)).toEqual({ canonical: `${S}/mx/disenar/x`, languages: { "es-MX": `${S}/mx/disenar/x` } })
  })
  test("datos estructurados en inglés: textos traducidos, ligas a /us, idioma en; lo demás intacto", () => {
    const h = HERRAMIENTAS_DISENO.find((x) => x.slug === "letreros")!
    const datos = [{ "@type": "WebApplication", "@id": `${S}/mx/disenar/letreros#app`, name: h.titulo, url: `${S}/mx/disenar/letreros`, inLanguage: "es-MX", image: `${S}/img/x.webp`, offers: { price: "0", priceCurrency: "MXN" }, provider: { "@id": `${S}/#organization`, url: S } }]
    const en = datosEnIdioma(datos, "us", true)[0]
    expect(en.name).toBe(aIngles(h.titulo))
    expect(en.name).not.toBe(h.titulo)
    expect(en.url).toBe(`${S}/us/disenar/letreros`)
    expect(en["@id"]).toBe(`${S}/us/disenar/letreros#app`)
    expect(en.inLanguage).toBe("en")
    expect(en.image).toBe(`${S}/img/x.webp`)
    expect(en.offers).toEqual({ price: "0", priceCurrency: "MXN" })
    expect(en.provider).toEqual({ "@id": `${S}/#organization`, url: S })
    expect(datosEnIdioma(datos, "mx", true)).toBe(datos)
    expect(datosEnIdioma(datos, "us", false)).toBe(datos)
  })
  test("mapa del sitio: la traducida sale en /mx y /us con sus pares; la que no, sólo en /mx", () => {
    const [mx, us] = entradasConIngles("/disenar/letreros", true, 0.8)
    expect(mx.url).toBe(`${S}/mx/disenar/letreros`)
    expect(us).toEqual({ url: `${S}/us/disenar/letreros`, priority: 0.7, alternates: { es: `${S}/mx/disenar/letreros`, en: `${S}/us/disenar/letreros`, "x-default": `${S}/us/disenar/letreros` } })
    expect(mx.alternates).toEqual(us.alternates)
    expect(entradasConIngles("/disenar/modelos-3d/gridfinity-caja", false, 0.7)).toEqual([{ url: `${S}/mx/disenar/modelos-3d/gridfinity-caja`, priority: 0.7 }])
  })
  test("el índice /us/disenar no enseña tarjetas en español", () => {
    const textos = [
      ...SECCIONES.flatMap((s) => [s.titulo, s.subtitulo, ...(s.ver ? [s.ver.texto] : []), ...s.tarjetas.flatMap((c) => [c.nombre, c.texto])]),
      ...HERRAMIENTAS_DISENO.flatMap((h) => [h.nombre, h.texto]),
    ].filter(Boolean)
    // nombres propios y marcas se escriben igual en los dos idiomas
    const sin = textos.filter((x) => aIngles(x) === x && !pareceIngles(x))
    expect(sin).toEqual([])
  })
})
