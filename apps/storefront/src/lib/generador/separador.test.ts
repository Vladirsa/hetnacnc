// Pruebas: FUENTES_DIR=/ruta/@fontsource OPENTYPE_JS=/ruta/opentype.js npx tsx --tsconfig tsconfig.json --test src/lib/generador/separador.test.ts
// (sin las fuentes locales se saltan)
import assert from "node:assert/strict"
import { existsSync, readFileSync } from "node:fs"
import { join } from "node:path"
import { test } from "node:test"

import { ADORNOS_SEPARADOR, FORMAS_SEPARADOR, MARGEN_SEPARADOR, MAX_SEPARADORES, SEPARADOR_INICIO, hacerSeparadores } from "./separador"
import { area, caja, desplazarC, exteriores, restarC } from "./poligonos"

const DIR = process.env.FUENTES_DIR || ""
const rutaDe = (id: string) => join(DIR, id, "files", `${id}-latin-400-normal.woff`)
const hay = !!DIR && existsSync(rutaDe("pacifico")) && !!process.env.OPENTYPE_JS
// eslint-disable-next-line @typescript-eslint/no-require-imports
const fuente = (id = "pacifico") => { const b = readFileSync(rutaDe(id)); return require(process.env.OPENTYPE_JS!).parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)) }
const areaTotal = (c: [number, number][][]) => c.reduce((s, p) => s + area(p), 0)
const ccw = (q: [number, number][]) => (area(q) < 0 ? [...q].reverse() : q)

test("separador: uno por nombre, de la medida pedida, con barreno y el grabado dentro de la tira", { skip: !hay }, () => {
  for (const id of ["pacifico", "anton"]) {
    const f = fuente(id)
    for (const forma of FORMAS_SEPARADOR.map((x) => x.id))
      for (const adorno of ADORNOS_SEPARADOR.map((x) => x.id))
        for (const [ancho, largo, barreno] of [[45, 160, 5], [25, 100, 0], [100, 300, 35], [30, 300, 3]]) {
          const caso = `${id} ${forma} ${adorno} ${ancho}×${largo} ⌀${barreno}`
          const r = hacerSeparadores(f, { ...SEPARADOR_INICIO, forma, adorno, ancho, largo, barreno, nombres: ["Sofía", "Maximiliano Alejandro", "Ana"] })
          assert.deepEqual(r.errores, [], caso)
          assert.equal(r.piezas.length, 3, caso)
          for (const p of r.piezas) {
            assert.equal(exteriores(p.corte).length, 1, `${caso}: en partes`)
            const c = caja(p.corte)
            assert.ok(Math.abs(c.x1 - c.x0 - ancho) < 0.3 && Math.abs(c.y1 - c.y0 - largo) < 0.3, `${caso}: mide ${(c.x1 - c.x0).toFixed(1)}×${(c.y1 - c.y0).toFixed(1)}`)
            assert.equal(p.corte.length, barreno ? 2 : 1, `${caso}: barreno`)
            assert.ok(p.grabado.length, `${caso}: sin grabado`)
            // el grabado no se sale de la tira adelgazada el margen ni pisa el barreno
            const dentro = desplazarC(p.corte, -(MARGEN_SEPARADOR - 0.5))
            assert.ok(areaTotal(restarC(p.grabado.map(ccw), dentro)) < 0.5, `${caso}: grabado fuera`)
          }
        }
  }
})

test("separador: medidas raras, nombres sin letras y de más", { skip: !hay }, () => {
  const f = fuente()
  for (const m of [{ ancho: 20 }, { ancho: NaN }, { largo: 50 }, { largo: 400 }, { ancho: 80, largo: 150 }, { barreno: 2 }, { barreno: 30 }, { barreno: NaN }, { nombres: [] }, { nombres: [" ", "​"] }, { nombres: ["🎉"] }, { frase: "🎉" }])
    assert.ok(hacerSeparadores(f, { ...SEPARADOR_INICIO, ...m }).errores.length, JSON.stringify(m))
  const muchos = hacerSeparadores(f, { ...SEPARADOR_INICIO, nombres: Array.from({ length: MAX_SEPARADORES + 5 }, (_, i) => `Niño ${i}`) })
  assert.equal(muchos.piezas.length, MAX_SEPARADORES)
  assert.ok(muchos.avisos.some((a) => /Sólo se usan los primeros/.test(a)))
  const medio = hacerSeparadores(f, { ...SEPARADOR_INICIO, nombres: ["Ana🎉"] })
  assert.deepEqual(medio.errores, [])
  assert.ok(medio.avisos.some((a) => /no trae: 🎉\./.test(a)))
  // sin frase: el nombre ocupa más
  const con = hacerSeparadores(f, { ...SEPARADOR_INICIO, nombres: ["Ana"] }), sin = hacerSeparadores(f, { ...SEPARADOR_INICIO, nombres: ["Ana"], frase: "" })
  assert.ok(caja(sin.piezas[0].grabado).x1 - caja(sin.piezas[0].grabado).x0 >= caja(con.piezas[0].grabado).x1 - caja(con.piezas[0].grabado).x0 - 0.5)
})
