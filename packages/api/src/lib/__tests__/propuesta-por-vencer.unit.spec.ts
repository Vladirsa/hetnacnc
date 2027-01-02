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

// Fase 17: el "desde $X" del recordatorio al cliente sólo cuenta propuestas que puede elegir
import { resumenElegir } from "../licitacion-recordatorios"
it("el mejor precio ignora propuestas vencidas o en dólares", () => {
  const ahora = Date.parse("2027-01-20T12:00:00Z")
  const props = [
    { solicitud_id: "s1", precio: 900, dias: 3, moneda: "MXN", vigencia_dias: 5, updated_at: "2027-01-01T12:00:00Z" }, // vencida
    { solicitud_id: "s1", precio: 100, dias: 2, moneda: "USD", vigencia_dias: 30, updated_at: "2027-01-15T12:00:00Z" }, // dólares
    { solicitud_id: "s1", precio: 1500, dias: 7, moneda: "MXN", vigencia_dias: 15, updated_at: "2027-01-15T12:00:00Z" },
    { solicitud_id: "s2", precio: 800, dias: 4, moneda: "MXN", vigencia_dias: 2, updated_at: "2027-01-01T12:00:00Z" }, // vencida
  ]
  const r = resumenElegir(props, ahora)
  expect(r.s1).toEqual({ n: 3, precio: 1500, dias: 7 })
  expect(r.s2).toEqual({ n: 1, precio: null, dias: null })
})

// Fase 18: aviso al cliente con sus propuestas que vencen pronto
import { avisosPorVencer } from "../licitacion-recordatorios"
it("agrupa al cliente las propuestas en pesos que vencen en 48 horas", () => {
  const ahora = Date.parse("2027-01-10T12:00:00Z")
  const H = 3_600_000
  const fila = (id: string, horas: number, precio: number, moneda: string, taller: string) => ({
    p_id: id, seller_id: `v-${id}`, vigencia_dias: 10, updated_at: new Date(ahora - 10 * 864e5 + horas * H), created_at: null,
    precio, moneda, taller, s_id: "s1", s_folio: 14, s_token: "tok",
  })
  const out = avisosPorVencer(
    [fila("p1", 40, 1200, "MXN", "Router Sur"), fila("p2", 20, 1500, "MXN", "Láser Norte"), fila("p3", 30, 90, "USD", "Dólar"), fila("p4", 100, 800, "MXN", "Lejos")],
    ["id", "folio", "token"],
    ahora
  )
  expect(out.filter((x) => x.tipo === "vence").length).toBe(3)
  const c = out.find((x) => x.tipo === "vence_cliente") as any
  expect(c.propuestas.map((p: any) => p.taller)).toEqual(["Láser Norte", "Router Sur"])
  expect(c.clave).toBe("vence-cliente:s1:2027-01-11")
})
