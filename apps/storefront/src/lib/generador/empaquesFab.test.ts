import assert from "node:assert/strict"
import { test } from "node:test"
import { ajustarCortes, generarEmpaque, hojaADibujo, hojaAjustada, hojaDXF } from "./empaques"
import { compensarKerf, revisar } from "./fabricacion"
import { operacionDe, simular } from "./simulacion"
import { medidas } from "./vectores"

const r = generarEmpaque("caja", { largo: 80, ancho: 50, alto: 30, pestana: 12, conBase: true } as never)

test("hojaADibujo: corte cerrado, doblez como marcado y perforado como corte", () => {
  const h = hojaAjustada(r.piezas, 0)
  const marcar = hojaADibujo(h, { modo: "marcar", corte: 6, puente: 3 })
  assert.ok(marcar.trazos.some((t) => t.capa === "CORTE" && t.cerrado))
  const doblez = marcar.trazos.filter((t) => t.capa === "DOBLEZ")
  assert.ok(doblez.length > 0 && doblez.every((t) => operacionDe(t) === "marcado"))
  const perf = hojaADibujo(h, { modo: "perforado", corte: 6, puente: 3 })
  assert.ok(perf.trazos.some((t) => t.capa === "PERFORADO" && operacionDe(t) === "corte"))
  assert.ok(simular(marcar, { corte: 20, grabado: 300, marcado: 100, viaje: 400, paso: 0.1, perforar: 0.05, kerf: 0.2 }).total > 0)
})

test("ajustarCortes: el kerf crece el contorno y deja los dobleces y la hoja", () => {
  const h = hojaAjustada(r.piezas, 0)
  const k = ajustarCortes(h, (d) => compensarKerf(d, 0.2))
  assert.equal(k.ancho, h.ancho)
  assert.deepEqual(k.piezas.map((p) => p.pliegues), h.piezas.map((p) => p.pliegues))
  const ancho = (x: typeof h) => medidas(hojaADibujo(x, { modo: "ninguno", corte: 6, puente: 3 })).ancho
  assert.ok(Math.abs(ancho(k) - ancho(h) - 0.2) < 1e-3)
  assert.ok(hojaDXF(k).includes("CORTE"))
})

test("revisión del empaque en cartón", () => {
  const rev = revisar(hojaADibujo(hojaAjustada(r.piezas, 0)), { material: "carton", espesor: 1, maquina: "laser" })
  assert.equal(rev.material.id, "carton")
  assert.equal(rev.chicos.length, 0)
})
