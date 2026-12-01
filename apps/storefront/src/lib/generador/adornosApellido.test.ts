// Pruebas: FUENTES_DIR=/ruta/@fontsource OPENTYPE_JS=/ruta/opentype.js npx tsx --tsconfig tsconfig.json --test src/lib/generador/adornosApellido.test.ts
// (sin las fuentes locales se saltan, como las de llaveros)
import assert from "node:assert/strict"
import { existsSync, readFileSync } from "node:fs"
import { join } from "node:path"
import { test } from "node:test"

import { ADORNO_CALADO_PERSONALIZADO, LETRAS_PERSONALIZADO, marcosDe } from "@/lib/impresion/personalizados-laser"
import { area } from "./poligonos"
import { ADORNO_INICIO, ADORNOS_CALADO, CALADO_INICIO, FORMAS_ADORNO, MARCOS_CALADO, hacerAdornos } from "./adornosApellido"
import { desplazarC, exteriores } from "./navidad2d"
import { FUENTES } from "./fuentes"

const DIR = process.env.FUENTES_DIR || ""
const rutaDe = (id: string, peso = 400) => join(DIR, id, "files", `${id}-latin-${peso}-normal.woff`)
const hay = !!DIR && existsSync(rutaDe("anton")) && !!process.env.OPENTYPE_JS
// eslint-disable-next-line @typescript-eslint/no-require-imports
const fuente = (id = "anton", peso = 400) => { const b = readFileSync(rutaDe(id, peso)); return require(process.env.OPENTYPE_JS!).parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)) }

const dentro = ([x, y]: [number, number], pol: [number, number][]) => {
  let d = false
  for (let i = 0, j = pol.length - 1; i < pol.length; j = i++) {
    const [xi, yi] = pol[i], [xj, yj] = pol[j]
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) d = !d
  }
  return d
}

test("cada forma: una sola pieza por apellido, con puentes, y el texto sobre material", { skip: !hay }, () => {
  const f = fuente()
  for (const { id } of FORMAS_ADORNO)
    for (const ancho of [60, 90, 200]) {
      const r = hacerAdornos(f, ["Rivera", "Sánchez", "De la Garza"], { ...ADORNO_INICIO, forma: id, ancho })
      assert.deepEqual(r.errores, [], id)
      assert.equal(r.piezas.length, 3)
      for (const p of r.piezas) {
        const caso = `${id} ${ancho} ${p.apellido}`
        assert.equal(exteriores(p.corte).length, 1, `${caso}: piezas sueltas`)
        assert.equal(exteriores(desplazarC(p.corte, -ADORNO_INICIO.puente * 0.49)).length, 1, `${caso}: cuello de menos del puente`)
        assert.ok(p.grabado.length > 0, caso)
        // cada punto del texto cae dentro del material (no en un calado ni fuera)
        const ext = exteriores(p.corte)[0], huecos = p.corte.filter((c) => c !== ext)
        for (const c of p.grabado) for (const pt of c) assert.ok(dentro(pt, ext) && !huecos.some((h) => dentro(pt, h)), `${caso}: texto fuera del material`)
        assert.ok(p.altoLetra > (ancho >= 90 ? 6 : 3), `${caso}: letra de ${p.altoLetra.toFixed(1)} mm`)
      }
    }
})

test("sin apellidos o con medidas raras avisa en vez de hacer una pieza", { skip: !hay }, () => {
  const f = fuente()
  assert.ok(hacerAdornos(f, ["  "], ADORNO_INICIO).errores.length)
  assert.ok(hacerAdornos(f, ["Rivera"], { ...ADORNO_INICIO, ancho: 10 }).errores.length)
  // letra cursiva y renglones vacíos también salen
  const r = hacerAdornos(fuente("pacifico"), ["Rivera"], { ...ADORNO_INICIO, arriba: "", abajo: "" })
  assert.deepEqual(r.errores, [])
  assert.ok(r.piezas[0].grabado.length > 0)
})

test("calado: cada marco con cada adorno sale de una sola pieza, con nombres cursivos o de molde", { skip: !hay }, () => {
  // (las letras que se venden y Anton, que sigue en la herramienta)
  for (const id of [...LETRAS_PERSONALIZADO.map((l) => l.id), "anton"]) {
    const f = fuente(id, FUENTES.find((x) => x.id === id)!.peso)
    for (const m of MARCOS_CALADO)
      for (const a of ADORNOS_CALADO)
        for (const ancho of [70, 120]) {
          const r = hacerAdornos(f, ["Rocío", "Familia López", "Ana"], { ...ADORNO_INICIO, ancho }, { ...CALADO_INICIO, marco: m.id, adorno: a.id })
          assert.deepEqual(r.errores, [])
          for (const p of r.piezas) {
            const caso = `${id} ${m.id} ${a.id} ${ancho} ${p.apellido}`
            assert.equal(exteriores(p.corte).length, 1, `${caso}: piezas sueltas`)
            // ningún trazo ni unión de menos de 1.6 mm (las letras no se quiebran)
            assert.equal(exteriores(desplazarC(p.corte, -0.8)).length, 1, `${caso}: algo queda de menos de 1.6 mm`)
          }
        }
  }
})

test("calado con un nombre que la letra no trae (emoji): avisa y no rompe el cálculo", { skip: !hay }, () => {
  const g = globalThis as unknown as { alert?: (m: string) => void }
  const antes = g.alert
  let alertas = 0
  g.alert = () => alertas++
  try {
    for (const nombre of ["🎄", "❤️", "​"]) {
      const r = hacerAdornos(fuente("pacifico"), [nombre], ADORNO_INICIO, CALADO_INICIO)
      assert.ok(r.errores.length || r.avisos.some((a) => /no trae/.test(a)) || nombre === "​", nombre)
    }
    assert.equal(alertas, 0, "clipper no debe fallar (saca ventanas de alerta)")
  } finally {
    g.alert = antes
  }
})

test("calado con dos renglones (Fernanda & / Alejandro): una pieza y letras más grandes que en un renglón", { skip: !hay }, () => {
  const f = fuente("pacifico")
  for (const marco of ["aro", "gota"] as const) {
    const uno = hacerAdornos(f, ["Fernanda & Alejandro"], ADORNO_INICIO, { ...CALADO_INICIO, marco, adorno: "ninguno" }).piezas[0]
    const dos = hacerAdornos(f, ["Fernanda & / Alejandro"], ADORNO_INICIO, { ...CALADO_INICIO, marco, adorno: "ninguno" }).piezas[0]
    assert.equal(exteriores(dos.corte).length, 1, marco)
    assert.ok(dos.altoLetra > uno.altoLetra * 1.2, `${marco}: ${dos.altoLetra.toFixed(1)} contra ${uno.altoLetra.toFixed(1)} mm`)
  }
})

test("calado: un renglón que sólo trae / no cuenta y uno sin letras no deja riel suelto", { skip: !hay }, () => {
  const f = fuente("pacifico")
  assert.ok(hacerAdornos(f, ["/", " // ", " / "], ADORNO_INICIO, CALADO_INICIO).errores.length)
  const r = hacerAdornos(f, ["🎉 / Ana"], ADORNO_INICIO, CALADO_INICIO)
  const solo = hacerAdornos(f, ["Ana"], ADORNO_INICIO, CALADO_INICIO)
  assert.ok(r.avisos.some((a) => /no trae/.test(a)))
  assert.ok(!r.avisos.some((a) => /0\.0 mm/.test(a)))
  assert.equal(exteriores(r.piezas[0].corte).length, 1)
  // el renglón sin letras no cuenta: la pieza es la misma que con "Ana" sola
  assert.deepEqual(r.piezas[0].corte, solo.piezas[0].corte)
})

test("adornos: un nombre sólo de emojis se salta con aviso y los demás sí salen", { skip: !hay }, () => {
  const f = fuente("pacifico")
  for (const calado of [CALADO_INICIO, undefined]) {
    const r = hacerAdornos(f, ["Ana", "🎉", "Luis"], ADORNO_INICIO, calado)
    assert.deepEqual(r.errores, [])
    assert.equal(r.piezas.length, 2)
    assert.ok(r.avisos.some((a) => /Se saltaron.*🎉/.test(a)))
    assert.ok(hacerAdornos(f, ["🎉"], ADORNO_INICIO, calado).errores.length)
  }
})

test("calado: la a, la e y la o conservan su hueco (si no, la letra es una mancha)", { skip: !hay }, () => {
  for (const l of LETRAS_PERSONALIZADO) {
    const f = fuente(l.id, FUENTES.find((x) => x.id === l.id)!.peso)
    // (cada tamaño con los marcos que se ofrecen en él)
    for (const t of ADORNO_CALADO_PERSONALIZADO.tamanos) for (const { id: marco } of marcosDe(t)) {
      const ancho = t.ancho
      const huecos = (n: string, m: typeof marco, w: number) => hacerAdornos(f, [n], { ...ADORNO_INICIO, ancho: w }, { ...CALADO_INICIO, marco: m, adorno: "ninguno" }).piezas[0].corte.filter((c) => area(c) < -1).length
      // los huecos de "Ieo" (los de la e y la o; en Cinzel, de mayúsculas, sólo la O) son los mismos
      // que en un adorno enorme, donde nada se cierra
      const esperados = huecos("Ieo", "aro", 300) - huecos("I", "aro", 300)
      const quedan = huecos("Ieo", marco, ancho) - huecos("I", marco, ancho)
      assert.ok(quedan >= esperados, `${l.id} ${marco} ${ancho}: ${quedan} de ${esperados} huecos`)
    }
  }
})

test("nombre todo en mayúsculas (en cursiva se avisa)", async () => {
  const { todoMayusculas } = await import("./adornosApellido")
  for (const si of ["MISS MALOU", "RIVERA", "PÉREZ / ÑAÑEZ"]) assert.ok(todoMayusculas(si), si)
  for (const no of ["Miss Malou", "Rivera", "AB", "123", "DJ ana"]) assert.ok(!todoMayusculas(no), no)
})
