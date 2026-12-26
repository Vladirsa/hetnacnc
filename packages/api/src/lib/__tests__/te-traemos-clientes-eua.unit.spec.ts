// Clientes de Estados Unidos: a qué talleres de la app se avisa y qué se les dice
const mandados: { negocioId: string; titulo: string; cuerpo: string }[] = []
jest.mock("../avisos-taller", () => ({ avisarTaller: async (a: any) => void mandados.push(a) }))
jest.mock("../cotizador-suscripciones", () => ({
  supabaseListo: () => true,
  supa: async (ruta: string) =>
    ruta.includes("/negocios?")
      ? [
          { id: "puebla", nombre: "P", plan: "pro", telefono: "2221234567" },
          { id: "monterrey", nombre: "M", plan: "gratis", telefono: "8112345678" },
          { id: "tijuana", nombre: "T", plan: "gratis", telefono: "6641234567" },
        ]
      : [],
}))
import { _limpiarCache, avisarTalleresApp } from "../te-traemos-clientes"

const conBase = () => {
  const q: any = { select: async () => [], returning: async () => [{ negocio_id: "x" }] }
  for (const m of ["whereIn", "where", "insert", "onConflict", "ignore"]) q[m] = () => (m === "ignore" ? { returning: () => Promise.resolve([{ negocio_id: "x" }]) } : q)
  return Object.assign(() => q, { schema: { hasTable: async () => true } })
}
const avisar = async (trabajo: any, visible = trabajo) => {
  mandados.length = 0
  _limpiarCache()
  const notas: string[] = []
  const log = { info: (m: string) => void notas.push(m), warn: (m: string) => void notas.push(m) }
  const n = await avisarTalleresApp(conBase(), log, { id: "sol_1", folio: 12, trabajo }, visible, [], { pausaMs: 0 })
  return { n, ids: mandados.map((m) => m.negocioId), notas: notas.join(" ") }
}
const texas = { descripcion: "", servicio: "Corte láser", ciudad: "Laredo", estado_mx: "Texas, EE. UU.", cp: "78040" }

describe("avisos a la app de clientes de Estados Unidos", () => {
  it("avisa primero a los de la frontera y dice que el envío es a Estados Unidos", async () => {
    const r = await avisar(texas)
    expect(r.ids).toEqual(["monterrey", "puebla", "tijuana"])
    expect(mandados[0].titulo).toContain("Cliente cerca de ti, en Texas, EE. UU.")
    for (const m of mandados) expect(m.cuerpo).toContain("enviar a Estados Unidos")
  })
  it("si no acepta envío no avisa a nadie, ni a los de la frontera", async () => {
    const r = await avisar({ ...texas, acepta_envio: "No" })
    expect(r.n).toBe(0)
    expect(r.notas).toContain("no acepta envío")
  })
  it("si escondió su ubicación, el aviso no dice de dónde es", async () => {
    const r = await avisar(texas, { descripcion: "", servicio: "Corte láser" })
    expect(r.n).toBe(3)
    expect(JSON.stringify(mandados)).not.toMatch(/Texas|Laredo|Estados Unidos|EE\. UU/)
  })
  it("otros países siguen sin aviso; México sigue igual", async () => {
    expect((await avisar({ ...texas, estado_mx: "Ontario, Canada", cp: "" })).n).toBe(0)
    expect((await avisar({ descripcion: "", estado_mx: "Puebla", acepta_envio: "No" })).ids).toEqual(["puebla"])
    expect(JSON.stringify(mandados)).not.toContain("Estados Unidos")
  })
})
