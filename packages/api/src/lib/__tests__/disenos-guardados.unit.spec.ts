// «Mis diseños» y los proyectos de Cuarto completo: no duplicar, no pisar lo de otro equipo
import { ErrorDiseno, guardarDiseno, idDeClave } from "../disenos-guardados"

type Fila = Record<string, any>
const igual = (a: any, b: any) => (a instanceof Date || b instanceof Date ? +new Date(a) === +new Date(b) : a === b)
function base(filas: Fila[] = []) {
  const knex: any = () => {
    let w: Fila = {}
    const hay = () => filas.filter((f) => Object.entries(w).every(([k, v]) => igual(f[k], v)))
    const q: any = {
      where: (x: Fila) => ((w = { ...w, ...x }), q),
      andWhere: (x: Fila) => ((w = { ...w, ...x }), q),
      update: async (x: Fila) => hay().map((f) => Object.assign(f, x)).length,
      first: async () => hay()[0],
      count: async () => [{ total: hay().length }],
      insert: async (x: Fila) => void filas.push(x),
    }
    return q
  }
  knex.schema = { hasTable: async () => true }
  return { filas, c: { resolve: () => knex } as any }
}
const d = { herramienta: "cuarto" as const, nombre: "Cocina", datos: { doc: {} } }

describe("guardarDiseno", () => {
  it("repetir el envío con la misma clave no duplica", async () => {
    const { c, filas } = base()
    const a = await guardarDiseno(c, "cus_1", { ...d, clave: "pabc" })
    const b = await guardarDiseno(c, "cus_1", { ...d, clave: "pabc" })
    expect(a.nuevo).toBe(true)
    expect(b).toMatchObject({ id: a.id, nuevo: false })
    expect(filas).toHaveLength(1)
    expect(a.id).toMatch(/^dis_[a-f0-9]{20}$/)
    expect(idDeClave("cus_2", "pabc")).not.toBe(a.id)
  })
  it("con una versión vieja no pisa lo del otro equipo", async () => {
    const { c, filas } = base()
    const a = await guardarDiseno(c, "cus_1", d)
    filas[0].actualizado = new Date(+a.actualizado + 5000)
    await expect(guardarDiseno(c, "cus_1", { ...d, id: a.id, version: a.actualizado.toISOString(), nombre: "Vieja" })).rejects.toMatchObject({ status: 409, motivo: "choque" })
    expect(filas[0].nombre).toBe("Cocina")
    await guardarDiseno(c, "cus_1", { ...d, id: a.id, version: filas[0].actualizado.toISOString(), nombre: "Nueva" })
    expect(filas[0].nombre).toBe("Nueva")
  })
  it("el de otro cliente no existe para uno", async () => {
    const { c } = base()
    const a = await guardarDiseno(c, "cus_1", d)
    await expect(guardarDiseno(c, "cus_2", { ...d, id: a.id, version: a.actualizado.toISOString() })).rejects.toMatchObject({ status: 404, motivo: "no_existe" })
  })
  it("al llegar al tope lo dice", async () => {
    const { c } = base(Array.from({ length: 50 }, (_, i) => ({ id: `dis_${i}`, customer_id: "cus_1" })))
    await expect(guardarDiseno(c, "cus_1", { ...d, clave: "pz" })).rejects.toBeInstanceOf(ErrorDiseno)
    await expect(guardarDiseno(c, "cus_1", { ...d, clave: "pz" })).rejects.toMatchObject({ motivo: "lleno" })
  })
})
