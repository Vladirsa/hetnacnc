import { describe, expect, test } from "bun:test"
import assert from "node:assert/strict"

import { cantidadesVolumen, comentarioEnIdioma, descripcionConProceso, pzas, textoFactura } from "./solicitud-texto"
import { calcularHojas, SEPARACION_HOJA, textoHojas } from "./hojas"

const desc = "200 piezas de Aluminio 6 mm en Router CNC. Medidas: 80 × 50 mm. Estimado HETNA de referencia: $1 – $2 MXN."

test("el comentario cambia el proceso al elegido en la solicitud", () => {
  assert.equal(descripcionConProceso(desc, "Maquinado"), desc.replace("en Router CNC", "en Maquinado"))
  assert.equal(descripcionConProceso(desc, ""), desc.replace(" en Router CNC", ""))
  const fibra = "1 pieza de Acero 6 mm (1/4\") en Corte láser de metal (fibra), acabado: pintura."
  assert.equal(descripcionConProceso(fibra, "Corte plasma"), "1 pieza de Acero 6 mm (1/4\") en Corte plasma, acabado: pintura.")
})

test("un comentario escrito por el cliente no se toca", () => {
  const propio = "Quiero 50 letreros en mi local."
  assert.equal(descripcionConProceso(propio, "Maquinado"), propio)
})

test("piezas en singular y plural", () => {
  assert.equal(pzas(1), "1 pza")
  assert.equal(pzas(10), "10 pzas")
})

test("la tabla de volumen llega arriba de lo pedido y no repite la cantidad", () => {
  assert.deepEqual(cantidadesVolumen(1), [10, 50, 100])
  assert.deepEqual(cantidadesVolumen(200), [1, 10, 50, 100, 250, 500])
  assert.ok(!cantidadesVolumen(100).includes(100))
})

test("factura sin sesión: RFC en mayúsculas y quién la emite", () => {
  assert.match(textoFactura("risr830214r64", "Mi Empresa SA"), /RFC RISR830214R64, razón social Mi Empresa SA/)
  assert.match(textoFactura("x", "", { regimen: "626 RESICO", uso: "G03 Gastos en general", cp: "64000" }), /régimen fiscal 626 RESICO, uso de CFDI G03 Gastos en general, CP fiscal 64000/)
  assert.match(textoFactura("", ""), /^Necesito factura \(CFDI\)\. La factura la emite el taller/)
})

test("'Caben N por hoja' explica el margen (600×400 en hoja de 1.22 × 2.44 m)", () => {
  const r = calcularHojas({ pzL: 600, pzA: 400, piezas: 10, ...SEPARACION_HOJA })
  assert.equal(r.porHoja, 9)
  assert.match(textoHojas(r), /Caben 9 por hoja .*1 cm de orilla y 6 mm entre piezas/)
})

describe("comentarioEnIdioma", () => {
  const es = "10 piezas de Acrílico 6 mm en Router CNC. Letrero con iluminación LED (tira por el contorno, fuente y armado). Medidas: 600 × 400 mm. Estimado HETNA de referencia: $550 – $740 MXN en total, sin IVA ($55 por pieza sin IVA). Sin archivo por ahora; las medidas van arriba."
  test("en español no cambia", () => {
    expect(comentarioEnIdioma(es, false)).toBe(es)
  })
  test("en inglés traduce las frases fijas", () => {
    const en = comentarioEnIdioma(es, true)
    expect(en).toContain("10 parts of Acrílico 6 mm on Router CNC.")
    expect(en).toContain("Illuminated LED sign")
    expect(en).toContain("Dimensions: 600 × 400 mm")
    expect(en).toContain("MXN total, before VAT ($55 per part before VAT)")
    expect(en).toContain("No file yet; dimensions are above.")
    expect(en).not.toMatch(/piezas|Medidas|sin IVA/)
  })
  test("maquinado", () => {
    expect(comentarioEnIdioma("1 pieza de maquinado CNC (fresado de metal). El archivo va adjunto.", true)).toBe("1 part of CNC machining (metal milling). The file is attached.")
  })
})

// Ronda 10 (Luis): acrílico 6 mm en láser CO₂, 3 piezas, pulido y LED
test("caso Luis: pulido existe en la solicitud y el LED dice para cuántas piezas", async () => {
  const { ACABADOS } = await import("@/lib/fabricacion/opciones")
  assert.ok((ACABADOS as readonly string[]).includes("Pulido"))
  const luis = "3 piezas de Acrílico 6 mm en Corte láser, acabado: pulido (acrílico / metal). Letrero con iluminación LED (tira por el contorno, fuente y armado). LED de referencia: $1,000 – $2,000 MXN sin IVA por las 3 piezas."
  const en = comentarioEnIdioma(luis, true)
  assert.ok(en.includes("finish: polishing (acrylic / metal)"), en)
  assert.ok(en.includes("Illuminated LED sign"), en)
  assert.ok(en.includes("MXN before VAT for the 3 parts."), en)
})

test("campos prellenados en inglés para /us", async () => {
  const { cantidadEnIdioma, piezaEnIdioma } = await import("./solicitud-texto")
  assert.equal(cantidadEnIdioma(1, true), "1 part")
  assert.equal(cantidadEnIdioma(3, false), "3 piezas")
  assert.equal(piezaEnIdioma("Pieza a la medida", true), "Custom part")
})
