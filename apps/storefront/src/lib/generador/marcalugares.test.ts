// Pruebas: FUENTE_TTF=/ruta/fuente.ttf OPENTYPE_JS=/ruta/opentype.js npx tsx --tsconfig tsconfig.json --test src/lib/generador/marcalugares.test.ts
import assert from "node:assert/strict"
import { existsSync, readFileSync } from "node:fs"
import { test } from "node:test"

import type { P } from "./geo2d"
import { MARCALUGAR_INICIO as I, MAX_MARCALUGARES, TAM_MARCALUGAR, hacerMarcalugares, vistaMarcalugares, type OpcionesMarcalugar } from "./marcalugares"
import { area, caja, exteriores, restarC } from "./poligonos"
import { REGLAS_PROCESO } from "./procesoCorte"

const ruta = process.env.FUENTE_TTF || ""
const skip = !(process.env.OPENTYPE_JS && existsSync(ruta))
// eslint-disable-next-line @typescript-eslint/no-require-imports
const fuente = () => { const b = readFileSync(ruta); return require(process.env.OPENTYPE_JS!).parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)) }
const NOMBRES = ["Ana Sofía", "Luis", "Abuela Carmen", "Peggy Íñiguez", "Diego / Mesa 4"]
const base = { ...I, nombres: NOMBRES }
const MODELOS = ["placa", "letras", "servilletero", "copa"] as const
const tam = (m: (typeof MODELOS)[number]) => TAM_MARCALUGAR[m].inicio

function sanas(r: ReturnType<typeof hacerMarcalugares>, que: string) {
  assert.deepEqual(r.errores, [], que)
  for (const p of r.piezas) {
    assert.equal(exteriores(p.corte).length, 1, `${que} · ${p.nombre}: una sola pieza`)
    const fuera = restarC(p.grabado, p.corte).reduce((s, q) => s + Math.abs(area(q)), 0)
    assert.ok(fuera < 0.05, `${que} · ${p.nombre}: grabado fuera (${fuera.toFixed(2)} mm²)`)
  }
  const cs = r.piezas.map((p) => caja(p.corte))
  for (let i = 0; i < cs.length; i++) for (let j = 0; j < i; j++) assert.ok(cs[i].x0 >= cs[j].x1 || cs[j].x0 >= cs[i].x1 || cs[i].y0 >= cs[j].y1 || cs[j].y0 >= cs[i].y1, `${que}: encimadas`)
}

test("cada modelo, forma y adorno: piezas enteras y grabado adentro", { skip }, () => {
  const f = fuente()
  for (const modelo of MODELOS) for (const motivo of ["ninguno", "corazon", "corona", "cruz", "birrete", "estrella", "flor"] as const) {
    const r = hacerMarcalugares(f, { ...base, modelo, motivo, tam: tam(modelo) })
    sanas(r, `${modelo} ${motivo}`)
    assert.equal(r.piezas.length, NOMBRES.length * (modelo === "placa" || modelo === "letras" ? 2 : 1))
  }
  for (const forma of ["recta", "arco", "clasica"] as const) for (const mesas of [false, true]) sanas(hacerMarcalugares(f, { ...base, forma, mesas, tam: mesas ? 110 : 90 }), `${forma} ${mesas}`)
  for (const formaCopa of ["redonda", "corazon", "hexagonal"] as const) sanas(hacerMarcalugares(f, { ...base, modelo: "copa", formaCopa, tam: 65 }), formaCopa)
})

test("calados en plasma, 3D y router: piezas enteras y sin grabado", { skip }, () => {
  const f = fuente()
  for (const [p, espesor, fresa] of [["3d", 3, 0], ["plasma", 1.9, 0], ["plasma", 3.42, 0], ["router", 6, 3.175]] as const) for (const modelo of MODELOS) {
    const g = REGLAS_PROCESO[p]
    const r = hacerMarcalugares(f, { ...base, modelo, tam: TAM_MARCALUGAR[modelo].max * 0.7, calado: true, espesor, fresa, holgura: g.holgura, minimo: g.minimoMm(espesor) })
    sanas(r, `${p} ${modelo}`)
    assert.equal(r.dibujo.trazos.filter((t) => t.capa === "grabado").length, 0)
  }
})

test("números de mesa en plasma calibre 14: salen todos con el tamaño de inicio", { skip }, () => {
  const o: OpcionesMarcalugar = { ...I, mesas: true, desde: 1, hasta: 20, palabra: "", tam: TAM_MARCALUGAR.mesas.inicio, calado: true, espesor: 1.9, holgura: 0.8, minimo: 3 }
  const r = hacerMarcalugares(fuente(), o)
  sanas(r, "mesas")
  assert.equal(r.piezas.length, 40)
  assert.ok(!r.avisos.some((a) => /no sale/.test(a)), r.avisos.join(" | "))
  assert.ok(r.piezas[0].corte.length > 1, "el número está calado")
})

test("la lengüeta y las patas entran en la ranura con su holgura", { skip }, () => {
  const f = fuente()
  for (const modelo of ["placa", "letras"] as const) {
    const o = { ...I, modelo, tam: tam(modelo) }
    const r = hacerMarcalugares(f, o)
    const n = o.nombres.length
    for (let i = 0; i < n; i++) {
      const frente = r.piezas[i].corte, b = r.piezas[n + i].corte
      const y = caja(frente).y0
      // lo que mide lo que entra: puntos del borde de abajo
      const xs = frente.flat().filter((p: P) => p[1] < y + 0.01).map((p) => p[0]).sort((a, c) => a - c)
      const ran = b.filter((p) => area(p) < 0).map((p) => caja([p])).sort((a, c) => a.x0 - c.x0)
      assert.equal(xs.length, ran.length * 2, `${modelo} ${r.piezas[i].nombre}`)
      ran.forEach((k, j) => {
        assert.ok(Math.abs(k.x1 - k.x0 - (xs[2 * j + 1] - xs[2 * j]) - 2 * o.holgura) < 0.01)
        assert.ok(Math.abs(k.y1 - k.y0 - o.espesor - 2 * o.holgura) < 0.01)
        assert.ok(Math.abs(k.x0 - ran[0].x0 - (xs[2 * j] - xs[0])) < 0.01, "misma distancia entre patas")
      })
    }
  }
})

test("la letra sale pareja entre invitados", { skip }, () => {
  const r = hacerMarcalugares(fuente(), { ...I, motivo: "ninguno", nombres: ["Ana", "Abuela Carmen"] })
  const alto = (i: number) => { const k = caja(r.piezas[i].grabado); return k.y1 - k.y0 }
  assert.ok(Math.abs(alto(0) - alto(1)) / alto(1) < 0.1 || alto(0) / alto(1) < 2.1)
})

test("avisos y errores", { skip }, () => {
  const f = fuente()
  assert.ok(hacerMarcalugares(f, { ...I, nombres: ["", " "] }).errores.length)
  assert.ok(hacerMarcalugares(f, { ...I, tam: 10 }).errores.length)
  assert.ok(hacerMarcalugares(f, { ...I, modelo: "copa", tam: 50, tallo: 14 }).errores.length)
  assert.ok(hacerMarcalugares(f, { ...I, mesas: true, tam: 110, desde: 9, hasta: 3 }).errores.length)
  assert.match(hacerMarcalugares(f, { ...I, calado: true, minimo: 5 }).avisos.join(" "), /números de mesa/)
  const muchos = hacerMarcalugares(f, { ...I, nombres: Array.from({ length: 80 }, (_, i) => `Invitado ${i}`) })
  assert.equal(muchos.piezas.length, 2 * MAX_MARCALUGARES)
})

test("vista armada adentro de su cuadro", { skip }, () => {
  const f = fuente()
  for (const modelo of MODELOS) {
    const o = { ...base, modelo, tam: tam(modelo) }
    const v = vistaMarcalugares(hacerMarcalugares(f, o), o)!
    const k = caja(v.figuras.flatMap((x) => x.pts))
    assert.ok(k.x0 >= 0 && k.x1 <= v.ancho && k.y0 >= 0 && k.y1 <= v.alto, modelo)
  }
})
