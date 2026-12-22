import assert from "node:assert/strict"
import { test } from "node:test"
import { esFichaDescarga, esLibro } from "./tipo-ficha"

test("un libro publicado desde el panel se reconoce y sigue siendo descarga", () => {
  const libro = { metadata: { es_libro: true, producto_digital: true, formatos: "PDF" }, tags: [{ value: "digital" }, { value: "libro" }] }
  assert.equal(esLibro(libro as never), true)
  assert.equal(esFichaDescarga(libro as never), true)
})

test("un diseño digital o un producto físico no son libros", () => {
  assert.equal(esLibro({ metadata: { producto_digital: true, formatos: "DXF" }, tags: [{ value: "digital" }] } as never), false)
  assert.equal(esLibro({ title: "Librero de triplay", metadata: {} } as never), false)
  assert.equal(esLibro(null), false)
})
