// Pruebas: `npx tsx --tsconfig tsconfig.json --test src/lib/generador/leerPDF.test.ts`
import assert from "node:assert/strict"
import { test } from "node:test"
import { PDFDocument, rgb } from "pdf-lib"

import { fichas, leerPDF } from "./leerPDF"

const cerca = (a: number, b: number, t = 1e-3) => assert.ok(Math.abs(a - b) <= t, `${a} ≉ ${b}`)
const caja = (pts: [number, number][]) => ({ x0: Math.min(...pts.map((p) => p[0])), x1: Math.max(...pts.map((p) => p[0])), y0: Math.min(...pts.map((p) => p[1])), y1: Math.max(...pts.map((p) => p[1])) })

test("fichas ignora textos y diccionarios", () => {
  const f = fichas("q 1 0 0 1 10 20 cm (hola (a) \\) x) Tj /A <</K 1>> BDC 5 5 m")
  assert.equal(f.filter((t) => t.k === "op").map((t) => (t as { v: string }).v).join(" "), "q cm Tj BDC m")
})

test("lee un rectángulo y una línea de un PDF, en mm", async () => {
  const pdf = await PDFDocument.create()
  const pag = pdf.addPage([200, 100])
  pag.drawRectangle({ x: 10, y: 20, width: 72, height: 36, borderColor: rgb(0, 0, 0), borderWidth: 1 })
  pag.drawLine({ start: { x: 0, y: 0 }, end: { x: 72, y: 0 }, thickness: 1 })
  const d = await leerPDF(await pdf.save())
  assert.ok(d.trazos.length >= 2, `trazos ${d.trazos.length}`)
  const rect = d.trazos.find((t) => t.cerrado)!
  const c = caja(rect.pts)
  cerca(c.x1 - c.x0, 25.4)
  cerca(c.y1 - c.y0, 12.7)
  cerca(c.x0, (10 * 25.4) / 72)
  const lin = d.trazos.find((t) => !t.cerrado)!
  cerca(Math.hypot(lin.pts[1][0] - lin.pts[0][0], lin.pts[1][1] - lin.pts[0][1]), 25.4)
})

test("un archivo que no es PDF avisa", async () => {
  const d = await leerPDF(new TextEncoder().encode("hola"))
  assert.equal(d.trazos.length, 0)
  assert.ok(d.avisos.length)
})
