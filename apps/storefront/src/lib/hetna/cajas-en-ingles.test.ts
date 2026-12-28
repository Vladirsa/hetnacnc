import { describe, expect, test } from "bun:test"

import { EN, REGLAS } from "@/i18n/diccionario-servidor"
import { crearT } from "@/i18n/traducir"
import { CAJAS_DEL_MAPA, metaCaja } from "@/lib/seo/cajas"
import { pareceIngles } from "@/lib/seo/paginas-en-ingles"

import { TEXTO_GRUPOS, type EsquemaCajas } from "./cajas"
import { tituloGrupo } from "./cajas-datos"
import { cajaEnIngles, esquemaEnIngles, etiquetaEnIngles } from "./cajas-en-ingles"
import { CAJAS_EN, CAJAS_ES, CAJAS_FUERA_DEL_MAPA, ETIQUETAS_CAJA } from "./cajas-textos"

const esquema: EsquemaCajas = {
  id: "RegularBox", nombre: "Caja de base poligonal regular", descripcion: "Caja con un polígono regular como base", grupo: "cajas", grupoNombre: "Cajas", miniatura: "", formatos: ["svg"],
  grupos: [
    { titulo: "Ajustes de la caja de base poligonal regular", args: [
      { nombre: "h", etiqueta: "Alto (h)", tipo: "float", default: 100, ayuda: "altura interior en mm", opciones: null },
      { nombre: "n", etiqueta: "Cantidad", tipo: "int", default: 5, ayuda: "número de lados", opciones: null },
      { nombre: "bottom_edge", etiqueta: "Canto inferior", tipo: "borde", default: "h", ayuda: "tipo de canto", opciones: [{ valor: "h", nombre: "h Canto" }] },
    ] },
    { titulo: "Ajustes de las uniones dentadas", args: [
      { nombre: "FingerJoint_style", etiqueta: "Estilo", tipo: "texto", default: "rectangular", ayuda: "estilo de los dientes", opciones: [{ valor: "springs", nombre: "muelles" }] },
      { nombre: "FingerJoint_rara", etiqueta: "Rara", tipo: "float", default: 1, ayuda: "una ayuda sin traducir", opciones: null },
    ] },
    { titulo: "Material y corte", args: [{ nombre: "burn", etiqueta: "Kerf (corrección de corte)", tipo: "float", default: 0.1, ayuda: "compensación", opciones: null }] },
  ],
}

describe("cajas en inglés", () => {
  test("los textos están en inglés, sin repetir nombre y con largo razonable", () => {
    const nombres = Object.values(CAJAS_EN).map(([n]) => n)
    expect(new Set(nombres).size).toBe(nombres.length)
    for (const [id, [nombre, texto]] of Object.entries(CAJAS_EN)) {
      const mal = !pareceIngles(`${nombre} ${texto}`) || /[áéíóúñ¿¡]/i.test(nombre + texto) || !texto.endsWith(".") || texto.length < 25
      expect(mal ? id : "").toBe("")
    }
  })
  test("las correcciones al español son de cajas que existen", () => {
    for (const id of [...Object.keys(CAJAS_ES), ...Object.keys(ETIQUETAS_CAJA), ...CAJAS_FUERA_DEL_MAPA]) expect(CAJAS_EN[id] ? "" : id).toBe("")
  })
  test("títulos únicos y que caben en Google, en los dos idiomas", () => {
    const en = Object.values(CAJAS_EN).map(([nombre, descripcion]) => metaCaja({ nombre, descripcion }, "en"))
    expect(new Set(en.map((m) => m.title)).size).toBe(en.length)
    expect(en.filter((m) => m.title.length > 60).map((m) => m.title)).toEqual([])
    expect(metaCaja({ nombre: "Botellero", descripcion: "Botellero con forma de panal." }, "es")).toEqual({
      title: "Botellero: generador gratis para corte láser (DXF, SVG)",
      description: "Botellero con forma de panal. Pon tus medidas y el espesor del material y descarga gratis el DXF, SVG o PDF para láser o router CNC.",
    })
  })
  test("el formulario queda en inglés y lo que se manda al servicio no cambia", () => {
    const e = esquemaEnIngles(esquema)
    expect([e.nombre, e.nombreEs]).toEqual(["Polygon Box", "Caja de base poligonal regular"])
    expect(e.grupos.map((g) => g.titulo)).toEqual(["Polygon Box settings", "Finger joints", "Material and cutting"])
    expect(e.grupos[0].args.map((a) => a.etiqueta)).toEqual(["Height (h)", "Number of sides", "Bottom edge"])
    expect(e.grupos[0].args[2].opciones).toEqual([{ valor: "h", nombre: "h Edge with parallel finger holes" }])
    // sin traducción no se enseña la ayuda en español
    expect(e.grupos[1].args[1].ayuda).toBe("")
    const valores = (x: EsquemaCajas) => x.grupos.flatMap((g) => g.args.map((a) => [a.nombre, a.default, a.opciones?.map((o) => o.valor)]))
    expect(valores(e)).toEqual(valores(esquema))
    // una caja nueva del servicio, sin textos en inglés, se queda como viene
    const nueva = { ...esquema, id: "CajaNueva" }
    expect(esquemaEnIngles(nueva)).toBe(nueva)
    expect(cajaEnIngles(nueva)).toBe(nueva)
  })
  test("etiquetas a partir del nombre interno", () => {
    expect(["FingerJoint_extra_length", "screwholesize", "LockNutWidth", "led_height", "FrenchCleat_spacing", "spacing", "hole_dD"].map(etiquetaEnIngles)).toEqual([
      "Extra length", "Screw hole size", "Lock nut width", "LED height", "Spacing", "Spacing between parts", "Mounting hole (shaft:head)",
    ])
  })
  test("grupos del catálogo traducidos", () => {
    const t = crearT(EN, REGLAS)
    const textos = [...Object.values(TEXTO_GRUPOS).map((g) => g.texto), "Cajas", "Cajas curvas y redondas", "Bandejas y organizadores", "Estantes y soportes", "Para colgar en la pared", "Patrones de agujeros", "Piezas y mecanismos", "Lámparas, juegos y más", "178 diseños"]
    expect(textos.filter((x) => t(x) === x)).toEqual([])
  })
  test("título del grupo propio cuando la caja se llama distinto aquí", () => {
    expect(tituloGrupo("CoinBankSafe", "Ajustes de la hucha con forma de caja fuerte")).toBe("Medidas")
    expect(tituloGrupo("Lamp", "Lamp Settings")).toBe("Medidas")
    expect(tituloGrupo("CoinBankSafe", "Ajustes de las uniones dentadas")).toBe("Ajustes de las uniones dentadas")
    expect(tituloGrupo("ClosedBox", "Ajustes de la caja cerrada")).toBe("Ajustes de la caja cerrada")
  })
  test("al mapa del sitio van las cajas, no las piezas de prueba", () => {
    expect(CAJAS_DEL_MAPA).toContain("UniversalBox")
    expect(CAJAS_DEL_MAPA).not.toContain("AllEdges")
    expect(CAJAS_DEL_MAPA.length).toBe(Object.keys(CAJAS_EN).length - CAJAS_FUERA_DEL_MAPA.size)
  })
})
