// Pruebas: `npx tsx --tsconfig tsconfig.json --test src/lib/generador/modelos3dPremios.test.ts`
import assert from "node:assert/strict"
import { test } from "node:test"

import { caja, colgando, letrero, manifold, revisar as revisarModelo, solido } from "./modelos3d.pruebas"
import { MODELOS_PREMIOS } from "./modelos3dPremios"
import { type P } from "./vectores"

const DOBLES = new Set(["caja-medalla", "medalla-giratoria"])
const revisar = (id: string, cambios: Record<string, number> = {}, nombre?: P[][]) => revisarModelo(MODELOS_PREMIOS.find((x) => x.id === id)!, DOBLES.has(id) ? 2 : 1, cambios, nombre)

for (const m of MODELOS_PREMIOS)
  test(`${m.id}: de fábrica y con cada medida en sus dos topes, con y sin nombre`, async () => {
    const tope = (q: "min" | "max") => Object.fromEntries(m.params.map((p) => [p.k, p[q]]))
    for (const c of [{}, ...m.params.flatMap((p) => [{ [p.k]: p.min }, { [p.k]: p.max }]), tope("min"), tope("max")] as Record<string, number>[]) {
      const liso = await revisar(m.id, c)
      assert.equal(liso.deNombre, 0)
      for (const n of [2, 12]) {
        const r = await revisar(m.id, c, letrero(n))
        assert.ok(r.deNombre >= n * 12 && r.deNombre < r.tris.length / 9, `${m.id}: el nombre no quedó marcado (${r.deNombre})`)
        assert.ok(r.volumen > liso.volumen + 0.005, `${m.id} ${JSON.stringify(c)}: el nombre de ${n} letras no se ve`)
        r.medidas.forEach((x, i) => assert.ok(x - liso.medidas[i] < 1.3, `${m.id} ${JSON.stringify(c)}: el nombre se sale (${liso.medidas} → ${r.medidas})`))
      }
      const mal = colgando(liso.tris)
      assert.ok(mal < (m.id === "caja-medalla" ? 0.02 : 0.012), `${m.id} ${JSON.stringify(c)}: ${(mal * 100).toFixed(1)} % en el aire`)
    }
  })

test("medalla giratoria: el disco da la vuelta completa sin rozar y no se sale del aro", async () => {
  for (const c of [{}, { diametro: 45, grosor: 9, aro: 15 }, { diametro: 130, juego: 0.3 }, { grosor: 5, juego: 0.8 }] as Record<string, number>[]) {
    const r = await revisar("medalla-giratoria", c), [aro, disco] = (await Promise.all(r.piezas.map(solido))).sort((a, b) => b.boundingBox().max[1] - a.boundingBox().max[1])
    const T = c.grosor ?? 6, eje = (d: any, g: number) => d.translate([0, 0, -T / 2]).rotate([0, g, 0]).translate([0, 0, T / 2])
    // la malla no viene centrada: el eje pasa por el centro del disco
    const b = disco.boundingBox(), m = [-(b.min[0] + b.max[0]) / 2, -(b.min[1] + b.max[1]) / 2, 0], D = disco.translate(m), A = aro.translate(m)
    for (let g = 0; g < 180; g += 15) assert.ok(A.intersect(eje(D, g)).volume() < 0.02, `${JSON.stringify(c)}: roza a ${g}°`)
    assert.ok(A.minGap(D, 2) > (c.juego ?? 0.4) * 0.9, `${JSON.stringify(c)}: muy pegado, ${A.minGap(D, 2)}`)
    // empujado hacia afuera, el aro lo detiene antes de que salga
    assert.ok(A.intersect(D.translate([0, 0, 1.6])).volume() > 0.05, `${JSON.stringify(c)}: se sale`)
  }
})

test("caja: la medalla cabe, y la tapa entra con su holgura", async () => {
  for (const c of [{}, { diametro: 30, pared: 1.6 }, { diametro: 130, pared: 5, holgura: 0.6 }] as Record<string, number>[]) {
    const r = await revisar("caja-medalla", c), [vaso, tapa] = (await Promise.all(r.piezas.map(solido))).sort((a, b) => a.boundingBox().min[0] - b.boundingBox().min[0])
    const centrar = (s: any) => { const b = s.boundingBox(); return s.translate([-(b.min[0] + b.max[0]) / 2, -(b.min[1] + b.max[1]) / 2, 0]) }
    const V = centrar(vaso), T = centrar(tapa), w = c.pared ?? 2.4, h = c.holgura ?? 0.2, d = c.diametro ?? 65, { Manifold } = await manifold(), alto = V.boundingBox().max[2]
    assert.ok(V.intersect(Manifold.cylinder((4 + 12), d / 2, d / 2, 96).translate([0, 0, 2.01])).volume() < 0.01, "la medalla no entra")
    const puesta = T.translate([0, 0, alto - (4 + w - 0.8) + 0.02])
    assert.ok(V.intersect(puesta).volume() < 1, `${JSON.stringify(c)}: la tapa choca ${V.intersect(puesta).volume()}`)
    assert.ok(V.intersect(puesta.translate([h + 0.4, 0, 0])).volume() > 0.5, `${JSON.stringify(c)}: la tapa baila`)
  }
})

test("soporte: la medalla pedida entra en su ranura, topa abajo y no baila", async () => {
  const { Manifold } = await manifold()
  for (const c of [{}, { diametro: 30, alto: 45 }, { diametro: 120, grosor: 12, medallas: 3 }] as Record<string, number>[]) {
    const r = await revisar("soporte-medallas", c), S = await solido(r.tris), d = c.diametro ?? 65, g = c.grosor ?? 4, H = c.alto ?? 20, n = c.medallas ?? 1
    for (let i = 0; i < n; i++) {
      const medalla = Manifold.cylinder(g, d / 2, d / 2, 96).translate([0, d / 2, -g - 0.3]).rotate([78, 0, 0]).translate([2 + (d + 8) * (i + 0.5), 28, H - Math.min(H - 4, d * 0.3)]).translate([...S.boundingBox().min] as [number, number, number])
      assert.ok(S.intersect(medalla).volume() < 0.05, `${JSON.stringify(c)}: choca ${S.intersect(medalla).volume()}`)
      for (const m of [[0, 0, -1], [0, 1.5, 0], [0, -1.5, 0]] as [number, number, number][]) assert.ok(S.intersect(medalla.translate(m)).volume() > 1, `${JSON.stringify(c)}: queda floja hacia ${m}`)
    }
  }
})
