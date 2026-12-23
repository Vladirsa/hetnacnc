import { expect, test } from "bun:test"

import { EN, REGLAS } from "../../i18n/diccionario"
import { folioValido, panelConTrabajo } from "./folio"

test("folio de la dirección: sólo HET- y números", () => {
  expect(folioValido("het-00013")).toBe("HET-00013")
  for (const malo of [null, "", "HET-", "HET-12x", "../seller", "HET-1&x=1"]) expect(folioValido(malo)).toBe("")
})

test("el aviso del trabajo y el cierre del registro tienen inglés", () => {
  for (const f of ["Este trabajo está esperando tu precio:", "cierra pronto", "Ir al registro", "El trabajo que viste te espera en «Solicitudes» de tu panel:"])
    expect(EN[f]).toBeTruthy()
  const regla = REGLAS.find(([r]) => r.test("cierra en 4 días"))!
  expect("cierra en 4 días".replace(regla[0], regla[1])).toBe("closes in 4 days")
})

test("después del registro el panel abre en el trabajo", () => {
  expect(panelConTrabajo("https://hetnacnc.com/seller", "HET-00013")).toBe("https://hetnacnc.com/seller/solicitudes?cotizar=HET-00013")
  expect(panelConTrabajo("/seller/", "HET-00013")).toBe("/seller/solicitudes?cotizar=HET-00013")
  expect(panelConTrabajo("/seller/register", "HET-00013")).toBe("/seller/register")
  expect(panelConTrabajo("/seller", "")).toBe("/seller")
})
