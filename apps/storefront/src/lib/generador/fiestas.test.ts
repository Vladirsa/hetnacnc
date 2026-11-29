// Pruebas: FUENTES_DIR=/ruta/@fontsource OPENTYPE_JS=/ruta/opentype.js npx tsx --tsconfig tsconfig.json --test src/lib/generador/fiestas.test.ts
// (sin las fuentes locales se saltan las que llevan texto)
import assert from "node:assert/strict"
import { existsSync, readFileSync } from "node:fs"
import { join } from "node:path"
import { test } from "node:test"

import { CORONA_INICIO, FORMAS_CORONA, LETRERO_FIESTA_INICIO, TEMPORADAS, hacerCoronaReyes, hacerLetreroFiesta, medidasCierre, temporadasEnOrden } from "./fiestas"
import { caja, desplazarC, exteriores } from "./poligonos"

const DIR = process.env.FUENTES_DIR || ""
const rutaDe = (id: string, peso = 400) => join(DIR, id, "files", `${id}-latin-${peso}-normal.woff`)
const hay = !!DIR && existsSync(rutaDe("pacifico")) && !!process.env.OPENTYPE_JS
// eslint-disable-next-line @typescript-eslint/no-require-imports
const fuente = (id = "pacifico", peso = 400) => { const b = readFileSync(rutaDe(id, peso)); return require(process.env.OPENTYPE_JS!).parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)) }

test("las temporadas salen de la que viene a la más lejana", () => {
  const orden = temporadasEnOrden(new Date(2026, 10, 29)).map((t) => t.id)
  assert.deepEqual(orden.slice(0, 3), ["anio-nuevo", "reyes", "san-valentin"])
  assert.equal(temporadasEnOrden(new Date(2027, 0, 2))[0].id, "reyes")
  assert.ok(orden.indexOf("cumple") > orden.indexOf("madres"), "las de todo el año van al final")
})

test("letrero de cada temporada: una pieza, nada de menos de 1.6 mm y con sus palitos", { skip: !hay }, () => {
  for (const [id, peso] of [["pacifico", 400], ["anton", 400]] as [string, number][]) {
    const f = fuente(id, peso)
    for (const t of TEMPORADAS)
      for (const ancho of [90, 150, 300])
        for (const palitos of [0, 1, 2]) {
          const caso = `${id} ${t.id} ${ancho} ${palitos}`
          const r = hacerLetreroFiesta(f, { ...LETRERO_FIESTA_INICIO, texto: t.texto, adorno: t.adorno, ancho, palitos })
          assert.deepEqual(r.errores, [], caso)
          const p = r.piezas[0]
          assert.equal(exteriores(p.corte).length, 1, `${caso}: en partes`)
          assert.equal(exteriores(desplazarC(p.corte, -0.8)).length, 1, `${caso}: algo de menos de 1.6 mm`)
          const c = caja(p.corte)
          if (palitos) assert.ok(c.y1 - c.y0 > LETRERO_FIESTA_INICIO.largoPalito, `${caso}: sin palitos`)
        }
  }
  // emojis: se avisa que la letra no los trae
  const r = hacerLetreroFiesta(fuente(), { ...LETRERO_FIESTA_INICIO, texto: "Feliz 🎉 2027" })
  assert.ok(r.avisos.some((a) => /no trae/.test(a)))
})

test("corona de Reyes: mide la cabeza más el traslape, la pestaña entra en la ranura y queda trabada", { skip: !hay }, () => {
  const f = fuente()
  for (const forma of FORMAS_CORONA.map((x) => x.id))
    for (const [cabeza, hoja] of [[520, 600], [560, 600], [420, 1000], [640, 400]]) {
      const o = { ...CORONA_INICIO, forma, cabeza, hoja }
      const r = hacerCoronaReyes(f, o)
      const caso = `${forma} ${cabeza} ${hoja}`
      assert.deepEqual(r.errores, [], caso)
      const m = medidasCierre(o.alto * 0.42)
      assert.ok(m.cuello < m.ranura && m.ranura < m.flecha, "cuello < ranura < flecha")
      let util = 0
      for (const p of r.piezas) {
        assert.equal(exteriores(p.corte).length, 1, `${caso}: en partes`)
        assert.equal(exteriores(desplazarC(p.corte, -0.8)).length, 1, `${caso}: algo delgado`)
        const c = caja(p.corte)
        assert.ok(c.x1 - c.x0 <= hoja + 0.01, `${caso}: no cabe en la hoja`)
        util += c.x1 - c.x0 - m.largoPestana - o.traslape
      }
      // lo que rodea la cabeza: el largo de cada tira menos su traslape
      assert.ok(Math.abs(util - cabeza) < 0.5, `${caso}: rodea ${util.toFixed(1)} mm`)
      assert.equal(r.piezas.length, cabeza + o.traslape + 16 <= hoja ? 1 : 2, caso)
    }
  assert.ok(hacerCoronaReyes(f, { ...CORONA_INICIO, cabeza: 200 }).errores.length)
})
