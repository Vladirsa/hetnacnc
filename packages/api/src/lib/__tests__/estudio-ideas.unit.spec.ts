import { accionIdea, cerrarIdea, generarIdeas, MAX_MANUAL, parecidas, resumenIdeas, semanaDe, textoTelegram, tomarIdea, validarIdeas } from "../fabrica/estudio-ideas"

const NUMS = ["fresa quemada", "láser sucio", "plasma torcido", "router ruidoso", "torno descentrado", "acrílico derretido", "madera astillada", "aluminio pegado", "tornillo barrido", "soldadura porosa", "lente rayado", "broca despuntada"]
const cruda = (k: number, x: any = {}) => ({ titulo: `Solución: ${NUMS[k]}`, gancho: `Nunca dejes ${NUMS[k]}`, tipo_gancho: "peligro", tema: "falla", que_grabar: ["toma de cerca", "pieza en la mano"], por_que: "Le pasa a muchos", tendencia: "propia", ...x })
const doce = () => ({ ideas: NUMS.map((_, k) => cruda(k)) })
const T = [{ id: "T1", titulo: "Corte increíble", url: "https://www.youtube.com/watch?v=abc" }]
const val = (xs: any, o: any = {}) => validarIdeas(xs, { tendencias: T, semana: "2026-12-21", lote: "l", ...o })
const LUNES = new Date("2026-12-21T18:00:00Z")

function falso(filas: Record<string, any> = {}) {
  const k: any = () => { const q: any = { where: (w: any) => (w?.clave ? { first: async () => (w.clave in filas ? { valor: JSON.parse(JSON.stringify(filas[w.clave])) } : null) } : q) }; for (const m of ["whereNotNull", "orderBy", "limit", "whereIn", "whereNotIn"]) q[m] = () => q; q.select = async () => []; return q }
  k.raw = async (_s: string, v: any[]) => { if (v?.length === 3) filas[v[1]] = JSON.parse(v[2]); return { rows: [] } }
  k.fn = { now: () => new Date() }
  return { knex: k, filas }
}

describe("validarIdeas", () => {
  it("deja 10 como máximo, completas", () => {
    const r = val(doce().ideas)
    expect(r).toHaveLength(10)
    expect(r.every((i) => i.estado === "nueva" && i.origen === "propia" && i.tendencia === null)).toBe(true)
    expect(val([cruda(0, { que_grabar: ["una"] }), cruda(1, { tipo_gancho: "error" }), cruda(2, { titulo: "" }), cruda(3, { que_grabar: ["a", "b", "c", "d", "e"] })]).map((i) => i.que_grabar.length)).toEqual([4])
    expect(val(null)).toEqual([])
  })
  it("la liga sale de la lista real; una tendencia inventada queda como idea propia sin presumirla", () => {
    const [a, b] = val([cruda(0, { tendencia: "T1" }), cruda(1, { tendencia: "T9", por_que: "Es tendencia en YouTube https://falso.com/x" })])
    expect(a).toMatchObject({ origen: "tendencia", tendencia: { url: T[0].url, titulo: T[0].titulo } })
    expect(b).toMatchObject({ origen: "propia", tendencia: null })
    expect(JSON.stringify(b)).not.toMatch(/falso\.com|tendencia en/)
    expect(val([cruda(0, { tendencia: "T1" })], { tendencias: [{ id: "T1", titulo: "x", url: "javascript:1" }] })[0].origen).toBe("propia")
  })
  it("no repite entre ellas ni con las de antes, y descarta cifras inventadas", () => {
    expect(val([cruda(0), cruda(0)])).toHaveLength(1)
    expect(val([cruda(0)], { previas: [{ titulo: "solucion fresa QUEMADA", gancho: "otro" }] })).toHaveLength(0)
    expect(val([cruda(0, { gancho: "Perdió $5,000 por esto" }), cruda(1, { titulo: "El 90% se equivoca" })])).toHaveLength(0)
    expect(parecidas("Láser o plasma", "Cómo afilar una broca")).toBe(false)
  })
  it("el rescate siempre es de antes y después", () => {
    expect(val([cruda(0, { tipo_gancho: "rescate", gancho: "Llegó así. Mira cómo quedó" })])[0].tema).toBe("antes-despues")
  })
})

describe("generar", () => {
  it("la semana empieza en lunes, hora de México", () => {
    expect(semanaDe(LUNES)).toBe("2026-12-21")
    expect(semanaDe(new Date("2026-12-28T03:00:00Z"))).toBe("2026-12-21")
    expect(semanaDe(new Date("2026-12-28T18:00:00Z"))).toBe("2026-12-28")
  })
  it("automático: una sola llamada y un solo Telegram por semana, sin Google", async () => {
    const { knex, filas } = falso()
    const pedir = jest.fn(async (_p: any) => doce()), mandar = jest.fn(async () => ({ ok: true }))
    expect(await generarIdeas(knex, null, { ahora: LUNES, pedir, mandar })).toEqual({ hecho: true, n: 10 })
    expect(pedir.mock.calls[0][0].usuario).toContain("No hay tendencias detectadas")
    expect((await generarIdeas(knex, null, { ahora: new Date("2026-12-23T18:00:00Z"), pedir, mandar })).hecho).toBe(false)
    expect(pedir).toHaveBeenCalledTimes(1)
    expect(filas.estudio_ideas.ideas).toHaveLength(10)
    // Manual la misma semana: hace ideas distintas, no vuelve a mandar Telegram y tiene tope
    pedir.mockResolvedValue({ ideas: [cruda(10), cruda(11), cruda(0)] })
    expect((await generarIdeas(knex, null, { manual: true, ahora: LUNES, pedir, mandar })).n).toBe(2)
    for (let i = 1; i < MAX_MANUAL; i++) await generarIdeas(knex, null, { manual: true, ahora: LUNES, pedir, mandar })
    const n = pedir.mock.calls.length
    expect((await generarIdeas(knex, null, { manual: true, ahora: LUNES, pedir, mandar })).motivo).toMatch(/Ya usaste/)
    expect(pedir).toHaveBeenCalledTimes(n)
    expect(mandar).toHaveBeenCalledTimes(1)
    // La semana siguiente sí, y sin repetir las anteriores
    expect((await generarIdeas(knex, null, { ahora: new Date("2026-12-28T18:00:00Z"), pedir: async () => doce(), mandar })).motivo).toMatch(/Ninguna idea/)
    // Pasadas las 4 semanas ya se pueden repetir
    expect((await generarIdeas(knex, null, { ahora: new Date("2027-01-25T18:00:00Z"), pedir: async () => doce(), mandar })).n).toBe(10)
  })
  it("si falla dos veces ya no gasta esa semana; dos a la vez hacen una", async () => {
    const { knex, filas } = falso()
    const pedir = jest.fn(async () => { throw new Error("sin red") })
    for (let i = 0; i < 4; i++) await generarIdeas(knex, null, { ahora: LUNES, pedir: pedir as any })
    expect(pedir).toHaveBeenCalledTimes(2)
    const otro = falso(), bien = jest.fn(async () => doce())
    const r = await Promise.all([1, 2].map(() => generarIdeas(otro.knex, null, { ahora: LUNES, pedir: bien, mandar: async () => ({ ok: false }) })))
    expect(r.filter((x) => x.hecho)).toHaveLength(1)
    expect(bien).toHaveBeenCalledTimes(1)
    expect(otro.filas.estudio_ideas.enviada).toBeUndefined()
    expect(filas.estudio_ideas.ideas).toEqual([])
  })
  it("sin IA no hace nada", async () => {
    const antes = process.env.SOCIAL_IA
    process.env.SOCIAL_IA = "off"
    const { knex, filas } = falso()
    expect((await generarIdeas(knex)).hecho).toBe(false)
    expect(filas).toEqual({})
    antes === undefined ? delete process.env.SOCIAL_IA : (process.env.SOCIAL_IA = antes)
  })
  it("el Telegram es corto", () => { expect(textoTelegram(val(doce().ideas)).length).toBeLessThan(900) })
})

describe("usar una idea", () => {
  const con = (xs: any[], extra: any = {}) => falso({ estudio_ideas: { lote: "l", ideas: val(xs).map((i, k) => ({ ...i, id: `i${k}` })) }, ...extra })
  const estados = (f: any) => f.estudio_ideas.ideas.map((i: any) => i.estado)
  it("se elige una a la vez, se usa una sola vez y si falla regresa a la lista", async () => {
    const { knex, filas } = con([cruda(0), cruda(1)])
    expect(await tomarIdea(knex, "v0")).toBeNull()
    await accionIdea(knex, "i0", "usar"); await accionIdea(knex, "i1", "usar")
    expect(estados(filas)).toEqual(["nueva", "elegida"])
    const [a, b] = await Promise.all([tomarIdea(knex, "v1"), tomarIdea(knex, "v2")])
    expect([a?.id, b]).toEqual(["i1", null])
    await expect(accionIdea(knex, "i1", "descartar")).rejects.toThrow(/se está usando/)
    await cerrarIdea(knex, "i1", false)
    expect(filas.estudio_ideas.ideas[1]).toMatchObject({ estado: "nueva", video: null, nota: expect.stringMatching(/regresó/) })
    await accionIdea(knex, "i1", "usar"); await tomarIdea(knex, "v3"); await cerrarIdea(knex, "i1", true)
    expect(estados(filas)).toEqual(["nueva", "usada"])
    expect(await tomarIdea(knex, "v4")).toBeNull()
    expect((await resumenIdeas(knex)).ideas.map((i) => i.id)).toEqual(["i0"])
  })
  it("grabada se conserva al fallar; descartada sale de la lista", async () => {
    const { knex, filas } = con([cruda(0), cruda(1)])
    await accionIdea(knex, "i0", "grabada"); await accionIdea(knex, "i0", "usar"); await tomarIdea(knex, "v"); await cerrarIdea(knex, "i0", false)
    await accionIdea(knex, "i1", "descartar")
    expect(estados(filas)).toEqual(["grabada", "descartada"])
    expect((await resumenIdeas(knex)).ideas).toHaveLength(1)
    await expect(accionIdea(knex, "i1", "usar")).rejects.toThrow(/ya no está/)
  })
  it("el rescate pide clips de antes y después; una idea atorada se libera sola", async () => {
    const r = [cruda(0, { tipo_gancho: "rescate" })]
    await expect(accionIdea(con(r).knex, "i0", "usar")).rejects.toThrow(/antes y después/i)
    const { knex, filas } = con(r, { estudio_clips: [{ id: "c", url: "https://x/a.mp4", tema: "antes-despues", segundos: 9 }] })
    await accionIdea(knex, "i0", "usar"); await tomarIdea(knex, "v")
    filas.estudio_ideas.ideas[0].updated_at = new Date(Date.now() - 5 * 3_600_000).toISOString()
    expect(await tomarIdea(knex, "v2")).toBeNull()
    expect(estados(filas)).toEqual(["nueva"])
  })
})
