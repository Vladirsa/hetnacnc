// Pruebas: `npx tsx --tsconfig tsconfig.json --test src/lib/generador/navidad2d.test.ts`
import assert from "node:assert/strict"
import { resolve } from "node:path"
import { test } from "node:test"

import { extruirEn } from "./contornos"
import { ARBOL_INICIO, COPO_INICIO, DISCOS_INICIO, anchoRanura, armado3D, desplazarC, exteriores, hacerArbol, hacerCopo, hacerDiscos, type Resultado2D } from "./navidad2d"

/** Cada pieza: un solo contorno exterior, y sigue siendo uno al adelgazarla casi el puente (no hay cuellos delgados). */
function revisarPiezas(r: Resultado2D, puente: number, caso: string) {
  assert.deepEqual(r.errores, [], caso)
  assert.ok(r.piezas.length > 0, caso)
  for (const p of r.piezas) {
    assert.equal(exteriores(p.contornos).length, 1, `${caso} · ${p.nombre}: piezas sueltas`)
    assert.equal(exteriores(desplazarC(p.contornos, -puente * 0.49)).length, 1, `${caso} · ${p.nombre}: un puente de menos de ${puente} mm`)
  }
}

let wasm: any = null
async function manifold() {
  if (!wasm) {
    const { default: Module } = await import("manifold-3d")
    wasm = await Module({ locateFile: () => resolve(__dirname, "../../../node_modules/manifold-3d/manifold.wasm") })
    wasm.setup()
  }
  return wasm
}
/** Volumen (mm³) donde se enciman las dos piezas armadas en 3D. */
async function encimado(r: Resultado2D, espesor: number) {
  const w = await manifold()
  const t = armado3D(r, espesor, extruirEn)
  // A va primero: su número de triángulos es el de extruir su contorno solo
  const nA = extruirEn(r.piezas[0].contornos, espesor, 0).length
  const solido = (x: number[]) => {
    const m = new w.Mesh({ numProp: 3, vertProperties: new Float32Array(x), triVerts: new Uint32Array(x.length / 3).map((_, i) => i) })
    m.merge()
    return new w.Manifold(m)
  }
  return solido(t.slice(0, nA)).intersect(solido(t.slice(nA))).volume()
}

test("copo: cualquier semilla da una sola pieza con puentes de su trazo", () => {
  for (const semilla of [1, 2, 3, 7, 42, 99, 123, 2026])
    for (const [diametro, trazo, ramas] of [[90, 3, 3], [40, 1.5, 1], [200, 5, 6], [120, 2.5, 4]])
      revisarPiezas(hacerCopo({ ...COPO_INICIO, semilla, diametro, trazo, ramas }), Math.min(trazo, 2), `copo ${semilla} ${diametro}/${trazo}/${ramas}`)
  // semillas distintas, copos distintos
  const firma = (s: number) => JSON.stringify(hacerCopo({ ...COPO_INICIO, semilla: s }).dibujo.trazos.map((t) => t.pts.length))
  assert.notEqual(firma(1), firma(2))
})

test("esfera de discos: una pieza cada disco, puentes y ranura del grueso menos kerf más holgura", async () => {
  for (const patron of ["copos", "estrellas", "circulos", "liso"] as const)
    for (const diametro of [50, 90, 160, 300])
      for (const herramienta of [{ tipo: "laser" as const }, { tipo: "fresa" as const, diametro: 3 }])
        revisarPiezas(hacerDiscos({ ...DISCOS_INICIO, patron, diametro, herramienta, espesor: 3.2 }), DISCOS_INICIO.puente, `discos ${patron} ${diametro} ${herramienta.tipo}`)
  assert.equal(anchoRanura(3, 0.15, 0.1), 2.95)
  // con fresa no se resta el kerf: el CAM compensa la fresa
  assert.equal(anchoRanura(3, 0.15, 0.1, { tipo: "fresa", diametro: 3 }), 3.1)
  // con los valores de la pantalla, en router tampoco se enciman
  assert.ok((await encimado(hacerDiscos({ ...DISCOS_INICIO, herramienta: { tipo: "fresa", diametro: 3 } }), 3)) < 1)
  // armadas, las piezas no se enciman: con holgura 0 o más sólo se tocan en el centro (< 1 mm³ de redondeo)
  assert.ok((await encimado(hacerDiscos({ ...DISCOS_INICIO, kerf: 0, holgura: 0 }), 3)) < 1)
  assert.ok((await encimado(hacerDiscos({ ...DISCOS_INICIO, kerf: 0, holgura: 0.2 }), 3)) < 1)
  // y la prueba sí lo detectaría: con holgura negativa se enciman
  assert.ok((await encimado(hacerDiscos({ ...DISCOS_INICIO, kerf: 0, holgura: -0.3 }), 3)) > 10)
})

test("árbol de encastre: dos piezas de una pieza cada una, que se paran y no se enciman", async () => {
  for (const [alto, ancho, niveles] of [[200, 140, 4], [80, 40, 2], [600, 400, 6], [1500, 900, 5], [150, 160, 3]])
    for (const adornos of [true, false])
      for (const herramienta of [{ tipo: "laser" as const }, { tipo: "fresa" as const, diametro: 3 }]) {
        const o = { ...ARBOL_INICIO, alto, ancho, niveles, adornos, herramienta, espesor: alto > 500 ? 15 : 3, puente: alto > 500 ? 8 : 3 }
        revisarPiezas(hacerArbol(o), o.puente, `árbol ${alto}×${ancho} ${niveles} ${adornos} ${herramienta.tipo}`)
      }
  assert.ok((await encimado(hacerArbol({ ...ARBOL_INICIO, kerf: 0, holgura: 0 }), 3)) < 1)
  assert.ok((await encimado(hacerArbol({ ...ARBOL_INICIO, espesor: 15, alto: 1500, ancho: 900, puente: 8, herramienta: { tipo: "fresa", diametro: 6.35 } }), 15)) < 1)
  assert.ok((await encimado(hacerArbol({ ...ARBOL_INICIO, kerf: 0, holgura: -0.3 }), 3)) > 10)
  // las dos tocan el piso, cada una
  const r = hacerArbol(ARBOL_INICIO)
  const t = armado3D(r, 3, extruirEn), nA = extruirEn(r.piezas[0].contornos, 3, 0).length
  for (const pz of [t.slice(0, nA), t.slice(nA)]) {
    let zmin = Infinity
    for (let i = 2; i < pz.length; i += 3) zmin = Math.min(zmin, pz[i])
    assert.ok(Math.abs(zmin) < 1e-3)
  }
})

test("medidas fuera de rango dan error y no una pieza rara", () => {
  assert.ok(hacerCopo({ ...COPO_INICIO, diametro: 10 }).errores.length)
  assert.ok(hacerCopo({ ...COPO_INICIO, trazo: 0.5 }).errores.length)
  assert.ok(hacerDiscos({ ...DISCOS_INICIO, espesor: 0 }).errores.length)
  assert.ok(hacerDiscos({ ...DISCOS_INICIO, herramienta: { tipo: "fresa", diametro: 6 } }).errores.length)
  assert.ok(hacerArbol({ ...ARBOL_INICIO, ancho: 10 }).errores.length)
})
