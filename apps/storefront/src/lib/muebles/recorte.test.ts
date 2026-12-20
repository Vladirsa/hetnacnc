// Pruebas: `cd apps/storefront && bun test src/lib/muebles/recorte.test.ts`
// Volver a cortar sólo las piezas dañadas, con el mismo número que ya llevan.
import assert from "node:assert/strict"
import { test } from "node:test"

import { acomodarEnTablero } from "@/lib/generador/acomodoHojas"

import { PLANTILLAS, acomodarMueble, armar, estadoDe, numerosDePiezas } from "./estudio"

const HOJA = { largo: 2440, ancho: 1220, separacion: 8.35, margen: 10, conVeta: false, etiquetas: true }
const MEL = "Melamina blanca 18 mm"

function base() {
  const { mueble } = armar(estadoDe("ropero"))
  const a = acomodarMueble(mueble, HOJA)
  const grabado = new Map<number, number>()
  for (const h of a.hojas) for (const c of h.colocadas) grabado.set(Number(c.id.slice(1)), c.n)
  return { mueble, a, numero: (i: number) => grabado.get(i) ?? i + 1 }
}

test("el recorte trae sólo las piezas dañadas, en una hoja, con su número de siempre", () => {
  const { mueble, numero } = base()
  const danadas = [0, 10] // costado izquierdo y puerta izquierda
  const r = acomodarMueble(mueble, { ...HOJA, solo: danadas, numero })
  const piezas = r.hojas.flatMap((h) => h.colocadas)
  assert.deepEqual(piezas.map((c) => Number(c.id.slice(1))).sort((x, y) => x - y), danadas)
  for (const c of piezas) assert.equal(c.n, numero(Number(c.id.slice(1))), `${c.nombre} conserva su número`)
  assert.equal(r.piezas, 2)
  assert.equal(r.hojas.length, 1)
  assert.deepEqual(r.grupos.map((g) => g.nombre), [MEL], "el fibracel no aparece: no tiene piezas dañadas")
  assert.deepEqual(r.noCaben, [])
})

test("una pieza chica dañada se corta en un retazo guardado: cero hojas nuevas", () => {
  const { mueble, numero } = base()
  const zoclo = mueble.piezas.findIndex((p) => p.nombre === "Zoclo")
  const r = acomodarMueble(mueble, { ...HOJA, solo: [zoclo], numero, retazos: [{ id: "r", material: MEL, largo: 1220, ancho: 503, vetaLargo: false }] })
  assert.equal(r.hojas.length, 0)
  assert.equal(r.enRetazos.length, 1)
  assert.equal(r.enRetazos[0].hoja.colocadas[0].n, numero(zoclo))
  assert.ok(r.trazos.length > 0, "trae su dibujo de corte")
})

test("el dibujo del recorte sólo tiene los contornos de esas piezas", () => {
  const { mueble, a, numero } = base()
  const r = acomodarMueble(mueble, { ...HOJA, solo: [2], numero })
  assert.ok(r.trazos.length < a.trazos.length / 3)
  assert.equal(r.hojas[0].colocadas.length, 1)
  assert.equal(r.hojas[0].colocadas[0].nombre, "Piso")
})

test("sin «solo» ni «numero» el acomodo es exactamente el de siempre", () => {
  const { mueble, a } = base()
  const b = acomodarMueble(mueble, { ...HOJA, solo: undefined, numero: undefined })
  assert.deepEqual(b.hojas, a.hojas)
  // y pasar el número que ya tienen tampoco cambia nada
  const grabado = new Map(a.hojas.flatMap((h) => h.colocadas.map((c) => [Number(c.id.slice(1)), c.n] as const)))
  assert.deepEqual(acomodarMueble(mueble, { ...HOJA, numero: (i) => grabado.get(i)! }).hojas, a.hojas)
})

test("el número de cada pieza no depende de los retazos: hoja, etiquetas y recorte dicen lo mismo", () => {
  for (const p of PLANTILLAS.slice(0, 20)) {
    const { mueble } = armar(estadoDe(p.id))
    const sin = acomodarMueble(mueble, HOJA)
    const numero = numerosDePiezas(mueble, sin)
    const nums = mueble.piezas.map((_, i) => numero(i))
    assert.equal(new Set(nums).size, nums.length, `${p.id}: números únicos`)
    const materiales = [...new Set(sin.grupos.map((g) => g.nombre))]
    const retazos = materiales.flatMap((material, k) => [{ id: `a${k}`, material, largo: 1220, ancho: 503, vetaLargo: false }, { id: `b${k}`, material, largo: 1500, ancho: 700, vetaLargo: true }])
    const con = acomodarMueble(mueble, { ...HOJA, retazos, numero })
    for (const c of [...con.hojas, ...con.enRetazos.map((r) => r.hoja)].flatMap((h) => h.colocadas)) assert.equal(c.n, numero(Number(c.id.slice(1))), `${p.id}: ${c.nombre} cambia de número al usar retazos`)
  }
})

test("una pieza que no cabe en la hoja recibe un número propio, después del último", () => {
  const { mueble } = armar(estadoDe("ropero"))
  const chica = acomodarMueble(mueble, { ...HOJA, largo: 1300, ancho: 900 })
  assert.ok(chica.noCaben.length > 0)
  const numero = numerosDePiezas(mueble, chica)
  const nums = mueble.piezas.map((_, i) => numero(i))
  assert.equal(new Set(nums).size, nums.length)
})

test("acomodarEnTablero: mezclar piezas con número fijo y sin él no repite números", () => {
  const cuadro = (lado: number) => [{ pts: [[0, 0], [lado, 0], [lado, lado], [0, lado]] as [number, number][], cerrado: true, capa: "CORTE" }]
  const r = acomodarEnTablero(
    [
      { id: "a", nombre: "a", trazos: cuadro(300), veta: "libre", cantidad: 1, numero: 2 },
      { id: "b", nombre: "b", trazos: cuadro(200), veta: "libre", cantidad: 1 },
      { id: "c", nombre: "c", trazos: cuadro(100), veta: "libre", cantidad: 1 },
    ],
    { largo: 2440, ancho: 1220, separacion: 8, margen: 10, conVeta: false, etiquetas: false }
  )
  const nums = r.hojas.flatMap((h) => h.colocadas.map((c) => c.n))
  assert.equal(new Set(nums).size, 3, `números ${nums}`)
  assert.equal(r.hojas.flatMap((h) => h.colocadas).find((c) => c.id === "a")!.n, 2)
})
