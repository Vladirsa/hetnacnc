import { describe, expect, test } from "bun:test"
import { readFileSync } from "node:fs"
import { DOBLEZ_MARCAR, ETIQUETAS, FORMAS, GRUPOS, TAMANOS_HOJA, acomodarEnHojas, generarEmpaque, hojaAjustada, paginasMosaico, type Datos } from "../lib/generador/empaques"
import { hacerOrganizador } from "../lib/generador/organizador"
import { hacerQR } from "../lib/generador/qrGrabado"
import { hacerRompecabezas } from "../lib/generador/rompecabezas"
import { EN, REGLAS } from "./diccionario"
import { EN as EN_SRV, REGLAS as REGLAS_SRV } from "./diccionario-servidor"
import { crearT, traducirTexto } from "./traducir"

const en = (t: string) => traducirTexto(t, EN, REGLAS)
const t = crearT(EN, REGLAS)
// palabras que delatan una frase traducida a medias
const ESPANOL = /[áéíóúñ¿¡]|(^|[\s(])(de|la|el|los|las|con|que|para|una?|en|y|por|al|del|sin|más|muy|hojas?|piezas?|capas?|lados?|caja)(?=[\s,.:)]|$)/i
// iguales en los dos idiomas (medidas, marcas)
const IGUALES = /^(Vertical|Horizontal|Base|Glowforge|A\d|Plotter \d+×\d+ in|[\d\s×.]+|Cricut.*|Material)$/i
const malas = (xs: Iterable<string>) => [...new Set(xs)].filter((x) => !IGUALES.test(x) && (en(x) === null || ESPANOL.test(en(x)!))).map((x) => `${x} → ${en(x)}`)

const BASE: Datos = { largo: 100, ancho: 80, alto: 60, pestana: 12, lados: 6, diametroSup: 40, conBase: true, altoTapa: 25, holgura: 1, margen: 12, filas: 2, columnas: 3, diametro: 20 }

describe("Generadores en inglés: textos y avisos de los motores", () => {
  test("plantillas de empaque: nombres, medidas, piezas y avisos", () => {
    const xs: string[] = [...GRUPOS, ...TAMANOS_HOJA.flatMap((h) => [h.nombre, h.grupo])]
    for (const f of FORMAS) {
      xs.push(f.nombre, ...(f.detalle ? [f.detalle] : []), ...f.campos.map((c) => ETIQUETAS[f.id][c]).filter((x): x is string => !!x))
      const inicio = { ...BASE, ...f.inicio } as Datos
      for (const c of [{}, { lados: 2 }, { lados: 40 }, { lados: 5 }, { alto: 6 }, { diametroSup: 0 }, { diametroSup: -1 }, { diametroSup: 500 }, { diametro: 0 }, { diametro: 300 }, { margen: 200 }, { altoTapa: 400 }, { ancho: 2 }]) {
        const r = generarEmpaque(f.id, { ...inicio, ...c })
        xs.push(...r.avisos, ...r.errores)
        if (!r.errores.length) xs.push(...acomodarEnHojas(r.piezas, 30, 30, 0).noCaben)
      }
    }
    expect(new Set(xs).size).toBeGreaterThan(150)
    expect(malas(xs)).toEqual([])
  })
  test("plantillas en mosaico: lo que sale impreso", () => {
    const f = FORMAS.find((x) => x.id === "caja")!
    for (const k of [1, 4]) {
      const r = generarEmpaque("caja", { ...BASE, ...f.inicio, largo: 80 * k, ancho: 50 * k, alto: 120 * k } as Datos)
      const m = paginasMosaico(hojaAjustada(r.piezas, 0), 216, 279, DOBLEZ_MARCAR, undefined, undefined, t)
      const impreso = JSON.stringify(m).match(/<text[^>]*>[^<]*/g)!.map((x) => x.replace(/^.*>/, ""))
      expect(impreso.length).toBeGreaterThan(3)
      expect(impreso.filter((x) => ESPANOL.test(x) || /recorta|Página|Mapa|fila/.test(x))).toEqual([])
    }
  })
  test("rompecabezas, QR y organizador de cajón", () => {
    const xs: string[] = []
    const rom = { ancho: 300, alto: 200, columnas: 6, filas: 4, nudo: 0.2, variacion: 0.04, semilla: 1, esquinas: 5, marco: 15, holgura: 0.3 }
    for (const c of [{}, { ancho: 10 }, { columnas: 1 }, { columnas: 60, filas: 40 }, { columnas: 20, filas: 2 }]) {
      const r = hacerRompecabezas({ ...rom, ...c })
      xs.push(...r.avisos, ...r.errores)
    }
    const qr = { texto: "https://hetnacnc.com", lado: 60, zona: 1, placa: true, radio: 3, barreno: true, altoEtiqueta: 6 }
    for (const c of [{}, { lado: 10 }, { lado: 22 }, { texto: "" }, { texto: "x".repeat(9000) }]) xs.push(...hacerQR({ ...qr, ...c } as never).avisos)
    const org = { ancho: 400, fondo: 300, alto: 50, espesor: 3, holgura: 0.1, columnas: [1, 1, 2], filas: [1, 1], paredes: true, dedos: true, hoja: { ancho: 600, alto: 400 } }
    for (const c of [{}, { paredes: false }, { hoja: { ancho: 100, alto: 100 } }, { columnas: [1], filas: [1], paredes: false }, { columnas: [] }, { ancho: 60, columnas: [1, 1, 1, 1, 1, 1] }]) xs.push(...hacerOrganizador({ ...org, ...c }).avisos)
    expect(new Set(xs).size).toBeGreaterThan(12)
    expect(malas(xs)).toEqual([])
  })
  test("partir 3D: avisos armados con pernos o imanes", () => {
    const xs = [
      "No cupieron todos los imanes que pediste por unión: faltaron 3. La cara es chica para ese imán con 2 mm de pared; baja el número o el diámetro.",
      "No cupieron todos los pernos que pediste por unión: faltaron 1. La cara es chica para pernos de 6 mm con 2 mm de pared; baja el número o el diámetro.",
      "Las paredes son muy delgadas para pernos de 6 mm (necesitan 10.2 mm de grosor): las caras quedaron planas para pegar. Prueba un diámetro menor.",
      "Las paredes son muy delgadas para estos imanes (necesitan 10 mm de grosor): las caras quedaron planas para pegar. Prueba imanes más chicos.",
      "Una unión quedó sin conector porque la pared es delgada (necesitan 10 mm de grosor): pégalas o prueba un diámetro menor.",
      "4 uniones quedaron sin conector porque la pared es delgada (necesitan 10 mm de grosor): pégalas o prueba imanes más chicos.",
      "14 en 7 uniones", "1 en 1 unión", "7 de 8", "Jarrón de 36 cm que se arma y se desarma: piezas partidas", "Unión¦Imanes",
    ]
    expect(malas(xs)).toEqual([])
    expect(en("Unión¦Imanes")).toBe("Magnets")
  })
  test("galería de Imagen a 3D: rótulos del visor", () => {
    const visor = readFileSync(new URL("../components/hetna/escaneos/VisorMuestras3D.tsx", import.meta.url), "utf8")
    const xs = [...[...visor.matchAll(/<T>\s*([^<{]+?)\s*<\/T>/g)].map((m) => m[1]), ...[...visor.matchAll(/\{boton\("\w+", "([^"]+)"/g)].map((m) => m[1]), "Modelo con IA"]
    expect(xs.length).toBeGreaterThan(8)
    expect(malas(xs)).toEqual([])
  })
  test("página de Imagen a 3D (servidor)", () => {
    for (const x of ["Convierte una foto en modelo 3D para imprimir o maquinar", "El primer modelo de cada mes es gratis. Después cada modelo cuesta 2 créditos ($10 MXN); 1 crédito = $5 MXN y se compran en paquetes desde $25 MXN."]) {
      const r = traducirTexto(x, EN_SRV, REGLAS_SRV)
      expect(r).not.toBeNull()
      expect(ESPANOL.test(r!)).toBe(false)
    }
  })
})
