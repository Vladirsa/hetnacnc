import assert from "node:assert/strict"
import { test } from "node:test"

import { CALENDARIO, diaDe, temporadaActiva } from "./ofertas-temporada"

const iso = (d: Date) => d.toISOString().slice(0, 10)
const de = (pais: string, clave: string) => CALENDARIO[pais].find((t) => t.clave === clave)!

test("fechas que se mueven", () => {
  assert.equal(iso(diaDe(de("mx", "dia_padre"), 2027)), "2027-06-20") // tercer domingo de junio
  assert.equal(iso(diaDe(de("us", "dia_madre"), 2027)), "2027-05-09") // segundo domingo de mayo
  assert.equal(iso(diaDe(de("ar", "dia_madre"), 2027)), "2027-10-17") // tercer domingo de octubre
  assert.equal(iso(diaDe(de("co", "amor_amistad_co"), 2027)), "2027-09-18") // tercer sábado de septiembre
})

test("qué temporada corre cada día", () => {
  assert.equal(temporadaActiva("mx", new Date(2026, 11, 10))?.clave, "navidad")
  assert.equal(temporadaActiva("mx", new Date(2026, 11, 28))?.clave, "anio_nuevo")
  assert.equal(temporadaActiva("mx", new Date(2027, 0, 3))?.clave, "reyes")
  assert.equal(temporadaActiva("mx", new Date(2027, 4, 5))?.clave, "dia_madre")
  assert.equal(temporadaActiva("us", new Date(2027, 4, 5))?.clave, "dia_madre")
  assert.equal(temporadaActiva("es", new Date(2027, 3, 25))?.clave, "dia_madre") // 2 de mayo de 2027
  assert.equal(temporadaActiva("mx", new Date(2027, 2, 1)), null)
  assert.equal(temporadaActiva("zz", new Date(2027, 0, 4))?.clave, "reyes") // país sin calendario: las generales
})
