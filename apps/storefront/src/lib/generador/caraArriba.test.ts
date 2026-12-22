// Pruebas: `cd apps/storefront && bun test src/lib/generador/caraArriba.test.ts`
import assert from "node:assert/strict"
import { test } from "node:test"

import { PLANTILLAS, acomodarMueble, armar, estadoDe } from "@/lib/muebles/estudio"

import { carasConTrabajo, conCaraArriba, orientacion, seVoltea } from "./caraArriba"
import { aMueble } from "./ensamble"
import { piezasTendidas } from "./piezasTendidas"

const HOJA = { largo: 2440, ancho: 1220, separacion: 8.35, margen: 10, conVeta: false, etiquetas: false }
const area = (pts: [number, number][]) => pts.reduce((t, [x, y], i) => t + x * pts[(i + 1) % pts.length][1] - pts[(i + 1) % pts.length][0] * y, 0) / 2
const caja = (pts: [number, number][]) => [Math.min(...pts.map((q) => q[0])), Math.max(...pts.map((q) => q[0])), Math.min(...pts.map((q) => q[1])), Math.max(...pts.map((q) => q[1]))]

test("una pieza con trabajo sólo abajo sale en espejo, con todo hacia arriba y sin cambiar de tamaño", () => {
  const p = { grosor: 18, contorno: [[0, 0], [600, 0], [600, 400], [0, 400]] as [number, number][], huecos: [], barrenos: [{ u: 37, v: 100, d: 5, prof: 12, cara: 0 as const }], ranuras: [{ u0: 560, v0: 0, u1: 564, v1: 400, prof: 8, cara: 0 as const }], cantos: [{ u: 0, v: 200, du: 1, dv: 0, d: 8, prof: 30 }], cantoLados: ["u0", "v1"] }
  assert.deepEqual(carasConTrabajo(p), { arriba: false, abajo: true })
  assert.equal(seVoltea(p), false)
  const q = conCaraArriba(p)
  assert.deepEqual(caja(q.contorno), [0, 600, 0, 400])
  assert.ok(Math.abs(area(q.contorno) - area(p.contorno)) < 1e-6, "mismo sentido de giro y misma área")
  assert.deepEqual(q.barrenos, [{ u: 563, v: 100, d: 5, prof: 12, cara: 1 }], "el barreno a 37 mm de una orilla queda a 37 de la orilla opuesta")
  assert.deepEqual(q.ranuras, [{ u0: 36, v0: 0, u1: 40, v1: 400, prof: 8, cara: 1 }])
  assert.deepEqual(q.cantos, [{ u: 600, v: 200, du: -1, dv: 0, d: 8, prof: 30 }], "el barreno de canto sigue entrando hacia la pieza")
  assert.deepEqual(q.cantoLados, ["u1", "v1"])
  assert.deepEqual(carasConTrabajo(q), { arriba: true, abajo: false })
  assert.deepEqual(conCaraArriba(q), q, "ya está: no se vuelve a voltear")
})

test("con trabajo en las dos caras la pieza no se toca; un barreno pasado no cuenta como cara", () => {
  const dos = { grosor: 18, contorno: [[0, 0], [100, 0], [100, 50], [0, 50]] as [number, number][], huecos: [], barrenos: [{ u: 10, v: 10, d: 5, prof: 12, cara: 0 as const }, { u: 50, v: 10, d: 5, prof: 12, cara: 1 as const }] }
  assert.equal(seVoltea(dos), true)
  assert.equal(conCaraArriba(dos), dos)
  const pasado = { ...dos, barrenos: [{ u: 10, v: 10, d: 5, prof: 18, cara: 0 as const }, { u: 50, v: 10, d: 5, prof: 12, cara: 1 as const }] }
  assert.equal(seVoltea(pasado), false)
  assert.deepEqual(conCaraArriba(pasado).barrenos!.map((b) => [b.u, b.cara]), [[10, 1], [50, 1]], "el pasado se hace desde arriba, en su mismo lugar")
  const limpia = { ...dos, barrenos: [] }
  assert.equal(conCaraArriba(limpia), limpia)
})

test("en los muebles reales: el espejo conserva piezas, barrenos y medidas", () => {
  for (const pl of PLANTILLAS) {
    const { mueble } = armar(estadoDe(pl.id))
    for (const p of mueble.piezas) {
      const q = conCaraArriba(p)
      assert.deepEqual(caja(q.contorno).map((v) => Math.round(v * 100)), caja(p.contorno).map((v) => Math.round(v * 100)), `${pl.id} ${p.nombre}: misma caja`)
      assert.ok(Math.abs(area(q.contorno) - area(p.contorno)) < 1e-3, `${pl.id} ${p.nombre}: misma área y giro`)
      assert.equal(q.barrenos.length, p.barrenos.length)
      assert.equal(q.ranuras.length, p.ranuras.length)
      const [u0, u1, v0, v1] = caja(q.contorno)
      for (const b of q.barrenos) assert.ok(b.u >= u0 - 1e-6 && b.u <= u1 + 1e-6 && b.v >= v0 - 1e-6 && b.v <= v1 + 1e-6, `${pl.id} ${p.nombre}: barreno dentro de la pieza`)
      if (!seVoltea(p)) assert.ok(!carasConTrabajo(q).abajo, `${pl.id} ${p.nombre}: ya no pide voltear`)
      else assert.deepEqual(q.barrenos.map((b) => b.cara), p.barrenos.map((b) => (b.prof >= p.grosor - 0.01 ? 1 : b.cara)), `${pl.id} ${p.nombre}: con dos caras, cada trabajo sigue en la suya`)
    }
  }
})

test("el ropero: de cuatro piezas marcadas para voltear queda sólo la que de verdad lleva dos caras", () => {
  const { mueble } = armar(estadoDe("ropero"))
  const abajo = (trazos: { capa: string }[]) => trazos.filter((t) => /_ABAJO/.test(t.capa)).length
  const piezasAbajo = (caraArriba: boolean) => mueble.piezas.filter((p) => abajo(piezasTendidas([p], { caraArriba })) > 0).map((p) => p.nombre)
  assert.deepEqual(piezasAbajo(false), ["Costado derecho", "Piso", "Zoclo trasero", "Techo"])
  assert.deepEqual(piezasAbajo(true), ["Piso"])
  assert.deepEqual(mueble.piezas.filter(seVoltea).map((p) => p.nombre), ["Piso"])
  // y así llega al archivo de corte
  const a = acomodarMueble(mueble, HOJA)
  const enArchivo = abajo(a.trazos), deLaPieza = abajo(piezasTendidas([mueble.piezas.find((p) => p.nombre === "Piso")!], { caraArriba: true }))
  assert.equal(enArchivo, deLaPieza, "en el archivo sólo quedan abajo los trabajos del Piso")
})

test("las piezas de un mueble se tienden cara arriba aunque no se pida; con `false` salen como vienen", () => {
  const { mueble } = armar(estadoDe("closet"))
  assert.deepEqual(piezasTendidas(mueble.piezas), piezasTendidas(mueble.piezas, { caraArriba: true }))
  assert.notDeepEqual(piezasTendidas(mueble.piezas, { caraArriba: false }), piezasTendidas(mueble.piezas))
  // las piezas sin herrajes (ensambles, exhibidores) no cambian
  const sinHerrajes = mueble.piezas.map(({ barrenos: _b, ranuras: _r, cantos: _c, ...p }) => p)
  assert.deepEqual(piezasTendidas(sinHerrajes as never), piezasTendidas(sinHerrajes as never, { caraArriba: false }))
})

// ---- lo físico: la pieza que sale de la máquina tiene que ser la del mueble, no su espejo ----
type V3 = [number, number, number]
const resta = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const cruz = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const punto = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const volumen = (a: V3, b: V3, c: V3, d: V3) => punto(cruz(resta(b, a), resta(c, a)), resta(d, a))

test("la cara que queda arriba y el espejo salen de cómo está parada la pieza en el mueble", () => {
  // Con X = u, Y = v en la hoja y viéndola desde arriba, se ve la cara hacia donde apunta
  // u × v. Si el grosor (w) del mueble apunta para ese lado, el dibujo es la vista desde la
  // cara 1; si apunta al revés (piezas frontales), desde la cara 0.
  let frontales = 0
  for (const pl of PLANTILLAS) for (const p of armar(estadoDe(pl.id)).mueble.piezas) {
    const o = aMueble(p, 0, 0, 0) as V3
    const mano = volumen(o, aMueble(p, 1, 0, 0) as V3, aMueble(p, 0, 1, 0) as V3, aMueble(p, 0, 0, 1) as V3)
    assert.ok(Math.abs(Math.abs(mano) - 1) < 1e-9)
    const caraDelDibujo = mano > 0 ? 1 : 0
    const r = orientacion(p)
    assert.equal(r.espejo, r.arriba !== caraDelDibujo, `${pl.id} ${p.nombre} (${p.plano})`)
    if (mano < 0) frontales++
  }
  assert.ok(frontales > 50, "hay piezas frontales en la muestra")
})

test("pieza por pieza: lo que se maquina en la hoja, llevado al mueble, cae donde el 3D lo pone", () => {
  // En la hoja: (X, Y) = (u, v) de la pieza tendida; Z = grosor en la cara de arriba, 0 en la de abajo.
  // En el mueble: `aMueble`, que es lo que dibuja el 3D. Las dos nubes de puntos deben ser la
  // misma figura (mismos volúmenes con signo), no una y su reflejo.
  let revisadas = 0
  const vistas = new Set<string>()
  for (const pl of PLANTILLAS) for (const p of armar(estadoDe(pl.id)).mueble.piezas) {
    const q = conCaraArriba(p), g = p.grosor
    const ciego = (b: { prof: number }) => b.prof < g - 0.01
    const enHoja: V3[] = [], enMueble: V3[] = []
    p.barrenos.forEach((b, i) => {
      if (!ciego(b)) return
      const t = q.barrenos[i]
      // boca del barreno y su fondo
      enHoja.push([t.u, t.v, t.cara === 1 ? g : 0], [t.u, t.v, t.cara === 1 ? g - t.prof : t.prof])
      enMueble.push(aMueble(p, b.u, b.v, b.cara === 1 ? g : 0) as V3, aMueble(p, b.u, b.v, b.cara === 1 ? g - b.prof : b.prof) as V3)
    })
    p.ranuras.forEach((r, i) => {
      const t = q.ranuras[i]
      enHoja.push([(t.u0 + t.u1) / 2, (t.v0 + t.v1) / 2, t.cara === 1 ? g : 0], [(t.u0 + t.u1) / 2, (t.v0 + t.v1) / 2, t.cara === 1 ? g - t.prof : t.prof])
      enMueble.push(aMueble(p, (r.u0 + r.u1) / 2, (r.v0 + r.v1) / 2, r.cara === 1 ? g : 0) as V3, aMueble(p, (r.u0 + r.u1) / 2, (r.v0 + r.v1) / 2, r.cara === 1 ? g - r.prof : r.prof) as V3)
    })
    // las esquinas de la caja del contorno, en la cara de abajo de la hoja, atan el trabajo a la orilla
    const [a0, a1, b0, b1] = caja(q.contorno), o = orientacion(p)
    const [c0, c1] = caja(p.contorno)
    for (const [u, v] of [[a0, b0], [a1, b0], [a0, b1]] as [number, number][]) {
      enHoja.push([u, v, 0])
      enMueble.push(aMueble(p, o.espejo ? c0 + c1 - u : u, v, o.arriba === 1 ? 0 : g) as V3)
    }
    if (enHoja.length < 5) continue
    let conVolumen = false
    const n = Math.min(enHoja.length, 14)
    for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) for (let c = b + 1; c < n; c++) for (let d = c + 1; d < n; d++) {
      const vh = volumen(enHoja[a], enHoja[b], enHoja[c], enHoja[d]), vm = volumen(enMueble[a], enMueble[b], enMueble[c], enMueble[d])
      assert.ok(Math.abs(vh - vm) < 1e-3 * Math.max(1, Math.abs(vh)), `${pl.id} ${p.nombre} (${p.plano}): la pieza sale de la otra mano`)
      if (Math.abs(vh) > 1) conVolumen = true
    }
    if (conVolumen) {
      revisadas++
      vistas.add(`${p.plano}${seVoltea(p) ? "+2caras" : o.arriba}`)
    }
  }
  assert.ok(revisadas > 250, `se revisaron ${revisadas} piezas`)
  for (const k of ["lateral1", "lateral0", "horizontal1", "horizontal0", "frontal1", "frontal0"]) assert.ok(vistas.has(k), `falta revisar un caso ${k}: ${[...vistas]}`)
})

test("sin la corrección, una pieza frontal saldría de la otra mano (la prueba sí lo detecta)", () => {
  const { mueble } = armar(estadoDe("ropero"))
  const p = mueble.piezas.find((x) => x.plano === "frontal" && x.barrenos.filter((b) => b.prof < x.grosor - 0.01).length >= 3)!
  assert.ok(p, "una frontal con barrenos")
  const g = p.grosor, bs = p.barrenos.filter((b) => b.prof < g - 0.01)
  // tal cual, con la cara 1 arriba: así salía antes
  const hoja: V3[] = bs.flatMap((b) => [[b.u, b.v, b.cara === 1 ? g : 0], [b.u, b.v, b.cara === 1 ? g - b.prof : b.prof]] as V3[])
  const real: V3[] = bs.flatMap((b) => [aMueble(p, b.u, b.v, b.cara === 1 ? g : 0), aMueble(p, b.u, b.v, b.cara === 1 ? g - b.prof : b.prof)] as V3[])
  let alReves = false
  for (let a = 0; a < hoja.length; a++) for (let b = a + 1; b < hoja.length; b++) for (let c = b + 1; c < hoja.length; c++) for (let d = c + 1; d < hoja.length; d++) {
    const vh = volumen(hoja[a], hoja[b], hoja[c], hoja[d]), vm = volumen(real[a], real[b], real[c], real[d])
    if (Math.abs(vh) > 1 && Math.abs(vh + vm) < 1e-3 * Math.abs(vh)) alReves = true
  }
  assert.ok(alReves)
})
