// Pruebas: FUENTES_DIR=/ruta/@fontsource OPENTYPE_JS=/ruta/opentype.js npx tsx --tsconfig tsconfig.json --test src/lib/generador/fiestas.test.ts
// (sin las fuentes locales se saltan las que llevan texto)
import assert from "node:assert/strict"
import { existsSync, readFileSync } from "node:fs"
import { join } from "node:path"
import { test } from "node:test"

import { CORONA_INICIO, FORMAS_CORONA, LETRERO_FIESTA_INICIO, bandaCorona, hacerCoronaReyes, posRanuras, hacerLetreroFiesta, medidasCierre, temporadasEnOrden, domingoDePascua, diaDelPadre } from "./fiestas"
import { area, caja, desplazarC, exteriores } from "./poligonos"

const areaTotal = (c: [number, number][][]) => c.reduce((s, p) => s + area(p), 0)
/** Lo que se pierde al abrir 0.8 mm (quitar y volver a poner): las partes de menos de 1.6 mm. */
const delgado = (c: [number, number][][]) => 1 - areaTotal(desplazarC(desplazarC(c, -0.8), 0.8)) / areaTotal(c)

const DIR = process.env.FUENTES_DIR || ""
const rutaDe = (id: string, peso = 400) => join(DIR, id, "files", `${id}-latin-${peso}-normal.woff`)
const hay = !!DIR && existsSync(rutaDe("pacifico")) && !!process.env.OPENTYPE_JS
// eslint-disable-next-line @typescript-eslint/no-require-imports
const fuente = (id = "pacifico", peso = 400) => { const b = readFileSync(rutaDe(id, peso)); return require(process.env.OPENTYPE_JS!).parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)) }

test("las temporadas salen de la que viene a la más lejana", () => {
  const orden = temporadasEnOrden(new Date(2026, 10, 29)).map((t) => t.id)
  assert.deepEqual(orden.slice(0, 4), ["guadalupe", "anio-nuevo", "reyes", "san-valentin"])
  assert.equal(temporadasEnOrden(new Date(2027, 0, 2))[0].id, "reyes")
  // el Año Nuevo lleva el año que viene
  assert.equal(temporadasEnOrden(new Date(2026, 10, 29)).find((t) => t.id === "anio-nuevo")!.texto, "Feliz / 2027")
  assert.equal(temporadasEnOrden(new Date(2027, 0, 1))[0].texto, "Feliz / 2027")
  assert.equal(temporadasEnOrden(new Date(2027, 0, 2)).find((t) => t.id === "anio-nuevo")!.texto, "Feliz / 2028")
  assert.ok(orden.indexOf("cumple") > orden.indexOf("madres"), "las de todo el año van al final")
  // fechas que cambian: Pascua y Día del Padre (tercer domingo de junio)
  assert.deepEqual(domingoDePascua(2027), [3, 28])
  assert.deepEqual(domingoDePascua(2026), [4, 5])
  assert.deepEqual(domingoDePascua(2028), [4, 16])
  assert.deepEqual(domingoDePascua(2030), [4, 21])
  assert.deepEqual(diaDelPadre(2027), [6, 20])
  assert.deepEqual(diaDelPadre(2026), [6, 21])
  assert.deepEqual(diaDelPadre(2025), [6, 15])
  // a mediados de marzo de 2027 la que sigue es Semana Santa; el 29 de marzo ya pasó
  assert.equal(temporadasEnOrden(new Date(2027, 2, 15))[0].id, "pascua")
  assert.equal(temporadasEnOrden(new Date(2027, 2, 29))[0].id, "nino")
  // la graduación lleva el año que viene
  assert.equal(temporadasEnOrden(new Date(2027, 6, 16)).find((t) => t.id === "graduacion")!.texto, "Generación / 2028")
  assert.equal(temporadasEnOrden(new Date(2027, 5, 26)).find((t) => t.id === "graduacion")!.texto, "Generación / 2027")
})

test("letrero de cada temporada: una pieza, nada de menos de 1.6 mm y con sus palitos", { skip: !hay }, () => {
  for (const [id, peso] of [["pacifico", 400], ["anton", 400]] as [string, number][]) {
    const f = fuente(id, peso)
    for (const t of temporadasEnOrden(new Date(2026, 10, 29)))
      for (const ancho of [60, 90, 150, 300])
        for (const palitos of [0, 1, 2]) {
          const caso = `${id} ${t.id} ${ancho} ${palitos}`
          const r = hacerLetreroFiesta(f, { ...LETRERO_FIESTA_INICIO, texto: t.texto, adorno: t.adorno, ancho, palitos })
          assert.deepEqual(r.errores, [], caso)
          const p = r.piezas[0]
          assert.equal(exteriores(p.corte).length, 1, `${caso}: en partes`)
          assert.ok(r.ancho <= ancho * 1.012 && r.ancho > ancho * 0.85, `${caso}: mide ${r.ancho.toFixed(0)} mm de ancho`)
          assert.equal(exteriores(desplazarC(p.corte, -0.8)).length, 1, `${caso}: algo de menos de 1.6 mm parte la pieza`)
          assert.ok(delgado(p.corte) < 0.02, `${caso}: ${(delgado(p.corte) * 100).toFixed(1)} % de partes delgadas`)
          if (palitos) {
            const sin = hacerLetreroFiesta(f, { ...LETRERO_FIESTA_INICIO, texto: t.texto, adorno: t.adorno, ancho, palitos: 0 })
            // bajan el largo pedido desde lo más bajo del letrero (lo que entra en el pastel)
            const baja = r.alto - sin.alto
            assert.ok(Math.abs(baja - LETRERO_FIESTA_INICIO.largoPalito) < 0.5, `${caso}: los palitos bajan ${baja.toFixed(1)} mm`)
            assert.ok(r.avisos.some((a) => /Para pastel/.test(a)), `${caso}: falta el aviso del pastel`)
          } else assert.ok(!r.avisos.some((a) => /Para pastel/.test(a)), `${caso}: aviso del pastel sin palitos`)
        }
  }
  // emojis: se avisa que la letra no los trae
  const r = hacerLetreroFiesta(fuente(), { ...LETRERO_FIESTA_INICIO, texto: "Feliz 🎉 2027" })
  assert.ok(r.avisos.some((a) => /no trae: 🎉\./.test(a)))
  // un renglón sin ninguna letra que la tipografía traiga es error (no una pieza vacía ni a medias)
  for (const texto of ["🎉", "❤️ / Ana & Luis", "Sofía / 🎉", "\u200b / Ana"]) assert.ok(hacerLetreroFiesta(fuente(), { ...LETRERO_FIESTA_INICIO, texto }).errores.length, texto)
  assert.ok(hacerLetreroFiesta(fuente(), { ...LETRERO_FIESTA_INICIO, texto: "Uno / Dos / Tres" }).errores.length)
  assert.ok(hacerLetreroFiesta(fuente(), { ...LETRERO_FIESTA_INICIO, palitos: NaN }).errores.length)
})

test("los puentes sólo van a donde hay material: nada cuelga al vacío", { skip: !hay }, () => {
  const casos: [string, string, number, string][] = [["dancing-script", "i", 300, "ninguno"], ["kaushan-script", "i", 150, "ninguno"], ["pacifico", "i", 600, "ninguno"], ["pacifico", "Feliz / 2027", 60, "estrellas"], ["anton", "Ana & Luis", 65, "estrellas"], ["kaushan-script", "¡Feliz Año Nuevo!", 600, "ninguno"]]
  for (const [id, texto, ancho, adorno] of casos) {
    if (!existsSync(rutaDe(id))) continue
    const r = hacerLetreroFiesta(fuente(id), { ...LETRERO_FIESTA_INICIO, texto, ancho, palitos: 0, adorno: adorno as typeof LETRERO_FIESTA_INICIO.adorno })
    const caso = `${id} «${texto}» ${ancho}`
    assert.deepEqual(r.errores, [], caso)
    assert.ok(r.alto < ancho * 0.9, `${caso}: mide ${r.alto.toFixed(0)} mm de alto`)
    assert.equal(exteriores(r.piezas[0].corte).length, 1, `${caso}: en partes`)
  }
})

test("corona de Reyes: rodea la cabeza pedida, la pestaña entra en la ranura y queda trabada", { skip: !hay }, () => {
  const f = fuente()
  for (const forma of FORMAS_CORONA.map((x) => x.id))
    for (const [cabeza, hoja] of [[520, 600], [560, 600], [420, 1000], [640, 400]]) {
      const o = { ...CORONA_INICIO, forma, cabeza, hoja }
      const r = hacerCoronaReyes(f, o)
      const caso = `${forma} ${cabeza} ${hoja}`
      assert.deepEqual(r.errores, [], caso)
      const m = medidasCierre(bandaCorona(o))
      let util = 0
      for (const p of r.piezas) {
        assert.equal(exteriores(p.corte).length, 1, `${caso}: en partes`)
        assert.equal(exteriores(desplazarC(p.corte, -0.8)).length, 1, `${caso}: algo delgado`)
        // tres ranuras: más altas que el cuello de la pestaña y más bajas que la flecha (la flecha traba)
        const ranuras = p.corte.filter((q) => area(q) < 0)
        assert.equal(ranuras.length, 3, `${caso}: ranuras`)
        for (const q of ranuras) {
          const alto = caja([q]).y1 - caja([q]).y0
          assert.ok(alto > m.cuello && alto < m.flecha, `${caso}: ranura de ${alto.toFixed(1)} mm`)
        }
        const c = caja(p.corte)
        assert.ok(c.x1 - c.x0 <= hoja + 0.01, `${caso}: no cabe en la hoja`)
        util += c.x1 - c.x0 - m.largoPestana - posRanuras(o.traslape)[1]
      }
      // lo que rodea la cabeza: el largo de cada tira hasta la pestaña, menos hasta la ranura del medio
      assert.ok(Math.abs(util - cabeza) < 0.5, `${caso}: rodea ${util.toFixed(1)} mm`)
      assert.equal(r.piezas.length, cabeza + posRanuras(o.traslape)[1] + m.largoPestana <= hoja ? 1 : 2, caso)
    }
  assert.ok(hacerCoronaReyes(f, { ...CORONA_INICIO, cabeza: 200 }).errores.length)
  assert.ok(hacerCoronaReyes(f, { ...CORONA_INICIO, puntas: NaN }).errores.length)
  // perlas en picos angostos (cabeza chica, muchas puntas): no se sueltan
  for (const [cabeza, alto, puntas] of [[380, 110, 14], [380, 160, 11], [450, 130, 14], [450, 160, 13]]) {
    const r = hacerCoronaReyes(f, { ...CORONA_INICIO, forma: "perlas", cabeza, alto, puntas })
    for (const p of r.piezas) assert.equal(exteriores(p.corte).length, 1, `perlas ${cabeza} ${alto} ${puntas}`)
  }
  // en dos partes se reparten las puntas pedidas
  const dos = hacerCoronaReyes(f, { ...CORONA_INICIO, puntas: 7, hoja: 400 })
  assert.equal(dos.piezas.length, 2)
})
