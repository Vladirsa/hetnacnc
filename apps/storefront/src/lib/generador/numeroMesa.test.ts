// Pruebas: FUENTE_TTF=/ruta/fuente.ttf OPENTYPE_JS=/ruta/opentype.js npx tsx --tsconfig tsconfig.json --test src/lib/generador/numeroMesa.test.ts
import assert from "node:assert/strict"
import { existsSync, readFileSync } from "node:fs"
import { test } from "node:test"

import { MOTIVOS_MESA, redondear } from "./marcalugares"
import { NUMERO_INICIO as I, TAM_NUMERO, hacerNumeroMesa, vistaNumeroMesa, type OpcionesNumero } from "./numeroMesa"
import { area, caja, exteriores, restarC } from "./poligonos"
import { REGLAS_PROCESO } from "./procesoCorte"

const ruta = process.env.FUENTE_TTF || ""
const skip = !(process.env.OPENTYPE_JS && existsSync(ruta))
// eslint-disable-next-line @typescript-eslint/no-require-imports
const fuente = () => { const b = readFileSync(ruta); return require(process.env.OPENTYPE_JS!).parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)) }
const MODELOS = ["pie", "aro", "pica"] as const

function sanas(o: OpcionesNumero, que: string) {
  const r = hacerNumeroMesa(fuente(), o)
  assert.deepEqual(r.errores, [], que)
  for (const p of r.piezas) {
    assert.equal(exteriores(p.corte).length, 1, `${que} · ${p.nombre}: una sola pieza`)
    assert.ok(restarC(p.grabado, p.corte).reduce((s, q) => s + Math.abs(area(q)), 0) < 0.05, `${que} · ${p.nombre}: grabado fuera`)
  }
  // el número no cuelga de un cuello más delgado que lo que aguanta la máquina
  assert.equal(exteriores(redondear(r.frente!.corte, o.minimo / 2)).length, 1, `${que}: cuello delgado`)
  const cs = r.piezas.map((p) => caja(p.corte))
  for (let i = 0; i < cs.length; i++) for (let j = 0; j < i; j++) assert.ok(cs[i].x0 >= cs[j].x1 || cs[j].x0 >= cs[i].x1 || cs[i].y0 >= cs[j].y1 || cs[j].y0 >= cs[i].y1, `${que}: encimadas`)
  return r
}

test("cada modelo con varios números y adornos: piezas enteras y firmes", { skip }, () => {
  for (const modelo of MODELOS) {
    const tam = TAM_NUMERO[modelo].inicio
    for (const numero of ["15", "XV", "1", "18", "50", "80", "7", "2027"]) sanas({ ...I, modelo, tam, numero }, `${modelo} ${numero}`)
    for (const { id } of MOTIVOS_MESA) {
      const r = sanas({ ...I, modelo, tam, motivo: id }, `${modelo} ${id}`)
      assert.ok(!r.avisos.some((a) => /adorno no sale/.test(a)), `${modelo} ${id}`)
    }
  }
})

test("en las cinco máquinas, con su mínimo y su holgura", { skip }, () => {
  for (const [p, espesor, fresa] of [["co2", 3, 0], ["fibra", 1.52, 0], ["3d", 3, 0], ["plasma", 1.9, 0], ["plasma", 3.42, 0], ["router", 6, 3.175]] as const) for (const modelo of MODELOS) {
    const g = REGLAS_PROCESO[p]
    const r = sanas({ ...I, modelo, tam: Math.min(TAM_NUMERO[modelo].max, 300), calado: !g.graba, espesor, fresa, holgura: g.holgura, minimo: g.minimoMm(espesor) }, `${p} ${modelo}`)
    if (!g.graba) assert.equal(r.dibujo.trazos.filter((t) => t.capa === "grabado").length, 0)
  }
})

test("las dos patas entran en su base con la holgura", { skip }, () => {
  for (const modelo of ["pie", "aro"] as const) {
    const o = { ...I, modelo, tam: 200 }
    const r = hacerNumeroMesa(fuente(), o)
    const y = caja(r.frente!.corte).y0
    assert.ok(Math.abs(y + o.espesor) < 0.01)
    const xs = r.frente!.corte.flat().filter((p) => p[1] < y + 0.01).map((p) => p[0]).sort((a, b) => a - b)
    const ran = r.base!.corte.filter((p) => area(p) < 0).map((p) => caja([p])).sort((a, b) => a.x0 - b.x0)
    assert.equal(xs.length, 4)
    assert.equal(ran.length, 2)
    ran.forEach((k, j) => {
      assert.ok(Math.abs(k.x0 - (xs[2 * j] - o.holgura)) < 0.01 && Math.abs(k.x1 - (xs[2 * j + 1] + o.holgura)) < 0.01, `${modelo} pata ${j}`)
      assert.ok(Math.abs(k.y1 - k.y0 - o.espesor - 2 * o.holgura) < 0.01)
    })
  }
})

test("copias, errores y vista", { skip }, () => {
  const f = fuente()
  assert.equal(hacerNumeroMesa(f, { ...I, cantidad: 10 }).piezas.length, 30)
  assert.equal(hacerNumeroMesa(f, { ...I, nombre: "" }).piezas.length, 2)
  assert.equal(hacerNumeroMesa(f, { ...I, modelo: "pica", tam: 100, nombre: "" }).piezas.length, 1)
  for (const mal of [{ numero: " " }, { numero: "12345" }, { tam: 10 }, { cantidad: 0 }, { cantidad: 99 }, { espesor: 20 }, { modelo: "pica", tam: 100, palito: 5 }, { tam: 80, minimo: 40 }] as Partial<OpcionesNumero>[]) assert.ok(hacerNumeroMesa(f, { ...I, ...mal }).errores.length, JSON.stringify(mal))
  assert.match(hacerNumeroMesa(f, { ...I, tam: 80, minimo: 6 }).avisos.join(" "), /nombre no sale|sale en partes/)
  for (const modelo of MODELOS) {
    const o = { ...I, modelo, tam: TAM_NUMERO[modelo].inicio }
    const v = vistaNumeroMesa(hacerNumeroMesa(f, o), o)!
    const k = caja(v.figuras.flatMap((x) => x.pts))
    assert.ok(k.x0 >= 0 && k.x1 <= v.ancho && k.y0 >= 0 && k.y1 <= v.alto, modelo)
  }
})
