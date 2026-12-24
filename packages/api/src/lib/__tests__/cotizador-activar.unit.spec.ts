process.env.BAJA_SECRET = "secreto-de-prueba-123"
process.env.ALTA_TALLER_DESDE = "2026-11-02T00:00:00Z"

import { cuentaDe, datosAlta, estadoDeCuenta, ligaVincular, mandarVincular, puedeMandar, usuarioLigado, veSolicitudesDelPanel, vinculoValido } from "../cotizador-activar"
import { TERMINOS_VERSION } from "../requisitos-vendedor"

const nuevo = "2026-12-10T00:00:00Z"
const listo = {
  id: "sel_1",
  email: "taller@x.mx",
  status: "open",
  created_at: nuevo,
  metadata: { cotizador_usuarios: ["u1"], correo_confirmado: true, terminos_version: TERMINOS_VERSION, tarjeta_verificada_en: "2026-12-11" },
}
const con = (m: Record<string, unknown>, extra: Record<string, unknown> = {}) => ({ ...listo, ...extra, metadata: { ...listo.metadata, ...m } })

describe("activar el taller desde la app", () => {
  it("paso a paso: lo mismo que pide el panel para cotizar", () => {
    expect(estadoDeCuenta(null, "u1")).toBe("sin_taller")
    expect(estadoDeCuenta(listo, "u1")).toBe("listo")
    expect(estadoDeCuenta(con({ terminos_version: "0.1" }), "u1")).toBe("falta_terminos")
    expect(estadoDeCuenta(con({ tarjeta_verificada_en: null }), "u1")).toBe("falta_tarjeta")
    // La primera propuesta no pide tarjeta; los términos y la aprobación, sí
    expect(estadoDeCuenta(con({ tarjeta_verificada_en: null }), "u1", true)).toBe("listo")
    expect(estadoDeCuenta(con({ terminos_version: "0.1", tarjeta_verificada_en: null }), "u1", true)).toBe("falta_terminos")
    expect(estadoDeCuenta(con({ tarjeta_verificada_en: null }, { status: "pending_approval" }), "u1", true)).toBe("en_revision")
    expect(estadoDeCuenta(con({ tarjeta_verificada_en: null }), "otro", true)).toBe("por_vincular")
    expect(estadoDeCuenta(con({}, { status: "pending_approval" }), "u1")).toBe("en_revision")
    expect(estadoDeCuenta(con({ correo_confirmado: false }, { status: "pending_approval" }), "u1")).toBe("falta_correo")
    expect(estadoDeCuenta(con({}, { status: "suspended" }), "u1")).toBe("suspendido")
  })

  it("un taller con el mismo correo no se usa desde la app sin la liga de su correo", () => {
    expect(estadoDeCuenta(listo, "otro")).toBe("por_vincular")
    expect(estadoDeCuenta(con({ cotizador_usuarios: undefined }), "u1")).toBe("por_vincular")
    expect(usuarioLigado(listo, "")).toBe(false)
    expect(veSolicitudesDelPanel("por_vincular")).toBe(false)
    expect(veSolicitudesDelPanel("falta_correo")).toBe(false)
    expect(veSolicitudesDelPanel("falta_tarjeta")).toBe(true)
  })

  it("la cuenta dice qué falta y con qué versión de términos", () => {
    const c = cuentaDe(con({ tarjeta_verificada_en: null }), "u1", "taller@x.mx")
    expect(c.estado).toBe("falta_tarjeta")
    expect(c.terminos_version).toBe(TERMINOS_VERSION)
    expect(c.tarjeta).toBeDefined()
    expect(cuentaDe(null, "u1", "a@x.mx").tarjeta).toBeUndefined()
    expect(cuentaDe(listo, "otro", "taller@x.mx").mensaje).toContain("taller@x.mx")
  })

  it("datos del alta: los de la app", () => {
    expect(datosAlta({ nombre: " Cortes Bajío ", telefono: "4421234567" }, "t@x.mx")).toEqual({ nombre_taller: "Cortes Bajío", email: "t@x.mx", whatsapp: "4421234567" })
    expect(datosAlta({ nombre: null, telefono: null }, "corte@x.mx").nombre_taller).toBe("corte")
  })

  it("liga para usar un taller que ya existía: firmada con taller, usuario y correo", () => {
    const ahora = Date.parse("2026-12-16T00:00:00Z")
    const url = new URL(ligaVincular("sel_1", "u1", "Taller@x.mx", ahora))
    const d = Object.fromEntries(url.searchParams)
    expect(vinculoValido(d, "taller@x.mx", ahora)).toBe(true)
    expect(vinculoValido({ ...d, u: "otro" }, "taller@x.mx", ahora)).toBe(false)
    expect(vinculoValido({ ...d, s: "sel_2" }, "taller@x.mx", ahora)).toBe(false)
    expect(vinculoValido(d, "nuevo@x.mx", ahora)).toBe(false) // cambió su correo
    expect(vinculoValido(d, "taller@x.mx", ahora + 8 * 86400_000)).toBe(false) // venció
    expect(vinculoValido({ ...d, t: "x" }, "taller@x.mx", ahora)).toBe(false)
  })

  it("no repite el correo de la liga si presiona varias veces", () => {
    expect(puedeMandar("k", 1_000_000)).toBe(true)
    expect(puedeMandar("k", 1_000_000 + 60_000)).toBe(false)
    expect(puedeMandar("k", 1_000_000 + 11 * 60_000)).toBe(true)
  })

  it("liga al taller que ya existía: a su correo, sin repetirla seguido, nunca a uno suspendido", async () => {
    const mandados: any[] = []
    const enviar = async (d: any) => (mandados.push(d), { sent: true })
    const t = { id: "sel_v", email: "dueno@x.mx", name: "Cortes", status: "open" }
    expect((await mandarVincular(t, "u9", "", enviar, 24 * 3600_000)).sent).toBe(true)
    expect(mandados[0].to).toBe("dueno@x.mx")
    expect(mandados[0].html).toContain("/api/cotizador-solicitudes/vincular?")
    expect((await mandarVincular(t, "u9", "", enviar)).sent).toBe(false) // el botón justo después
    expect((await mandarVincular({ ...t, id: "sel_s", status: "suspended" }, "u9", "", enviar)).sent).toBe(false)
    expect(mandados.length).toBe(1)
  })
})
