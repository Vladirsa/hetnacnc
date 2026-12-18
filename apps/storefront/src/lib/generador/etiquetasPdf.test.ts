import { describe, expect, test } from "bun:test"
import { PDFDocument } from "pdf-lib"
import { armarEscena, escenaInicio, ESCENA_INICIO } from "./escenaMuebles"
import { muebleCompleto } from "./componentes"
import { TABLEROS_INICIO } from "./tableros"
import { hojasParaFabricar } from "./hojasFabricar"
import { etiquetasPdf, textoQR } from "./etiquetasPdf"
import { leerDxf } from "@/lib/cotizador/archivo-cad"

const piezas = () => {
  const e = armarEscena(escenaInicio(), ESCENA_INICIO)
  return muebleCompleto(e.tableros, { ...TABLEROS_INICIO, union: "confirmat", grosor: 16, varios: true }).piezas
}

describe("lista de corte y etiquetas", () => {
  test("cada pieza tiene un número único, en orden, con su hoja", () => {
    const pz = piezas()
    const hp = hojasParaFabricar(pz, { proyecto: "Cocina", numeros: true })
    expect(hp.lista.length).toBe(pz.length)
    expect(hp.lista.map((r) => r.n)).toEqual(pz.map((_, i) => i + 1).sort((a, b) => a - b))
    expect(hp.lista.every((r) => /^Hoja \d+ de \d+$/.test(r.hoja) && r.largo >= r.ancho && r.ancho > 0)).toBe(true)
  })
  test("con copias cada copia lleva su número", () => {
    const pz = piezas().slice(0, 3)
    const hp = hojasParaFabricar(pz, { proyecto: "x", copias: 2 })
    expect(hp.lista.map((r) => r.n).sort((a, b) => a - b)).toEqual([1, 2, 3, 4, 5, 6])
  })
  test("la pieza que no cabe sale en la lista con su archivo aparte", () => {
    const hp = hojasParaFabricar(piezas(), { proyecto: "x", largo: 900, ancho: 600 })
    expect(hp.noCaben.length).toBeGreaterThan(0)
    expect(hp.lista.some((r) => /Aparte/.test(r.hoja))).toBe(true)
  })
  test("el PDF trae la lista y 30 etiquetas por hoja", async () => {
    const hp = hojasParaFabricar(piezas(), { proyecto: "Cocina de María «2026»" })
    const pdf = await PDFDocument.load(await etiquetasPdf(hp.lista, { proyecto: "Cocina de María «2026»" }))
    const paginasLista = Math.ceil((hp.lista.length + 6) / 50) // ~50 renglones por página
    expect(pdf.getPageCount()).toBeGreaterThanOrEqual(1 + Math.ceil(hp.lista.length / 30))
    expect(pdf.getPageCount()).toBeLessThanOrEqual(paginasLista + 1 + Math.ceil(hp.lista.length / 30))
  })
  test("cada número de la lista está dibujado en el DXF de su hoja (capa ETIQUETA)", () => {
    const hp = hojasParaFabricar(piezas().slice(0, 12), { proyecto: "x", numeros: true })
    const dxf = hp.archivos.map((a) => a.contenido).join("\n")
    expect((dxf.match(/\nETIQUETA\r?\n/g) || []).length).toBeGreaterThan(12)
    const sinNumeros = hojasParaFabricar(piezas().slice(0, 12), { proyecto: "x" })
    expect(sinNumeros.archivos.some((a) => /\nETIQUETA\r?\n/.test(a.contenido))).toBe(false)
    expect(sinNumeros.lista.length).toBe(12)
  })
  test("la revisión de /cotizar no cuenta los números como corte", () => {
    const pz = piezas().slice(0, 12)
    const con = leerDxf(hojasParaFabricar(pz, { proyecto: "x", numeros: true }).archivos[0].contenido)
    const sin = leerDxf(hojasParaFabricar(pz, { proyecto: "x" }).archivos[0].contenido)
    expect(Math.abs(con.corte_mm - sin.corte_mm)).toBeLessThan(1)
    expect(con.grabado_mm || 0).toBeGreaterThan(0)
  })
  test("el QR lleva número, pieza y medidas, y no es muy largo", () => {
    const t = textoQR({ n: 12, nombre: "M1 Cajonera: Costado izquierdo", material: "Melamina blanca 16 mm", largo: 720, ancho: 560, grosor: 16, hoja: "Hoja 1 de 3", canto: "" })
    expect(t).toContain("#12 M1 Cajonera: Costado izquierdo")
    expect(t).toContain("720x560x16")
    expect(t.length).toBeLessThan(80)
  })
})
