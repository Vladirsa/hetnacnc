import { expect, test } from "bun:test"

import { interpretarTorno } from "@/lib/simulador/torno"

import { PROGRAMA_G96_G97, TOPE_EJEMPLO, VC_EJEMPLO, rpmDe } from "./g96-g97"

test("la tabla de RPM sale de la fórmula y pasa el tope G50 en diámetros chicos", () => {
  expect(rpmDe(VC_EJEMPLO, 50)).toBe(1146)
  expect(rpmDe(VC_EJEMPLO, 30)).toBe(1910)
  expect(rpmDe(VC_EJEMPLO, 20)).toBeGreaterThan(TOPE_EJEMPLO)
})

test("el programa de ejemplo corre en el simulador sin errores", () => {
  const r = interpretarTorno(PROGRAMA_G96_G97, { diametro: 40, largo: 80 }, { radioPunta: 0.4 })
  expect(r.movimientos.length).toBeGreaterThan(5)
  expect(r.alarmas).toEqual([])
})
