import { describe, expect, test } from "bun:test"

import { EN, REGLAS } from "@/i18n/diccionario-servidor"
import { crearT } from "@/i18n/traducir"
import type { EmpresaDirectorio } from "@/lib/hetna/directorio"
import { SERVICIOS_SOLICITUD } from "@/lib/trabajos/servicios"

import { empresasDeGuia } from "./directorio-guia"
import { PAGINAS_SERVICIO, metaServicioEstado } from "./estados"
import { CIUDADES, GUIAS, guiaPorSlug } from "./guias"
import { GUIAS_INDUSTRIALES } from "./guias-industriales"

const empresa = (e: Partial<EmpresaDirectorio>): EmpresaDirectorio => ({
  slug: "x", empresa: "Taller", tipo: "taller", tamano: "", pais: "MX", estado: "", zona: "", ciudad: "", servicios: "", segmento: "", ...e,
})

describe("guías industriales", () => {
  test("están publicadas y sus ligas a otras guías existen", () => {
    for (const g of GUIAS_INDUSTRIALES) {
      expect(guiaPorSlug(g.slug)).toBe(g)
      for (const e of g.enlaces) if (e.href.startsWith("/cnc/")) expect(guiaPorSlug(e.href.slice(5)) ? "" : e.href).toBe("")
    }
    expect(new Set(GUIAS.map((g) => g.h1)).size).toBe(GUIAS.length)
  })
  test("el botón abre la solicitud con un servicio que existe", () => {
    for (const g of GUIAS_INDUSTRIALES) {
      expect(g.cta.href).toBe(`/cotizar?servicio=${g.servicio}`)
      expect([g.servicio, ...g.coincide].filter((s) => !SERVICIOS_SOLICITUD.includes(s))).toEqual([])
    }
  })
  test("no prometen precio ni certificaciones propias", () => {
    const texto = JSON.stringify(GUIAS_INDUSTRIALES)
    expect(texto).not.toMatch(/\$\s?\d|MXN|talleres certificados|garantizad/i)
  })
  test("todo está en inglés para /us", () => {
    const t = crearT(EN, REGLAS)
    const sin = GUIAS_INDUSTRIALES.flatMap((g) => [g.titulo, g.descripcion, g.h1, g.tipo, g.cta.texto, ...g.intro, ...g.secciones.flatMap((s) => [s.titulo, ...(s.parrafos ?? []), ...(s.lista ?? [])]), ...g.faqs.flatMap((f) => [f.p, f.r]), ...g.enlaces.flatMap((e) => [e.texto, e.detalle ?? ""])]).filter((x) => x && t(x) === x)
    expect(sin).toEqual([])
  })
  test("sólo cuentan los talleres que dicen hacer eso; primero los que tienen estado", () => {
    const todas = [
      empresa({ slug: "a", empresa: "Zeta", servicios: "Maquinado, pailería y soldadura" }),
      empresa({ slug: "b", empresa: "Beta", servicios: "Pailería industrial", estado: "Coahuila" }),
      empresa({ slug: "c", empresa: "Venta", servicios: "Pailería", tipo: "proveedor" }),
      empresa({ slug: "d", empresa: "Cubo", servicios: "Impresión 3D, inyección de plástico" }),
      empresa({ slug: "e", empresa: "IRS Maquinados y Troqueles" }),
      empresa({ slug: "f", empresa: "Taller", servicios: "Coronas y engranes" }),
    ]
    expect(empresasDeGuia("paileria-industrial", todas).map((e) => e.slug)).toEqual(["b", "a"])
    expect(empresasDeGuia("moldes-y-troqueles", todas).map((e) => e.slug)).toEqual(["e"])
    expect(empresasDeGuia("fabricacion-de-engranes", todas).map((e) => e.slug)).toEqual(["f"])
    expect(empresasDeGuia("torno-cnc", todas)).toEqual([])
  })
  test("maquinado por estado: con la frase que se busca y cabe en Google", () => {
    for (const c of CIUDADES) {
      const m = metaServicioEstado("maquinado", c, 17)
      expect(m.title.absolute).toStartWith(`Maquinados industriales en ${c.nombre}`)
      expect(m.title.absolute.length).toBeLessThanOrEqual(60)
      expect(m.description.length).toBeLessThanOrEqual(175)
    }
    expect(metaServicioEstado("maquinado", CIUDADES.find((c) => c.slug === "toluca")!, 17).title.absolute).toBe("Maquinados industriales en Toluca: 17 talleres CNC | HETNA")
    // los demás servicios, como estaban
    expect(metaServicioEstado("laser", CIUDADES.find((c) => c.slug === "toluca")!, 1).title.absolute).toBe(`${PAGINAS_SERVICIO.laser.nombre} en Toluca: 1 taller, cotiza gratis | HETNA`)
  })
})
