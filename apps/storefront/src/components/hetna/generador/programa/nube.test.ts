import { expect, test } from "bun:test"

import { DOC_INICIO, huella, type Doc, type Proyecto } from "./docEstudio"
import { conciliar, estadoDe, juntar, remotoValido, sinSubir, type Remoto } from "./nube"

const doc = (ancho: number): Doc => {
  const d = DOC_INICIO()
  return { ...d, cuarto: { ...d.cuarto, ancho } }
}
const V1 = "2026-12-27T10:00:00.000Z", V2 = "2026-12-27T11:00:00.000Z"
const local = (id: string, o: { cambiado?: boolean; cuenta?: string; version?: string; solo?: boolean } = {}): Proyecto => {
  const d = doc(3600)
  return { id, nombre: "Cocina", fecha: 1, doc: d, ...(o.solo ? {} : { nube: { id: `dis_${id}`, cuenta: o.cuenta || "yo", version: o.version || V1, huella: o.cambiado ? "otra" : huella("Cocina", d) } }) }
}
const remoto = (id: string, version = V1): Remoto => ({ id: `dis_${id}`, nombre: "Cocina", version })

test("la huella no cambia al guardar y leer, y sí al cambiar algo", () => {
  const d = doc(3600)
  expect(huella("Cocina", JSON.parse(JSON.stringify(d)))).toBe(huella("Cocina", d))
  expect(huella("Cocina", { ...d, items: d.items.map((x, i) => ({ ...x, id: `z${i}` })) })).toBe(huella("Cocina", d))
  expect(huella("Cocina", doc(3700))).not.toBe(huella("Cocina", d))
  expect(huella("Otra", d)).not.toBe(huella("Cocina", d))
})

test("lo que sólo estaba en el navegador sube; lo que ya está igual, no", () => {
  const r = conciliar([local("a", { solo: true }), local("b")], [remoto("b")], "yo")
  expect(r.subir).toEqual(["a"])
  expect(r.locales.map((p) => p.id)).toEqual(["a", "b"])
  expect([...r.viejos, ...r.borrados]).toEqual([])
})

test("cambió en otro equipo: si aquí no hay cambios se baja; si los hay, se sube con su versión vieja (y la cuenta avisa del choque)", () => {
  const r = conciliar([local("a"), local("b", { cambiado: true })], [remoto("a", V2), remoto("b", V2)], "yo")
  expect(r.viejos).toEqual(["a"])
  expect(r.subir).toEqual(["b"])
  expect(r.locales.find((p) => p.id === "b")?.nube?.version).toBe(V1)
})

test("borrado en otro equipo: se va, salvo que aquí tenga cambios sin subir", () => {
  const r = conciliar([local("a"), local("b", { cambiado: true })], [], "yo")
  expect(r.borrados).toEqual(["a"])
  expect(r.locales.map((p) => [p.id, !!p.nube])).toEqual([["b", false]])
  expect(r.subir).toEqual(["b"])
})

test("los proyectos de otra cuenta en este navegador ni se suben, ni se borran, ni se enseñan", () => {
  const ajeno = local("a", { cuenta: "otra", cambiado: true })
  const r = conciliar([ajeno], [], "yo")
  expect(r).toEqual({ locales: [ajeno], subir: [], viejos: [], borrados: [] })
  expect(juntar([ajeno], [], "yo")).toEqual([])
  expect(juntar([ajeno], [], null)).toHaveLength(1)
})

test("la lista junta los dos lados sin repetir", () => {
  const l = juntar([local("a")], [remoto("a", V2), remoto("c", V1)], "yo")
  expect(l.map((x) => [x.clave, !!x.local, !!x.remoto])).toEqual([["a", true, true], ["dis_c", false, true]])
  expect(l[0].fecha).toBe(Date.parse(V2))
})

test("en qué va el proyecto", () => {
  const f = { muebles: 1, costo: 1, h: "x" }
  expect(estadoDe(f).texto).toBe("Diseñando")
  expect(estadoDe({ ...f, cot: "x" }).texto).toBe("Cotizada")
  expect(estadoDe({ ...f, cot: "y" }).texto).toBe("Cotizada · cambió")
  expect(estadoDe({ ...f, cot: "x", arch: "x" }).texto).toBe("Archivos listos")
})

test("lo que llega de la cuenta se revisa", () => {
  expect(remotoValido({ id: "x", nombre: "a", actualizado: V1 })).toBeNull()
  const r = remotoValido({ id: `dis_${"a".repeat(20)}`, nombre: "a", actualizado: V1, ficha: { muebles: 2, costo: 10, foto: "javascript:alert(1)" } })
  expect(r?.ficha).toEqual({ muebles: 2, costo: 10 })
  expect(sinSubir(local("a", { solo: true }))).toBe(true)
})
