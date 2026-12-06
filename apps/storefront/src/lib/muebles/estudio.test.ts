// Pruebas: `npx tsx --tsconfig tsconfig.json --test src/lib/muebles/estudio.test.ts`
import assert from "node:assert/strict"
import { test } from "node:test"

import { listaCorte } from "@/lib/generador/planosTaller"

import { ESTILOS, PLANTILLAS, acomodarMueble, arbol, areaM2, armar, estadoDe, estadoValido, paqueteMaquila } from "./estudio"

const HOJA = { largo: 2440, ancho: 1220, separacion: 8, margen: 10, conVeta: false, etiquetas: false }

test("cada plantilla arma un mueble sin errores, con sus medidas, y cabe en hojas", () => {
  for (const p of PLANTILLAS) {
    const e = estadoDe(p.id)
    const { mueble } = armar(e)
    assert.deepEqual(mueble.errores, [], p.id)
    assert.ok(mueble.piezas.length >= 4, p.id)
    // los gabinetes miden lo que se pide (la cama y las cocinas crecen por sus holguras y muros)
    if (p.limites.ancho && p.limites.alto && !p.cocina && !["cama", "cama-cajones", "mampara", "mostrador", "kiosko", "exhibidor", "mesa-centro", "escalonado", "ropa", "gondola", "banco", "panel", "litera", "esquinero", "vitrina-mostrador"].includes(p.id)) {
      assert.ok(Math.abs(mueble.medidas.ancho - e.ancho) <= 1, `${p.id} ancho ${mueble.medidas.ancho}`)
      assert.ok(Math.abs(mueble.medidas.alto - e.alto) <= 1, `${p.id} alto ${mueble.medidas.alto}`)
    }
    const a = acomodarMueble(mueble, HOJA)
    assert.deepEqual(a.noCaben, [], p.id)
    assert.equal(a.piezas, mueble.piezas.length, p.id)
    assert.ok(a.hojas.length >= 1 && a.aprovechamiento > 0 && a.aprovechamiento <= 1, p.id)
    // el árbol lista cada pieza una sola vez
    assert.equal(arbol(mueble).reduce((t, g) => t + g.piezas.length, 0), mueble.piezas.length, p.id)
  }
})

test("en los límites de cada plantilla el mueble sigue saliendo bien (y con cada unión)", () => {
  for (const p of PLANTILLAS) {
    for (const k of ["min", "max"] as const) {
      const e = { ...estadoDe(p.id) }
      for (const [param, l] of Object.entries(p.limites)) (e as Record<string, unknown>)[param] = l![k]
      const { mueble } = armar(e)
      assert.deepEqual(mueble.errores, [], `${p.id} ${k}`)
      assert.ok(mueble.piezas.length >= 4, `${p.id} ${k}`)
      assert.deepEqual(acomodarMueble(mueble, HOJA).noCaben, [], `${p.id} ${k} hojas`)
    }
    for (const union of ["minifix", "confirmat", "espiga"] as const) assert.deepEqual(armar({ ...estadoDe(p.id), union }).mueble.errores, [], `${p.id} ${union}`)
  }
})

test("estilos: cada uno arma la cocina y el ropero sin errores", () => {
  for (const est of ESTILOS)
    for (const id of ["cocina-l", "ropero", "comoda"]) {
      const e = { ...estadoDe(id), material: est.material, tirador: est.tirador, disenoFrente: est.disenoFrente }
      assert.deepEqual(armar(e).mueble.errores, [], `${est.id} ${id}`)
    }
})

test("cocinas: con su cuarto (tramos girados), sin altos y con isla", () => {
  const l = armar(estadoDe("cocina-l"))
  assert.equal(l.escena?.colocacion.length, 2)
  const u = armar(estadoDe("cocina-u"))
  assert.equal(u.escena?.colocacion.length, 3)
  const isla = armar(estadoDe("cocina-isla"))
  assert.ok(isla.mueble.piezas.some((p) => /isla/i.test(p.nombre)))
  const sinAltos = armar({ ...estadoDe("cocina-recta"), conAltos: false })
  assert.ok(sinAltos.mueble.piezas.length < armar(estadoDe("cocina-recta")).mueble.piezas.length)
})

test("cambiar una medida cambia las piezas; más repisas, más piezas", () => {
  const e = estadoDe("ropero")
  const a = armar(e).mueble, b = armar({ ...e, ancho: e.ancho + 200 }).mueble
  assert.ok(areaM2(b) > areaM2(a))
  assert.ok(armar({ ...e, repisas: e.repisas + 2 }).mueble.piezas.length > a.piezas.length)
  assert.ok(armar({ ...estadoDe("comoda"), cajones: 5 }).mueble.piezas.length > armar({ ...estadoDe("comoda"), cajones: 3 }).mueble.piezas.length)
})

test("estado guardado: se acota a la plantilla y se rechaza lo que no es", () => {
  assert.equal(estadoValido(null), null)
  assert.equal(estadoValido({ plantilla: "no-existe" }), null)
  const e = estadoValido({ plantilla: "buro", ancho: 99999, alto: -5, frente: "esquinero", grosor: 7, union: "dedos", material: "inventado" })!
  assert.equal(e.ancho, 700)
  assert.equal(e.alto, 350)
  assert.equal(e.frente, "cajones")
  assert.equal(e.grosor, 18)
  assert.equal(e.union, "minifix")
  assert.equal(e.material, "melamina-nogal")
})

test("paquete para maquila: un DXF por pieza distinta y las cantidades suman todas las piezas", () => {
  const { mueble } = armar(estadoDe("comoda"))
  const paq = paqueteMaquila(mueble, "Cómoda", ["2 hojas de Melamina roble 18 mm"])
  assert.equal(paq.piezas.length, listaCorte(mueble).length)
  assert.equal(paq.piezas.reduce((t, p) => t + (p.cantidad || 1), 0), mueble.piezas.length)
  assert.ok(paq.piezas.every((p) => typeof p.contenido === "string" && p.contenido.includes("POLYLINE")))
  assert.ok(paq.nota!.includes("Cómoda") && paq.nota!.length <= 900)
  // Router con el tablero del mueble (melamina → MDF de su grosor), no "MDF 3mm"
  assert.equal(paq.servicio, "router")
  assert.match(paq.material || "", /^MDF (15|18)mm$/)
})

test("cada pieza lleva como índice su lugar en la lista (la vista 3D la resalta con ese número)", () => {
  for (const p of PLANTILLAS) {
    const { mueble } = armar(estadoDe(p.id))
    assert.deepEqual(
      mueble.piezas.map((x) => x.indice),
      mueble.piezas.map((_, i) => i),
      p.id
    )
    assert.equal(mueble.tablerosFinales.length, mueble.piezas.length, p.id)
  }
})

test("catálogo: más de 100 diseños listos y todos se arman sin errores", async () => {
  const { DISENOS } = await import("./disenos")
  assert.ok(DISENOS.length >= 100, String(DISENOS.length))
  assert.equal(new Set(DISENOS.map((d) => d.id)).size, DISENOS.length)
  for (const d of DISENOS) {
    const e = estadoValido({ ...estadoDe(d.plantilla), ...d.cambios, nombre: d.nombre })
    assert.ok(e, d.nombre)
    assert.equal(e!.plantilla, d.plantilla, d.nombre)
    assert.deepEqual(armar(e!).mueble.errores, [], d.nombre)
  }
})

test("IA: el catálogo lleva todas las plantillas y su respuesta se acota a la plantilla", async () => {
  const { catalogoParaIA, estadoDesdeIA } = await import("./estudio")
  const cat = catalogoParaIA()
  assert.equal(cat.length, PLANTILLAS.length)
  assert.ok(cat.every((c) => c.params.length > 0))
  const e = estadoDesdeIA({ plantilla: "ropero", nombre: "Ropero de 3 m", ancho: 3000, alto: 2000, fondo: 0, repisas: 4, cajones: 0, frente: "puertas", estilo: "colonial" })!
  assert.equal(e.ancho, 1200) // se acota al máximo de la plantilla
  assert.equal(e.fondo, 580) // sin dato: la de la plantilla
  assert.equal(e.disenoFrente, "shaker")
  assert.deepEqual(armar(e).mueble.errores, [])
  assert.equal(estadoDesdeIA({ plantilla: "nada", nombre: "", ancho: 0, alto: 0, fondo: 0, repisas: 0, cajones: 0, frente: "", estilo: "" }), null)
})

test("vitrina mostrador: la ventana se corta con cualquier unión", () => {
  for (const union of ["espiga", "minifix", "confirmat"] as const) {
    const r = armar({ ...estadoDe("vitrina-mostrador"), union })
    const p = r.mueble.piezas.find((x) => x.nombre.startsWith("Panel frontal"))!
    assert.ok(p.huecos.length >= 1, union)
    assert.ok(!r.avisos.some((a) => /hueco/.test(a)), union)
  }
})
