// Pruebas: FUENTES_DIR=/ruta/@fontsource OPENTYPE_JS=/ruta/opentype.js npx tsx --tsconfig tsconfig.json --test src/lib/generador/separador.test.ts
// (sin las fuentes locales se saltan)
import assert from "node:assert/strict"
import { existsSync, readFileSync } from "node:fs"
import { join } from "node:path"
import { test } from "node:test"

import { ADORNOS_SEPARADOR, FORMAS_SEPARADOR, MARGEN_SEPARADOR, MAX_SEPARADORES, SEPARADOR_INICIO, hacerSeparadores } from "./separador"
import { area, caja, ccw, desplazarC, exteriores, restarC } from "./poligonos"

const DIR = process.env.FUENTES_DIR || ""
const rutaDe = (id: string) => join(DIR, id, "files", `${id}-latin-400-normal.woff`)
const hay = !!DIR && existsSync(rutaDe("pacifico")) && !!process.env.OPENTYPE_JS
// eslint-disable-next-line @typescript-eslint/no-require-imports
const fuente = (id = "pacifico") => { const b = readFileSync(rutaDe(id)); return require(process.env.OPENTYPE_JS!).parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)) }
const areaTotal = (c: [number, number][][]) => c.reduce((s, p) => s + area(p), 0)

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
  // en filas de 10 (una fila de 40 no cabe en la cama de un láser), sin encimarse
  assert.ok(muchos.ancho < 10 * (SEPARADOR_INICIO.ancho + 6) && muchos.alto > 3 * SEPARADOR_INICIO.largo, `${muchos.ancho}×${muchos.alto}`)
  const cajas = muchos.piezas.map((p) => caja(p.corte))
  for (let i = 0; i < cajas.length; i++) for (let j = i + 1; j < cajas.length; j++) {
    const a = cajas[i], b = cajas[j]
    assert.ok(a.x1 <= b.x0 || b.x1 <= a.x0 || a.y1 <= b.y0 || b.y1 <= a.y0, `se enciman ${i} y ${j}`)
  }
  // un nombre sin letras se salta con aviso; los demás sí salen
  const salta = hacerSeparadores(f, { ...SEPARADOR_INICIO, nombres: ["Ana", "🎉", "Luis", "\u200e"] })
  assert.deepEqual(salta.errores, [])
  assert.equal(salta.piezas.length, 2)
  assert.ok(salta.avisos.some((a) => /Se saltaron.*🎉/.test(a)))
  // un nombre con "/" es un nombre (no dos renglones) y "/" solo no da un error vacío
  assert.equal(hacerSeparadores(f, { ...SEPARADOR_INICIO, nombres: ["Ana", "/"] }).piezas.length, 2)
  assert.ok(hacerSeparadores(f, { ...SEPARADOR_INICIO, nombres: ["🎉"] }).errores.every(Boolean))
  // el barreno más grande con decimales
  assert.deepEqual(hacerSeparadores(f, { ...SEPARADOR_INICIO, ancho: 33, largo: 100, barreno: 11.5 }).errores, [])
  assert.ok(muchos.avisos.some((a) => /Sólo se usan los primeros/.test(a)))
  const medio = hacerSeparadores(f, { ...SEPARADOR_INICIO, nombres: ["Ana🎉"] })
  assert.deepEqual(medio.errores, [])
  assert.ok(medio.avisos.some((a) => /no trae: 🎉\./.test(a)))
  // sin frase el nombre sale más alto: a lo ancho de la tira (el texto va girado) ocupa más
  const o = { ...SEPARADOR_INICIO, nombres: ["Ana"], adorno: "ninguno" as const }
  const con = hacerSeparadores(f, o), sin = hacerSeparadores(f, { ...o, frase: "" })
  const cx = (q: [number, number][]) => (caja([q]).x0 + caja([q]).x1) / 2
  const xCentro = (caja(con.piezas[0].corte).x0 + caja(con.piezas[0].corte).x1) / 2
  // con frase, el nombre es lo que queda a la derecha de la frase (la frase va a la izquierda)
  const nombreCon = con.piezas[0].grabado.filter((q) => cx(q) > xCentro - 5)
  const anchoDe = (cs: [number, number][][]) => caja(cs).x1 - caja(cs).x0
  assert.ok(anchoDe(sin.piezas[0].grabado) > anchoDe(nombreCon) * 1.2, `${anchoDe(sin.piezas[0].grabado).toFixed(1)} contra ${anchoDe(nombreCon).toFixed(1)}`)
})
