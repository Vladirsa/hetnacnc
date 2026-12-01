import { test } from "node:test"
import assert from "node:assert/strict"
import { handlesDeLigas, ordenarDestacados, pesoTaller, puntos, tallerPagoDestacado, type Senales } from "./destacados"

const base: Senales = { patrocinado: false, pesoTaller: 0, rebaja: 0, pocas: false, envioGratis: false, nuevo: false }

test("ligas de anuncios → handles", () => {
  const r = handlesDeLigas(["https://hetnacnc.com/mx/talleres/taller-uno", "/sellers/Dos", "/mx/products/llavero-x?ref=1", "/talleres/unete", "/categories", "https://otra.com/products/ajeno", "//otra.com/talleres/x"])
  assert.deepEqual(r.talleres, ["taller-uno", "dos"])
  assert.deepEqual(r.productos, ["llavero-x"])
})

test("peso del taller y destacado pagado", () => {
  assert.equal(pesoTaller(null), 0)
  assert.equal(pesoTaller({ plan_vigente: "pro", verificado: true, fundador: true }), 9)
  assert.equal(pesoTaller({ plan: "industrial" }), 0) // sin plan_vigente no cuenta
  const ahora = Date.parse("2026-12-01")
  assert.equal(tallerPagoDestacado({ destacado_planos: { hasta: "2026-12-05" } }, ahora), true)
  assert.equal(tallerPagoDestacado({ destacado_planos: { hasta: "2026-11-05" } }, ahora), false)
})

test("los patrocinados siempre van primero", () => {
  const items = Array.from({ length: 30 }, (_, i) => ({ i, pat: i === 17 || i === 25 }))
  for (let n = 0; n < 20; n++) {
    const r = ordenarDestacados(items, (x) => ({ ...base, patrocinado: x.pat }))
    assert.deepEqual(new Set(r.slice(0, 2).map((x) => x.i)), new Set([17, 25]))
    assert.equal(r.length, 30)
  }
})

test("más puntos → adelante más seguido, pero hay variedad", () => {
  assert.ok(puntos({ ...base, pesoTaller: 9, rebaja: 0.3 }) > puntos(base))
  const items = [{ fuerte: true }, ...Array.from({ length: 9 }, () => ({ fuerte: false }))]
  let primero = 0
  for (let n = 0; n < 2000; n++) {
    const r = ordenarDestacados(items, (x) => (x.fuerte ? { ...base, pesoTaller: 14, rebaja: 0.4 } : base))
    if (r[0].fuerte) primero++
  }
  assert.ok(primero > 2000 * 0.4, `primero ${primero}`)
  assert.ok(primero < 2000, "no siempre el mismo")
})
