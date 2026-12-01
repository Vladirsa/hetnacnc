import { test } from "node:test"
import assert from "node:assert/strict"
import { categoriasConProductos, handlesDeLigas, ordenarDestacados, pesoTaller, puntos, tallerPagoDestacado, type Senales } from "./destacados"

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

test("categorías que sí tienen productos", () => {
  const todas = [
    { id: "a", name: "Impresión 3D", handle: "impresion-3d" },
    { id: "a1", name: "Figuras", handle: "figuras", parent_category_id: "a" },
    { id: "b", name: "Corte láser", handle: "corte-laser" },
    { id: "c", name: "Vacía", handle: "vacia" },
  ]
  const P = (id: string, cats: string[]) => ({ id, categories: cats.map((c) => ({ id: c })) })
  const productos = [
    ...Array.from({ length: 7 }, (_, i) => P(`f${i}`, ["a1"])),
    ...Array.from({ length: 6 }, (_, i) => P(`l${i}`, ["b"])),
    P("x", ["a"]),
    P("sin", []),
  ]
  const r = categoriasConProductos(productos, todas)
  // «Impresión 3D» (8: sus 7 figuras + 1) gana; «Figuras» repite casi lo mismo y se salta
  assert.deepEqual(r.map((g) => g.categoria.handle), ["impresion-3d", "corte-laser"])
  assert.equal(r[0].productos.length, 8)
})

test("la categoría contenedor «Tienda» no se vuelve carrusel; sí su subcategoría", () => {
  const todas = [
    { id: "t", name: "Tienda", handle: "tienda" },
    { id: "t1", name: "Diseños DXF", handle: "disenos-dxf", parent_category_id: "t" },
    { id: "t2", name: "Modelos STL", handle: "modelos-stl", parent_category_id: "t" },
  ]
  const P = (id: string, c: string) => ({ id, categories: [{ id: c }] })
  const productos = [...Array.from({ length: 6 }, (_, i) => P(`d${i}`, "t1")), ...Array.from({ length: 3 }, (_, i) => P(`s${i}`, "t2"))]
  const r = categoriasConProductos(productos, todas)
  assert.deepEqual(r.map((g) => g.categoria.handle), ["disenos-dxf"])
})

test("se prefiere la subcategoría que ya alcanza a la categoría madre", () => {
  const todas = [
    { id: "s", name: "Servicios", handle: "servicios" },
    { id: "s1", name: "Impresión 3D", handle: "impresion-3d", parent_category_id: "s" },
    { id: "s2", name: "Corte láser", handle: "corte-laser", parent_category_id: "s" },
  ]
  const P = (id: string, c: string) => ({ id, categories: [{ id: c }] })
  const productos = [...Array.from({ length: 6 }, (_, i) => P(`i${i}`, "s1")), ...Array.from({ length: 4 }, (_, i) => P(`l${i}`, "s2"))]
  const r = categoriasConProductos(productos, todas)
  assert.deepEqual(r.map((g) => g.categoria.handle), ["impresion-3d"])
})
