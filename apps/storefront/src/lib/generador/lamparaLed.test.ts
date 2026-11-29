// Pruebas: FUENTES_DIR=/ruta/@fontsource OPENTYPE_JS=/ruta/opentype.js npx tsx --tsconfig tsconfig.json --test src/lib/generador/lamparaLed.test.ts
// (sin las fuentes locales se saltan)
import assert from "node:assert/strict"
import { existsSync, readFileSync } from "node:fs"
import { join } from "node:path"
import { test } from "node:test"

import { FORMAS_LAMPARA, HOLGURA_PESTANA, HOMBRO, LAMPARA_INICIO, MARGEN_GRABADO, SEPARADORES_LAMPARA, hacerLampara } from "./lamparaLed"
import { anchoEnY, area, caja, desplazarC, exteriores, restarC } from "./poligonos"

const DIR = process.env.FUENTES_DIR || ""
const rutaDe = (id: string) => join(DIR, id, "files", `${id}-latin-400-normal.woff`)
const hay = !!DIR && existsSync(rutaDe("pacifico")) && !!process.env.OPENTYPE_JS
// eslint-disable-next-line @typescript-eslint/no-require-imports
const fuente = (id = "pacifico") => { const b = readFileSync(rutaDe(id)); return require(process.env.OPENTYPE_JS!).parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)) }
const areaTotal = (c: [number, number][][]) => c.reduce((s, p) => s + area(p), 0)

test("lámpara: placa de una pieza, pestaña del largo de la ranura menos la holgura y grabado dentro, lejos de la orilla", { skip: !hay }, () => {
  const f = fuente()
  for (const forma of FORMAS_LAMPARA.map((x) => x.id))
    for (const separador of SEPARADORES_LAMPARA.map((x) => x.id))
      // (con los límites: placa baja y ancha, ranura tan larga como se puede, placa chica)
      for (const [ancho, alto, largoRanura, fondoRanura] of [[180, 160, 100, 8], [100, 90, 60, 5], [300, 250, 200, 12], [400, 80, 300, 8], [180, 170, 180 - 2 * HOMBRO, 8], [80, 80, 80 - 2 * HOMBRO, 3]]) {
        const o = { ...LAMPARA_INICIO, forma, separador, ancho, alto, largoRanura, fondoRanura }
        const caso = `${forma} ${separador} ${ancho}×${alto} ranura ${largoRanura}×${fondoRanura}`
        const r = hacerLampara(f, o)
        assert.deepEqual(r.errores, [], caso)
        const p = r.piezas[0]
        assert.equal(exteriores(p.corte).length, 1, `${caso}: en partes`)
        const c = caja(p.corte)
        assert.ok(Math.abs(c.x1 - c.x0 - ancho) < 0.5, `${caso}: ancho ${c.x1 - c.x0}`)
        // la pestaña: lo que baja del zócalo mide el largo de la ranura menos la holgura y el fondo pedido
        const pestana = p.corte.flatMap((q) => q).filter(([, y]) => Math.abs(y - c.y0) < 1e-6).map(([x]) => x)
        assert.ok(Math.abs(Math.max(...pestana) - Math.min(...pestana) - (largoRanura - HOLGURA_PESTANA)) < 0.05, `${caso}: pestaña de ${Math.max(...pestana) - Math.min(...pestana)}`)
        assert.ok(Math.abs(c.y1 - c.y0 - (alto + fondoRanura)) < 0.6, `${caso}: alto ${c.y1 - c.y0}`)
        // base plana donde se apoya: la pestaña más el hombro de cada lado
        const base = anchoEnY(p.corte, c.y0 + fondoRanura + 0.05)
        assert.ok(base >= largoRanura - HOLGURA_PESTANA + 2 * HOMBRO - 0.5, `${caso}: base plana de ${base.toFixed(1)}`)
        // grabado: dentro de la placa adelgazada el margen (menos un poco de tolerancia) y arriba de la pestaña
        assert.ok(p.grabado.length > 0, `${caso}: sin grabado`)
        const dentro = desplazarC(p.corte, -(MARGEN_GRABADO - 0.5))
        assert.ok(areaTotal(restarC(p.grabado.map((q) => (area(q) < 0 ? [...q].reverse() : q)), dentro)) < 0.5, `${caso}: grabado fuera de la placa`)
        assert.ok(caja(p.grabado).y0 >= c.y0 + fondoRanura + MARGEN_GRABADO - 0.5, `${caso}: grabado sobre la pestaña o pegado a la orilla`)
      }
})

test("lámpara: el espejo es el reflejo exacto del grabado; nombres sin letras y medidas raras dan error", { skip: !hay }, () => {
  const f = fuente()
  const a = hacerLampara(f, LAMPARA_INICIO), b = hacerLampara(f, { ...LAMPARA_INICIO, espejo: true })
  assert.deepEqual(a.piezas[0].corte, b.piezas[0].corte)
  const cx = (caja(a.piezas[0].corte).x0 + caja(a.piezas[0].corte).x1) / 2
  const reflejo = a.piezas[0].grabado.map((q) => q.map(([x, y]) => [2 * cx - x, y]).reverse())
  assert.deepEqual(b.piezas[0].grabado.map((q) => q.map(([x, y]) => [x.toFixed(6), y.toFixed(6)])), reflejo.map((q) => q.map(([x, y]) => [x.toFixed(6), y.toFixed(6)])))
  assert.ok(b.avisos.some((x) => /al revés/.test(x)))
  for (const m of [{ nombre1: "", nombre2: "" }, { nombre1: "🎉" }, { fecha: "❤️" }, { ancho: 50 }, { ancho: NaN }, { alto: 1000 }, { largoRanura: 175 }, { largoRanura: NaN }, { fondoRanura: 0 }, { nombre1: "\u200b", nombre2: " " }])
    assert.ok(hacerLampara(f, { ...LAMPARA_INICIO, ...m }).errores.length, JSON.stringify(m))
  // un solo nombre: sin separador (el mismo grabado que el nombre solo, sin corazón)
  const uno = hacerLampara(f, { ...LAMPARA_INICIO, nombre2: "", fecha: "" })
  const conAmp = hacerLampara(f, { ...LAMPARA_INICIO, nombre2: "", fecha: "", separador: "&" })
  assert.deepEqual(uno.errores, [])
  assert.deepEqual(uno.piezas[0].grabado, conAmp.piezas[0].grabado)
  // una letra que falta en un nombre: aviso, y el resto sí sale
  const medio = hacerLampara(f, { ...LAMPARA_INICIO, nombre1: "Ana🎉" })
  assert.deepEqual(medio.errores, [])
  assert.ok(medio.avisos.some((x) => /no trae: 🎉\./.test(x)))
  // nombres largos en placa chica: aviso de letras chicas
  assert.ok(hacerLampara(f, { ...LAMPARA_INICIO, ancho: 80, alto: 80, largoRanura: 40, nombre1: "Maximiliano Alejandro", nombre2: "Guadalupe Fernanda" }).avisos.some((x) => /quedan de \d+ mm/.test(x)))
})
