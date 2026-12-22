// Pruebas: `cd apps/storefront && bun test src/lib/muebles/grosorReal.test.ts`
import assert from "node:assert/strict"
import { test } from "node:test"

import { medidasPieza } from "@/lib/generador/planosTaller"

import { GROSOR_REAL, PLANTILLAS, acomodarMueble, armar, estadoDe, estadoValido, grosorDe, grosorRealValido } from "./estudio"

const HOJA = { largo: 2440, ancho: 1220, separacion: 8.35, margen: 10, conVeta: false, etiquetas: false }
const pieza = (e: ReturnType<typeof estadoDe>, nombre: string) => {
  const p = armar(e).mueble.piezas.find((x) => x.nombre === nombre)
  assert.ok(p, `falta la pieza ${nombre}`)
  return medidasPieza(p)
}

test("sin grosor medido todo sigue igual que antes", () => {
  const e = estadoDe("librero")
  assert.equal(grosorDe(e), 18)
  assert.deepEqual(armar(e).mueble.piezas.map((p) => p.grosor), armar({ ...e, grosorReal: undefined }).mueble.piezas.map((p) => p.grosor))
})

test("con el tablero medido, el piso mide el ancho menos dos grosores reales", () => {
  for (const [nominal, real] of [[18, 17.6], [16, 15.2], [15, 15.4], [18, 18.3]]) {
    const e = { ...estadoDe("librero"), ancho: 900, grosor: nominal, grosorReal: real }
    const piso = pieza(e, "Piso")
    assert.ok(Math.abs(piso.largo - (900 - 2 * real)) < 0.051, `piso ${piso.largo} con ${real} mm`)
    assert.equal(piso.grosor, real)
    assert.equal(pieza(e, "Costado izquierdo").largo, 1800, "el costado no cambia de alto")
  }
})

test("todas las piezas del mueble llevan el grosor medido y las hojas se agrupan con él", () => {
  const e = { ...estadoDe("ropero"), grosor: 16, grosorReal: 15.2 }
  const { mueble } = armar(e)
  const tablero = mueble.piezas.filter((p) => p.rol !== "fondo")
  assert.ok(tablero.every((p) => Math.abs(p.grosor - 15.2) < 1e-6))
  const a = acomodarMueble(mueble, HOJA)
  assert.ok(a.grupos.some((g) => g.nombre.includes("15.2 mm")), a.grupos.map((g) => g.nombre).join(" | "))
  assert.equal(a.noCaben.length, 0)
})

test("cada plantilla arma bien con un tablero más delgado y con uno más grueso que el nominal", () => {
  for (const p of PLANTILLAS)
    for (const real of [16.5, 17.6, 18.4, 19.5]) {
      const { mueble } = armar({ ...estadoDe(p.id), grosorReal: real })
      assert.deepEqual(mueble.errores, [], `${p.id} con ${real} mm`)
      assert.ok(mueble.piezas.every((x) => Number.isFinite(medidasPieza(x).largo)), `${p.id} con ${real} mm`)
    }
})

test("sólo se acepta un grosor medido cercano al nominal", () => {
  assert.equal(grosorRealValido(18, 17.6), 17.6)
  assert.equal(grosorRealValido(18, 17.64), 17.6, "se redondea a décimas")
  assert.equal(grosorRealValido(18, 18), undefined, "igual al nominal: no hace falta")
  assert.equal(grosorRealValido(18, 18 - GROSOR_REAL.tolerancia), 16.5)
  assert.equal(grosorRealValido(18, 16.4), undefined, "demasiado lejos: es otro tablero")
  assert.equal(grosorRealValido(18, 25), undefined)
  assert.equal(grosorRealValido(18, Number.NaN), undefined)
  assert.equal(grosorRealValido(18, "17.6"), undefined)
})

test("el estado guardado conserva el grosor medido válido y descarta el que no", () => {
  assert.equal(estadoValido({ ...estadoDe("ropero"), grosor: 16, grosorReal: 15.2 })?.grosorReal, 15.2)
  assert.equal(estadoValido({ ...estadoDe("ropero"), grosor: 16, grosorReal: 30 })?.grosorReal, undefined)
  assert.equal(estadoValido({ ...estadoDe("ropero"), grosor: 99, grosorReal: 17.6 })?.grosorReal, 17.6, "nominal inválido pasa a 18 y 17.6 le queda")
  assert.equal(estadoValido(estadoDe("ropero"))?.grosorReal, undefined)
})

// ---- lo que encontró la revisión independiente ----
import { materialRouterDePiezas } from "@/lib/generador/aCotizador"
import { costoMaterial } from "@/lib/generador/presupuestoMueble"

import { tablerosDe } from "./estudio"

test("«Editar pieza por pieza» recibe los tableros del grosor medido, igual que el modo guiado", () => {
  const e = { ...estadoDe("librero"), ancho: 900, grosorReal: 17.6 }
  const piso = tablerosDe(e).tableros.find((t) => t.nombre === "Piso")
  assert.ok(piso)
  const largo = Math.max(piso.x1 - piso.x0, piso.y1 - piso.y0, piso.z1 - piso.z0)
  assert.ok(Math.abs(largo - (900 - 2 * 17.6)) < 0.051, `piso ${largo}`)
})

test("presupuesto: con el tablero medido se usa el precio guardado de la hoja nominal", () => {
  const e = { ...estadoDe("librero"), material: "mdf", grosorReal: 17.6 }
  const { mueble } = armar(e)
  const a = acomodarMueble(mueble, HOJA)
  const hojas = Object.fromEntries(a.grupos.map((g) => [g.nombre, g.hojas.length]))
  const n = a.grupos.find((g) => g.nombre.includes("17.6"))!.hojas.length
  const conNominal = costoMaterial(mueble, hojas, 0, { "mdf|18": 999 }, 18)
  assert.ok(conNominal.partidas.some((p) => p.importe === n * 999), JSON.stringify(conNominal.partidas))
  const sinNominal = costoMaterial(mueble, hojas, 0, { "mdf|18": 999 })
  assert.ok(!sinNominal.partidas.some((p) => p.importe === n * 999), "sin decirle el nominal no puede adivinarlo")
  // un precio guardado para la décima exacta sigue mandando
  const exacto = costoMaterial(mueble, hojas, 0, { "mdf|18": 999, "mdf|17.6": 500 }, 18)
  assert.ok(exacto.partidas.some((p) => p.importe === n * 500))
})

test("la pija de los herrajes no cambia porque el «18» mida 17.6 ni el «15» 14.6", () => {
  const pija = (grosor: number, grosorReal?: number) => armar({ ...estadoDe("ropero"), grosor, grosorReal }).mueble.compras.find((c) => c.nombre.startsWith("Pija"))?.nombre
  assert.equal(pija(18, 17.6), pija(18))
  assert.equal(pija(15, 14.6), pija(15))
  assert.equal(pija(16, 15.2), pija(16))
})

test("al Cotizador va el material del tablero nominal, no el de la décima medida", () => {
  const piezas = (g: number) => [{ material: "melamina-blanca", grosor: g }]
  assert.equal(materialRouterDePiezas(piezas(17.4), 16), materialRouterDePiezas(piezas(16)))
  assert.equal(materialRouterDePiezas(piezas(16.6), 18), materialRouterDePiezas(piezas(18)))
  assert.equal(materialRouterDePiezas(piezas(18)), materialRouterDePiezas(piezas(18), 18), "sin medir, igual que antes")
})
