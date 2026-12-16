import { test } from "node:test"
import assert from "node:assert/strict"
import { GUIAS, guiaPorSlug, tallerDeGuia } from "./guias"

const taller = (servicios: string[], tipos: string[] = []) => ({ perfil: { servicios, maquinas: tipos.map((tipo) => ({ tipo })) } })

test("la guía de láser de fibra sólo cuenta talleres con máquina de fibra", () => {
  const g = guiaPorSlug("corte-laser-fibra")!
  assert.ok(g?.ciudades)
  assert.equal(tallerDeGuia(g, taller(["Corte láser"], ["laser_fibra"])), true)
  assert.equal(tallerDeGuia(g, taller(["Corte láser"], ["laser_co2"])), false)
  assert.equal(tallerDeGuia(g, taller(["Corte láser"])), false)
  assert.equal(tallerDeGuia(g, taller(["Corte plasma"], ["laser_fibra"])), false)
})

test("las guías sin máquina siguen contando por servicio", () => {
  const g = guiaPorSlug("corte-laser-mdf")!
  assert.equal(tallerDeGuia(g, taller(["Corte láser"])), true)
  assert.equal(tallerDeGuia(g, taller(["Corte CNC"])), false)
})

test("títulos y descripciones caben en Google y los slugs no se repiten", () => {
  for (const g of GUIAS) {
    assert.ok(`${g.titulo} | HETNA CNC`.length <= 60, `${g.slug}: título largo`)
    assert.ok(g.descripcion.length <= 155, `${g.slug}: descripción larga`)
  }
  assert.equal(new Set(GUIAS.map((g) => g.slug)).size, GUIAS.length)
})
