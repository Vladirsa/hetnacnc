// Todos los diseños del catálogo, en cada máquina, con cada opción y en sus medidas mínimas y máximas.
// FUENTE_TTF=<ttf> OPENTYPE_JS=<opentype.js> [DISENO=letrero-qr] [FAMILIA=negocios] npx tsx --tsconfig tsconfig.json --test src/lib/generador/disenos2d/disenos2d.test.ts
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { resolve } from "node:path"
import { test } from "node:test"

import type { Maquina } from "../armada"
import type { Ficha, ResultadoFicha, Valores } from "../fichas"
import type { P } from "../geo2d"
import { area, caja, desplazarC, exteriores, restarC, unirC } from "../poligonos"
import { CALIBRES_ACERO, type ProcesoCorte, REGLAS_PROCESO } from "../procesoCorte"
import { cargarFicha } from "./cargar"
import { DISENOS_2D, FAMILIAS } from "./catalogo"
import { type V3, cruz } from "./solido"

/** Diseños cuyas piezas no se tocan entre sí en la vista (juegos, letreros sueltos, sellos). */
const SUELTOS = new Set(["sello", "abierto-cerrado", "letrero-colgante", "domino", "memorama", "ajedrez-damas", "plano-mesas", "caja-recuerdo", "sobre-etiqueta", "porta-llaves", "biombo", "cuadro-capas", "joyero", "caja-te"])

const b = readFileSync(process.env.FUENTE_TTF!)
// eslint-disable-next-line @typescript-eslint/no-require-imports
const f = require(process.env.OPENTYPE_JS!).parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength))
const lista = DISENOS_2D.filter((d) => (!process.env.DISENO || process.env.DISENO.split(",").includes(d.id)) && (!process.env.FAMILIA || process.env.FAMILIA === d.familia))

const maquina = (p: ProcesoCorte, ficha: Ficha): Maquina => {
  const i = ficha.inicioMaquina || {}, metal = p === "plasma" || p === "fibra"
  const espesor = metal ? CALIBRES_ACERO.find((c) => c.cal === (i.calibre ?? "14"))!.mm : Number(i.grueso ?? 3), r = REGLAS_PROCESO[p]
  return { calado: !r.graba, espesor, holgura: r.holgura, minimo: r.minimoMm(espesor), fresa: p === "router" ? 3.175 : 0 }
}
const suma = (c: P[][]) => c.reduce((s, p) => s + area(p), 0)

let wasm: any = null
async function manifold() {
  if (!wasm) {
    const { default: Module } = await import("manifold-3d")
    wasm = await Module({ locateFile: () => resolve(__dirname, "../../../../node_modules/manifold-3d/manifold.wasm") })
    wasm.setup()
  }
  return wasm
}

function revisar(r: ResultadoFicha, m: Maquina, que: string) {
  assert.deepEqual(r.errores, [], que)
  assert.ok(r.piezas.length, `${que}: sin piezas`)
  assert.ok(!r.avisos.some((a) => /no sale/.test(a)), `${que}: ${r.avisos}`)
  for (const p of r.piezas) {
    for (const q of [...p.corte, ...p.grabado]) for (const [x, y] of q) assert.ok(Number.isFinite(x) && Number.isFinite(y), `${que}: ${p.nombre} con números rotos`)
    assert.equal(exteriores(p.corte).length, 1, `${que}: ${p.nombre} en partes`)
    assert.equal(exteriores(desplazarC(p.corte, -m.minimo * 0.3)).filter((q) => area(q) > 6 * m.minimo ** 2).length, 1, `${que}: ${p.nombre} con un cuello delgado`)
    // un hueco en el que no cabe el corte no se puede hacer
    for (const q of p.corte) if (area(q) < 0) assert.ok(desplazarC([[...q].reverse()], -(m.fresa ? m.fresa / 2 : 0.1) * 0.97).length, `${que}: ${p.nombre} con un hueco donde no entra la herramienta`)
    if (p.grabado.length) assert.ok(Math.abs(suma(restarC(p.grabado, p.corte))) < 0.5, `${que}: ${p.nombre} graba afuera`)
  }
  const total = r.piezas.reduce((s, p) => s + area(exteriores(p.corte)[0]), 0)
  assert.ok(Math.abs(suma(unirC(r.piezas.map((p) => exteriores(p.corte)[0]))) - total) < total * 1e-4, `${que}: piezas encimadas en la hoja`)
  const k = caja(r.dibujo.trazos.map((t) => t.pts))
  assert.ok(k.x0 > -0.01 && k.y0 > -0.01, `${que}: fuera de la hoja`)
}

/** Con las piezas en su lugar: ninguna se mete en otra, y todas tocan a alguna. */
async function revisarArmado(r: ResultadoFicha, m: Maquina, que: string, suelto: boolean) {
  if (!r.solido) return
  const w = await manifold(), todos: { nombre: string; s: any; ajena?: boolean }[] = []
  for (const p of r.solido) {
    const cs = new w.CrossSection(p.corte, "NonZero"), base = w.Manifold.extrude(cs, p.grueso)
    for (const [i, l] of p.lugares.entries()) {
      const z = cruz(l.u, l.v)
      assert.ok(Math.abs(Math.hypot(...z) - 1) < 1e-6, `${que}: ${p.nombre} mal puesta`)
      todos.push({ nombre: `${p.nombre} ${i + 1}`, s: base.transform([...l.u, 0, ...l.v, 0, ...z, 0, ...l.o, 1]), ajena: p.ajena })
    }
  }
  const junto = todos.map(() => new Set<number>())
  for (let i = 0; i < todos.length; i++) for (let j = i + 1; j < todos.length; j++) {
    const a = todos[i].s.boundingBox(), c = todos[j].s.boundingBox(), aire = 2 * m.holgura + 0.35
    if ([0, 1, 2].some((k) => a.min[k] > c.max[k] + aire || c.min[k] > a.max[k] + aire)) continue
    // lo que no se corta (postes, varillas, tornillos) sólo cuenta para saber qué sostiene a qué
    const x = todos[i].ajena || todos[j].ajena ? 0 : todos[i].s.intersect(todos[j].s).volume()
    assert.ok(x < 0.6, `${que}: ${todos[i].nombre} se mete ${x.toFixed(1)} mm³ en ${todos[j].nombre}`)
    if (todos[i].s.minGap(todos[j].s, aire) < aire) { junto[i].add(j); junto[j].add(i) }
  }
  if (suelto) return
  const vistos = new Set([0]), cola = [0]
  while (cola.length) for (const j of junto[cola.pop()!]) if (!vistos.has(j)) { vistos.add(j); cola.push(j) }
  assert.deepEqual(todos.filter((t, i) => !t.ajena && !vistos.has(i)).map((t) => t.nombre), [], `${que}: en el aire: ${todos.filter((t, i) => !t.ajena && !vistos.has(i)).map((t) => t.nombre)}`)
}

/** De fábrica, con cada opción, cada interruptor y cada medida en su mínimo y su máximo. */
function* variantes(ficha: Ficha): Generator<{ v: Valores; nombre: string; extremo: boolean }> {
  yield { v: ficha.inicio, nombre: "de fábrica", extremo: false }
  const campos = ficha.secciones.flatMap((s) => s.campos)
  for (const c of campos) {
    if (c.tipo === "opciones") for (const [i, o] of c.opciones.entries()) if ((c.opciones.length < 21 || i % 5 === 1) && o.id !== ficha.inicio[c.clave]) yield { v: { ...ficha.inicio, [c.clave]: o.id, ...c.pone?.[o.id] }, nombre: `${c.clave}=${o.id}`, extremo: false }
    if (c.tipo === "interruptor") yield { v: { ...ficha.inicio, [c.clave]: !ficha.inicio[c.clave] }, nombre: `${c.clave}=${!ficha.inicio[c.clave]}`, extremo: false }
    if (c.tipo === "numero") {
      assert.ok(c.rango, `${ficha.titulo}: ${c.clave} sin rango`)
      // donde 0 es «sin», también lo chiquito: al escribir «12» se pasa por «1»
      for (const x of c.rango![0] === 0 && c.rango![1] > 5 ? [...c.rango!, 1, 5] : c.rango!) {
        // el campo puede depender de una opción: se prueba con la primera que lo muestra
        let v: Valores = { ...ficha.inicio, [c.clave]: String(x) }
        if (c.si && !c.si(v)) for (const q of campos) if (q.tipo === "opciones") for (const o of q.opciones) { const w = { ...v, [q.clave]: o.id, ...q.pone?.[o.id], [c.clave]: String(x) }; if (!c.si(v) && c.si(w)) v = w }
        yield { v, nombre: `${c.clave}=${x}`, extremo: true }
      }
    }
  }
}

test("catálogo: ids únicos, familias que existen y textos", () => {
  assert.equal(new Set(DISENOS_2D.map((d) => d.id)).size, DISENOS_2D.length)
  for (const d of DISENOS_2D) {
    assert.ok(FAMILIAS.some((x) => x.id === d.familia), d.id)
    assert.match(d.id, /^[a-z0-9-]+$/)
    assert.ok(d.texto.length > 30 && d.texto.length < 130 && d.texto.endsWith("."), `${d.id}: texto de ${d.texto.length}`)
    assert.ok(d.maquinas.length, d.id)
  }
})

for (const d of lista) test(d.id, async () => {
  const ficha = await cargarFicha(d)
  let topes = 0, corridas = 0
  const malos: string[] = []
  for (const p of d.maquinas) {
    const m = maquina(p, ficha)
    for (const calado of ficha.caladoOpcional?.(ficha.inicio) && !m.calado ? [false, true] : [m.calado]) for (const x of variantes(ficha)) {
      const que = `${d.id} ${p}${calado ? " calado" : ""} ${x.nombre}`
      corridas++
      try {
        const r = ficha.hacer(x.v, { ...m, calado }, f, f)
        if (x.extremo && r.errores.length) { topes++; if (process.env.VER) console.log(que, "→", r.errores[0]); continue }
        if (x.extremo && r.avisos.some((a) => /no sale/.test(a))) { topes++; if (process.env.VER) console.log(que, "→ texto delgado"); continue }
        revisar(r, { ...m, calado }, que)
        await revisarArmado(r, { ...m, calado }, que, (SUELTOS.has(d.id) || !!ficha.plana))
      } catch (e) { malos.push((e as Error).message.split("\n")[0]) }
    }
  }
  assert.ok(topes < corridas * 0.32, `${d.id}: ${topes} de ${corridas} no salen`)
  assert.deepEqual(malos, [], `${malos.length} de ${corridas}`)
})

const suelta = async (id: string) => cargarFicha(DISENOS_2D.find((d) => d.id === id)!)
const corre = async (id: string, v: Valores, m: Partial<Maquina> = {}) => { const x = await suelta(id); return x.hacer({ ...x.inicio, ...v }, { ...maquina(DISENOS_2D.find((d) => d.id === id)!.maquinas.includes("router") ? "router" : "plasma", x), ...m }, f, f) }

test("protección: por ningún hueco pasa una bola más grande que lo pedido", async () => {
  for (const dibujo of ["recta", "onda", "aros", "rombos", "sol"]) for (const [ancho, alto] of [["1000", "1000"], ["2400", "2400"], ["300", "2400"]]) {
    const r = await corre("proteccion-ventana", { dibujo, ancho, alto, claro: "110" })
    assert.deepEqual(r.errores, [])
    assert.ok(!r.piezas[0].corte.some((p) => area(p) < 0 && desplazarC([[...p].reverse()], -111.5 / 2).length), `${dibujo} ${ancho} × ${alto}`)
  }
})

test("mesa: ningún barreno se pierde en la unión", async () => {
  for (const [ancho, largo, tramos] of [["1200", "1200", "2"], ["1200", "1200", "4"], ["1200", "1000", "2"], ["1220", "1220", "4"]]) {
    const r = await corre("mesa-sacrificio", { ancho, largo, tramos, regla: false })
    assert.equal(r.piezas.reduce((s, p) => s + p.corte.length - 1, 0), Number(r.datos!.find((x) => x[0] === "Barrenos")![1]))
  }
})

test("fresa gruesa: avisa de las ranuras donde no entra; con la normal, no", async () => {
  for (const [fresa, avisa] of [[3.175, false], [6.35, true]] as const) assert.equal((await corre("porta-tarjetas", {}, { fresa })).avisos.some((a) => a.startsWith("La fresa de")), avisa)
})

test("lámina: ni gajos sin garganta ni cejas que no se doblan", async () => {
  assert.match((await corre("codo-gajos", { d: "300", radio: "160", gajos: "8" })).errores.join(), /garganta/)
  assert.match((await corre("gabinete", { ceja: "10", tapa: false }, { espesor: 3.42 })).errores.join(), /doblarla/)
})

test("lotería: con 17 cartas avisa que hay tablas repetidas", async () => {
  const r = await corre("loteria", { cartas: Array.from({ length: 17 }, (_, i) => `Carta ${i}`).join("\n"), tablas: "20", mazo: false })
  assert.ok(r.avisos.some((a) => a.includes("repetidas")))
})

test("luz y sombra: al trazar los rayos de la vela, las piezas cortadas tapan justo la figura", async () => {
  for (const [id, v, H] of [["cruz-sombra", {}, 75], ["cruz-sombra", { sombra: "angel" }, 75], ["sombra-mascota", {}, 80], ["sombra-figura", { sombra: "mariposa" }, 80], ["estrella-sombra", {}, 85], ["corazon-sombra", {}, 90], ["sombra-figura", { luz: "110", foco: "45" }, 110], ["cruz-sombra", { luz: "95" }, 95], ["nombre-sombra", {}, 110], ["nombre-sombra", { nombre: "Año", leer: "vela" }, 110]] as [string, Valores, number][]) {
    const x = await suelta(id), e = 3, r = x.hacer({ ...x.inicio, ...v }, { calado: false, espesor: e, holgura: 0.1, minimo: 2, fresa: 0 }, f, f)
    assert.deepEqual(r.errores, [], id)
    const dentro = (p: P[][], a: number, b: number) => { let n = 0; for (const q of p) for (let i = 0, j = q.length - 1; i < q.length; j = i++) if (q[i][1] > b !== q[j][1] > b && a < ((q[j][0] - q[i][0]) * (b - q[i][1])) / (q[j][1] - q[i][1]) + q[i][0]) n++; return n % 2 === 1 }
    const tapan = r.solido!.filter((p) => !p.ajena && p.nombre !== "Piso").flatMap((p) => p.lugares.map((l) => ({ ...p, lugares: [l] }))), sombra = r.solido!.find((p) => p.ajena)!.corte, piso = desplazarC(r.solido![0].corte.slice(0, 1), 1)
    // de la luz (0, 0, H - e) a un punto de la mesa: por dónde cruza el grueso de cada pieza
    const tapa = (px: number, py: number) => tapan.some((p) => { const { o, u, v: w } = p.lugares[0], z = cruz(u, w), local = (q: V3, k: V3) => q[0] * k[0] + q[1] * k[1] + q[2] * k[2]
      const A: V3 = [-o[0], -o[1], H - e - o[2]], B: V3 = [px - o[0], py - o[1], -e - o[2]], n0 = local(A, z), n1 = local(B, z)
      return [0.02, 0.25, 0.5, 0.75, 0.98].some((g) => { const t = (g * e - n0) / (n1 - n0); if (!(t > 0 && t < 1)) return false; const q = A.map((a, i) => a + (B[i] - a) * t) as V3; return dentro(p.corte, local(q, u), local(q, w)) }) })
    const menos = desplazarC(sombra, -4), mas = desplazarC(sombra, 4), k = caja(sombra), paso = Math.max(k.x1 - k.x0, k.y1 - k.y0) / 60
    let malos = 0, vistos = 0
    for (let a = k.x0 - 15; a < k.x1 + 15; a += paso) for (let b = k.y0 - 15; b < (id === "nombre-sombra" ? -80 : k.y1 + 15); b += paso) {
      if (dentro(piso, a, b)) continue
      // en la orilla (4 mm) no se juzga: ahí manda el grueso de la pieza
      const si = dentro(menos, a, b), no = !dentro(mas, a, b)
      if (si || no) { vistos++; if (tapa(a, b) !== si) malos++ }
    }
    assert.ok(vistos > 800 && malos <= vistos * 0.004, `${id} ${JSON.stringify(v)}: ${malos} de ${vistos}`)
  }
})

test("luz y sombra: el plato de la vela no tapa la figura sin avisar, y la imagen al revés da lo mismo", async () => {
  for (const [id, v] of [["sombra-figura", { foco: "20" }], ["cruz-sombra", { luz: "180" }], ["nombre-sombra", { luz: "180" }]] as [string, Valores][]) {
    const r = await corre(id, v, { espesor: 3, fresa: 0 })
    assert.match([...r.errores, ...r.avisos].join(), /plato de la vela/, id)
  }
  assert.match((await corre("nombre-sombra", { nombre: "/" })).errores.join(), /Escribe un nombre/)
  const x = await suelta("sombra-figura"), ele: P[] = [[0, 0], [60, 0], [60, 25], [25, 25], [25, 100], [0, 100]], m = { calado: false, espesor: 3, holgura: 0.1, minimo: 3, fresa: 0 }
  const [a, b] = [ele, [...ele].reverse()].map((p) => x.hacer(x.inicio, m, f, f, { silueta: [p], lineas: [], ancho: 60, alto: 100 } as never).datos!.find((d) => d[0] === "Sombra"))
  assert.deepEqual(a, b)
  // vela ancha: los números del piso no se pierden
  const n = x.hacer({ ...x.inicio, vela: "85", foco: "60", luz: "95" }, m, f, f)
  assert.deepEqual(n.errores, []); assert.ok(n.solido![0].grabado.length >= 5)
})
