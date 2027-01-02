// Fase 16: aviso al taller cuando su propuesta vence en las próximas 48 horas
import { porVencerPronto } from "../licitacion-recordatorios"
import { venceEn } from "../licitacion-propuesta"

const H = 3_600_000
it("avisa sólo dentro de las 48 horas antes de vencer", () => {
  const ahora = Date.parse("2027-01-10T12:00:00Z")
  expect(porVencerPronto(new Date(ahora + 47 * H), ahora)).toBe(true)
  expect(porVencerPronto(new Date(ahora + 49 * H), ahora)).toBe(false)
  expect(porVencerPronto(new Date(ahora - H), ahora)).toBe(false)
})
it("la fecha de vencimiento cuenta desde la última vez que el taller la mandó", () => {
  const v = venceEn({ vigencia_dias: 15, updated_at: "2027-01-01T12:00:00Z", created_at: "2026-12-20T12:00:00Z" })
  expect(v?.toISOString()).toBe("2027-01-16T12:00:00.000Z")
})
