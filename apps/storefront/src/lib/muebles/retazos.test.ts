// Pruebas: `cd apps/storefront && bun test src/lib/muebles/retazos.test.ts`
import assert from "node:assert/strict"
import { test } from "node:test"

import { acomodarMueble, armar, estadoDe } from "./estudio"
import { REGLAS_RETAZO, agregarRetazos, areaRetazosM2, quitarRetazo, retazosDeAcomodo, retazosDeHoja, retazosDondeCabe, retazosValidos } from "./retazos"

const HOJA = { largo: 2440, ancho: 1220, separacion: 8.35 }
const col = (x: number, y: number, w: number, h: number) => ({ id: "p0", nombre: "x", n: 1, x, y, w, h, girada: false })

test("una pieza chica en la esquina deja la tira del final y la franja de arriba, sin encimarse", () => {
  const rs = retazosDeHoja({ colocadas: [col(10, 10, 600, 500)], usado: 0 }, HOJA)
  assert.equal(rs.length, 2)
  const [a, b] = rs
  assert.deepEqual([a.largo, a.ancho], [1821, 1220], "tira del final: 2440 − 610 − 8.35, a todo lo ancho")
  assert.deepEqual([b.largo, b.ancho], [701, 618], "franja: 1220 − 510 − 8.35 de alto, hasta donde empieza la tira")
  assert.ok(b.x + b.w <= a.x + 1e-9, "no se enciman")
  assert.equal(a.vetaLargo, true, "la tira del final aquí es más larga a lo largo de la hoja")
  assert.equal(retazosDeHoja({ colocadas: [col(10, 10, 1900, 1200)], usado: 0 }, HOJA)[0].vetaLargo, false, "una tira angosta al final queda con la veta atravesada a su lado largo")
  assert.ok(a.x + a.w <= HOJA.largo && a.y + a.h <= HOJA.ancho && b.y + b.h <= HOJA.ancho, "caben en la hoja")
})

test("una hoja llena no deja retazo; un sobrante angosto no se cuenta", () => {
  assert.deepEqual(retazosDeHoja({ colocadas: [col(10, 10, 2420, 1200)], usado: 0 }, HOJA), [])
  // quedan 250 mm al final: menos que el lado mínimo
  assert.deepEqual(retazosDeHoja({ colocadas: [col(10, 10, 2172, 1200)], usado: 0 }, HOJA), [])
  assert.deepEqual(retazosDeHoja({ colocadas: [], usado: 0 }, HOJA), [], "una hoja sin piezas no es retazo: es hoja nueva")
})

test("en un mueble real: los retazos no tapan ninguna pieza y el área cuadra con la hoja", () => {
  for (const id of ["ropero", "librero", "escritorio", "comoda", "closet"]) {
    const { mueble } = armar(estadoDe(id))
    const a = acomodarMueble(mueble, { ...HOJA, margen: 10, conVeta: false, etiquetas: false })
    const rs = retazosDeAcomodo(a.grupos, HOJA)
    for (const g of a.grupos)
      g.hojas.forEach((h, i) => {
        const suyos = rs.filter((r) => r.material === g.nombre && r.hoja === i + 1)
        for (const r of suyos) {
          assert.ok(Math.min(r.largo, r.ancho) >= REGLAS_RETAZO.ladoMin, `${id}: lado mínimo`)
          assert.ok(r.x >= 0 && r.y >= 0 && r.x + r.w <= HOJA.largo + 1e-6 && r.y + r.h <= HOJA.ancho + 1e-6, `${id}: dentro de la hoja`)
          for (const c of h.colocadas) {
            const libre = c.x + c.w <= r.x + 1e-6 || r.x + r.w <= c.x + 1e-6 || c.y + c.h <= r.y + 1e-6 || r.y + r.h <= c.y + 1e-6
            assert.ok(libre, `${id}: el retazo ${r.largo}×${r.ancho} tapa la pieza ${c.nombre}`)
          }
        }
        const piezas = h.colocadas.reduce((t, c) => t + c.w * c.h, 0)
        assert.ok(piezas + suyos.reduce((t, r) => t + r.w * r.h, 0) <= HOJA.largo * HOJA.ancho + 1e-3, `${id}: piezas + retazos no pasan de la hoja`)
      })
  }
})

test("el ropero deja un retazo grande en su última hoja", () => {
  const { mueble } = armar(estadoDe("ropero"))
  const a = acomodarMueble(mueble, { ...HOJA, margen: 10, conVeta: false, etiquetas: false })
  const rs = retazosDeAcomodo(a.grupos, HOJA).filter((r) => r.material.startsWith("Melamina"))
  assert.ok(rs.some((r) => r.largo >= 1500 && r.ancho >= 1200), JSON.stringify(rs.map((r) => [r.hoja, r.largo, r.ancho])))
  assert.ok(areaRetazosM2(rs) > 1)
})

test("inventario: agregar, quitar, buscar dónde cabe una pieza y limpiar lo guardado", () => {
  const ahora = new Date("2026-12-20T12:00:00Z")
  let inv = agregarRetazos([], [{ material: "Melamina blanca 18 mm", largo: 1800, ancho: 1220 }, { material: "MDF 15 mm", largo: 900, ancho: 400 }], "Ropero", ahora, "t")
  assert.deepEqual(inv.map((r) => r.id), ["t-0", "t-1"])
  assert.equal(inv[0].fecha, "2026-12-20")
  assert.equal(inv[0].origen, "Ropero")
  inv = agregarRetazos(inv, [{ material: "MDF 15 mm", largo: 500, ancho: 350 }], "Buró", ahora, "u")
  assert.equal(inv[0].id, "u-0", "los nuevos van primero")

  assert.deepEqual(retazosDondeCabe(inv, "MDF 15 mm", 380, 850).map((r) => r.id), ["t-1"], "cabe girada")
  assert.deepEqual(retazosDondeCabe(inv, "MDF 15 mm", 950, 300), [])
  assert.deepEqual(retazosDondeCabe(inv, "Melamina roble 18 mm", 100, 100), [], "otro material no sirve")

  assert.deepEqual(quitarRetazo(inv, "t-0").map((r) => r.id), ["u-0", "t-1"])

  assert.equal(agregarRetazos([], [{ material: "x", largo: 1220, ancho: 503, vetaLargo: false }], "o", ahora, "v")[0].vetaLargo, false, "se guarda hacia dónde corre la veta")
  assert.equal(retazosValidos([{ id: "a", material: "x", largo: 1220, ancho: 503, vetaLargo: false }])[0].vetaLargo, false)
  assert.equal("vetaLargo" in retazosValidos([{ id: "a", material: "x", largo: 1220, ancho: 503 }])[0], false, "los viejos siguen sin el dato")
  assert.deepEqual(retazosValidos("basura"), [])
  assert.deepEqual(retazosValidos([{ id: "a", material: "MDF 15 mm", largo: 300, ancho: 900 }, { id: "b", material: "", largo: 1, ancho: 1 }, { id: "c", material: "x", largo: -5, ancho: 10 }, null]).map((r) => [r.id, r.largo, r.ancho]), [["a", 900, 300]])
  const muchos = Array.from({ length: 300 }, (_, i) => ({ material: "MDF 15 mm", largo: 500, ancho: 400 + i }))
  assert.equal(agregarRetazos([], muchos, "x", ahora).length, REGLAS_RETAZO.maximo)
})
