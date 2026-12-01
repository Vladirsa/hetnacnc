// Pruebas: `npx tsx --tsconfig tsconfig.json --test src/lib/personalizacion.test.ts`
import assert from "node:assert/strict"
import { test } from "node:test"

import { MAX_NOMBRES, campoDeLista, problemaEnLista, resumenDeLista, configDeOferta, faltaEn, faltaEnLista, filasDeRenglon, nombresDeLista, paraCarrito, productoPersonalizable, respuestasDeLista, resumen } from "./personalizacion"

const oferta = {
  metadata: {
    personalizacion: {
      dias: 3,
      campos: [
        { id: "sup", tipo: "texto", etiqueta: "Superficie del anillo", obligatorio: true, max: 6 },
        { id: "int", tipo: "texto", etiqueta: "Texto interior", obligatorio: false, max: 12 },
        { id: "letra", tipo: "opcion", etiqueta: "Tipo de fuente", obligatorio: true, opciones: [{ nombre: "Arial" }, { nombre: "Script" }] },
        { id: "logo", tipo: "imagen", etiqueta: "Logo", obligatorio: false },
      ],
    },
  },
}

test("lee la configuración de la oferta y revisa lo que llenó el cliente", () => {
  const c = configDeOferta(oferta)!
  assert.equal(c.campos.length, 4)
  assert.equal(c.dias, 3)
  assert.equal(configDeOferta({ metadata: {} }), null)
  assert.equal(faltaEn(c, {}), 'Escribe "Superficie del anillo".')
  assert.equal(faltaEn(c, { sup: "ANA" }), 'Elige "Tipo de fuente".')
  assert.equal(faltaEn(c, { sup: "DEMASIADO", letra: "Arial" }), '"Superficie del anillo" puede tener hasta 6 caracteres.')
  const r = { sup: " ANA ", letra: "Arial", logo: { clave: "personalizacion/2026-11/0123456789abcdef01234567/l.png", nombre: "l.png" } }
  assert.equal(faltaEn(c, r), "")
  assert.deepEqual(paraCarrito(c, r), { sup: "ANA", letra: "Arial", logo: { clave: r.logo.clave, nombre: "l.png" } })
  assert.deepEqual(resumen(c, r), ["Superficie del anillo: «ANA»", "Tipo de fuente: Arial", "Logo: l.png"])
  assert.equal(productoPersonalizable({ con_personalizacion: true }), true)
})

test("muestra lo guardado en el renglón (la imagen sólo por su nombre)", () => {
  assert.deepEqual(
    filasDeRenglon({ personalizacion: [{ tipo: "texto", etiqueta: "Nombre", valor: "Ana" }, { tipo: "imagen", etiqueta: "Logo", valor: "personalizacion/x.png", nombre: "logo.png" }, { tipo: "opcion", etiqueta: "Letra", valor: "Arial" }] }),
    [["Nombre", "«Ana»"], ["Logo", "Imagen: logo.png"], ["Letra", "Arial"]]
  )
})

test("varios nombres: una pieza por renglón, cada nombre revisado como lo revisa el servidor", () => {
  const adorno = { campos: [
    { id: "nombre", tipo: "texto" as const, etiqueta: "Nombre", obligatorio: true, max: 10, caracteres: "latinos" as const },
    { id: "letra", tipo: "opcion" as const, etiqueta: "Letra", obligatorio: true, opciones: [{ nombre: "Kaushan" }] },
  ] }
  assert.equal(campoDeLista(adorno)?.id, "nombre")
  // con dos textos no se sabe cuál cambia: no hay lista
  assert.equal(campoDeLista(configDeOferta(oferta)!), null)
  assert.deepEqual(nombresDeLista(" Ana \n\n Luis\r\nAna / Leo \n"), ["Ana", "Luis", "Ana / Leo"])
  // no se corta en silencio: el tope lo revisa problemaEnLista
  assert.equal(nombresDeLista(Array.from({ length: 30 }, (_, i) => `N${i}`).join("\n")).length, 30)
  assert.deepEqual(nombresDeLista(undefined), [])
  const r = { nombre: "Ana\nLuis", letra: "Kaushan" }
  assert.deepEqual(respuestasDeLista(adorno, r), [{ nombre: "Ana", letra: "Kaushan" }, { nombre: "Luis", letra: "Kaushan" }])
  assert.equal(faltaEnLista(adorno, r), "")
  assert.match(faltaEnLista(adorno, { nombre: "Ana\nMaximiliano Gómez", letra: "Kaushan" }), /^«Maximiliano Gómez»: .*10 caracteres/)
  assert.match(faltaEnLista(adorno, { nombre: "Ana\nLuis 🎄", letra: "Kaushan" }), /^«Luis 🎄»: .*emojis/)
  assert.match(faltaEnLista(adorno, { nombre: "Ana\nA / B / C", letra: "Kaushan" }), /una sola \//)
  assert.match(faltaEnLista(adorno, { nombre: "\n \n", letra: "Kaushan" }), /un nombre por renglón/)
  assert.match(faltaEnLista(adorno, { nombre: "Ana", letra: "" }), /Elige "Letra"/)
  assert.match(faltaEnLista(adorno, { nombre: Array.from({ length: 21 }, () => "Ana").join("\n"), letra: "Kaushan" }), /hasta 20/)
})

test("lista: sin campo de lista vale como un nombre; el resumen y el problema dicen qué nombre", () => {
  const c = configDeOferta(oferta)!
  const r = { sup: "ANA", letra: "Arial" }
  assert.deepEqual(respuestasDeLista(c, r), [r])
  assert.equal(problemaEnLista(c, { sup: "ANA" })?.error, 'Elige "Tipo de fuente".')
  assert.equal(problemaEnLista(c, { sup: "ANA" })?.nombre, undefined)
  const adorno = { campos: [{ id: "nombre", tipo: "texto" as const, etiqueta: "Nombre", obligatorio: true, max: 10, caracteres: "latinos" as const }, { id: "letra", tipo: "opcion" as const, etiqueta: "Letra", obligatorio: true }] }
  assert.deepEqual(problemaEnLista(adorno, { nombre: "Ana\nAna 🎄", letra: "K" }), { nombre: "Ana 🎄", error: '"Nombre" sólo puede llevar letras, números y signos comunes (sin emojis ni símbolos especiales).' })
  assert.deepEqual(resumenDeLista(adorno, { nombre: "Ana\nLeo", letra: "K" }, true), ["2 piezas: Ana, Leo", "Letra: K"])
  assert.deepEqual(resumenDeLista(adorno, { nombre: "Ana", letra: "K" }, true), ["1 pieza: Ana", "Letra: K"])
  assert.deepEqual(resumenDeLista(adorno, { nombre: "Ana", letra: "K" }, false), ["Nombre: «Ana»", "Letra: K"])
})

test("un solo nombre: regla de caracteres y largo por defecto como en el servidor", () => {
  const sinMax = { campos: [{ id: "n", tipo: "texto" as const, etiqueta: "Nombre", obligatorio: true }] }
  assert.match(faltaEn(sinMax, { n: "x".repeat(31) }), /30 caracteres/)
  assert.equal(faltaEn(sinMax, { n: "x".repeat(30) }), "")
  const lat = { campos: [{ id: "n", tipo: "texto" as const, etiqueta: "Nombre", obligatorio: true, caracteres: "latinos" as const }] }
  for (const no of ["/", "Ana/", "A / B / C", "Ana 🎉"]) assert.notEqual(faltaEn(lat, { n: no }), "", no)
  for (const si of ["Ana / Luis", "José Ñúñez", "O'Brien"]) assert.equal(faltaEn(lat, { n: si }), "", si)
})
