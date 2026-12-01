// Pruebas: `FUENTES_DIR=… OPENTYPE_JS=… npx tsx --tsconfig tsconfig.json --test src/lib/generador/letras3dCortes.test.ts`
import assert from "node:assert/strict"
import { existsSync, readFileSync } from "node:fs"
import { join } from "node:path"
import { test } from "node:test"

import { cortesPorMaterial, hacerLetras3D, stlLetras } from "./letras3d"

const ruta = join(process.env.FUENTES_DIR || "", "anton", "files", "anton-latin-400-normal.woff")
const hay = !!process.env.FUENTES_DIR && existsSync(ruta) && !!process.env.OPENTYPE_JS
// eslint-disable-next-line @typescript-eslint/no-require-imports
const fuente = () => { const b = readFileSync(ruta); return require(process.env.OPENTYPE_JS!).parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)) }

test("cortes por material y espesor; avisa las piezas que no caben", { skip: !hay }, () => {
  const r = hacerLetras3D(fuente(), { texto: "Ana", alto: 200, espaciado: 15, profundidad: 50, espesor: 6, espesorFrente: 3, pared: 12, construccion: "mdf_acrilico", cable: 8 })
  assert.deepEqual(r.errores, [])
  const cortes = cortesPorMaterial(r.piezas, { ancho: 600, alto: 400 })
  assert.deepEqual(cortes.map((c) => c.material).sort(), ["Acrílico 3 mm", "MDF 6 mm"])
  assert.equal(cortes.reduce((s, c) => s + c.resultado.totalPiezas, 0), r.piezas.reduce((s, p) => s + p.cantidad, 0))
  assert.ok(cortes.every((c) => !c.resultado.noCaben.length))
  // en una hoja chiquita no caben: se avisa
  assert.ok(cortesPorMaterial(r.piezas, { ancho: 100, alto: 100 }).some((c) => c.resultado.noCaben.length))
  assert.ok(stlLetras(r).byteLength > 1000)
})
