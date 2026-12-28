import { describe, expect, it } from "bun:test"
import { readFileSync } from "fs"
import { join } from "path"

import { EMPRESA } from "../empresa"
import { DIAS_CIERRE_AUTOMATICO, DIAS_HABILES_DECISION_DISPUTA, DIAS_RETRASO_CANCELACION } from "../promesas"
import { HISTORIAL } from "./aviso-privacidad"
import { PLAZOS, PRESTADOR } from "./contratos/datos"
import { CONTRATOS } from "./contratos/texto"

const API = join(import.meta.dir, "../../../../../../packages/api/src/lib/contratos")

describe("contratos: la página dice lo mismo que se firma", () => {
  it("la copia de la tienda es idéntica a la del API (bash scripts/sincronizar-contratos.sh)", () => {
    for (const f of ["datos", "contrato-taller", "contrato-cliente", "texto"])
      expect(readFileSync(join(import.meta.dir, `contratos/${f}.ts`), "utf8") === readFileSync(join(API, `${f}.ts`), "utf8") ? f : `${f} es distinto`).toBe(f)
  })

  it("los datos del prestador son los que publica el sitio", () => {
    const sitio = JSON.stringify(EMPRESA)
    for (const x of [PRESTADOR.nombre, PRESTADOR.rfc, PRESTADOR.correo]) expect(sitio).toContain(x)
  })

  it("los plazos son los que cumple el sistema", () => {
    expect(PLAZOS.cierreFabricacion).toBe(DIAS_CIERRE_AUTOMATICO)
    expect(PLAZOS.decisionDisputa).toBe(DIAS_HABILES_DECISION_DISPUTA)
    expect(PLAZOS.retrasoFabricacion).toBe(DIAS_RETRASO_CANCELACION)
  })

  it("las ligas del contrato existen", () => {
    const rutas = new Set<string>()
    for (const t of ["taller", "cliente"] as const) for (const m of JSON.stringify(CONTRATOS[t].es).matchAll(/\]\((\/[^)#]*)/g)) rutas.add(m[1])
    expect(rutas.size).toBeGreaterThan(2)
    for (const r of rutas) expect(() => readFileSync(join(import.meta.dir, `../../../app/[locale]/(main)${r}/page.tsx`))).not.toThrow()
  })

  it("el aviso de privacidad publica la versión de su historial", () => {
    expect(HISTORIAL[0].version).toBe(EMPRESA.privacidadVersion)
  })
})
