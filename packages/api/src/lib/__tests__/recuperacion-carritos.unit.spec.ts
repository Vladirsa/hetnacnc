import { resumirRecuperacion, textoRecuperacion } from "../recuperacion-carritos"

const d = (s: string) => new Date(s).getTime()

describe("resumirRecuperacion", () => {
  const desde = d("2026-12-01T00:00:00Z")
  const hasta = d("2026-12-08T00:00:00Z")
  const carritos = [
    { total: 1000, completed_at: "2026-12-03T10:00:00Z", metadata: { abandoned_email_sent_at: "2026-12-02T10:00:00Z" } },
    { total: 500, completed_at: "2026-12-05T10:00:00Z", metadata: { abandoned_email_sent_at: "2026-12-02T10:00:00Z", abandoned_second_sent_at: "2026-12-03T10:00:00Z" } },
    { total: 300, completed_at: null, metadata: { abandoned_email_sent_at: "2026-12-04T10:00:00Z" } },
    // completó ANTES del correo: no cuenta como recuperado
    { total: 900, completed_at: "2026-12-01T09:00:00Z", metadata: { abandoned_email_sent_at: "2026-12-01T10:00:00Z" } },
    // fuera del periodo
    { total: 700, completed_at: "2026-11-20T10:00:00Z", metadata: { abandoned_email_sent_at: "2026-11-19T10:00:00Z" } },
    // sin recordatorio
    { total: 50, completed_at: "2026-12-03T10:00:00Z", metadata: {} },
  ]

  it("cuenta recordados, recuperados y monto", () => {
    const r = resumirRecuperacion(carritos, desde, hasta)
    expect(r).toEqual({ recordados: 4, segundos: 1, recuperados: 2, recuperados_tras_segundo: 1, monto: 1500, tasa: 50 })
  })

  it("texto sin recordatorios y con comparación", () => {
    expect(textoRecuperacion(resumirRecuperacion([], desde, hasta))).toContain("No se mandaron")
    const t = textoRecuperacion(resumirRecuperacion(carritos, desde, hasta), resumirRecuperacion(carritos, desde - 14 * 86_400_000, desde))
    expect(t).toContain("Terminaron su compra: 2 (50%)")
    expect(t).toContain("Semana anterior: 1 de 1 (100%)")
  })
})
