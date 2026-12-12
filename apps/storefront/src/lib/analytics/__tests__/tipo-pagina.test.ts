import { test } from "node:test"
import assert from "node:assert/strict"
import { tipoPagina } from "../tipo-pagina"

test("talleres: directorio, perfiles y páginas por estado", () => {
  assert.equal(tipoPagina("/mx/talleres/directorio"), "directorio")
  assert.equal(tipoPagina("/mx/talleres/directorio/cortes-ejemplo-mx"), "perfil_directorio")
  assert.equal(tipoPagina("/mx/talleres/en/jalisco"), "estado")
  assert.equal(tipoPagina("/mx/talleres/en/jalisco/corte-laser"), "estado_servicio")
  assert.equal(tipoPagina("/mx/talleres/hetna-cnc"), "perfil_taller")
  assert.equal(tipoPagina("/mx/talleres/unete"), "talleres")
  assert.equal(tipoPagina("/mx/talleres/"), "talleres")
})

test("herramientas, cotizar y el resto", () => {
  assert.equal(tipoPagina("/mx/disenar/cajas"), "herramienta")
  assert.equal(tipoPagina("/mx/laboratorio-cam/fresado"), "herramienta")
  assert.equal(tipoPagina("/mx/cotizar"), "cotizar")
  assert.equal(tipoPagina("/mx/cnc/router"), "guia")
  assert.equal(tipoPagina("/mx"), "inicio")
  assert.equal(tipoPagina("/"), "inicio")
  assert.equal(tipoPagina("/mx/tienda?x=1"), "otra")
})
