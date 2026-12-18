import assert from "node:assert/strict"
import { test } from "node:test"
import { aDibujo, anchoEn, areaPts, aplanar, cajaDe, contornoGrosor, conAnchoEn, escalar, expandirGrosores, grosorDePerfil, grosorUniforme, linea, posicionEnForma, CAPAS_BASE } from "./geometria"

const recta = () => ({ ...linea([[0, 0], [100, 0]], false, "corte"), id: "r1" })

test("grosor uniforme: una línea de 100 con 4 mm de grosor y remate plano es un rectángulo de 100 x 4", () => {
  const f = { ...recta(), grosor: grosorUniforme(4, "plano") }
  const [c] = contornoGrosor(f)
  const caja = cajaDe([c])!
  assert.ok(Math.abs(caja.x1 - caja.x0 - 100) < 0.05 && Math.abs(caja.y1 - caja.y0 - 4) < 0.05)
  assert.ok(Math.abs(Math.abs(areaPts(aplanar(c))) - 400) < 1)
})

test("remate redondo alarga la línea medio grosor en cada extremo", () => {
  const f = { ...recta(), grosor: grosorUniforme(4, "redondo") }
  const [c] = contornoGrosor(f)
  const caja = cajaDe([c])!
  assert.ok(Math.abs(caja.x1 - caja.x0 - 104) < 0.1)
})

test("perfil con punta en los dos extremos: gruesa al centro y casi cerrada en las puntas", () => {
  const f = { ...recta(), grosor: grosorDePerfil("puntaAmbos", 10) }
  assert.ok(anchoEn(f.grosor, 0.5) > 9.9 && anchoEn(f.grosor, 0) < 0.5)
  const cs = contornoGrosor(f)
  assert.equal(cs.length, 1)
  const caja = cajaDe(cs)!
  assert.ok(caja.y1 - caja.y0 > 9.5 && caja.y1 - caja.y0 < 10.5, "10 mm en el centro")
  // es menos área que una barra pareja del mismo ancho máximo
  assert.ok(Math.abs(areaPts(aplanar(cs[0]))) < 100 * 10 * 0.75)
})

test("ensanchar un punto con la herramienta Anchura", () => {
  let g = grosorUniforme(2)
  g = conAnchoEn(g, 0.5, 8)
  assert.ok(Math.abs(anchoEn(g, 0.5) - 8) < 1e-9 && Math.abs(anchoEn(g, 0) - 2) < 1e-9)
  g = conAnchoEn(g, 0.51, 5) // cerca de uno existente: lo mueve, no agrega
  assert.equal(g.pts.length, 3)
})

test("posición en la forma: t = 0.25 a un cuarto del recorrido", () => {
  const r = posicionEnForma(recta(), [25, 7])!
  assert.ok(Math.abs(r.t - 0.25) < 1e-6 && Math.abs(r.dist - 7) < 1e-6)
})

test("al escalar la figura, el grosor escala; expandir deja formas cerradas; al CAM va el contorno", () => {
  const f = { ...recta(), grosor: grosorUniforme(4) }
  const e = escalar(f, 2, 2, [0, 0])
  assert.ok(Math.abs(e.grosor!.pts[0].w - 8) < 1e-9)
  const ex = expandirGrosores([f, linea([[0, 0], [5, 5]], false, "corte")])
  assert.ok(ex.every((x) => !x.grosor))
  assert.ok(ex[0].cerrada)
  const dib = aDibujo({ formas: [f], capas: CAPAS_BASE })
  assert.ok(dib.trazos.length >= 1 && dib.trazos.every((t) => t.cerrado))
})
