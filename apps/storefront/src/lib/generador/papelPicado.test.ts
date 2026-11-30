// Pruebas: FUENTES_DIR=/ruta/@fontsource OPENTYPE_JS=/ruta/opentype.js npx tsx --tsconfig tsconfig.json --test src/lib/generador/papelPicado.test.ts
// (sin las fuentes locales se saltan)
import assert from "node:assert/strict"
import { existsSync, readFileSync } from "node:fs"
import { join } from "node:path"
import { test } from "node:test"

import { MAX_FIGURAS, MOTIVOS_PICADO, ORILLAS_PICADO, PICADO_INICIO, hacerPapelPicado } from "./papelPicado"
import { area, caja, desplazarC, exteriores } from "./poligonos"

const DIR = process.env.FUENTES_DIR || ""
const rutaDe = (id: string) => join(DIR, id, "files", `${id}-latin-400-normal.woff`)
const hay = !!DIR && existsSync(rutaDe("pacifico")) && !!process.env.OPENTYPE_JS
// eslint-disable-next-line @typescript-eslint/no-require-imports
const fuente = (id = "pacifico") => { const b = readFileSync(rutaDe(id)); return require(process.env.OPENTYPE_JS!).parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)) }
const areaTotal = (c: [number, number][][]) => c.reduce((s, p) => s + area(p), 0)

test("papel picado: una pieza de la medida pedida, con figuras, barrenos y nada más delgado que el puente", { skip: !hay }, () => {
  for (const id of ["pacifico", "anton"]) {
    const f = fuente(id)
    for (const motivo of MOTIVOS_PICADO.map((m) => m.id))
      for (const orilla of ORILLAS_PICADO.map((m) => m.id))
        for (const [ancho, alto, figura, puente, texto] of [[300, 220, 30, 2.5, "Día de Muertos"], [100, 80, 10, 1.5, ""], [600, 400, 60, 5, "¡Viva México!"], [200, 300, 25, 2, "Ana"]] as [number, number, number, number, string][]) {
          const caso = `${id} ${motivo} ${orilla} ${ancho}×${alto} figura ${figura} puente ${puente} «${texto}»`
          const r = hacerPapelPicado(f, { ...PICADO_INICIO, motivo, orilla, ancho, alto, figura, puente, texto })
          assert.deepEqual(r.errores, [], caso)
          const p = r.piezas[0]
          assert.equal(exteriores(p.corte).length, 1, `${caso}: en partes`)
          const c = caja(p.corte)
          assert.ok(Math.abs(c.x1 - c.x0 - ancho) < 0.5 && Math.abs(c.y1 - c.y0 - alto) < 0.5, `${caso}: mide ${(c.x1 - c.x0).toFixed(1)}×${(c.y1 - c.y0).toFixed(1)}`)
          // muchos huecos (figuras y barrenos)
          assert.ok(p.corte.length > 6, `${caso}: ${p.corte.length} contornos`)
          // nada más delgado que el puente: al abrir (quitar y volver a poner) un poco menos de medio puente
          // no se pierde casi nada. Con texto, las letras y sus puentes sólo aseguran max(1.6, 0.8·puente).
          const d = texto ? Math.max(0.8, puente * 0.4) - 0.05 : puente / 2 - 0.05
          const abierto = areaTotal(desplazarC(desplazarC(p.corte, -d), d))
          assert.ok(1 - abierto / areaTotal(p.corte) < 0.02, `${caso}: ${((1 - abierto / areaTotal(p.corte)) * 100).toFixed(1)} % delgado`)
          assert.equal(exteriores(desplazarC(p.corte, -d)).length, 1, `${caso}: algo delgado parte la pieza`)
        }
  }
})

test("papel picado: límite de figuras, tiempo, medidas raras y texto sin letras", { skip: !hay }, () => {
  const f = fuente()
  // el caso caro: hoja grande y texto con acentos y ¡ (las letras sueltas se unen)
  const t0 = Date.now()
  hacerPapelPicado(f, { ...PICADO_INICIO, ancho: 800, alto: 800, figura: 30, texto: "¡Viva México, señoras!" })
  assert.ok(Date.now() - t0 < 5000, `tardó ${Date.now() - t0} ms`)
  // muchas celdas: las figuras se separan hasta MAX_FIGURAS, repartidas por toda la hoja
  const r = hacerPapelPicado(f, { ...PICADO_INICIO, ancho: 800, alto: 800, figura: 10, texto: "" })
  assert.ok(r.avisos.some((a) => /se separaron/.test(a)))
  assert.ok(r.piezas[0].corte.length - 1 <= MAX_FIGURAS * 2 + 12, `${r.piezas[0].corte.length} contornos`)
  const c = r.piezas[0].corte.filter((q) => area(q) < 0).map((q) => caja([q]))
  assert.ok(Math.max(...c.map((k) => k.y1)) > 600 && Math.min(...c.map((k) => k.y0)) < 200, "las figuras cubren la hoja")
  for (const m of [{ ancho: 50 }, { ancho: NaN }, { alto: 900 }, { puente: 1 }, { figura: 5 }, { figura: 200 }, { texto: "🎉" }])
    assert.ok(hacerPapelPicado(f, { ...PICADO_INICIO, ...m }).errores.length, JSON.stringify(m))
  const medio = hacerPapelPicado(f, { ...PICADO_INICIO, texto: "Ana 🎉" })
  assert.deepEqual(medio.errores, [])
  assert.ok(medio.avisos.some((a) => /no trae: 🎉\./.test(a)))
})

test("papel picado: textos que dejan muchas partes sueltas (¡¡¡, iii) no tardan", { skip: !hay }, () => {
  for (const id of ["kaushan-script", "dancing-script"]) {
    if (!existsSync(rutaDe(id))) continue
    const f = fuente(id)
    for (const texto of ["¡¡¡¡¡¡¡¡¡¡¡¡¡¡¡!!!!!!!!!!!!!!!", "iiiiiiiiiiiiiiiiiiiiiiiiiiiiii"]) {
      const t0 = Date.now()
      const r = hacerPapelPicado(f, { ...PICADO_INICIO, ancho: 800, alto: 800, figura: 266, puente: 1.5, texto })
      assert.ok(Date.now() - t0 < 2500, `${id} «${texto}»: tardó ${Date.now() - t0} ms`)
      assert.deepEqual(r.errores, [])
    }
  }
})
