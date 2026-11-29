import { candidatos, leerHorario } from "../agenda-llamadas"
import { numeroChat } from "../whatsapp-bot"

describe("agenda de llamadas", () => {
  const antes = { ...process.env }
  afterEach(() => {
    process.env = { ...antes }
  })

  it("lee el horario", () => {
    expect(leerHorario("1-5 10-18")).toEqual({ dias: [1, 2, 3, 4, 5], desde: 10, hasta: 18 })
    expect(leerHorario("basura").desde).toBe(10)
  })

  it("propone 3 horarios en días hábiles, dentro del horario y sin lo ocupado", () => {
    process.env.AGENDA_HORARIO = "1-5 10-18"
    process.env.AGENDA_MINUTOS = "15"
    // Viernes 4 dic 2026, 9:00 en CDMX (15:00 UTC)
    const ahora = new Date("2026-12-04T15:00:00Z")
    const ocupado = [{ inicio: new Date("2026-12-04T17:00:00Z"), fin: new Date("2026-12-04T18:00:00Z") }] // 11 a 12 CDMX
    const c = candidatos(ocupado, ahora, 3)
    expect(c).toHaveLength(3)
    for (const d of c) {
      const mx = new Date(d.getTime() - 6 * 3600_000)
      expect([1, 2, 3, 4, 5]).toContain(mx.getUTCDay())
      expect(mx.getUTCHours()).toBeGreaterThanOrEqual(10)
      expect(mx.getUTCHours()).toBeLessThan(18)
      expect(d.getTime()).toBeGreaterThanOrEqual(ahora.getTime() + 2 * 3600_000)
      expect(d >= ocupado[0].fin || new Date(d.getTime() + 15 * 60_000) <= ocupado[0].inicio).toBe(true)
    }
    // El primero es el viernes a las 12:00 (11 a 12 ocupado, mínimo 2 h desde las 9)
    expect(c[0].toISOString()).toBe("2026-12-04T18:00:00.000Z")
    // Repartidos en días distintos
    expect(new Set(c.map((d) => new Date(d.getTime() - 6 * 3600_000).toISOString().slice(0, 10))).size).toBe(3)
  })

  it("el Agente platica con números de México y de EE.UU.", () => {
    expect(numeroChat("5213312345678")).toBe("523312345678")
    expect(numeroChat("14155550123")).toBe("14155550123")
    expect(numeroChat("4412345678")).toBe("524412345678")
    expect(numeroChat("447700900123")).toBe(null)
  })
})
