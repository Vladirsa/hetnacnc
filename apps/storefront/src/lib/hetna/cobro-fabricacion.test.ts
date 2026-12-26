// Los textos públicos de cómo se cobra un trabajo de fabricación: los de siempre con
// cobro directo, los aprobados el 26 dic 2026 cuando HETNA cobra siempre, y todos en inglés.
import { expect, test } from "bun:test"

import { EN as EN_SERVIDOR, REGLAS as REGLAS_SERVIDOR } from "@/i18n/diccionario-servidor"
import { EN, REGLAS } from "@/i18n/diccionario"
import { crearT } from "@/i18n/traducir"

import { textosCobro } from "./cobro-fabricacion"

test("con cobro directo se dice lo de siempre", () => {
  const t = textosCobro(false)
  expect(t.tallerCuandoTePagan).toContain("te paga directo")
  expect(t.tallerSiTeElige).toContain("te paga directo a tu Mercado Pago")
  expect(t.clienteAnticipo).toStartWith("Depende del taller: cada propuesta dice si pide anticipo")
})

test("si HETNA cobra siempre, nadie promete anticipo ni cobro directo", () => {
  const t = textosCobro(true)
  for (const x of Object.values(t)) {
    expect(x).not.toMatch(/directo|anticipo|Mercado Pago/i)
    expect(x).toContain("HETNA")
  }
  expect(t.tallerCuandoTePagan).toContain("100 %")
  expect(t.tallerSiTeElige).toContain("100 %")
  expect(t.clienteAnticipo).toContain("cuando confirmas que recibiste tu pedido")
})

test("los seis textos están en inglés donde se muestran", () => {
  const navegador = crearT(EN, REGLAS)
  const servidor = crearT(EN_SERVIDOR, REGLAS_SERVIDOR)
  const enIngles = (t: (x: string) => string, x: string) => t(x) !== x && !/[áéíóúñ¿¡]/.test(t(x))
  const textos: string[] = []
  for (const cobraHetna of [false, true]) {
    const c = textosCobro(cobraHetna)
    textos.push(...Object.values(c))
    // /talleres/unete y /trabajos/[folio] se traducen en el servidor
    expect(enIngles(servidor, c.tallerCuandoTePagan)).toBe(true)
    expect(enIngles(servidor, c.tallerSiTeElige)).toBe(true)
    // La pregunta del anticipo sale en /fabricacion (servidor) y en cada servicio (navegador)
    expect(enIngles(servidor, c.clienteAnticipo)).toBe(true)
    expect(enIngles(navegador, c.clienteAnticipo)).toBe(true)
  }
  expect(new Set(textos).size).toBe(6)
})
