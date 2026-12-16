import { horaCdmx, horasPublicada, tocaAvisoRapido, tocaSegundoAviso } from "../respuesta-rapida"

const H = 3_600_000
// 2026-11-23 12:00 de CDMX = 18:00 UTC
const mediodia = new Date("2026-11-23T18:00:00Z")
const publicadaHace = (h: number, ahora = mediodia) => new Date(ahora.getTime() - h * H + 7 * 24 * H)

describe("respuesta rápida", () => {
  it("hora de CDMX", () => {
    expect(horaCdmx(mediodia)).toBe(12)
  })
  it("avisa a las 2 h sin propuesta, en horario", () => {
    expect(tocaAvisoRapido({ cierra_en: publicadaHace(2.5) }, mediodia, 2)).toBe(true)
    expect(tocaAvisoRapido({ cierra_en: publicadaHace(1) }, mediodia, 2)).toBe(false)
    expect(tocaAvisoRapido({ cierra_en: publicadaHace(50) }, mediodia, 2)).toBe(false)
  })
  it("una sola vez y no después de otras rondas", () => {
    expect(tocaAvisoRapido({ cierra_en: publicadaHace(3), aviso_rapido: new Date() }, mediodia, 2)).toBe(false)
    expect(tocaAvisoRapido({ cierra_en: publicadaHace(3), difusion_ronda: 2 }, mediodia, 2)).toBe(false)
  })
  it("de noche espera a las 8 de la mañana", () => {
    const noche = new Date("2026-11-24T05:00:00Z") // 23:00 CDMX
    expect(tocaAvisoRapido({ cierra_en: publicadaHace(3, noche) }, noche, 2)).toBe(false)
    const manana = new Date("2026-11-24T14:30:00Z") // 8:30 CDMX
    expect(tocaAvisoRapido({ cierra_en: publicadaHace(12.5, manana) }, manana, 2)).toBe(true)
  })
  it("horas publicada", () => {
    expect(horasPublicada(publicadaHace(3.04), mediodia)).toBe(3)
  })

  describe("segundo recordatorio", () => {
    const hace = (h: number, ahora = mediodia) => new Date(ahora.getTime() - h * H)
    it("al día siguiente, si sigue sin propuestas y ya pasó el primero", () => {
      expect(tocaSegundoAviso({ cierra_en: publicadaHace(24), aviso_rapido: hace(22) }, mediodia)).toBe(true)
    })
    it("nunca sin el primero, ni dos veces, ni después de la ronda 2", () => {
      expect(tocaSegundoAviso({ cierra_en: publicadaHace(24) }, mediodia)).toBe(false)
      expect(tocaSegundoAviso({ cierra_en: publicadaHace(24), aviso_rapido: hace(22), aviso_segundo: hace(1) }, mediodia)).toBe(false)
      expect(tocaSegundoAviso({ cierra_en: publicadaHace(24), aviso_rapido: hace(22), difusion_ronda: 2 }, mediodia)).toBe(false)
    })
    it("espera 16 h publicada y 12 h desde el primero, y no pasa de 44 h", () => {
      expect(tocaSegundoAviso({ cierra_en: publicadaHace(15), aviso_rapido: hace(13) }, mediodia)).toBe(false)
      expect(tocaSegundoAviso({ cierra_en: publicadaHace(20), aviso_rapido: hace(6) }, mediodia)).toBe(false)
      expect(tocaSegundoAviso({ cierra_en: publicadaHace(45), aviso_rapido: hace(40) }, mediodia)).toBe(false)
    })
    it("sólo de 9 a 19 h de CDMX", () => {
      const ocho = new Date("2026-11-24T14:30:00Z") // 8:30 CDMX
      expect(tocaSegundoAviso({ cierra_en: publicadaHace(24, ocho), aviso_rapido: hace(20, ocho) }, ocho)).toBe(false)
      const nueve = new Date("2026-11-24T15:30:00Z") // 9:30 CDMX
      expect(tocaSegundoAviso({ cierra_en: publicadaHace(24, nueve), aviso_rapido: hace(20, nueve) }, nueve)).toBe(true)
      const noche = new Date("2026-11-25T02:00:00Z") // 20:00 CDMX
      expect(tocaSegundoAviso({ cierra_en: publicadaHace(24, noche), aviso_rapido: hace(20, noche) }, noche)).toBe(false)
    })
  })
})
