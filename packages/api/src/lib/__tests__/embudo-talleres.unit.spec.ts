import { armarEmbudoTalleres } from "../embudo-talleres"
import { TERMINOS_VERSION } from "../requisitos-vendedor"

const PERIODO = { solicitudes: 4, sin_propuesta: 3, propuestas: 1, talleres_app_avisados: 5, avisos: 9 }
const base = { created_at: "2026-12-01" }
const ok = { correo_confirmado: true, correo_confirmado_en: "2026-12-02", terminos_version: TERMINOS_VERSION, terminos_vendedor_en: "2026-12-02", tarjeta_verificada_en: "2026-12-03" }

describe("embudo de talleres", () => {
  it("cuenta a cada taller una vez, en el primer paso que no cumple", () => {
    const tiendas: any[] = [
      { id: "a", email: "a@x.mx", status: "open", metadata: ok, ...base }, // cotiza
      { id: "b", email: "b@x.mx", status: "open", metadata: ok, ...base }, // puede y no cotiza
      { id: "c", email: "c@x.mx", status: "open", metadata: { ...ok, tarjeta_verificada_en: null }, ...base }, // mandó la primera, sin tarjeta
      { id: "d", email: "d@x.mx", status: "open", metadata: { ...ok, terminos_version: "vieja" }, ...base }, // sin términos
      { id: "e", email: "e@x.mx", status: "pending", metadata: ok, ...base }, // sin aprobar
      { id: "f", email: "f@x.mx", status: "suspended", metadata: ok, ...base }, // fuera
    ]
    const r = armarEmbudoTalleres(tiendas, new Set(["a", "c"]), PERIODO)
    expect(r.suspendidos).toBe(1)
    expect(r.pasos[0].n).toBe(5)
    const porId = Object.fromEntries(r.pasos.map((p) => [p.id, p.n]))
    expect(porId.aprobada).toBe(4)
    expect(porId.terminos).toBe(3)
    expect(porId.propuesta).toBe(2)
    expect(porId.tarjeta).toBe(1)
    // cada taller sale en un solo "atorado" (y los que llegaron al final, en ninguno)
    const atorados = Object.fromEntries(r.atorados.map((x) => [x.id, x.n]))
    expect(atorados.aprobada).toBe(1)
    expect(atorados.terminos).toBe(1)
    expect(atorados.tarjeta).toBe(1)
    expect(atorados.propuesta).toBe(1)
    expect(r.periodo).toEqual(PERIODO)
  })

  it("sin talleres no truena", () => {
    const r = armarEmbudoTalleres([], new Set(), PERIODO)
    expect(r.pasos.every((p) => p.n === 0)).toBe(true)
    expect(r.perdida).toBeNull()
  })
})
