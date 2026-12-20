import test from "node:test"
import assert from "node:assert/strict"
import type { Documento } from "@/lib/disenador/geometria"
import { docConRelieveDeAjustes } from "./de-ajustes"
import { componentesDePasos } from "./pasos"

const cuadro = (id: string, x: number) => ({ id, capa: "corte", cerrada: true, nodos: [[x, 0], [x + 10, 0], [x + 10, 10], [x, 10]].map((p) => ({ p: p as [number, number] })) })
const doc = { version: 1, nombre: "p", formas: [cuadro("a", 0), cuadro("b", 20)], capas: [], hoja: { ancho: 50, alto: 20, espesor: 18 }, unidades: "mm" } as unknown as Documento

test("un proyecto viejo (ajustes aparte) queda con sus pasos dentro del diseño", () => {
  const d = docConRelieveDeAjustes(doc, { a: { perfil: "plano", altura: 4, angulo: 45, base: 0, combinar: "sumar", usar: true }, zz: { perfil: "domo", altura: 9 } }, 3, true)!
  assert.equal(d.relieve!.pasos.length, 1) // "zz" no existe en el diseño
  assert.equal(d.relieve!.pasos[0].id, "a")
  assert.equal(d.relieve!.pasos[0].perfil, "plano")
  assert.equal(d.relieve!.suavizado, 3)
  assert.equal(d.relieve!.molde, true)
  assert.equal(componentesDePasos(d.formas, d.relieve).length, 1)
})
test("si el diseño ya trae relieve, no se toca; sin ajustes, tampoco", () => {
  const con = { ...doc, relieve: { pasos: [{ id: "b", perfil: "domo", altura: 6, angulo: 45, base: 0, combinar: "sumar", usar: true }], suavizado: 1, molde: false } } as unknown as Documento
  assert.equal(docConRelieveDeAjustes(con, { a: { perfil: "plano", altura: 4 } }), con)
  assert.equal(docConRelieveDeAjustes(doc, undefined), doc)
  assert.equal(docConRelieveDeAjustes(null, {}), null)
})
