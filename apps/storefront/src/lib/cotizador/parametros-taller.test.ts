import { test } from "node:test"
import assert from "node:assert/strict"
import { RESPUESTAS_INICIALES as R0, type Respuestas } from "./asistente"
import { parametrosTaller, textoParametros } from "./parametros-taller"

const r = (x: Partial<Respuestas>): Respuestas => ({ ...R0, ...x })
const plano = { tipo: "2d" as const, corte_mm: 4200, perforaciones: 12 }

test("celosía de acero cal. 14: láser de fibra con velocidad y tiempo de máquina", () => {
  const p = parametrosTaller(r({ que: "celosia", lugar: "afuera", material: "acero", grosor: "c14", tamano: "muy_grande", cantidad: 2 }), plano)
  assert.ok(p)
  assert.match(p!.maquina, /fibra/)
  assert.ok(p!.filas.some((f) => f.etiqueta === "Velocidad de corte" && /m\/min/.test(f.valor)))
  assert.ok(p!.tiempo_min && p!.tiempo_min > 0)
  assert.match(p!.liga, /calculadora-cnc\?proceso=fibra_corte&modo=/)
  assert.doesNotMatch(textoParametros(p!), /\$|precio/i)
})

test("placa de 1/4: plasma con su amperaje", () => {
  const p = parametrosTaller(r({ que: "metal", material: "acero", grosor: "14" }), plano)
  assert.match(p!.maquina, /Plasma CNC \(\d+ A\)/)
  assert.ok(p!.filas.some((f) => f.etiqueta === "Velocidad de corte"))
})

test("acrílico en láser CO2 y MDF grueso en router, sin archivo no hay tiempo", () => {
  const a = parametrosTaller(r({ que: "letrero", forma: "recorte", lugar: "adentro", material: "acrilico", grosor: "3", tamano: "chico" }))
  assert.match(a!.maquina, /CO2/)
  assert.equal(a!.tiempo_min, undefined)
  const b = parametrosTaller(r({ que: "mueble", material: "mdf", grosor: "18", tamano: "grande" }), plano)
  assert.match(b!.maquina, /Router CNC, fresa de/)
  assert.ok(b!.filas.some((f) => f.etiqueta === "RPM"))
  assert.ok(b!.filas.every((f) => !/NaN|undefined/.test(f.valor)))
})

test("sin material o impresión 3D: nada", () => {
  assert.equal(parametrosTaller(r({ que: "otro", forma: "no_se", material: "no_se" })), null)
  assert.equal(parametrosTaller(r({ que: "impresion3d" })), null)
})

test("página de plasma con calibre 14: parámetros de plasma", () => {
  const x = parametrosTaller({ ...R0, que: "celosia", lugar: "afuera", material: "acero", grosor: "c14", cantidad: 1, servicioPagina: "Corte plasma" })
  assert.ok(x && x.maquina.startsWith("Plasma CNC"), x?.maquina)
  assert.ok(x!.liga.includes("proceso=plasma"))
})
