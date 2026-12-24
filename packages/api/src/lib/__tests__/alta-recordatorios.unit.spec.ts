import { correoRequisitos, ligaWhatsapp, pasoAtorado, tocaConfirmar, tocaRequisitos } from "../alta-recordatorios"
import { TERMINOS_VERSION } from "../requisitos-vendedor"

const base = { id: "sel_1", name: "CORTA.MX", email: "contacto@corta.mx", status: "pending_approval", created_at: "2026-11-16T15:00:00Z", metadata: {} }

describe("recordatorios del alta de talleres", () => {
  it("reenvía la confirmación al día 1, 3 y 7, nunca dos veces seguidas", () => {
    expect(tocaConfirmar(base, new Date("2026-11-16T20:00:00Z"))).toBeNull()
    expect(tocaConfirmar(base, new Date("2026-11-18T12:00:00Z"))).toBe(0)
    const uno = { ...base, metadata: { aviso_confirmar: { n: 1, ultimo: "2026-11-18T12:00:00Z" } } }
    expect(tocaConfirmar(uno, new Date("2026-11-18T20:00:00Z"))).toBeNull()
    expect(tocaConfirmar(uno, new Date("2026-11-19T20:00:00Z"))).toBe(1)
    const tres = { ...base, metadata: { aviso_confirmar: { n: 3 } } }
    expect(tocaConfirmar(tres, new Date("2026-12-01T12:00:00Z"))).toBeNull()
  })
  it("no molesta a quien ya confirmó", () => {
    expect(tocaConfirmar({ ...base, metadata: { correo_confirmado: true } }, new Date("2026-11-18T12:00:00Z"))).toBeNull()
  })
  it("describe el paso en que va", () => {
    expect(pasoAtorado(base, false)).toBe("no ha confirmado su correo")
    expect(pasoAtorado({ ...base, metadata: { correo_confirmado: true } }, false)).toBe("espera tu aprobación")
    expect(pasoAtorado({ ...base, status: "open", metadata: { correo_confirmado: true } }, false)).toBe("aprobado, sin productos")
    expect(pasoAtorado({ ...base, status: "open", metadata: { correo_confirmado: true } }, true)).toBe("sin aceptar los términos")
    const conTerminos = { ...base, status: "open", metadata: { correo_confirmado: true, terminos_version: TERMINOS_VERSION } }
    expect(pasoAtorado(conTerminos, true)).toBe("puede mandar su primera propuesta sin tarjeta")
    expect(pasoAtorado(conTerminos, true, true)).toBe("ya cotizó, falta su tarjeta para la siguiente")
    expect(pasoAtorado({ ...conTerminos, metadata: { ...conTerminos.metadata, tarjeta_verificada_en: "2026-12-20" } }, true, true)).toBeNull()
    expect(pasoAtorado({ ...base, status: "open", metadata: { correo_confirmado: true, requisitos_exento: true } }, true)).toBeNull()
  })
  it("arma la liga de WhatsApp con lada de México", () => {
    expect(ligaWhatsapp("999 123 4567", "CORTA.MX", "no ha confirmado su correo")).toMatch(/^https:\/\/wa\.me\/529991234567\?text=/)
    expect(ligaWhatsapp("+52 1 999 123 4567", "X", "x")).toMatch(/wa\.me\/529991234567/)
    expect(ligaWhatsapp("123", "X", "x")).toBe("")
  })
  describe("activar la cuenta (términos y tarjeta)", () => {
    const aprobado = { ...base, status: "open", created_at: "2026-12-10T12:00:00Z", metadata: { correo_confirmado: true } }
    it("avisa al día 3, 7 y 14 y se detiene", () => {
      expect(tocaRequisitos(aprobado, new Date("2026-12-12T12:00:00Z"))).toBeNull()
      expect(tocaRequisitos(aprobado, new Date("2026-12-13T12:00:00Z"))).toBe(0)
      const uno = { ...aprobado, metadata: { ...aprobado.metadata, aviso_requisitos: { n: 1, ultimo: "2026-12-13T12:00:00Z" } } }
      expect(tocaRequisitos(uno, new Date("2026-12-14T12:00:00Z"))).toBeNull()
      expect(tocaRequisitos(uno, new Date("2026-12-17T12:00:00Z"))).toBe(1)
      const tres = { ...aprobado, metadata: { ...aprobado.metadata, aviso_requisitos: { n: 3 } } }
      expect(tocaRequisitos(tres, new Date("2026-12-30T12:00:00Z"))).toBeNull()
    })
    it("no molesta si no está aprobado, no confirmó o ya está activo", () => {
      const ya = new Date("2026-12-20T12:00:00Z")
      expect(tocaRequisitos({ ...aprobado, status: "pending_approval" }, ya)).toBeNull()
      expect(tocaRequisitos({ ...aprobado, metadata: {} }, ya)).toBeNull()
      expect(tocaRequisitos({ ...aprobado, metadata: { ...aprobado.metadata, requisitos_exento: true } }, ya)).toBeNull()
    })
    it("el correo dice exactamente qué falta", () => {
      // Sin términos: sólo eso, la primera propuesta no pide tarjeta
      expect(correoRequisitos(aprobado, 0).html).toContain("aceptar los Términos para vendedores.")
      expect(correoRequisitos(aprobado, 0).html).toContain("su primera propuesta no pide tarjeta")
      // Con términos: se le invita a cotizar
      const conTerminos = { ...aprobado, metadata: { ...aprobado.metadata, terminos_version: TERMINOS_VERSION } }
      expect(correoRequisitos(conTerminos, 0).asunto).toContain("ya pueden mandar su primera cotización")
      expect(correoRequisitos(conTerminos, 0).html).toContain("/solicitudes")
      expect(correoRequisitos(conTerminos, 0).html).not.toContain("verificar una tarjeta")
      // Ya cotizó: la tarjeta, para la siguiente
      expect(correoRequisitos(conTerminos, 0, true).asunto).toContain("seguir cotizando")
      expect(correoRequisitos(conTerminos, 0, true).html).toContain("les falta verificar una tarjeta de débito o crédito.")
      expect(correoRequisitos(aprobado, 0, true).html).toContain("Términos para vendedores y verificar una tarjeta")
    })
  })
})
