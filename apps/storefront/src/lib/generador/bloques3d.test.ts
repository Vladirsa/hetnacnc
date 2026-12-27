// Pruebas: `npx tsx --tsconfig tsconfig.json --test src/lib/generador/bloques3d.test.ts`
import assert from "node:assert/strict"
import { resolve } from "node:path"
import { test } from "node:test"

import { type Armado, type OpcionesBloques, type Rejilla, type Union, BLOQUES_BASE, LIBRE, ahuecar, amarres, armarBloques, celdasDe, grupos, listaDePiezas, pintarFranjas, rejillaDeImagen, rejillaDeMalla } from "./bloques3d"
import { archivosDelJuego, camasDelJuego } from "./bloques3dArchivos"
import { type MedidasUnion, medidasBloque, piezasDelJuego, pruebaDeAjuste, revisarUnion, taller } from "./bloques3dPiezas"
import { aMalla, cargarManifold } from "./partir3d"
import { peonDeEjemplo } from "./piezas-ejemplo"
import { type Malla, volumenMalla } from "./vectores"

async function manifold() {
  const { default: Module } = await import("manifold-3d")
  const w: any = await Module({ locateFile: () => resolve(__dirname, "../../../node_modules/manifold-3d/manifold.wasm") })
  w.setup()
  return cargarManifold(w)
}
const op = (x: Partial<OpcionesBloques> = {}): OpcionesBloques => ({ ...BLOQUES_BASE, ...x })
const cuantas = (r: Rejilla) => r.cel.reduce((s, c) => s + (c ? 1 : 0), 0)
/** Cada celda en un solo bloque, ninguna de más, y el color de la celda manda. */
function revisar(a: Armado, que: string) {
  const r = a.rejilla, visto = new Uint8Array(r.cel.length)
  for (const b of a.bloques) for (let y = b.y; y < b.y + b.b; y++) for (let x = b.x; x < b.x + b.a; x++) {
    const i = x + r.nx * (y + r.ny * b.z)
    assert.ok(r.cel[i], `${que}: un bloque ocupa una celda vacía`)
    assert.ok(!visto[i], `${que}: dos bloques encimados`)
    assert.ok(r.cel[i] === LIBRE || r.cel[i] === b.color + 1, `${que}: el bloque no es del color de su celda`)
    visto[i] = 1
  }
  assert.equal(visto.reduce((s, x) => s + x, 0), cuantas(r), `${que}: faltan celdas por cubrir`)
  assert.equal(a.sueltos, a.bloques.filter((b) => b.suelto).length)
}
const juntar = (...m: Malla[]): Malla => ({ tris: m.flatMap((x) => x.tris), avisos: [] })
const mover = (m: Malla, x: number, y: number, z: number): Malla => ({ tris: m.tris.map((v, i) => v + [x, y, z][i % 3]), avisos: [] })

test("el modelo se vuelve celdas con su volumen y su tamaño", async () => {
  const w = await manifold(), esfera = aMalla(w.Manifold.sphere(50, 64)), caja = aMalla(w.Manifold.cube([100, 60, 48], false))
  for (const alto of ["normal", "bajo", "cubo"] as const) {
    const o = op({ alto, medida: 200 }), { rejilla: r } = rejillaDeMalla(esfera, o), q = cuantas(r) * 8 * 8 * 8 * { normal: 1.2, bajo: 0.4, cubo: 1 }[alto], v = (4 / 3) * Math.PI * 100 ** 3
    assert.ok(Math.abs(q / v - 1) < 0.08, `esfera ${alto}: ${(q / v).toFixed(3)}`)
    assert.equal(r.nx, 25)
  }
  const { rejilla: c } = rejillaDeMalla(caja, op({ medida: 80 }))
  assert.deepEqual([c.nx, c.ny, c.nz, cuantas(c)], [10, 6, 4, 240])
  // acostada en cada eje
  assert.deepEqual(celdasDe(caja, op({ medida: 80, arriba: "x" })).n, [6, 5, 8])
  assert.deepEqual(celdasDe(caja, op({ medida: 80, arriba: "y" })).n, [5, 10, 5])
})
test("partes encimadas, normales al revés y agujeros en el archivo", async () => {
  const w = await manifold(), a = aMalla(w.Manifold.cube([40, 40, 40], false)), o = op({ medida: 80, alto: "cubo" })
  const dos = rejillaDeMalla(juntar(a, mover(a, 20, 0, 0)), o).rejilla
  assert.deepEqual([dos.nx, dos.ny, dos.nz, cuantas(dos)], [10, 7, 7, 490])
  const reves = rejillaDeMalla({ tris: Array.from({ length: a.tris.length / 9 }, (_, i) => [...a.tris.slice(9 * i, 9 * i + 3), ...a.tris.slice(9 * i + 6, 9 * i + 9), ...a.tris.slice(9 * i + 3, 9 * i + 6)]).flat(), avisos: [] }, o).rejilla
  assert.equal(cuantas(reves), 1000)
  // una esfera a la que le faltan unos triángulos
  const e = aMalla(w.Manifold.sphere(50, 64)), roto = rejillaDeMalla({ tris: e.tris.slice(0, e.tris.length - 9 * 12), avisos: [] }, op({ medida: 120 })).rejilla, bien = rejillaDeMalla(e, op({ medida: 120 })).rejilla
  assert.ok(Math.abs(cuantas(roto) / cuantas(bien) - 1) < 0.03)
  assert.throws(() => rejillaDeMalla({ tris: a.tris.slice(0, 18), avisos: [] }, o), /sólido cerrado|3D/)
  assert.throws(() => rejillaDeMalla(e, op({ medida: 2000, paso: 6 })), /demasiados/)
})
test("todas las celdas quedan cubiertas, del color que tocan y amarradas", async () => {
  const w = await manifold(), { Manifold } = w
  const dona = aMalla(w.CrossSection.circle(12, 32).translate([30, 0]).revolve(64)), T = aMalla(Manifold.union([Manifold.cube([20, 20, 80], true), Manifold.cube([120, 20, 20], true).translate([0, 0, 40])]))
  for (const [n, m] of Object.entries({ esfera: aMalla(Manifold.sphere(50, 48)), peon: peonDeEjemplo(), dona, T })) for (const placa of [true, false]) for (const pared of [0, 1, 2]) for (const largoMax of [2, 4, 8]) for (const anchos of [true, false]) {
    const o = op({ medida: 150, pared, largoMax, anchos, placa }), r = pintarFranjas(ahuecar(rejillaDeMalla(m, o).rejilla, pared), [{ color: 0, hasta: 0.4 }, { color: 3, hasta: 1 }]), a = armarBloques(r, o)
    revisar(a, `${n} ${pared} ${largoMax} ${anchos}`)
    assert.ok(a.bloques.every((b) => Math.max(b.a, b.b) <= largoMax && Math.min(b.a, b.b) <= (anchos ? 2 : 1)))
    if (anchos && largoMax >= 4 && placa) assert.equal(a.sueltos, 0, `${n} pared ${pared} largo ${largoMax}: ${a.sueltos} sueltos de ${a.bloques.length}`)
    if (process.env.VER && a.sueltos) console.log(n, "pared", pared, "largo", largoMax, anchos ? "2" : "1", placa ? "con placa" : "sin placa", a.sueltos, "de", a.bloques.length, "apoyos", a.apoyos)
    assert.equal(grupos(a.rejilla, a.bloques, placa).cuantos === 1, a.sueltos === 0)
  }
})
test("hueco lleva menos bloques que macizo y no abre la superficie", async () => {
  const w = await manifold(), m = aMalla(w.Manifold.sphere(50, 64)), r = rejillaDeMalla(m, op({ medida: 240 })).rejilla
  const h1 = ahuecar(r, 1), h2 = ahuecar(r, 2)
  assert.ok(cuantas(h1) < cuantas(h2) && cuantas(h2) < cuantas(r) * 0.85, `${cuantas(h1)} ${cuantas(h2)} ${cuantas(r)}`)
  const N = r.nx * r.ny
  for (let i = 0; i < r.cel.length; i++) if (r.cel[i] && !h1.cel[i]) for (const d of [1, -1, r.nx, -r.nx, N, -N]) assert.ok(r.cel[i + d], "el hueco llega a la superficie")
  assert.equal(ahuecar(r, 0), r)
})
test("lo que queda en el aire lleva apoyo, sólo si se pide", async () => {
  const w = await manifold(), { Manifold } = w
  // dos cuerpos separados: uno en el piso y otro flotando
  const m = aMalla(Manifold.union([Manifold.cube([40, 40, 20], false), Manifold.cube([20, 20, 20], false).translate([70, 10, 40])]))
  const r = pintarFranjas(rejillaDeMalla(m, op({ medida: 90 })).rejilla, [{ color: 1, hasta: 1 }])
  const sin = armarBloques(r, op({ apoyos: false })), con = armarBloques(r, op())
  revisar(sin, "sin apoyos"); revisar(con, "con apoyos")
  assert.ok(sin.sueltos > 0 && !sin.apoyos && sin.avisos.some((a) => /no queda/.test(a)))
  assert.ok(con.apoyos > 0 && con.avisos.some((a) => /apoyo/.test(a)))
})
test("una imagen: color más parecido, respaldo y transparencia", () => {
  const W = 40, H = 20, data = new Uint8ClampedArray(W * H * 4)
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = 4 * (x + W * y); data.set(y < 10 ? [220, 30, 30, 255] : x < 20 ? [20, 90, 220, 255] : [0, 0, 0, 0], i) }
  const r = rejillaDeImagen({ data, width: W, height: H }, 20, [{ indice: 3, hex: "#d42a2a" }, { indice: 7, hex: "#1f5fd1" }, { indice: 1, hex: "#f4f4f2" }], 0)
  assert.deepEqual([r.nx, r.ny, r.nz], [20, 10, 2])
  const de = (x: number, y: number, z: number) => r.cel[x + 20 * (y + 10 * z)]
  assert.deepEqual([de(2, 9, 1), de(2, 0, 1), de(15, 0, 1), de(2, 9, 0)], [4, 8, 0, 1])
  const a = armarBloques(r, op()); revisar(a, "imagen"); assert.equal(a.sueltos, 0)
})

const U: Union[] = ["botones", "espiga", "pernos", "imanes", "liso"], med = (x: Partial<MedidasUnion> = {}): MedidasUnion => ({ union: "botones", paso: 8, alto: "normal", holgura: 0.1, imanD: 4, imanH: 2, ...x })
test("a 8 mm salen las medidas del bloque estándar", () => {
  const q = medidasBloque(med({ holgura: 0 }))
  assert.deepEqual([q.H, q.boton, q.botonAlto, q.juego].map((x) => Math.round(x * 100) / 100), [9.6, 4.8, 1.8, 0.1])
  assert.ok(Math.abs(q.tubo * 2 - 6.51) < 0.02 && Math.abs(q.pared - 1.5) < 0.01)
})
test("cada bloque es un sólido, y encimado con otro entra sin chocar", async () => {
  await manifold()
  for (const union of U) for (const paso of [8, 12, 20]) for (const alto of ["normal", "cubo", "bajo"] as const) {
    const m = med({ union, paso, alto, holgura: 0.12 })
    if (revisarUnion(m)) { assert.ok(alto === "bajo", `${union} ${paso} ${alto}: ${revisarUnion(m)}`); continue }
    const t = await taller(m), que = `${union} ${paso} ${alto}`
    for (const [a, b] of [[1, 1], [2, 1], [4, 1], [2, 2], [4, 2], [8, 2]]) {
      const s = t.bloque(a, b, false), tapa = t.bloque(a, b, true), k = s.boundingBox()
      assert.equal(s.status() === "NoError" || s.status() === 0 || !s.isEmpty(), true)
      assert.equal(s.decompose().length, 1, `${que} ${a}x${b}: sale en varias partes`)
      assert.ok(k.min[2] > -1e-6 && Math.abs(k.max[0] - (a * paso - t.q.juego)) < 1e-4)
      assert.ok(tapa.boundingBox().max[2] <= t.q.H + 1e-6)
      // el de encima, corrido un botón, con el agujero del perno o del imán libre
      const arriba = t.bloque(2, a === 1 ? 1 : 2, false).translate([(a - 1) * paso, b === 1 && a > 1 ? -paso : 0, t.q.H]), choque = s.intersect(arriba).volume()
      assert.ok(choque < 1e-3, `${que} ${a}x${b}: choca ${choque.toFixed(3)} mm³ con el de arriba`)
      // y si no hubiera holgura sí agarra: moverlo tantito de lado debe chocar
      if (union === "botones" || union === "espiga") { const c = s.intersect(arriba.translate([0.5, 0, 0])).volume(); assert.ok(c > 0.01, `${que} ${a}x${b}: baila de lado`) }
    }
    const p = t.placa(6, 4); assert.equal(p.decompose().length, 1); assert.ok(p.intersect(t.bloque(2, 2, false).translate([paso, paso, p.boundingBox().max[2] - (union === "botones" ? t.q.botonAlto : union === "espiga" ? t.q.espigaAlto : 0)])).volume() < 1e-3, `${que}: la placa choca`)
    if (union === "pernos") { const d = t.q.hondoPerno, x = t.perno().translate([paso / 2, paso / 2, t.q.H - d + 0.2]); assert.ok(x.intersect(t.bloque(1, 1, false)).volume() < 1e-3 && x.intersect(t.bloque(1, 1, false).translate([0, 0, t.q.H])).volume() < 1e-3, `${que}: el perno choca`) }
    t.limpiar()
  }
})
test("una maceta de pared más delgada que un bloque no se pierde: sale más gruesa y se avisa", async () => {
  await manifold()
  const { construirMalla, modeloPorId, valoresIniciales } = await import("./modelos3d"), { separarCuerpos } = await import("./vectores"), { piezaPrincipal } = await import("./medidasPieza"), m = modeloPorId("maceta")!
  const malla = piezaPrincipal(separarCuerpos((await construirMalla(m, valoresIniciales(m))).tris)), { rejilla, avisos } = rejillaDeMalla({ tris: malla, avisos: [] }, { ...BLOQUES_BASE, paso: 12 })
  const a = armarBloques(ahuecar(rejilla, 2), BLOQUES_BASE)
  assert.ok(avisos.some((x) => /más gruesas/.test(x)))
  assert.equal(a.sueltos, 0)
  // sigue siendo una maceta: abierta arriba
  const r = a.rejilla, c = (r.nx >> 1) + r.nx * (r.ny >> 1)
  assert.equal(r.cel[c + r.nx * r.ny * (r.nz - 1)], 0)
})

test("el juego completo: lista, imanes, pernos, gramos y prueba de ajuste", async () => {
  await manifold()
  const o = op({ medida: 100 }), a = armarBloques(pintarFranjas(rejillaDeMalla(peonDeEjemplo(), o).rejilla, [{ color: 0, hasta: 0.5 }, { color: 2, hasta: 1 }]), o)
  for (const tapas of [false, true]) for (const union of U) {
    const l = listaDePiezas(a.bloques, tapas)
    assert.equal(l.reduce((s, p) => s + p.cuantos, 0), a.bloques.length)
    assert.equal(l.some((p) => p.tapa), tapas)
    const j = await piezasDelJuego(a, tapas, med({ union }), { a: a.rejilla.nx + 2, b: a.rejilla.ny + 2 })
    assert.deepEqual(Object.keys(j.solidos).sort(), [...new Set(l.map((p) => p.id)), "base"].sort())
    for (const [id, p] of Object.entries(j.solidos)) assert.ok(Math.abs(volumenMalla(p.malla.tris) - p.volumen) < 0.01 * p.volumen, `${union} ${id}`)
    const cama: [number, number, number] = [220, 220, 250], c = camasDelJuego(a.bloques, j, { tapas, paso: 8, cama, colorPlaca: 0 })
    assert.equal(c.camas.reduce((s, x) => s + x.piezas.length, 0), a.bloques.length + 1 + (j.perno?.cuantos ?? 0))
    for (const x of c.camas) {
      for (const p of x.piezas) assert.ok(p.x >= -0.01 && p.y >= -0.01 && p.x + p.w <= cama[0] + 0.01 && p.y + p.h <= cama[1] + 0.01, "una pieza se sale de la cama")
      for (let i = 0; i < x.piezas.length; i++) for (let k = i + 1; k < x.piezas.length; k++) { const p = x.piezas[i], q = x.piezas[k]; assert.ok(p.x + p.w <= q.x + 0.01 || q.x + q.w <= p.x + 0.01 || p.y + p.h <= q.y + 0.01 || q.y + q.h <= p.y + 0.01, "dos piezas encimadas en la cama") }
    }
    assert.equal(!!j.perno, union === "pernos"); assert.equal(j.imanes > 0, union === "imanes")
    if (j.perno) assert.ok(j.perno.cuantos > amarres(a).length)
    assert.ok(j.gramos > 10 && j.gramos < 2000)
  }
  const m = med({ union: "pernos" }), j = await piezasDelJuego(a, false, m, { a: 9, b: 9 }), z = await archivosDelJuego({ nombre: "peon", armado: a, juego: j, medidas: m, tapas: false, colorPlaca: 0, cama: [220, 220, 250], prueba: await pruebaDeAjuste(m) }), v = Object.keys(z)
  assert.ok(v.some((x) => /\.3mf$/.test(x)) && v.includes("instructivo.pdf") && v.includes("LEEME.txt") && v.some((x) => /^prueba-de-ajuste\//.test(x)) && v.some((x) => /perno/.test(x)), v.join(" "))
  if (process.env.SALIDA) { const fs = await import("node:fs"); for (const [k, d] of Object.entries(z)) { fs.mkdirSync(`${process.env.SALIDA}/${k.split("/").slice(0, -1).join("/")}`, { recursive: true }); fs.writeFileSync(`${process.env.SALIDA}/${k}`, d) } }
  const p = await pruebaDeAjuste(med({ holgura: 0.1 })); assert.deepEqual(p.map((x) => x.holgura), [0.05, 0.1, 0.15])
  assert.match(revisarUnion(med({ union: "imanes", imanD: 6 })), /no cabe/)
})
test("paredes rectas: las juntas no se alinean y todo queda unido aun sin contar la placa", () => {
  const caja = (nx: number, ny: number, nz: number, pared = 0): Rejilla => ({ nx, ny, nz, cel: Uint8Array.from({ length: nx * ny * nz }, (_, i) => { const x = i % nx, y = Math.floor(i / nx) % ny; return !pared || Math.min(x, y, nx - 1 - x, ny - 1 - y) < pared ? 1 : 0 }) })
  for (const [n, r] of Object.entries({ "8x1": caja(8, 1, 8), "20x1": caja(20, 1, 8), "13x2": caja(13, 2, 8), "13x3": caja(13, 3, 4), "13x13 pared 1": caja(13, 13, 9, 1), "13x13 pared 2": caja(13, 13, 9, 2), "30x30 pared 2": caja(30, 30, 12, 2), "40x1": caja(40, 1, 20) })) for (const placa of [true, false]) for (const largoMax of [4, 6, 8]) {
    const a = armarBloques(r, op({ placa, largoMax }))
    revisar(a, n)
    assert.equal(a.sueltos, 0, `${n} ${placa}: ${a.sueltos} sueltos`)
    assert.equal(grupos(a.rejilla, a.bloques, false).cuantos, 1, `${n} largo ${largoMax}: sólo lo une la placa`)
    // ni una junta que suba por todo el muro
    const N = r.nx * r.ny, m = new Int32Array(r.cel.length).fill(-1)
    a.bloques.forEach((b, i) => { for (let y = b.y; y < b.y + b.b; y++) for (let x = b.x; x < b.x + b.a; x++) m[x + r.nx * (y + r.ny * b.z)] = i })
    for (const d of [1, r.nx]) for (let c = 0; c < N; c++) {
      if (d === 1 ? c % r.nx === r.nx - 1 : c + d >= N) continue
      for (let i = c, k = 0; i < m.length; i += N) { k = m[i] >= 0 && m[i + d] >= 0 && m[i] !== m[i + d] ? k + 1 : 0; assert.ok(k <= 3, `${n} largo ${largoMax}: la junta se repite en ${k} capas`) }
    }
  }
})
test("los avisos sólo recomiendan lo que todavía se puede hacer", () => {
  // dos partes que sólo se tocan por la esquina
  const r: Rejilla = { nx: 2, ny: 2, nz: 1, cel: Uint8Array.from([1, 0, 0, 1]) }, dice = (x: Partial<OpcionesBloques>, im = false) => armarBloques(r, op({ placa: false, ...x }), 0, 100, im).avisos.join(" ")
  assert.match(dice({ apoyos: true }), /ponle placa/); assert.doesNotMatch(dice({ apoyos: true }), /activa los apoyos/)
  assert.match(dice({ apoyos: false }), /placa o activa los apoyos/)
  assert.match(dice({}, true), /imagen con fondo/); assert.doesNotMatch(dice({}, true), /placa|apoyos/)
})
