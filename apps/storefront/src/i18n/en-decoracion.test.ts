import { describe, expect, test } from "bun:test"
import { hacerLampara, type FormaLampara, type OpcionesLampara } from "../lib/generador/lamparas"
import { piezasMapa } from "../lib/generador/mapaTopo"
import { hacerMarco, type OpcionesMarco } from "../lib/generador/marcos"
import { hacerReloj, type Forma, type Numeros, type OpcionesReloj } from "../lib/generador/relojes"
import { EN, REGLAS } from "./diccionario"
import { traducirTexto } from "./traducir"

const en = (t: string) => traducirTexto(t, EN, REGLAS)
// palabras que delatan una frase traducida a medias
const ESPANOL = /[áéíóúñ¿¡]|(^|[\s(])(de|la|el|los|las|con|que|para|una?|en|y|por|al|del|sin|más|muy|hojas?|piezas?|capas?)(?=[\s,.:)]|$)/i
const malas = (textos: Iterable<string>) => [...new Set(textos)].filter((x) => en(x) === null || ESPANOL.test(en(x)!)).map((x) => `${x} → ${en(x)}`)
// letra de mentira: un cuadro del alto pedido por cada carácter
const letra = (t: string, alto: number, capa: string) => [{ capa, cerrado: true, pts: [[0, 0], [t.length * alto, 0], [t.length * alto, alto], [0, alto]] }] as never

describe("Decoración en inglés: avisos de los motores", () => {
  test("relojes", () => {
    const base: OpcionesReloj = { diametro: 300, forma: "circulo", numeros: "romanos", calados: false, minutos: true, marco: true, barreno: 8, colgador: false, texto: letra, nombre: "" }
    const t: string[] = []
    for (const forma of ["circulo", "cuadrado", "hexagono"] as Forma[])
      for (const numeros of ["romanos", "arabigos", "cuatro", "marcas"] as Numeros[])
        for (const c of [{}, { calados: true }, { texto: null }, { barreno: 7.5, diametro: 120 }, { nombre: "Familia" }]) t.push(...hacerReloj({ ...base, forma, numeros, ...c }).avisos)
    expect(new Set(t).size).toBeGreaterThan(6)
    expect(malas(t)).toEqual([])
  })
  test("marcos", () => {
    const base: OpcionesMarco = { fotoAncho: 100, fotoAlto: 150, ancho: 30, solapa: 5, holgura: 1, borde: "recto", soporte: "mesa", texto: letra, leyenda: "" }
    const t = [{}, { soporte: "ninguno" }, { ancho: 6, leyenda: "Un nombre muy largo para el marco" }, { holgura: 0.5 }].flatMap((c) => hacerMarco({ ...base, ...c } as OpcionesMarco).avisos)
    expect(malas(t)).toEqual([])
  })
  test("lámparas", () => {
    const base: OpcionesLampara = { forma: "esfera", alto: 250, diametro: 200, costillas: 12, niveles: 5, espesor: 3, holgura: 0.1, socket: 40, anchoAnillo: 20, ventanas: true, hoja: { ancho: 600, alto: 400 } }
    const t: string[] = []
    for (const forma of ["esfera", "gota", "jarron", "cilindro"] as FormaLampara[])
      for (const c of [{}, { costillas: 60 }, { hoja: { ancho: 120, alto: 120 } }, { diametro: 70, espesor: 6 }, { socket: 28 }]) t.push(...hacerLampara({ ...base, forma, ...c }).avisos)
    expect(new Set(t).size).toBeGreaterThan(4)
    expect(malas(t)).toEqual([])
  })
  test("mapa topográfico", () => {
    const w = 40, h = 40
    const cerro = Float32Array.from({ length: w * h }, (_, i) => 3000 - 60 * Math.hypot((i % w) - 20, Math.floor(i / w) - 20))
    const con = (alt: Float32Array, capas: number, hoja: { ancho: number; alto: number }) => {
      const r = piezasMapa(alt, w, h, { capas, ancho: 200, hoja, invertir: false })
      return [...r.errores, ...r.avisos]
    }
    const t = [...con(cerro, 6, { ancho: 600, alto: 400 }), ...con(cerro, 6, { ancho: 90, alto: 90 }), ...con(new Float32Array(w * h), 6, { ancho: 600, alto: 400 }), ...con(new Float32Array(4), 6, { ancho: 600, alto: 400 })]
    expect(t.length).toBeGreaterThan(2)
    expect(malas(t)).toEqual([])
  })
  test("textos del panel", () => {
    const casos: [string, string][] = [
      ["Forma¦Esfera", "Sphere"],
      ["Esfera", "Ornament"],
      ["Hojas", "Sheets"],
      ["Patrón¦Hojas", "Leaves"],
      ["Adorno¦Hojas", "Holly"],
      ["deslizante 0.15 mm", "sliding 0.15 mm"],
      ["10 capas de 1200 a 5400 m · 1 hoja", "10 layers from 1200 to 5400 m · 1 sheet"],
      ["1 piezas no caben en la hoja: usa una hoja más grande o una lámpara más chica.", "1 part doesn't fit on the sheet: use a larger sheet or a smaller lamp."],
    ]
    for (const [es, ing] of casos) expect(en(es)).toBe(ing)
  })
})
