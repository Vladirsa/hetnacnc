// Pruebas: `npx tsx --tsconfig tsconfig.json --test src/lib/personalizacion.test.ts`
import assert from "node:assert/strict"
import { test } from "node:test"

import { configDeOferta, faltaEn, filasDeRenglon, paraCarrito, productoPersonalizable, resumen } from "./personalizacion"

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
