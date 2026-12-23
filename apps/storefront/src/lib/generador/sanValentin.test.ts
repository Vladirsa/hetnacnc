// Corazón con dos nombres, caja para rosas o chocolates y portarretrato de pareja.
// FUENTE_TTF=<ttf> OPENTYPE_JS=<opentype.js> npx tsx --tsconfig tsconfig.json --test src/lib/generador/sanValentin.test.ts
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { test } from "node:test"

import type { Maquina, ResultadoArmado } from "./armada"
import type { P } from "./geo2d"
import { area, caja, circulo, desplazarC, exteriores, moverC, restarC, unirC } from "./poligonos"
import { type ProcesoCorte, PROCESOS_DE, REGLAS_PROCESO } from "./procesoCorte"
import { CAJA_REGALO_INICIO, CORAZON_INICIO, PORTARRETRATO_INICIO, centrosQueCaben, hacerCajaRegalo, hacerCorazon, hacerPortarretrato } from "./sanValentin"

const b = readFileSync(process.env.FUENTE_TTF!)
// eslint-disable-next-line @typescript-eslint/no-require-imports
const f = require(process.env.OPENTYPE_JS!).parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength))

const maquina = (p: ProcesoCorte, e?: number, calado = false): Maquina => {
  const espesor = e ?? (p === "plasma" ? 1.9 : p === "fibra" ? 1.21 : 3), r = REGLAS_PROCESO[p]
  return { calado: calado || !r.graba, espesor, holgura: r.holgura, minimo: r.minimoMm(espesor), fresa: p === "router" ? 3.175 : 0 }
}
const suma = (c: P[][]) => c.reduce((s, p) => s + area(p), 0)
const mide = (c: P[][]) => { const k = caja(c); return [k.x1 - k.x0, k.y1 - k.y0] }
const pieza = (r: ResultadoArmado, n: string) => r.piezas.find((p) => p.nombre === n)!

function revisar(r: ResultadoArmado, m: Maquina, que: string) {
  assert.deepEqual(r.errores, [], que)
  assert.ok(r.vista && r.vista.figuras.length, `${que}: sin vista`)
  for (const p of r.piezas) {
    assert.equal(exteriores(p.corte).length, 1, `${que}: ${p.nombre} en partes`)
    assert.equal(exteriores(desplazarC(p.corte, -m.minimo * 0.3)).filter((q) => area(q) > 6 * m.minimo ** 2).length, 1, `${que}: ${p.nombre} con un cuello delgado`)
    if (p.grabado.length) assert.ok(Math.abs(suma(restarC(p.grabado, p.corte))) < 0.5, `${que}: ${p.nombre} graba afuera`)
  }
  const total = r.piezas.reduce((s, p) => s + area(exteriores(p.corte)[0]), 0)
  assert.ok(Math.abs(suma(unirC(r.piezas.map((p) => exteriores(p.corte)[0]))) - total) < total * 1e-4, `${que}: piezas encimadas`)
  const k = caja(r.dibujo.trazos.map((t) => t.pts))
  assert.ok(k.x0 > -0.01 && k.y0 > -0.01, `${que}: fuera de la hoja`)
}
/** Lleva la pieza a su lugar: la esquina `x` (0 izquierda, 1 derecha) y el piso en cero. */
const aCero = (c: P[][], lado: 0 | 1): P[][] => { const k = caja(c); return moverC(c, lado ? -k.x1 : -k.x0, -k.y0) }

test("corazón en dos mitades: embonan sin encimarse y la perilla no sale al jalar", () => {
  for (const p of PROCESOS_DE["corazon-nombres"]) for (const union of ["rompecabezas", "latido"] as const) for (const ancho of [120, 160, 300, 600]) for (const barreno of [false, true]) {
    const m = maquina(p), o = { ...CORAZON_INICIO, ...m, union, ancho, barreno }, r = hacerCorazon(f, o), que = `${p} ${union} ${ancho}`
    revisar(r, m, que)
    // armadas: la izquierda empieza en 0 y la derecha termina en el ancho
    const a = [exteriores(aCero(r.piezas[0].corte, 0))[0]], q = [exteriores(moverC(aCero(r.piezas[1].corte, 1), ancho, 0))[0]]
    const encima = suma(a) + suma(q) - suma(unirC([...a, ...q]))
    assert.ok(encima < 0.05, `${que}: se enciman ${encima} mm²`)
    // la rendija entre las dos es la holgura (más lo que se quita en las esquinas): creciendo cada una media holgura, se tocan en toda la línea
    assert.equal(exteriores(desplazarC([...a, ...q], m.holgura / 2 + 0.03)).length, 1, que)
    // al separarlas 3 mm hacia los lados, la perilla choca; el latido no se traba
    const jala = moverC(q, 3, 0), choque = suma(a) + suma(jala) - suma(unirC([...a, ...jala]))
    if (union === "rompecabezas") assert.ok(choque > 1, `${que}: no traba (${choque})`)
    if (barreno) for (const z of r.piezas) assert.ok(z.corte.some((c) => { const [w, h] = mide([c]); return Math.abs(w - 4) < 0.05 && Math.abs(h - 4) < 0.05 }), `${que}: sin barreno`)
  }
  assert.match(hacerCorazon(f, { ...CORAZON_INICIO, nombre1: " ", nombre2: "" }).errores[0], /nombre/)
  assert.match(hacerCorazon(f, { ...CORAZON_INICIO, ...maquina("plasma", 4.76), ancho: 40 }).errores[0], /Latido/)
})

test("corazón de pie y cruzado: la pestaña entra en la base con su holgura", () => {
  for (const p of PROCESOS_DE["corazon-nombres"]) for (const modelo of ["pie", "cruzado"] as const) for (const ancho of [160, 250, 500]) for (const calado of [false, true]) {
    const m = maquina(p, undefined, calado), r = hacerCorazon(f, { ...CORAZON_INICIO, ...m, modelo, ancho }), que = `${p} ${modelo} ${ancho}`
    revisar(r, m, que)
    const c = r.piezas[0].corte, k = caja(c), base = pieza(r, "Base").corte
    // el ancho de la pestaña, a media altura de ella
    const tira = restarC(c, [[[k.x0 - 1, k.y0 + m.espesor / 2], [k.x1 + 1, k.y0 + m.espesor / 2], [k.x1 + 1, k.y1 + 1], [k.x0 - 1, k.y1 + 1]]]), [T] = mide(tira)
    const ext = exteriores(base)[0]
    // la ranura es el hueco más ancho de la base sin contar letras
    const [w, h] = mide([base.filter((q) => q !== ext).sort((x, y) => mide([y])[0] - mide([x])[0])[0]]), alivio = m.fresa ? m.fresa : 0.02
    if (!m.calado) {
      assert.ok(w - T >= 2 * m.holgura - 0.02 && w - T <= 2 * m.holgura + alivio, `${que}: ranura ${w}, pestaña ${T}`)
      if (modelo === "pie") assert.ok(h - m.espesor >= 2 * m.holgura - 0.02 && h - m.espesor <= 2 * m.holgura + alivio, `${que}: grueso ${h}`)
      else assert.ok(Math.abs(w - h) < 0.05, `${que}: la cruz no es pareja`)
    }
    if (modelo === "cruzado") {
      // una abre desde abajo y la otra desde arriba, y entre las dos pasan de la mitad
      const cx = (k.x0 + k.x1) / 2, q = r.piezas[1].corte, kq = caja(q), cq = (kq.x0 + kq.x1) / 2
      const lleno = (s: P[][], x: number, y0: number) => { const y: number[] = []; for (let i = 0; i < 400; i++) { const yy = y0 + i * (ancho / 400), g = circulo(x, yy, 0.05, 8); if (suma(restarC([g], s)) < 1e-4) y.push(yy - y0) } return y }
      const abajo = lleno(c, cx, k.y0), arriba = lleno(q, cq, kq.y0)
      assert.ok(abajo.length && arriba.length && Math.min(...abajo) > Math.max(...arriba) - ancho / 200, `${que}: no se cruzan (${Math.min(...abajo)} / ${Math.max(...arriba)})`)
    }
  }
})

test("caja rectangular: la charola descansa en los soportes y caben las que se piden", () => {
  for (const p of PROCESOS_DE["caja-rosas"]) for (const para of ["rosas", "chocolates"] as const) for (const [columnas, filas] of [[1, 1], [4, 3], [6, 6]]) for (const tapa of ["ventana", "lisa", "sin"] as const) for (const calado of [false, true]) {
    if (columnas === 1 && (tapa === "ventana" || para === "chocolates")) continue
    const m = maquina(p, 3, calado), o = { ...CAJA_REGALO_INICIO, ...m, para, columnas, filas, tapa, ...(para === "chocolates" ? { pieza: 35, alto: 36 } : {}) }, r = hacerCajaRegalo(f, o), que = `${p} ${para} ${columnas}x${filas} ${tapa}`
    revisar(r, m, que)
    const n = columnas * filas, ch = pieza(r, "Charola").corte
    assert.equal(ch.length - 1, n, que)
    assert.equal(r.datos![0][1], String(n))
    const [W, D] = mide([exteriores(ch)[0]]), [w1, h1] = mide(pieza(r, "Soporte largo 1").corte), [w2, h2] = mide(pieza(r, "Soporte corto 1").corte)
    // los largos van de pared a pared y los cortos caben entre los dos largos
    assert.ok(h1 === h2 && w1 <= W + 0.5 && w2 <= D + 0.8 - 2 * m.espesor, `${que}: soportes`)
    // las piezas no chocan entre sí ni con la pared
    const hoyos = ch.filter((q) => area(q) < 0).map((q) => caja([q])).map((k) => [(k.x0 + k.x1) / 2, (k.y0 + k.y1) / 2]), k = caja([exteriores(ch)[0]])
    for (const [i, [x, y]] of hoyos.entries()) {
      assert.ok(x - k.x0 >= o.pieza / 2 - 0.5 && k.x1 - x >= o.pieza / 2 - 0.5 && y - k.y0 >= o.pieza / 2 - 0.5 && k.y1 - y >= o.pieza / 2 - 0.5, `${que}: pega en la pared`)
      for (const [x2, y2] of hoyos.slice(i + 1)) assert.ok(Math.hypot(x - x2, y - y2) >= o.pieza - 0.01, `${que}: se enciman`)
    }
    // la tapa por dentro entra en la caja
    if (tapa !== "sin") { const [a, c] = mide([exteriores(pieza(r, "Tapa por dentro").corte)[0]]); assert.ok(a <= W + 0.01 && c <= D + 0.01, que) }
  }
})

test("caja de corazón: los aros suman el alto y el escalón sostiene la charola", () => {
  for (const p of PROCESOS_DE["caja-rosas"]) for (const para of ["rosas", "chocolates"] as const) for (const ancho of [260, 400]) for (const tapa of ["ventana", "lisa"] as const) {
    const m = maquina(p, 6), o = { ...CAJA_REGALO_INICIO, ...m, para, forma: "corazon" as const, ancho, tapa, ...(para === "chocolates" ? { pieza: 35, alto: 36 } : {}) }, r = hacerCajaRegalo(f, o), que = `${p} ${para} ${ancho} ${tapa}`
    revisar(r, m, que)
    const aros = r.piezas.filter((q) => /^Aro/.test(q.nombre)).length
    assert.ok(aros * 6 >= o.alto && aros * 6 < o.alto + 12, `${que}: ${aros} aros`)
    const hueco = (n: string) => Math.abs(area(pieza(r, n).corte.filter((q) => area(q) < 0)[0])), ch = pieza(r, "Charola").corte
    const llena = area(exteriores(ch)[0])
    assert.ok(llena < hueco("Aro 1") && llena > hueco("Aro con escalón 1"), `${que}: la charola se cae`)
    assert.equal(String(ch.length - 1), r.datos![0][1], que)
  }
  assert.match(hacerCajaRegalo(f, { ...CAJA_REGALO_INICIO, forma: "corazon", alto: 300, espesor: 2 }).errores[0], /aros/)
  assert.match(hacerCajaRegalo(f, { ...CAJA_REGALO_INICIO, alto: 40 }).errores[0], /alto/)
  assert.match(hacerCajaRegalo(f, { ...CAJA_REGALO_INICIO, columnas: 0 }).errores[0], /columnas/)
  assert.match(hacerCajaRegalo(f, { ...CAJA_REGALO_INICIO, columnas: 2.5 }).errores[0], /columnas/)
  assert.deepEqual(centrosQueCaben([], 10), [])
})

test("portarretrato: la foto entra, la ventana la tapa y las tres capas caben en la base", () => {
  for (const p of PROCESOS_DE["portarretrato-pareja"]) for (const modelo of ["una", "dos", "tira"] as const) for (const ventana of ["corazon", "recta"] as const) for (const adorno of ["arriba", "orilla", "ninguno"] as const) for (const [fotoAncho, fotoAlto] of modelo === "tira" ? [[50, 150], [60, 200]] : [[100, 100], [100, 150], [180, 130]]) {
    const m = maquina(p), o = { ...PORTARRETRATO_INICIO, ...m, modelo, ventana, adorno, fotoAncho, fotoAlto }, r = hacerPortarretrato(f, o), que = `${p} ${modelo} ${ventana} ${adorno} ${fotoAncho}x${fotoAlto}`
    revisar(r, m, que)
    // las tres capas, en el mismo lugar: la foto cabe en el hueco y ninguna ventana se asoma fuera de ella
    const centro = aCero(pieza(r, "Centro con hueco para la foto").corte, 0), espalda = aCero(pieza(r, "Espalda").corte, 0), frente = aCero(pieza(r, "Frente").corte, 0)
    const [W, H] = mide(espalda), bolsas = restarC([[[0.01, m.espesor + 9], [W - 0.01, m.espesor + 9], [W - 0.01, H], [0.01, H]]], centro).filter((q) => mide([q])[0] > 20)
    assert.equal(bolsas.length, modelo === "dos" ? 2 : 1, que)
    for (const q of bolsas) { const [w, h] = mide([q]); assert.ok(Math.abs(w - fotoAncho - 1) < 0.05 && h >= fotoAlto, `${que}: hueco ${w} × ${h}`) }
    // (en calado, un nombre en cursiva es un hueco ancho pero bajo)
    const grandes = frente.filter((q) => area(q) < 0 && mide([q])[0] > 25 && mide([q])[1] > 36).map((q) => [...q].reverse())
    assert.equal(grandes.length, modelo === "tira" ? 3 : modelo === "dos" ? 2 : 1, que)
    assert.ok(suma(restarC(desplazarC(grandes, 2.5), bolsas)) < 0.05, `${que}: la foto no tapa la ventana`)
    // la ranura de la base recibe las tres capas
    const [, h] = mide([pieza(r, "Base").corte.filter((q) => area(q) < 0)[0]])
    assert.ok(h - 3 * m.espesor >= 2 * m.holgura - 0.02 && h - 3 * m.espesor <= 2 * m.holgura + (m.fresa || 0.02), `${que}: ranura ${h}`)
  }
  assert.match(hacerPortarretrato(f, { ...PORTARRETRATO_INICIO, modelo: "tira" }).errores[0], /tira/)
  assert.match(hacerPortarretrato(f, { ...PORTARRETRATO_INICIO, fotoAncho: 10 }).errores[0], /Ancho/)
})
