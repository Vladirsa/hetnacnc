// Turno de los videos (30 dic 2026): hasta 5 al día sin quitarle su lugar a las promociones.
import { limpiarCortosDia, publicarPendientes, T_CONFIG_S, T_POST } from "../social-hub"

const HOY = new Date()
const video = { origen: "manual", fuente: null, redes: ["youtube", "facebook", "instagram"], medios: [{ url: "https://hetnacnc.com/static/v.mp4", tipo: "video" }], publicada_en: HOY }
const anuncio = { origen: "producto", fuente: null, redes: ["facebook"], medios: [{ url: "https://hetnacnc.com/static/a.jpg", tipo: "imagen" }], publicada_en: new Date(HOY.getTime() - 5 * 3600_000) }

/** Base de mentira: una promoción en espera y lo que ya salió hoy. Dice si la promoción quedó en espera o llegó a publicarse. */
async function correr(salidas: any[]) {
  const cambios: any[] = []
  let llego = false
  const knex: any = (tabla: string) => {
    const q: any = { cond: {}, cols: [] as string[] }
    for (const m of ["whereIn", "whereNotNull", "whereNull", "whereNot", "whereRaw", "orderBy", "orderByRaw", "limit", "onConflict", "merge", "insert"]) q[m] = () => q
    q.where = (w: any) => { if (w && typeof w === "object") Object.assign(q.cond, w); return q }
    q.select = (...c: string[]) => { q.cols = c; return q }
    q.first = async (columna?: string) => {
      // Llegó a publicar(), que lee la fila entera (la espera sólo lee «id»): hasta ahí interesa, no se manda nada a las redes
      if (tabla === T_POST && q.cond.id === "promo" && !columna) { llego = true; throw new Error("fin de la prueba") }
      // Horario abierto todo el día: la prueba no depende de la hora en que corra
      return tabla === T_CONFIG_S ? { valor: { horario: { desde: 0, hasta: 24 }, max_dia: 3, separacion_h: 3 } } : null
    }
    q.update = (c: any) => { cambios.push({ id: q.cond.id, ...c }); return Promise.resolve(1) }
    q.then = (ok: any, mal: any) => {
      let r: any = []
      if (tabla === T_POST && q.cols.includes("publicada_en")) r = salidas
      else if (tabla === T_POST && q.cols.includes("aprobada")) r = [{ id: "promo", mercado: "mx", titulo: "Promoción", aprobada: true, ...anuncio }]
      return Promise.resolve(r).then(ok, mal)
    }
    q.catch = (f: any) => Promise.resolve([]).catch(f)
    return q
  }
  knex.raw = () => Promise.resolve({ rows: [] })
  knex.fn = { now: () => new Date() }
  knex.schema = { hasTable: async () => true, hasColumn: async () => true }
  await publicarPendientes(knex).catch((e) => { if (e.message !== "fin de la prueba") throw e })
  return { espera: cambios.some((c) => c.id === "promo" && c.programada_para instanceof Date), llego }
}

describe("turno de los videos", () => {
  it("acepta de 1 a 5 cortos al día", () => {
    expect([0, 1, 3, 5, 9, "x"].map(limpiarCortosDia)).toEqual([1, 1, 3, 5, 5, 1])
  })
  it("5 videos de serie no dejan sin lugar a la promoción", async () => {
    expect(await correr(Array(5).fill(video))).toEqual({ espera: false, llego: true })
  })
  it("3 anuncios sí llenan el tope de siempre: la promoción espera", async () => {
    expect((await correr(Array(3).fill(anuncio))).espera).toBe(true)
    // y con los 5 videos además, igual
    expect((await correr([...Array(3).fill(anuncio), ...Array(5).fill(video)])).espera).toBe(true)
  })
})
