// Pruebas: `npx tsx --tsconfig tsconfig.json --test src/lib/cotizador/estimador.test.ts`
import assert from "node:assert/strict"
import { test } from "node:test"

import { estimar, materialesPara, piezaAMano, SERVICIOS } from "./estimador"
import { calcularHojas, SEPARACION_HOJA, textoHojas } from "./hojas"
import { materialRouterDePiezas } from "@/lib/generador/aCotizador"

const mdf15 = () => {
  const m = materialesPara("router").find((x) => /MDF/.test(x.nombre) && x.espesor === 15) || materialesPara("router").find((x) => x.hoja)
  assert.ok(m, "hay un MDF de hoja para router")
  return m!
}

test("una pieza más larga que la hoja se hace en secciones y no cobra una hoja por pieza", () => {
  const r = estimar({ servicio: "router", pieza: piezaAMano(3000, 100, 0, "normal", false), material: mdf15(), cantidad: 1 })
  assert.ok(r.ok)
  if (!r.ok) return
  assert.equal(r.hojas, 1, "dos tiras de 1500 × 100 caben en una hoja")
  assert.ok(r.avisos.some((a) => a.includes("2 secciones unidas")), r.avisos.join(" | "))
})

test("el texto de hojas no dice 'Caben' cuando la pieza no cabe, y usa la medida de la hoja", () => {
  const no = textoHojas(calcularHojas({ pzL: 3000, pzA: 100, piezas: 1, ...SEPARACION_HOJA }))
  assert.doesNotMatch(no, /Caben/)
  assert.match(no, /secciones unidas/)
  const otra = textoHojas(calcularHojas({ pzL: 300, pzA: 200, piezas: 4, matL: 2440, matA: 1830, ...SEPARACION_HOJA }))
  assert.match(otra, /1\.83 × 2\.44 m/)
})

test("el láser de fibra se ve junto al CO₂ y la tarjeta del CO₂ menciona metal", () => {
  const claves = SERVICIOS.map((s) => s.clave)
  assert.equal(claves.indexOf("laser_fibra"), claves.indexOf("laser_co2") + 1)
  assert.match(SERVICIOS.find((s) => s.clave === "laser_co2")!.descripcion, /fibra/)
})

test("mandar un mueble de melamina al cotizador usa el MDF de su grosor", () => {
  assert.equal(materialRouterDePiezas([{ material: "melamina-blanca", grosor: 18 }, { material: "melamina-blanca", grosor: 18 }, { material: "mdf", grosor: 3 }]), "MDF 18mm")
  assert.equal(materialRouterDePiezas([{ material: "pino", grosor: 19 }]), undefined)
})
