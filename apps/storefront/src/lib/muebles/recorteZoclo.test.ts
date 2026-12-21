// Pruebas: `cd apps/storefront && bun test src/lib/muebles/recorteZoclo.test.ts`
// Espacio del zoclo en los costados: adelante (la punta del pie) y atrás (el zoclo de la pared).
import assert from "node:assert/strict"
import { test } from "node:test"

import { estadoDesdeItem, itemDesdeMueble } from "@/lib/generador/muebleACuarto"

import { PLANTILLAS, admiteInterior, armar, estadoDe, estadoValido, type EstadoMueble } from "./estudio"
import { codigoDiseno, disenoDeCodigo } from "./ligaPieza"

const costado = (e: EstadoMueble, cual = "izquierdo") => armar(e).mueble.piezas.find((p) => p.nombre === `Costado ${cual}`)!
const area = (c: readonly (readonly number[])[]) => Math.abs(c.reduce((s, [u, v], i) => s + u * c[(i + 1) % c.length][1] - c[(i + 1) % c.length][0] * v, 0) / 2)
const rectos = (e: EstadoMueble): EstadoMueble => ({ ...e, recorteFrente: undefined, recorteAtras: undefined })

test("el recorte quita justo el hueco del zoclo: 50 mm adelante y 40 mm atrás, en los dos costados", () => {
  const e = estadoDe("ropero"), completo = e.fondo * e.alto
  assert.equal(area(costado(rectos(e)).contorno), completo)
  for (const cual of ["izquierdo", "derecho"]) {
    assert.equal(area(costado({ ...rectos(e), recorteFrente: true }, cual).contorno), completo - 50 * 80)
    assert.equal(area(costado({ ...rectos(e), recorteAtras: true }, cual).contorno), completo - 40 * 80)
    assert.equal(area(costado({ ...e, recorteFrente: true, recorteAtras: true }, cual).contorno), completo - 90 * 80)
  }
  // adelante es donde está el zoclo del frente (u menor)
  const abajo = costado({ ...rectos(e), recorteFrente: true }).contorno.filter(([, v]) => v === 0).map(([u]) => u)
  assert.deepEqual([Math.min(...abajo), Math.max(...abajo)], [50, e.fondo])
})

test("en todos los muebles, uniones y grosores: sin perder barrenos ni sacar avisos", () => {
  let probados = 0
  for (const pl of PLANTILLAS) {
    const b = estadoDe(pl.id)
    if (!admiteInterior(b) || !pl.limites.zoclo) continue
    for (const union of ["minifix", "confirmat", "taquete", "espiga"] as const)
      for (const grosor of [15, 18]) {
        const e = { ...b, union, grosor, recorteFrente: true, recorteAtras: true }
        const con = armar(e), sin = armar(rectos(e))
        assert.deepEqual(con.avisos, sin.avisos, `${pl.id} ${union} ${grosor}`)
        const c = costado(e), s = costado(rectos(e))
        assert.equal(c.barrenos.length, s.barrenos.length, `${pl.id} ${union} ${grosor}: barrenos`)
        assert.ok(area(c.contorno) < area(s.contorno), `${pl.id} ${union} ${grosor}: recortado`)
        // ninguna mortaja se abre: hay al menos 10 mm entre su orilla y el hueco del recorte
        const deja = union === "espiga" ? 12 : 0, zr = b.zoclo - deja, fr = 50 - deja, at = b.fondo - 40 + deja
        for (const h of c.huecos) for (const [u, v] of h) assert.ok(v >= zr || (u >= fr && u <= at), `${pl.id} ${union}: mortaja abierta`)
        probados++
      }
  }
  assert.ok(probados > 80, `${probados}`)
})

test("lo que no cabe queda recto y se avisa; sin zoclo no hay recorte", () => {
  assert.equal(costado({ ...estadoDe("ropero"), zoclo: 0 }).contorno.length, 4)
  const chico = { ...estadoDe("librero"), zoclo: 10, recorteFrente: true }
  assert.equal(costado(chico).contorno.length, 4)
  assert.ok(armar(chico).avisos.some((a) => /recorte del zoclo no cabe/.test(a)))
})

test("lo guardado antes sigue recto, con la misma clave de cobro", () => {
  const { recorteFrente, recorteAtras, ...viejo } = estadoDe("ropero")
  assert.ok(recorteFrente && recorteAtras, "un ropero nuevo sí nace con el espacio")
  const v = estadoValido(JSON.parse(JSON.stringify(viejo)))!
  assert.equal(costado(v).contorno.length, 4)
  assert.ok(!JSON.stringify(v).includes("recorte"), "no agrega nada a la clave")
  // quitarlo a mano deja el mismo diseño que uno de antes
  assert.equal(JSON.stringify(rectos(estadoDe("ropero"))), JSON.stringify(viejo))
})

test("viaja en la etiqueta QR y al Cuarto completo, de ida y vuelta", () => {
  for (const [f, a] of [[true, true], [true, false], [false, true], [false, false]]) {
    const e = { ...estadoDe("ropero"), recorteFrente: f || undefined, recorteAtras: a || undefined }
    for (const v of [disenoDeCodigo(codigoDiseno(e))!, estadoDesdeItem(itemDesdeMueble(e)!)!]) assert.deepEqual([!!v.recorteFrente, !!v.recorteAtras], [f, a])
  }
})
