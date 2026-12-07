import { accionLimpieza } from "../borrar-documentos-verificacion"

const DIA = 24 * 60 * 60 * 1000
const AHORA = Date.parse("2026-12-07T12:00:00Z")
const hace = (dias: number) => new Date(AHORA - dias * DIA).toISOString()
const activo = { status: "open", updated_at: hace(400) }

describe("limpieza de documentos de verificación", () => {
  it("verificado hace más de 90 días: se borran los archivos", () => {
    expect(accionLimpieza({ estado: "verificado", revisado_en: hace(91), updated_at: hace(91) }, activo, 3, AHORA)).toBe("vaciar")
  })

  it("verificado hace menos de 90 días: se conservan", () => {
    expect(accionLimpieza({ estado: "verificado", revisado_en: hace(89), updated_at: hace(89) }, activo, 3, AHORA)).toBeNull()
  })

  it("verificado ya vaciado o sin fecha de revisión: no hace nada", () => {
    expect(accionLimpieza({ estado: "verificado", revisado_en: hace(200) }, activo, 0, AHORA)).toBeNull()
    expect(accionLimpieza({ estado: "verificado", revisado_en: null, updated_at: hace(500) }, activo, 3, AHORA)).toBeNull()
  })

  it("en revisión nunca se toca, aunque sea vieja", () => {
    expect(accionLimpieza({ estado: "en_revision", revisado_en: hace(300), updated_at: hace(300) }, activo, 3, AHORA)).toBeNull()
  })

  it("reglas de antes: rechazado o borrador sin cambios 180 días, baja de 90 días y taller borrado", () => {
    expect(accionLimpieza({ estado: "rechazado", updated_at: hace(181) }, activo, 2, AHORA)).toBe("vaciar")
    expect(accionLimpieza({ estado: "borrador", updated_at: hace(179) }, activo, 2, AHORA)).toBeNull()
    expect(accionLimpieza({ estado: "verificado", revisado_en: hace(10) }, { status: "terminated", updated_at: hace(91) }, 3, AHORA)).toBe("eliminar")
    expect(accionLimpieza({ estado: "verificado", revisado_en: hace(10) }, { status: "terminated", updated_at: hace(30) }, 3, AHORA)).toBeNull()
    expect(accionLimpieza({ estado: "borrador" }, undefined, 0, AHORA)).toBe("eliminar")
  })
})
