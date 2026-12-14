import assert from "node:assert/strict"
import { test } from "node:test"
import { type Vector, vectorADibujo } from "./trazado"
import { compensarKerf, revisar } from "./fabricacion"
import { medidas } from "./vectores"

// cuadro de 200×100 px con un triángulo arriba (y chica en píxeles = arriba)
const v: Vector = {
  ancho: 200,
  alto: 100,
  avisos: [],
  capas: [
    { nombre: "PLACA", color: "#1B1B18", curvas: [{ inicio: [0, 0], tramos: [{ p: [200, 0] }, { p: [200, 100] }, { p: [0, 100] }], hueco: false }] },
    { nombre: "GRABADO", color: "#1F5FBF", curvas: [{ inicio: [90, 10], tramos: [{ p: [110, 10] }, { p: [100, 30] }], hueco: false }] },
  ],
}

test("vectorADibujo: mm del ancho pedido y eje Y hacia arriba", () => {
  const d = vectorADibujo(v, 400)
  const m = medidas(d)
  assert.equal(d.trazos.length, 2)
  assert.ok(Math.abs(m.ancho - 400) < 1e-6 && Math.abs(m.alto - 200) < 1e-6)
  const tri = d.trazos.find((t) => t.capa === "GRABADO")!
  // arriba en la imagen → y grande en el dibujo
  assert.ok(Math.min(...tri.pts.map((p) => p[1])) > 100)
})

test("vectorADibujo: el kerf toca la PLACA y no el GRABADO; la revisión corre", () => {
  const d = vectorADibujo(v, 400)
  const k = compensarKerf(d, 0.2)
  assert.ok(Math.abs(medidas({ ...k, trazos: k.trazos.filter((t) => t.capa === "PLACA") }).ancho - 400.2) < 1e-3)
  assert.deepEqual(k.trazos.find((t) => t.capa === "GRABADO")!.pts, d.trazos.find((t) => t.capa === "GRABADO")!.pts)
  const r = revisar(d, { material: "mdf", espesor: 6, maquina: "laser" })
  assert.equal(r.delgadas.length, 0)
})
