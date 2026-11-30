// Pruebas: FUENTES_DIR=/ruta/@fontsource OPENTYPE_JS=/ruta/opentype.js npx tsx --tsconfig tsconfig.json --test src/lib/generador/regla.test.ts
// (sin las fuentes locales se saltan)
import assert from "node:assert/strict"
import { existsSync, readFileSync } from "node:fs"
import { join } from "node:path"
import { test } from "node:test"

import { GRUESO_MARCA, MARGEN_REGLA, MAX_REGLAS, REGLA_INICIO, hacerReglas } from "./regla"
import { area, caja, ccw, desplazarC, exteriores, restarC } from "./poligonos"

const DIR = process.env.FUENTES_DIR || ""
const rutaDe = (id: string) => join(DIR, id, "files", `${id}-latin-400-normal.woff`)
const hay = !!DIR && existsSync(rutaDe("anton")) && !!process.env.OPENTYPE_JS
// eslint-disable-next-line @typescript-eslint/no-require-imports
const fuente = (id = "anton") => { const b = readFileSync(rutaDe(id)); return require(process.env.OPENTYPE_JS!).parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)) }
const areaTotal = (c: [number, number][][]) => c.reduce((s, p) => s + area(p), 0)

test("regla: marcas a cada milímetro exacto desde el 0, una regla por nombre y todo dentro", { skip: !hay }, () => {
  for (const id of ["anton", "pacifico"]) {
    const f = fuente(id)
    for (const [largo, ancho, barreno] of [[15, 32, true], [30, 40, false], [10, 25, true], [40, 60, true]] as [number, number, boolean][]) {
      const caso = `${id} ${largo} cm ${ancho} mm ${barreno ? "con" : "sin"} barreno`
      const r = hacerReglas(f, { ...REGLA_INICIO, largo, ancho, barreno, nombres: ["Sofía", "Maximiliano Alejandro", "Ana"] })
      assert.deepEqual(r.errores, [], caso)
      assert.equal(r.piezas.length, 3, caso)
      for (const p of r.piezas) {
        assert.equal(exteriores(p.corte).length, 1, `${caso}: en partes`)
        assert.equal(p.corte.length, barreno ? 2 : 1, `${caso}: barreno`)
        const c = caja(p.corte)
        assert.ok(Math.abs(c.y1 - c.y0 - ancho) < 0.05, `${caso}: ancho ${c.y1 - c.y0}`)
        // las marcas: rectángulos de GRUESO_MARCA de ancho que tocan la orilla de arriba, uno por milímetro
        const marcas = p.grabado.filter((q) => { const k = caja([q]); return Math.abs(k.x1 - k.x0 - GRUESO_MARCA) < 1e-6 && Math.abs(k.y1 - c.y1) < 1e-6 })
        assert.equal(marcas.length, largo * 10 + 1, `${caso}: ${marcas.length} marcas`)
        const xs = marcas.map((q) => (caja([q]).x0 + caja([q]).x1) / 2).sort((a, b) => a - b)
        // el 0 a MARGEN_REGLA de la orilla y cada marca a 1 mm exacto de la anterior
        assert.ok(Math.abs(xs[0] - c.x0 - MARGEN_REGLA) < 1e-6, `${caso}: el 0 está a ${xs[0] - c.x0} mm`)
        for (let i = 1; i < xs.length; i++) assert.ok(Math.abs(xs[i] - xs[i - 1] - 1) < 1e-6, `${caso}: marca ${i}`)
        // centímetros más largos que medios y medios más largos que milímetros
        const alto = (i: number) => { const k = caja([marcas.find((q) => Math.abs((caja([q]).x0 + caja([q]).x1) / 2 - xs[i]) < 1e-6)!]); return k.y1 - k.y0 }
        assert.ok(alto(10) > alto(5) && alto(5) > alto(1), `${caso}: largos de las marcas`)
        // el grabado no se sale de la regla (ni una marca de 0.35 mm corrida)
        assert.ok(areaTotal(restarC(p.grabado.map(ccw), desplazarC(p.corte, 0.01))) < 0.005, `${caso}: grabado fuera`)
        // el nombre está grabado: hay grabado en la zona del nombre, abajo de los números
        const enZona = p.grabado.filter((q) => { const k = caja([q]); return k.y1 <= c.y0 + ancho * 0.36 && k.y0 >= c.y0 + ancho * 0.08 })
        assert.ok(enZona.length > 0, `${caso}: sin nombre`)
      }
    }
  }
})

test("regla: medidas raras, nombres sin letras y de más", { skip: !hay }, () => {
  const f = fuente()
  for (const [m, re] of [[{ largo: 9 }, /largo/], [{ largo: 15.5 }, /largo/], [{ largo: NaN }, /largo/], [{ largo: 41 }, /largo/], [{ ancho: 20 }, /ancho/], [{ ancho: NaN }, /ancho/], [{ nombres: [] }, /nombre/], [{ nombres: ["\u{1F389}"] }, /no trae/], [{ nombres: [" ", "\u200b"] }, /nombre/]] as [Partial<typeof REGLA_INICIO>, RegExp][]) {
    const e = hacerReglas(f, { ...REGLA_INICIO, ...m }).errores
    assert.equal(e.length, 1, JSON.stringify(m))
    assert.match(e[0], re, JSON.stringify(m))
  }
  const muchos = hacerReglas(f, { ...REGLA_INICIO, nombres: Array.from({ length: MAX_REGLAS + 3 }, (_, i) => `Niño ${i}`) })
  assert.equal(muchos.piezas.length, MAX_REGLAS)
  assert.ok(muchos.avisos.some((a) => /Sólo se usan los primeros/.test(a)))
  const salta = hacerReglas(f, { ...REGLA_INICIO, nombres: ["Ana", "🎉", "Luis"] })
  assert.equal(salta.piezas.length, 2)
  assert.ok(salta.avisos.some((a) => /Se saltaron/.test(a)))
  // en filas que caben en una cama de 600 mm, sin encimarse
  const c = muchos.piezas.map((p) => caja(p.corte))
  assert.ok(muchos.ancho <= 600, `${muchos.ancho} mm de ancho`)
  for (let i = 0; i < c.length; i++) for (let j = i + 1; j < c.length; j++) assert.ok(c[i].x1 <= c[j].x0 || c[j].x1 <= c[i].x0 || c[i].y1 <= c[j].y0 || c[j].y1 <= c[i].y0, `se enciman ${i} y ${j}`)
})
