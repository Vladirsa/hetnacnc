import { describe, expect, test } from "bun:test"
import { FICHAS, type Armado } from "../components/hetna/generador/armados"
import type { Valores } from "../lib/generador/fichas"
import type { Fuente } from "../lib/generador/letreros"
import { PROCESOS_DE, REGLAS_PROCESO } from "../lib/generador/procesoCorte"
import { HERRAMIENTAS_DISENO } from "../lib/hetna/disenar"
import { SECCIONES } from "../lib/hetna/disenar-catalogo"
import { EN, REGLAS } from "./diccionario"
import { traducirTexto } from "./traducir"

const en = (t: string) => traducirTexto(t, EN, REGLAS)
const ESPANOL = /[áéíóúñ¿¡]|(^|[\s(])(de|la|el|los|las|con|que|para|una?|en|y|por|al|del|sin|más|tu|pieza|foto)(?=[\s,.:)]|$)/i
// iguales en los dos idiomas
const IGUALES = /^([\d\s×.]+( mm)?|Chocolates|Rectangular)$/
const malas = (xs: Iterable<string>) => [...new Set(xs)].filter((x) => x && !IGUALES.test(x) && (en(x) === null || ESPANOL.test(en(x)!))).map((x) => `${x} → ${en(x)}`)

// Letra de mentiras: un bloque por carácter. Alcanza para recorrer los avisos sin bajar una fuente.
const letra = (grueso: number) => {
  const glifo = (c: string) => ({
    index: c === "✦" ? 0 : 1, // la única que esta letra «no trae»
    advanceWidth: 600,
    getPath: (x: number, y: number, k: number) => {
      const b = x + k * grueso, arriba = y - k * 0.7
      return { commands: c === " " ? [] : [{ type: "M", x, y }, { type: "L", x: b, y }, { type: "L", x: b, y: arriba }, { type: "L", x, y: arriba }, { type: "Z" }] }
    },
  })
  return { unitsPerEm: 1000, charToGlyph: glifo, stringToGlyphs: (s: string) => [...s].map(glifo), getKerningValue: () => 0 } as unknown as Fuente
}

const SALTOS: Record<string, string[]> = {
  ancho: ["40", "70", "160", "400", "900", "1"], fecha: ["", "14 de febrero de 2027, para siempre"], nombre1: ["", "Maximiliano", "✦", "Ana✦"], nombres: ["", "Leo", "✦", "Leo✦"],
  columnas: ["0", "2"], filas: ["20", "1"], alto: ["12", "60", "400", "5000"], pieza: ["5", "28", "90", "900"], tallo: ["0", "2", "500"],
  fotoAncho: ["10", "50", "250", "5000"], fotoAlto: ["10", "60", "150", "5000"],
}

const SLUGS = ["corazon-nombres", "caja-rosas", "portarretrato-pareja"] as Armado[]

describe("San Valentín en inglés: páginas, fichas y avisos de los motores", () => {
  test("páginas, catálogo y menú", () => {
    const hs = HERRAMIENTAS_DISENO.filter((h) => SLUGS.includes(h.slug as Armado))
    const cs = SECCIONES.flatMap((s) => Object.values(s).flatMap((x) => (Array.isArray(x) ? x : []))).filter((c) => SLUGS.some((s) => c.href === `/disenar/${s}`)) as { nombre: string; texto: string }[]
    expect([hs.length, cs.length]).toEqual([3, 3])
    expect(malas([...hs.flatMap((h) => [h.nombre, h.texto, h.titulo, `${h.titulo} | HETNA CNC`, h.descripcion, h.meta]), ...cs.flatMap((c) => [c.nombre, c.texto])])).toEqual([])
  })
  for (const que of SLUGS)
    test(que, () => {
      const F = FICHAS[que], xs: string[] = [F.titulo, F.subtitulo, F.etiquetaVista, F.pieza, ...F.letras.map((l) => l.etiqueta)]
      const modelos: Valores[] = [F.inicio]
      for (const sec of F.secciones) {
        xs.push(sec.titulo)
        for (const c of sec.campos) {
          if (c.tipo !== "opciones") { xs.push(c.etiqueta); continue }
          xs.push(...c.opciones.map((o) => o.nombre))
          for (const v of [...modelos]) for (const o of c.opciones) if (v[c.clave] !== o.id) modelos.push({ ...v, [c.clave]: o.id, ...c.pone?.[o.id] })
        }
      }
      for (const v of modelos) for (const sec of F.secciones) if (sec.nota) xs.push(typeof sec.nota === "string" ? sec.nota : sec.nota(v))
      const corre = (v: Valores, p: keyof typeof REGLAS_PROCESO, espesor: number, calado: boolean, fresa: number, f: Fuente) => {
        const r = REGLAS_PROCESO[p], x = F.hacer(v, { calado: calado || !r.graba, espesor, holgura: r.holgura, minimo: r.minimoMm(espesor), fresa }, f, f)
        xs.push(...x.avisos, ...x.errores, ...(x.datos ?? []).map((d) => d[0]))
      }
      const gorda = letra(0.4), flaca = letra(0.03)
      for (const v of modelos) corre(v, "co2", 3, false, 0, gorda)
      // cada modelo del primer grupo de opciones, en cada máquina, moviendo una medida a la vez
      const base = modelos.filter((v) => Object.entries(v).filter(([k, x]) => typeof x === "string" && x !== F.inicio[k] && !(k in SALTOS)).length <= 1)
      for (const v of base) for (const p of PROCESOS_DE[que]!) {
        corre(v, p, p === "fibra" ? 0.9 : 3, true, p === "router" ? 3.175 : 0, flaca)
        for (const [k, valores] of Object.entries(SALTOS)) if (k in v) for (const x of valores) corre({ ...v, [k]: x, ...("barreno" in v ? { barreno: true } : {}) }, p, p === "fibra" ? 0.9 : p === "router" ? 9 : 3, false, p === "router" ? 6.35 : 0, gorda)
      }
      expect(new Set(xs).size).toBeGreaterThan(30)
      expect(malas(xs)).toEqual([])
    }, 60000)
})
