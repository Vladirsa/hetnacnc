// Placa de casa, maceta, tabla de quesos, calavera, altar, adviento y nacimiento.
// FUENTE_TTF=<ttf> OPENTYPE_JS=<opentype.js> npx tsx --tsconfig tsconfig.json --test src/lib/generador/armados.test.ts
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { test } from "node:test"

import type { Maquina, ResultadoArmado } from "./armada"
import { MACETA_INICIO, PLACA_CASA_INICIO, TABLA_INICIO, descuentoDoblez, hacerMaceta, hacerPlacaCasa, hacerTablaQuesos } from "./casa"
import type { P } from "./geo2d"
import { area, caja, desplazarC, exteriores, restarC, unirC } from "./poligonos"
import { type ProcesoCorte, PROCESOS_DE, REGLAS_PROCESO } from "./procesoCorte"
import { ADVIENTO_INICIO, ALTAR_INICIO, CALAVERA_INICIO, NACIMIENTO_INICIO, hacerAdviento, hacerAltar, hacerCalavera, hacerNacimiento, medidasAltar, numerosAdviento } from "./temporada"

const b = readFileSync(process.env.FUENTE_TTF!)
// eslint-disable-next-line @typescript-eslint/no-require-imports
const f = require(process.env.OPENTYPE_JS!).parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength))

const maquina = (p: ProcesoCorte, e?: number): Maquina => {
  const espesor = e ?? (p === "plasma" ? 1.9 : p === "fibra" ? 1.21 : 3), r = REGLAS_PROCESO[p]
  return { calado: !r.graba, espesor, holgura: r.holgura, minimo: r.minimoMm(espesor), fresa: p === "router" ? 3.175 : 0 }
}
const suma = (c: P[][]) => c.reduce((s, p) => s + area(p), 0)

function revisar(r: ResultadoArmado, m: Maquina, que: string) {
  assert.deepEqual(r.errores, [], que)
  assert.ok(r.vista && r.vista.figuras.length, `${que}: sin vista`)
  for (const p of r.piezas) {
    assert.equal(exteriores(p.corte).length, 1, `${que}: ${p.nombre} en partes`)
    // al adelgazarla sigue entera: no hay cuellos delgados (los centros de letras chicas no cuentan)
    assert.equal(exteriores(desplazarC(p.corte, -m.minimo * 0.3)).filter((q) => area(q) > 6 * m.minimo ** 2).length, 1, `${que}: ${p.nombre} con un cuello delgado`)
    if (p.grabado.length) assert.ok(Math.abs(suma(restarC(p.grabado, p.corte))) < 0.5, `${que}: ${p.nombre} graba afuera`)
  }
  // ninguna encima de otra
  const total = r.piezas.reduce((s, p) => s + area(exteriores(p.corte)[0]), 0)
  assert.ok(Math.abs(suma(unirC(r.piezas.map((p) => exteriores(p.corte)[0]))) - total) < total * 1e-4, `${que}: piezas encimadas`)
  const k = caja(r.dibujo.trazos.map((t) => t.pts))
  assert.ok(k.x0 > -0.01 && k.y0 > -0.01, `${que}: fuera de la hoja`)
}
const sinPerdidas = (r: ResultadoArmado, que: string) => assert.ok(!r.avisos.some((a) => /no sale/.test(a)), `${que}: ${r.avisos}`)

test("placa de casa: cada estilo y forma en las cinco máquinas", () => {
  for (const p of PROCESOS_DE["placa-casa"]) for (const estilo of ["placa", "silueta", "capas"] as const) for (const forma of ["recta", "arco", "clasica", "ovalada"] as const) for (const numero of ["7", "128", "2048-B"]) {
    const m = maquina(p), r = hacerPlacaCasa(f, { ...PLACA_CASA_INICIO, ...m, estilo, forma, numero, ancho: 400 }), que = `${p} ${estilo} ${forma} ${numero}`
    revisar(r, m, que)
    sinPerdidas(r, que)
    // los dos barrenos salen, a la misma altura y simétricos
    const c = r.piezas[0].corte, ext = exteriores(c)[0], k = caja([ext])
    const hoyos = c.filter((q) => q !== ext && Math.abs(caja([q]).x1 - caja([q]).x0 - 6) < 0.05 && Math.abs(caja([q]).y1 - caja([q]).y0 - 6) < 0.05).map((q) => caja([q]))
    assert.equal(hoyos.length, 2, que)
    hoyos.sort((x, y) => x.x0 - y.x0)
    assert.ok(Math.abs(hoyos[0].x0 - k.x0 - (k.x1 - hoyos[1].x1)) < 0.05 && Math.abs(hoyos[0].y0 - hoyos[1].y0) < 0.01, que)
    if (estilo === "capas") assert.equal(r.piezas.length, 1 + [...numero].length, que)
  }
  assert.match(hacerPlacaCasa(f, { ...PLACA_CASA_INICIO, numero: " " }).errores[0], /número/)
  assert.match(hacerPlacaCasa(f, { ...PLACA_CASA_INICIO, ancho: 50 }).errores[0], /Ancho/)
})

test("maceta doblada: al doblarla da las medidas pedidas", () => {
  for (const espesor of [0.91, 1.9, 3.04]) for (const abre of [0, 30, 80]) {
    const m = maquina("plasma", espesor), o = { ...MACETA_INICIO, ...m, abre, texto: "128" }, r = hacerMaceta(f, o), que = `${espesor} mm, abre ${abre}`
    revisar(r, m, que)
    sinPerdidas(r, que)
    const bd = descuentoDoblez(espesor, abre, o.alto), S = Math.hypot(o.alto, abre)
    assert.ok(bd > 0 && bd < 2.2 * espesor, `${que}: descuento ${bd}`)
    // de orilla a orilla: piso + dos lados − un descuento por doblez
    assert.ok(Math.abs(r.ancho - (o.ancho + 2 * S - 2 * bd)) < 0.1, `${que}: ${r.ancho}`)
    assert.ok(Math.abs(r.alto - (o.fondo + 2 * S - 2 * bd)) < 0.1, `${que}: ${r.alto}`)
    const dobla = r.dibujo.trazos.filter((t) => t.capa === "doblez")
    assert.equal(dobla.length, 4)
    // los dobleces caen dentro de la lámina, no en el aire
    for (const d of dobla) { const [[x0, y0], [x1, y1]] = d.pts; const q = [[(x0 + x1) / 2 - 1, (y0 + y1) / 2 - 1], [(x0 + x1) / 2 + 1, (y0 + y1) / 2 - 1], [(x0 + x1) / 2 + 1, (y0 + y1) / 2 + 1], [(x0 + x1) / 2 - 1, (y0 + y1) / 2 + 1]] as P[]; assert.ok(Math.abs(suma(restarC([q], r.piezas[0].corte))) < 0.01, que) }
  }
  // a 90°, radio interior de un grueso y K = 0.42: 4T − (π/2)(1.42T)
  assert.ok(Math.abs(descuentoDoblez(2, 0, 100) - (8 - (Math.PI / 2) * 2.84)) < 1e-9)
})

test("maceta soldada: cinco placas que casan", () => {
  const m = maquina("plasma", 4.76), o = { ...MACETA_INICIO, ...m, armado: "soldada" as const, texto: "" }, r = hacerMaceta(f, o)
  revisar(r, m, "soldada")
  const W = (n: string) => { const k = caja(r.piezas.find((p) => p.nombre === n)!.corte); return [k.x1 - k.x0, k.y1 - k.y0] }
  assert.deepEqual(W("Frente").map(Math.round), W("Atrás").map(Math.round))
  // los lados van por dentro de frente y atrás
  assert.ok(Math.abs(W("Lado izquierdo")[0] - (o.fondo - 2 * m.espesor + 2 * o.abre)) < 0.01)
  assert.ok(Math.abs(W("Piso")[0] - (o.ancho - 2 * m.espesor)) < 0.01 && Math.abs(W("Piso")[1] - (o.fondo - 2 * m.espesor)) < 0.01)
  assert.ok(hacerMaceta(f, { ...o, dren: 0 }).avisos.some((a) => /Sin barrenos/.test(a)))
})

test("tabla de quesos: la ranura y el nombre no se tocan ni pasan por el hoyo", () => {
  for (const p of PROCESOS_DE["tabla-quesos"]) for (const forma of ["pala", "recta", "redonda"] as const) for (const ancho of [150, 220, 350]) {
    const m = maquina(p, 18), r = hacerTablaQuesos(f, { ...TABLA_INICIO, ...m, forma, ancho }), que = `${p} ${forma} ${ancho}`
    revisar(r, m, que)
    const con = r.piezas[0], canal = [...con.grabado].sort((x, y) => Math.abs(area(y)) - Math.abs(area(x)))[0], resto = con.grabado.filter((q) => q !== canal)
    assert.ok(resto.length > 5, que)
    assert.ok(Math.abs(suma(restarC(resto, desplazarC([canal], -3)))) < 0.5, `${que}: el nombre toca la ranura`)
    assert.ok(Math.abs(suma(restarC([canal], desplazarC(con.corte, -4)))) < 0.5, `${que}: la ranura pasa por la orilla o el hoyo`)
  }
})

test("calavera: modelos y tocados en las cinco máquinas, y las patas entran en la base", () => {
  for (const p of PROCESOS_DE.calavera) for (const modelo of ["pie", "cruzada"] as const) for (const tocado of ["ninguno", "flores", "sombrero"] as const) for (const alto of [150, 200, 400]) for (const calado of [true, false]) {
    const m = { ...maquina(p) }; m.calado = m.calado || calado
    const r = hacerCalavera(f, { ...CALAVERA_INICIO, ...m, modelo, tocado, alto }), que = `${p} ${modelo} ${tocado} ${alto}`
    revisar(r, m, que)
    const k = caja(r.piezas[0].corte)
    assert.ok(Math.abs(k.y1 - k.y0 - alto - (modelo === "pie" ? m.espesor : 0)) < 0.6, `${que}: mide ${k.y1 - k.y0}`)
    // los ojos siempre salen
    assert.ok((m.calado ? r.piezas[0].corte.length - 1 : r.piezas[0].grabado.length) >= 3, `${que}: sin cara`)
  }
})

test("altar: cada lengüeta tiene su mortaja y nada se encima ya armado", () => {
  for (const p of PROCESOS_DE.altar) for (const niveles of [2, 3, 7]) for (const motivo of ["calaveras", "flores", "rombos"] as const) for (const espesor of [3, 6]) {
    const m = { ...maquina(p, espesor), calado: true }, o = { ...ALTAR_INICIO, ...m, niveles, motivo, ancho: 300, alto: 60, fondo: 70 }, r = hacerAltar(f, o), que = `${p} ${niveles} ${motivo} ${espesor}`
    revisar(r, m, que)
    const { e, orilla } = medidasAltar(o)
    // dos costados, repisa y frente por nivel, y el arco
    assert.equal(r.piezas.length, 2 + 2 * niveles + 1, que)
    const costado = r.piezas[0].corte, ext = exteriores(costado)[0], k = caja([ext]), hoyos = costado.filter((q) => q !== ext).map((q) => caja([q]))
    assert.equal(hoyos.length, 2 * niveles, que)
    // vista de lado: repisas y frentes, con su lengüeta en la mortaja y sin encimarse
    const rect = (x0: number, y0: number, x1: number, y1: number): P[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]
    const lados: P[][] = []
    for (let i = 1; i <= niveles; i++) {
      const y = i * o.alto - orilla, x0 = (i - 1) * o.fondo + orilla, W = (n: string) => { const q = caja(r.piezas.find((z) => z.nombre === n)!.corte); return [q.x1 - q.x0, q.y1 - q.y0] }
      const [aR, fR] = W(`Repisa ${i}`), [aF, hF] = W(`Frente ${i}`)
      assert.ok(Math.abs(aR - o.ancho) < 0.01 && Math.abs(aF - o.ancho) < 0.01, `${que}: las lengüetas llegan al ras`)
      lados.push(rect(x0, y - e, x0 + fR, y), rect(x0, y - e - hF, x0 + e, y - e))
      for (const [X0, Y0, X1, Y1] of [[x0, y - e, x0 + fR, y], [x0, y - e - hF, x0 + e, y - e]]) {
        const h = hoyos.find((q) => (q.x0 - k.x0 + q.x1 - k.x0) / 2 > X0 - 0.01 && (q.x0 + q.x1) / 2 - k.x0 < X1 + 0.01 && (q.y0 + q.y1) / 2 - k.y0 > Y0 - 0.01 && (q.y0 + q.y1) / 2 - k.y0 < Y1 + 0.01)
        assert.ok(h, `${que}: nivel ${i} sin mortaja`)
        // el grueso entra con su holgura
        assert.ok(Math.abs(Math.min(h.x1 - h.x0, h.y1 - h.y0) - (e + 2 * m.holgura)) < (m.fresa ? m.fresa : 0.02), que)
      }
    }
    assert.ok(Math.abs(suma(unirC(lados)) - lados.reduce((s, q) => s + area(q), 0)) < 0.1, `${que}: se enciman`)
    // y nada se sale del costado
    const base = [ext].map((q) => q.map(([x, y]) => [x - k.x0, y - k.y0] as P))
    assert.ok(Math.abs(suma(restarC(lados, base))) < 0.1, `${que}: sale del costado`)
  }
})

test("adviento: 24 números, en orden o revueltos", () => {
  assert.deepEqual([...numerosAdviento(true)].sort((x, y) => x - y), numerosAdviento(false))
  assert.notDeepEqual(numerosAdviento(true), numerosAdviento(false))
  for (const columnas of [3, 4, 6, 8]) {
    const m = maquina("co2"), r = hacerAdviento(f, { ...ADVIENTO_INICIO, ...m, columnas }), que = `cajonera ${columnas}`
    revisar(r, m, que)
    const nums = r.piezas.filter((p) => /^Frente \d+$/.test(p.nombre))
    assert.deepEqual(nums.map((p) => +p.nombre.split(" ")[1]), numerosAdviento(false), que)
    assert.ok(nums.every((p) => p.grabado.length), que)
    // el cajoncito cabe en su hueco
    const k = caja(nums[0].corte)
    assert.ok(k.x1 - k.x0 < ADVIENTO_INICIO.tam - 1, que)
  }
  for (const p of PROCESOS_DE["adviento-arbol"]) for (const tam of [45, 60]) for (const revueltos of [false, true]) {
    const m = maquina(p), r = hacerAdviento(f, { ...ADVIENTO_INICIO, ...m, modelo: "arbol", tam: p === "plasma" ? tam + 25 : tam, revueltos }), que = `árbol ${p} ${tam}`
    revisar(r, m, que)
    assert.equal(r.piezas.length, 26, que)
    // 24 barrenos en el árbol, uno por ficha
    assert.equal(r.piezas[0].corte.length - 1, 24, que)
  }
  assert.match(hacerAdviento(f, { ...ADVIENTO_INICIO, ...maquina("router") }).errores[0], /láser/)
})

test("nacimiento: portal y figuras en las cinco máquinas", () => {
  for (const p of PROCESOS_DE.nacimiento) {
    const m = maquina(p)
    for (const tam of [260, 400, 900]) for (const texto of ["", "Familia Rivera"]) revisar(hacerNacimiento(f, { ...NACIMIENTO_INICIO, ...m, tam, texto }), m, `portal ${p} ${tam} ${texto}`)
    for (const tam of [120, 200, 600]) {
      const r = hacerNacimiento(f, { ...NACIMIENTO_INICIO, ...m, modelo: "figuras", tam })
      revisar(r, m, `figuras ${p} ${tam}`)
      assert.equal(r.piezas.length, 16)
    }
  }
  assert.equal(hacerNacimiento(f, { ...NACIMIENTO_INICIO, modelo: "figuras", tam: 120, reyes: false, angel: false, oveja: false }).piezas.length, 6)
})
