import { accionPara, limitarGratis, REGLAS } from "../disenos-sin-movimiento"

const d = (dias: number, x: Partial<{ vistas: number; ventas: number; origen: string | null }> = {}) => ({ dias, vistas: 20, ventas: 0, origen: "propio", ...x })

describe("escalera de diseños sin movimiento", () => {
  it("sube según los días sin venta", () => {
    expect([0, 29, 30, 44, 45, 74, 75].map((n) => accionPara(d(n)))).toEqual(["nuevo", "nuevo", "correo", "correo", "descuento", "descuento", "paquete"])
  })
  it("una venta lo saca de la escalera", () => {
    expect(accionPara(d(200, { ventas: 1 }))).toBe("vendido")
  })
  it("sin origen confirmado no se ofrece ni se regala", () => {
    expect(accionPara(d(200, { origen: null, vistas: 0 }))).toBe("origen")
    expect(accionPara(d(200, { origen: "nose", vistas: 0 }))).toBe("origen")
  })
  it("gratis sólo si casi nadie lo abre, y máximo los de la semana", () => {
    expect(accionPara(d(80, { vistas: 4 }))).toBe("gratis")
    const filas = Array.from({ length: 9 }, (_, i) => ({ accion: "gratis" as "gratis" | "paquete", vistas: i % 4, dias: 80 + i }))
    const r = limitarGratis(filas)
    expect(r.filter((f) => f.accion === "gratis")).toHaveLength(REGLAS.gratisPorSemana)
    expect(r.filter((f) => f.accion === "paquete")).toHaveLength(9 - REGLAS.gratisPorSemana)
  })
})
