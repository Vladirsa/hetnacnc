import { describe, expect, test } from "bun:test"

import { EN_CERTIFICADOS } from "@/i18n/en-certificados"
import { readFileSync } from "fs"
import { join } from "path"

import { certificadoCorto, certificadosVigentes, datosCertificados, mesDeVigencia } from "./certificados"

const HOY = Date.parse("2026-12-28T18:00:00Z")

describe("certificados del taller", () => {
  test("los vencidos y los incompletos no se muestran; el último día todavía sí", () => {
    const c = (nombre: string, vigencia: string | null) => ({ tipo: "otra", nombre, emisor: null, vigencia })
    const v = certificadosVigentes([c("ayer", "2026-12-26"), c("hoy", "2026-12-28"), c("sin fecha", null), c("", "2028-01-01"), null], HOY)
    expect(v.map((x) => x.nombre)).toEqual(["hoy", "sin fecha"])
    expect(certificadosVigentes("x")).toEqual([])
  })

  test("nombre corto y mes", () => {
    expect(certificadoCorto("ISO 9001 (gestión de calidad)")).toBe("ISO 9001")
    expect(certificadoCorto("(raro)")).toBe("(raro)")
    expect(mesDeVigencia("2027-03-01", true)).toBe("Mar 2027")
  })

  test("los datos para buscadores sólo dicen lo que trae el certificado", () => {
    expect(datosCertificados([{ tipo: "ctpat", nombre: "C-TPAT / OEA", emisor: null, vigencia: null }])).toEqual([{ "@type": "Certification", name: "C-TPAT / OEA" }])
  })

  test("cada tipo del servidor tiene inglés", () => {
    const fuente = readFileSync(join(__dirname, "../../../../../packages/api/src/lib/confianza.ts"), "utf8")
    const tipos = [...fuente.split("TIPOS_CERT: Record<string, string> = {")[1].split("\n}")[0].matchAll(/: "([^"]+)"/g)].map((m) => m[1])
    expect(tipos.length).toBeGreaterThan(5)
    for (const t of tipos) for (const x of [t, certificadoCorto(t)]) if (/[áéíóúñ]|autorizado/.test(x)) expect(EN_CERTIFICADOS[x]).toBeTruthy()
  })
})
