import { folioInteres, trabajoDeInteres } from "../trabajo-interes"

const knexCon = (fila: any) => {
  const filtros: any[] = []
  const q: any = { where: (f: any) => (filtros.push(f), q), whereNot: (f: any) => (filtros.push({ no: f }), q), first: async () => fila }
  return { knex: () => q, filtros }
}

describe("trabajo por el que se registró un taller", () => {
  it("sólo acepta folios de trabajo", () => {
    expect(folioInteres(" het-00013 ")).toBe("HET-00013")
    for (const v of ["", null, undefined, "13", "HET-", "HET-1; drop", "https://x.com", "HET-123456789"]) expect(folioInteres(v)).toBeNull()
  })

  it("lo lleva sólo si el trabajo sigue recibiendo propuestas y es público", async () => {
    const meta = { trabajo_interes: "HET-00013" }
    const manana = new Date(Date.now() + 86_400_000)
    const ayer = new Date(Date.now() - 86_400_000)
    const abierto = knexCon({ estado: "abierta", cierra_en: manana })
    expect(await trabajoDeInteres(abierto.knex, meta)).toBe("HET-00013")
    expect(abierto.filtros).toEqual([{ folio: 13, modo: "abierta" }, { no: { modalidad: "privada" } }])
    expect(await trabajoDeInteres(knexCon({ estado: "abierta", cierra_en: ayer }).knex, meta)).toBeNull()
    expect(await trabajoDeInteres(knexCon({ estado: "elegida", cierra_en: manana }).knex, meta)).toBeNull()
    expect(await trabajoDeInteres(knexCon(undefined).knex, meta)).toBeNull()
    expect(await trabajoDeInteres(knexCon({ estado: "abierta" }).knex, null)).toBeNull()
  })

  it("si la consulta falla no rompe la confirmación del correo", async () => {
    const roto = () => {
      throw new Error("sin base")
    }
    expect(await trabajoDeInteres(roto, { trabajo_interes: "HET-1" })).toBeNull()
  })
})
