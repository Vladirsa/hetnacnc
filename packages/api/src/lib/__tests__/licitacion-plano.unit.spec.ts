import { decidir, esperaAlCliente, vigente } from "../licitacion-plano"

const v = (version: number, estado: string, extra: Record<string, unknown> = {}) => ({ id: `plano_${version}`, version, estado, ...extra })

describe("plano aprobado por el cliente", () => {
  it("sin plano no hay nada que aprobar y el taller marca el hito como siempre", () => {
    expect(vigente([])).toBeNull()
    expect(esperaAlCliente([])).toBe(false)
    expect(decidir([], "plano_1", "aprobar", "")).toMatchObject({ ok: false, status: 404 })
  })

  it("mientras el plano espera respuesta o tiene cambios pedidos, el taller no marca 'Archivo aprobado'", () => {
    expect(esperaAlCliente([v(1, "pendiente")])).toBe(true)
    expect(esperaAlCliente([v(1, "cambios")])).toBe(true)
    expect(esperaAlCliente([v(1, "aprobado")])).toBe(false)
    // Una versión nueva después de aprobada vuelve a esperar al cliente
    expect(esperaAlCliente([v(1, "aprobado"), v(2, "pendiente")])).toBe(true)
  })

  it("aprueba el plano vigente y repetir el clic no cambia nada", () => {
    expect(decidir([v(1, "pendiente")], "plano_1", "aprobar", "")).toEqual({ ok: true, repetido: false, estado: "aprobado", comentario: null })
    expect(decidir([v(1, "aprobado")], "plano_1", "aprobar", "")).toMatchObject({ ok: true, repetido: true })
  })

  it("no deja aprobar una versión vieja: la aprobación no se hereda", () => {
    const filas = [v(1, "reemplazado"), v(2, "pendiente")]
    expect(decidir(filas, "plano_1", "aprobar", "")).toMatchObject({ ok: false, status: 409 })
    expect(decidir(filas, "plano_2", "aprobar", "")).toMatchObject({ ok: true, estado: "aprobado" })
  })

  it("pedir cambios exige decir qué cambiar y no deja aprobar después esa misma versión", () => {
    expect(decidir([v(1, "pendiente")], "plano_1", "cambios", "  ")).toMatchObject({ ok: false, status: 400 })
    expect(decidir([v(1, "pendiente")], "plano_1", "cambios", "El largo es 120 cm, no 102")).toMatchObject({ ok: true, estado: "cambios", comentario: "El largo es 120 cm, no 102" })
    expect(decidir([v(1, "cambios")], "plano_1", "aprobar", "")).toMatchObject({ ok: false, status: 409 })
    expect(decidir([v(1, "pendiente")], "plano_1", "otra", "")).toMatchObject({ ok: false, status: 400 })
  })
})
