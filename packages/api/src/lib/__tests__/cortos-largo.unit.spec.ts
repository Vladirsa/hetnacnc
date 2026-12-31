// «Subes una vez»: el video completo a YouTube y los cortos que lo enlazan.
import fs from "fs"
import os from "os"
import path from "path"

import {
  REDES_LARGO, horasCortos, huecoCorto, modoLargo, ordenCortos,
  COLA, LARGOS, MAX_COLA, TRABAJO, atenderCola, avisoLargo, conVideoCompleto, cuerpoLargo, datosLargo, hacerLugar, idYoutube, leerFuentes, ligaLargo, nuevaFuente, publicarLargo, quitarFuente, recuperarColgadas, redesCorto, rehacerCorto, resultadoLargo, resumenCortos, siguienteEnCola, siguienteLargo, sumarRedesCorto, textoConLargo, textosCorto, urlYoutube,
} from "../fabrica/cortos-video"

const YT = "dQw4w9WgXcQ"
const leer = async (k: any) => (await leerFuentes(k)) as any[]

/** Lo justo de knex para la config del Social Hub (una fila por clave). */
function knexFalso(inicial: any[] = []) {
  const filas: Record<string, any> = { estudio_cortos: inicial }
  const k: any = () => { const q: any = { where: (w: any) => ({ first: async () => (w?.clave in filas ? { valor: JSON.parse(JSON.stringify(filas[w.clave])) } : null) }), whereIn: () => q, select: async () => [], pluck: async () => [] }; return q }
  k.raw = async (_sql: string, v: any[]) => { if (v?.length === 3) filas[v[1]] = JSON.parse(v[2]); return { rows: [] } }
  k.fn = { now: () => new Date() }
  return { knex: k, filas, scope: { resolve: () => k } }
}
const fuente = (extra: any = {}) => ({ id: "fuente_1", url: "https://hetnacnc.com/static/1-videolargo-a.mp4", nombre: "a.mp4", fotos: [], transcribir: false, estado: "listo", avance: 1, cortos: [], created_at: new Date().toISOString(), updated_at: new Date().toISOString(), largo: datosLargo({ titulo: "Cómo cortar acero" }), ...extra })

describe("video completo: datos y cuerpo para n8n", () => {
  it("el título es obligatorio y de 100 como máximo; sin visibilidad queda «no listado»", () => {
    expect(() => datosLargo({ titulo: "  " })).toThrow(/título/i)
    expect(() => datosLargo({ titulo: "x".repeat(101) })).toThrow(/100/)
    expect(datosLargo({ titulo: "x".repeat(100) }).titulo.length).toBe(100)
    const l = datosLargo({ titulo: " Corte <láser>  en  acero " })
    expect(l).toMatchObject({ estado: "pendiente", titulo: "Corte láser en acero", visibilidad: "unlisted", descripcion: "", etiquetas: "" })
    expect(datosLargo({ titulo: "a", visibilidad: "public" }).visibilidad).toBe("public")
    expect(datosLargo({ titulo: "a", visibilidad: "private" }).visibilidad).toBe("private")
    expect(datosLargo({ titulo: "a", visibilidad: "todos" }).visibilidad).toBe("unlisted")
  })
  it("limpia las etiquetas: sin repetir, sin # y dentro del tope de YouTube", () => {
    expect(datosLargo({ titulo: "a", etiquetas: " CNC, #láser ,cnc,, corte  de  acero\nfresado" }).etiquetas).toBe("CNC,láser,corte de acero,fresado")
    expect(datosLargo({ titulo: "a", etiquetas: Array.from({ length: 80 }, (_, i) => `etiqueta-numero-${i}`).join(",") }).etiquetas.length).toBeLessThanOrEqual(450)
  })
  it("arma el cuerpo exacto que recibe n8n", () => {
    const l = datosLargo({ titulo: "Cómo cortar acero", descripcion: "Paso a paso.", etiquetas: "CNC, láser", visibilidad: "public" })
    expect(cuerpoLargo(l, "https://hetnacnc.com/static/1-videolargo-a.mp4")).toEqual({ red: "youtube", video: "https://hetnacnc.com/static/1-videolargo-a.mp4", titulo: "Cómo cortar acero", texto: "Paso a paso.", largo: true, visibilidad: "public", etiquetas: "CNC,láser" })
    // Sin etiquetas no viaja el campo; sin descripción va el título (YouTube no acepta descripción vacía en el flujo)
    const c = cuerpoLargo(datosLargo({ titulo: "Sólo título" }), "https://x/v.mp4")
    expect(c).toEqual({ red: "youtube", video: "https://x/v.mp4", titulo: "Sólo título", texto: "Sólo título", largo: true, visibilidad: "unlisted" })
    expect("etiquetas" in c).toBe(false)
  })
  it("saca el id de YouTube de cualquier liga y arma la liga del video normal", () => {
    for (const u of [YT, `https://youtube.com/shorts/${YT}`, `https://www.youtube.com/watch?v=${YT}`, `https://www.youtube.com/watch?feature=x&v=${YT}&t=3`, `https://youtu.be/${YT}?si=abc`, `https://m.youtube.com/watch?v=${YT}`]) expect(idYoutube(u)).toBe(YT)
    for (const u of ["", "hola", "https://hetnacnc.com/watch?v=" + YT, "https://youtube.com/", `https://evil.com/?u=https://youtu.be/${YT}`]) expect(idYoutube(u)).toBeNull()
    expect(urlYoutube(YT)).toBe(`https://www.youtube.com/watch?v=${YT}`)
  })
})

describe("video completo: estados", () => {
  it("pendiente → subiendo → publicado | error, y sólo de error se reintenta", () => {
    expect(siguienteLargo("pendiente", "publicar")).toBe("subiendo")
    expect(siguienteLargo("error", "publicar")).toBe("subiendo")
    expect(siguienteLargo("subiendo", "publicar")).toBeNull()
    expect(siguienteLargo("publicado", "publicar")).toBeNull()
    expect(siguienteLargo("subiendo", "hecho")).toBe("publicado")
    expect(siguienteLargo("subiendo", "fallo")).toBe("error")
    expect(siguienteLargo("publicado", "fallo")).toBeNull()
    expect(siguienteLargo("pendiente", "hecho")).toBeNull()
    expect(siguienteLargo("error", "liga")).toBe("publicado")
    expect(siguienteLargo("publicado", "liga")).toBeNull()
    expect(siguienteLargo("subiendo", "liga")).toBeNull()
  })
  it("lee la respuesta de n8n: la liga es la del video normal aunque n8n mande la de Shorts", () => {
    expect(resultadoLargo({ ok: true, id: YT, url: `https://youtube.com/shorts/${YT}` })).toMatchObject({ estado: "publicado", id: YT, url: `https://www.youtube.com/watch?v=${YT}`, dudoso: false })
    expect(resultadoLargo({ ok: true, url: `https://youtube.com/shorts/${YT}` })).toMatchObject({ estado: "publicado", id: YT })
    expect(resultadoLargo({ ok: false, error: "YouTube: quotaExceeded" })).toMatchObject({ estado: "error", dudoso: false, error: "YouTube: quotaExceeded" })
    // Sin respuesta (se acabó el tiempo, 504): pudo haberse subido
    expect(resultadoLargo({ ok: false, sin_respuesta: true, error: "The operation was aborted due to timeout" })).toMatchObject({ estado: "error", dudoso: true })
    // «ok» sin id: tampoco se reintenta a ciegas
    expect(resultadoLargo({ ok: true })).toMatchObject({ estado: "error", dudoso: true })
  })
})

describe("video completo: nunca se sube dos veces", () => {
  afterEach(() => LARGOS.clear())
  it("una sola subida aunque se apriete dos veces; al terminar queda publicado con su liga", async () => {
    const { knex, scope } = knexFalso([fuente()])
    const envios: any[] = []
    let soltar: (r: any) => void = () => {}
    const enviar = (cuerpo: any, o: any) => { envios.push({ cuerpo, o }); return new Promise<any>((ok) => { soltar = ok }) }
    const uno = await publicarLargo(scope, "fuente_1", null, { enviar })
    expect(uno.estado).toBe("subiendo")
    expect((await leer(knex))[0].largo.estado).toBe("subiendo")
    await expect(publicarLargo(scope, "fuente_1", null, { enviar })).rejects.toThrow(/ya se está subiendo/)
    // Otro proceso (o tras un reinicio) tampoco: el estado guardado manda
    LARGOS.clear()
    await expect(publicarLargo(scope, "fuente_1", null, { enviar })).rejects.toThrow(/ya se está subiendo/)
    LARGOS.add("fuente_1")
    soltar({ ok: true, id: YT, url: `https://youtube.com/shorts/${YT}` })
    expect((await uno.fin).estado).toBe("publicado")
    expect(envios.length).toBe(1)
    expect(envios[0].cuerpo).toEqual({ red: "youtube", video: "https://hetnacnc.com/static/1-videolargo-a.mp4", titulo: "Cómo cortar acero", texto: "Cómo cortar acero", largo: true, visibilidad: "unlisted", aviso: expect.stringMatching(/^fuente_1\.\d{13}$/) })
    expect(envios[0].o.topeMs).toBe(30 * 60_000)
    expect((await leer(knex))[0].largo).toMatchObject({ estado: "publicado", id: YT, url: `https://www.youtube.com/watch?v=${YT}` })
    await expect(publicarLargo(scope, "fuente_1", null, { enviar })).rejects.toThrow(/ya está en YouTube/)
    expect(envios.length).toBe(1)
    expect(LARGOS.size).toBe(0)
  })
  it("si YouTube lo rechaza queda con el motivo y se puede reintentar", async () => {
    const { knex, scope } = knexFalso([fuente()])
    let n = 0
    const enviar = async () => (++n === 1 ? { ok: false, error: "YouTube: quotaExceeded" } : { ok: true, id: YT })
    await (await publicarLargo(scope, "fuente_1", null, { enviar })).fin
    expect((await leer(knex))[0].largo).toMatchObject({ estado: "error", error: "YouTube: quotaExceeded", dudoso: false })
    await (await publicarLargo(scope, "fuente_1", null, { enviar })).fin
    expect((await leer(knex))[0].largo).toMatchObject({ estado: "publicado", id: YT, error: null })
    expect(n).toBe(2)
  })
  it("si n8n no contesta a tiempo no se reintenta sin confirmar (pudo haberse subido)", async () => {
    const { knex, scope } = knexFalso([fuente()])
    let n = 0
    const enviar = async () => { n++; throw new Error("The operation was aborted due to timeout") }
    await (await publicarLargo(scope, "fuente_1", null, { enviar })).fin
    // El corte del proxy no es un fallo: sigue «subiendo» hasta que n8n avise o venza el tope
    expect((await leer(knex))[0].largo.estado).toBe("subiendo")
    expect((await resumenCortos(knex)).fuentes[0].largo?.estado).toBe("subiendo")
    const reloj = jest.spyOn(Date, "now").mockReturnValue(Date.now() + 31 * 60_000)
    await resumenCortos(knex)
    reloj.mockRestore()
    expect((await leer(knex))[0].largo).toMatchObject({ estado: "error", dudoso: true })
    await expect(publicarLargo(scope, "fuente_1", null, { enviar })).rejects.toThrow(/YouTube Studio/)
    expect(n).toBe(1)
    // El dueño revisa y pega la liga: queda publicado sin volver a subir
    await ligaLargo(knex, "fuente_1", `https://youtu.be/${YT}`)
    expect((await leer(knex))[0].largo).toMatchObject({ estado: "publicado", url: `https://www.youtube.com/watch?v=${YT}`, dudoso: false })
    await expect(ligaLargo(knex, "fuente_1", `https://youtu.be/${YT}`)).rejects.toThrow(/ya tiene/)
    // …o confirma el reintento
    const otro = knexFalso([fuente({ largo: { ...datosLargo({ titulo: "a" }), estado: "error", dudoso: true } })])
    await (await publicarLargo(otro.scope, "fuente_1", null, { enviar: async () => ({ ok: true, id: YT }), confirmado: true })).fin
    expect((await leer(otro.knex))[0].largo.estado).toBe("publicado")
  })
  it("no manda nada si el video no es https, no existe o no tiene datos; y la liga pegada debe ser de YouTube", async () => {
    const enviar = jest.fn(async () => ({ ok: true, id: YT }))
    const a = knexFalso([fuente({ url: "http://localhost:9000/static/1-videolargo-a.mp4" })])
    await expect(publicarLargo(a.scope, "fuente_1", null, { enviar })).rejects.toThrow(/https/)
    expect((await leer(a.knex))[0].largo.estado).toBe("pendiente")
    await expect(publicarLargo(a.scope, "no_existe", null, { enviar })).rejects.toThrow(/No encontré/)
    const b = knexFalso([fuente({ largo: null })])
    await expect(publicarLargo(b.scope, "fuente_1", null, { enviar })).rejects.toThrow(/no tiene datos/)
    await expect(ligaLargo(b.knex, "fuente_1", "https://hetnacnc.com/x")).rejects.toThrow(/YouTube/)
    expect(enviar).not.toHaveBeenCalled()
    expect(LARGOS.size).toBe(0)
  })
  it("los cortos y el video completo no se pisan al guardar (escrituras en fila)", async () => {
    const { knex, scope } = knexFalso([fuente(), fuente({ id: "fuente_2", url: "https://hetnacnc.com/static/2-videolargo-b.mp4" })])
    const r = await Promise.all(["fuente_1", "fuente_2"].map((id) => publicarLargo(scope, id, null, { enviar: async () => ({ ok: true, id: YT }) })))
    await Promise.all(r.map((x) => x.fin))
    expect((await leer(knex)).map((f) => f.largo.estado)).toEqual(["publicado", "publicado"])
  })
  it("el aviso de n8n cierra la subida aunque se haya cortado la espera", async () => {
    const { knex, scope } = knexFalso([fuente()])
    let aviso = ""
    const enviar = async (c: any) => { aviso = c.aviso; return { ok: false, sin_respuesta: true, error: "n8n respondió 524" } }
    await (await publicarLargo(scope, "fuente_1", null, { enviar })).fin
    // Un fallo de otro intento no cuenta
    expect(await avisoLargo(knex, "fuente_1.1", { ok: false, error: "viejo" })).toBe(false)
    expect((await leer(knex))[0].largo.estado).toBe("subiendo")
    expect(await avisoLargo(knex, aviso, { ok: true, id: YT })).toBe(true)
    expect((await leer(knex))[0].largo).toMatchObject({ estado: "publicado", id: YT })
    // Ya publicado: un aviso repetido o de fallo no lo cambia
    expect(await avisoLargo(knex, aviso, { ok: false, error: "x" })).toBe(false)
    expect((await leer(knex))[0].largo.estado).toBe("publicado")
    expect(await avisoLargo(knex, "no_existe.1", { ok: true, id: YT })).toBe(false)
  })
  it("un aviso de fallo deja el motivo y permite reintentar; uno tardío de éxito quita la duda", async () => {
    const { knex, scope } = knexFalso([fuente()])
    let aviso = ""
    const enviar = async (c: any) => { aviso = c.aviso; return { ok: false, sin_respuesta: true } }
    await (await publicarLargo(scope, "fuente_1", null, { enviar })).fin
    await avisoLargo(knex, aviso, { ok: false, error: "YouTube: quotaExceeded" })
    expect((await leer(knex))[0].largo).toMatchObject({ estado: "error", dudoso: false, error: "YouTube: quotaExceeded" })
    const tarde = knexFalso([fuente({ largo: { ...datosLargo({ titulo: "a" }), estado: "error", dudoso: true } })])
    expect(await avisoLargo(tarde.knex, "fuente_1.5", { ok: true, id: YT })).toBe(true)
    expect((await leer(tarde.knex))[0].largo).toMatchObject({ estado: "publicado", dudoso: false })
  })
  it("una subida que se quedó a medias por un reinicio queda en duda, no «subiendo» para siempre", async () => {
    const hace = new Date(Date.now() - 31 * 60_000).toISOString()
    const { knex } = knexFalso([fuente({ largo: { ...datosLargo({ titulo: "a" }), estado: "subiendo", desde: hace } })])
    const r = await resumenCortos(knex)
    expect(r.fuentes[0].largo).toMatchObject({ estado: "error", dudoso: true })
    expect(r.subiendo_largo).toBe(false)
  })
})

describe("video completo: alta desde el panel", () => {
  const antes = { ...process.env }
  let dir = ""
  beforeEach(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), "largo-"))
    process.env.FILE_UPLOAD_DIR = dir
    process.env.FILE_BACKEND_URL = "https://hetnacnc.com/static"
    delete process.env.N8N_SOCIAL_URL
    delete process.env.N8N_REDES_URL
    fs.writeFileSync(path.join(dir, "1798000000000-videolargo-a.mp4"), "x")
  })
  afterEach(() => { fs.rmSync(dir, { recursive: true, force: true }); process.env = { ...antes }; LARGOS.clear() })
  const url = "https://hetnacnc.com/static/1798000000000-videolargo-a.mp4"

  it("pide permiso, título y al menos una de las dos cosas; sólo archivos del sitio", async () => {
    const { scope } = knexFalso()
    await expect(nuevaFuente(scope, { url, permiso: false, cortos: false, largo: { titulo: "a" } })).rejects.toThrow(/permiso/)
    await expect(nuevaFuente(scope, { url, permiso: true, cortos: false, largo: null })).rejects.toThrow(/al menos una/)
    await expect(nuevaFuente(scope, { url, permiso: true, cortos: false, largo: { titulo: "" } })).rejects.toThrow(/título/)
    await expect(nuevaFuente(scope, { url: "https://otro.com/v.mp4", permiso: true, cortos: false, largo: { titulo: "a" } })).rejects.toThrow(/almacenamiento/)
    await expect(nuevaFuente(scope, { url: "https://hetnacnc.com/static/no-existe.mp4", permiso: true, cortos: false, largo: { titulo: "a" } })).rejects.toThrow(/No encontré/)
  })
  it("sólo publicar (sin cortos): registra el video y manda la subida; el mismo archivo no entra dos veces", async () => {
    const { knex, scope } = knexFalso()
    // Sin n8n configurado en la prueba: la subida falla limpio y queda el motivo (no se llama a nadie)
    const f = await nuevaFuente(scope, { url, nombre: "a.mp4", permiso: true, cortos: false, largo: { titulo: "Mi video", visibilidad: "private" } })
    expect(f).toMatchObject({ estado: "listo", sin_cortos: true })
    for (let i = 0; i < 20 && LARGOS.size; i++) await new Promise((ok) => setTimeout(ok, 10))
    const g = (await leer(knex))[0]
    expect(g.largo).toMatchObject({ estado: "error", titulo: "Mi video", visibilidad: "private", dudoso: false })
    expect(g.largo.error).toMatch(/N8N/)
    await expect(nuevaFuente(scope, { url, permiso: true, cortos: false, largo: { titulo: "Otra vez" } })).resolves.toBeTruthy()
    // Ya publicado: no se vuelve a registrar el mismo archivo para YouTube
    const p = knexFalso([fuente({ url, largo: { ...datosLargo({ titulo: "a" }), estado: "publicado", url: urlYoutube(YT) } })])
    await expect(nuevaFuente(p.scope, { url, permiso: true, cortos: false, largo: { titulo: "Otra vez" } })).rejects.toThrow(/ya está en la lista/)
  })
  it("quitar el video borra del disco el archivo grande, pero no mientras se sube", async () => {
    const { knex } = knexFalso([fuente({ url, largo: { ...datosLargo({ titulo: "a" }), estado: "subiendo" } })])
    LARGOS.add("fuente_1")
    await expect(quitarFuente(knex, "fuente_1")).rejects.toThrow(/subiendo a YouTube/)
    LARGOS.clear()
    await quitarFuente(knex, "fuente_1")
    expect(await leer(knex)).toEqual([])
    expect(fs.existsSync(path.join(dir, "1798000000000-videolargo-a.mp4"))).toBe(false)
  })
})

describe("cortos: línea «Video completo»", () => {
  const u = urlYoutube(YT)
  it("va después del texto del dueño y antes de los hashtags; la liga medida no se toca", () => {
    expect(conVideoCompleto("Así se corta acero.\n\n#cnc #laser\n\n{{liga}}", u)).toBe(`Así se corta acero.\n\nVideo completo: ${u}\n\n#cnc #laser\n\n{{liga}}`)
    expect(conVideoCompleto("Así se corta acero.\n#cnc\n#laser", u)).toBe(`Así se corta acero.\n\nVideo completo: ${u}\n\n#cnc\n#laser`)
    const medida = "https://hetnacnc.com/r/ab12"
    const r = conVideoCompleto(`Título del corto\nAsí se corta acero.\n\n${medida}\n\n#cnc`, u)
    expect(r).toBe(`Título del corto\nAsí se corta acero.\n\n${medida}\n\nVideo completo: ${u}\n\n#cnc`)
    expect(r.split(medida).length).toBe(2)
  })
  it("sin hashtags va al final; un # dentro del texto no cuenta como bloque de hashtags", () => {
    expect(conVideoCompleto("Así se corta acero.\n\n{{liga}}", u)).toBe(`Así se corta acero.\n\n{{liga}}\n\nVideo completo: ${u}`)
    expect(conVideoCompleto("Pieza #3 del pedido, lista.", u)).toBe(`Pieza #3 del pedido, lista.\n\nVideo completo: ${u}`)
    expect(conVideoCompleto("", u)).toBe(`Video completo: ${u}`)
    expect(conVideoCompleto("#cnc #laser", u)).toBe(`Video completo: ${u}\n\n#cnc #laser`)
  })
  it("no la repite y sin liga no pone nada (nunca un texto de relleno)", () => {
    const una = conVideoCompleto("Texto.\n\n#cnc", u)
    expect(conVideoCompleto(una, u)).toBe(una)
    expect(conVideoCompleto(una, urlYoutube("aaaaaaaaaaa"))).toBe(una)
    for (const nada of [null, undefined, ""]) expect(conVideoCompleto("Texto.\n\n#cnc", nada)).toBe("Texto.\n\n#cnc")
  })
  it("al publicar un corto programado antes: la línea entra sólo si el largo ya tiene liga", async () => {
    const corto = { id: "corto_1", post_id: "post_1", estado: "programado" }
    const texto = "Así se corta acero.\n\nhttps://hetnacnc.com/r/ab12\n\n#cnc"
    for (const estado of ["pendiente", "subiendo", "error"]) {
      const { knex } = knexFalso([fuente({ cortos: [corto], largo: { ...datosLargo({ titulo: "a" }), estado } })])
      expect(await textoConLargo(knex, "post_1", texto)).toBe(texto)
    }
    const { knex } = knexFalso([fuente({ cortos: [corto], largo: { ...datosLargo({ titulo: "a" }), estado: "publicado", url: u } })])
    expect(await textoConLargo(knex, "post_1", texto)).toBe(`Así se corta acero.\n\nhttps://hetnacnc.com/r/ab12\n\nVideo completo: ${u}\n\n#cnc`)
    // Publicaciones que no son de estos cortos, o cortos sin video completo: igual
    expect(await textoConLargo(knex, "post_otro", texto)).toBe(texto)
    const sin = knexFalso([fuente({ cortos: [corto], largo: null })])
    expect(await textoConLargo(sin.knex, "post_1", texto)).toBe(texto)
  })
})

describe("cortos a todas las redes", () => {
  const c = { titulo: "Corta acero limpio", descripcion: "Baja la velocidad.\n\n#cnc #Shorts #láser" }
  it("sin elegir salen en las tres de siempre (nunca TikTok); hay que marcar al menos una", () => {
    expect(redesCorto(undefined)).toEqual(["youtube", "instagram", "facebook"])
    expect(redesCorto(["facebook", "tiktok"])).toEqual(["facebook", "tiktok"])
    expect(() => redesCorto([])).toThrow(/al menos una red/)
    expect(() => redesCorto(["reddit"])).toThrow(/al menos una red/)
  })
  it("cada red lleva su texto: liga medida en YouTube y Facebook, sin liga ni #shorts en Instagram", () => {
    const t = textosCorto(c, urlYoutube(YT))
    expect(t.youtube).toBe(`Corta acero limpio\nBaja la velocidad.\n\nVideo completo: ${urlYoutube(YT)}\n\n#cnc #Shorts #láser\n\n{{liga}}`)
    expect(t.facebook).toBe("Corta acero limpio\n\nBaja la velocidad.\n\n#cnc #láser\n\n{{liga}}")
    expect(t.instagram).toBe("Corta acero limpio\n\nBaja la velocidad.\n\n#cnc #láser\n\n🔗 Liga en el perfil")
    // La liga que el dueño puso en su lugar no se repite
    expect(textosCorto({ titulo: "A", descripcion: "Entra a {{liga}} hoy" }).facebook).toBe("A\n\nEntra a {{liga}} hoy")
    expect(textosCorto({ titulo: "A" }).facebook).toBe("A\n\n{{liga}}")
  })
  it("programar crea una sola publicación con las redes elegidas", async () => {
    const corto = { id: "c1", ini: 0, fin: 30, estado: "listo", ...c, gancho: "", falta_texto: false, video_url: "https://hetnacnc.com/static/1-corto-c1.mp4" }
    const { knex } = knexFalso([fuente({ cortos: [corto] })])
    const crear = jest.fn(async (..._a: any[]) => "spost_1")
    jest.resetModules()
    jest.doMock("../social-hub", () => ({ T_CONFIG_S: "cfg", crearPublicacion: crear }))
    jest.doMock("../fabrica/estudio", () => ({ cuandoPublicar: async () => ({ estado: "programada", fecha: new Date(), hora: 19 }) }))
    const { programarCorto } = require("../fabrica/cortos-video")
    try {
      await expect(programarCorto(knex, "fuente_1", "c1", undefined, { redes: [] })).rejects.toThrow(/al menos una red/)
      await programarCorto(knex, "fuente_1", "c1", undefined, { redes: ["instagram", "youtube"] })
      expect(crear).toHaveBeenCalledTimes(1)
      const d: any = crear.mock.calls[0][1]
      expect(d.redes).toEqual(["youtube", "instagram"])
      expect(Object.keys(d.textos)).toEqual(["youtube", "instagram"])
      expect((await leer(knex))[0].cortos[0]).toMatchObject({ estado: "programado", post_id: "spost_1" })
    } finally { jest.dontMock("../social-hub"); jest.dontMock("../fabrica/estudio"); jest.resetModules() }
  })
  it("sumar redes a uno programado respeta lo editado y no toca lo que ya salió", async () => {
    const base = knexFalso([fuente({ cortos: [{ id: "c1", estado: "programado", ...c, post_id: "spost_1" }] })])
    const { T_POST } = require("../social-hub")
    let post: any = { id: "spost_1", estado: "programada", redes: ["youtube"], textos: { youtube: "Editado por el dueño" } }
    const k: any = (t: string) => t !== T_POST ? base.knex(t) : { where: () => ({ first: async () => post, whereIn: (_: string, e: string[]) => ({ update: async (d: any) => (e.includes(post.estado) ? (Object.assign(post, d), 1) : 0) }) }) }
    await sumarRedesCorto(k, "fuente_1", "c1")
    expect(JSON.parse(post.redes)).toEqual(["youtube", "instagram", "facebook"])
    expect(JSON.parse(post.textos)).toMatchObject({ youtube: "Editado por el dueño", facebook: expect.stringContaining("{{liga}}") })
    post = { id: "spost_1", estado: "publicada", redes: ["youtube"], textos: {} }
    await expect(sumarRedesCorto(k, "fuente_1", "c1")).rejects.toThrow(/ya salió/)
    expect(post.redes).toEqual(["youtube"])
  })
})

describe("programar todos y cortos al día", () => {
  const H = { desde: 9, hasta: 20 }
  // 1 mar 2027, 10:00 en México
  const lunes = new Date("2027-03-01T16:00:00Z")
  it("reparte las horas dentro del horario, con la mejor hora primero", () => {
    expect(horasCortos(19, H, 1)).toEqual([19])
    expect(horasCortos(19, H, 2)).toEqual([19, 13])
    expect(horasCortos(19, H, 3)).toEqual([19, 11, 14])
    expect(horasCortos(19, H, 5)).toEqual([19, 10, 12, 14, 16])
    expect(horasCortos(23, H, 1)).toEqual([19])
  })
  it("nunca pasa del tope del día ni repite hora", () => {
    const puestos: Date[] = []
    for (let i = 0; i < 7; i++) puestos.push(huecoCorto(lunes, puestos, horasCortos(19, H, 3), 3))
    expect(puestos.map((d) => d.toISOString().slice(0, 13))).toEqual(["2027-03-01T17", "2027-03-01T20", "2027-03-02T01", "2027-03-02T17", "2027-03-02T20", "2027-03-03T01", "2027-03-03T17"])
    // Con uno al día se respeta lo que ya estaba, aunque sea a otra hora
    expect(huecoCorto(lunes, ["2027-03-01T17:00:00Z"], [19], 1).toISOString()).toBe("2027-03-03T01:00:00.000Z")
  })
  it("intercala videos y salta los que no tienen título", async () => {
    const k = (id: string, titulo = id) => ({ id, ini: 0, fin: 30, estado: "listo", titulo, descripcion: "", gancho: "", falta_texto: !titulo, video_url: `https://hetnacnc.com/static/${id}.mp4` })
    const filas = [fuente({ id: "nuevo", cortos: [k("n1"), k("n2", "")] }), fuente({ id: "viejo", cortos: [k("v1"), k("v2")] })]
    expect(ordenCortos(filas as any).map((x) => x.corto)).toEqual(["v1", "n1", "v2"])
    const { knex } = knexFalso(filas)
    let n = 0
    jest.resetModules()
    jest.doMock("../social-hub", () => ({ T_CONFIG_S: "cfg", crearPublicacion: async () => `spost_${++n}` }))
    jest.doMock("../fabrica/estudio", () => ({ cuandoPublicar: async () => ({ estado: "programada", fecha: new Date(), hora: 19, horario: H, cortos_dia: 2 }) }))
    try {
      const { programarTodos } = require("../fabrica/cortos-video")
      expect(await programarTodos(knex, undefined, { redes: ["youtube", "telegram"] })).toMatchObject({ programados: 3, sin_titulo: 1, errores: 0 })
      const todos = (await leer(knex)).flatMap((f: any) => f.cortos)
      expect(todos.map((c: any) => c.estado)).toEqual(["programado", "listo", "programado", "programado"])
      expect(new Set(todos.map((c: any) => c.programada_para).filter(Boolean)).size).toBe(3)
      await expect(programarTodos(knex)).rejects.toThrow(/falta el título/)
    } finally { jest.dontMock("../social-hub"); jest.dontMock("../fabrica/estudio"); jest.resetModules() }
  })
  it("Threads y Telegram no pierden la liga por un texto largo; TikTok va sin liga", () => {
    const t = textosCorto({ titulo: "T".repeat(100), descripcion: "palabra ".repeat(180) })
    expect(t.threads.length).toBeLessThan(450)
    expect(t.telegram.length).toBeLessThan(930)
    for (const r of ["threads", "telegram"] as const) expect(t[r].endsWith("{{liga}}")).toBe(true)
    expect(t.tiktok).not.toContain("{{liga}}")
  })
})

describe("video completo a las otras redes", () => {
  const MB = 1024 * 1024
  it("cada red recibe el video si cabe; si no, la liga de YouTube o el motivo", () => {
    const corto = { seg: 200, bytes: 15 * MB, ancho: 1920 }, clase = { seg: 1200, bytes: 700 * MB, ancho: 1920 }
    const m = (x: any, yt: boolean) => Object.fromEntries(REDES_LARGO.map((r) => [r, modoLargo(r, x, yt).modo]))
    expect(m(corto, false)).toEqual({ facebook: "video", instagram: "video", threads: "video", telegram: "video", linkedin: null, tiktok: "video" })
    expect(m(clase, true)).toEqual({ facebook: "video", instagram: null, threads: "liga", telegram: "liga", linkedin: "liga", tiktok: null })
    expect(m(null, true)).toEqual({ facebook: null, instagram: null, threads: "liga", telegram: "liga", linkedin: "liga", tiktok: null })
    expect(modoLargo("instagram", { ...corto, ancho: 3840 }, true).motivo).toMatch(/1920/)
  })
  it("crea una publicación con el archivo y otra con la liga, y no repite redes", async () => {
    const { knex: cfg } = knexFalso([fuente({ medidas: { seg: 1200, bytes: 700 * MB, ancho: 1920 }, largo: { estado: "publicado", titulo: "Clase", descripcion: "", etiquetas: "", visibilidad: "public", url: urlYoutube(YT) }, cortos: [] })])
    const hechos: any[] = []
    const k: any = Object.assign((t: string) => (t !== "posts" ? cfg(t) : { whereIn: (_: string, ids: string[]) => ({ select: async () => hechos.filter((p) => ids.includes(p.id)) }) }), { raw: cfg.raw })
    jest.resetModules()
    jest.doMock("../social-hub", () => ({ T_CONFIG_S: "cfg", T_POST: "posts", PREFIJO_LARGO: "🎥 Video completo", crearPublicacion: async (_: any, d: any) => { const id = `p${hechos.length + 1}`; hechos.push({ id, ...d }); return id } }))
    jest.doMock("../fabrica/estudio", () => ({ cuandoPublicar: async () => ({ estado: "programada", fecha: new Date(), hora: 19 }) }))
    const fs = require("fs"), os = require("os"), path = require("path")
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "largo-"))
    const antes = { d: process.env.FILE_UPLOAD_DIR, b: process.env.FILE_BACKEND_URL }
    process.env.FILE_UPLOAD_DIR = dir
    process.env.FILE_BACKEND_URL = "https://hetnacnc.com/static"
    fs.writeFileSync(path.join(dir, path.basename(fuente({}).url)), "x")
    try {
      const { programarLargoRedes } = require("../fabrica/cortos-video")
      await expect(programarLargoRedes(k, "fuente_1", { redes: ["instagram"], titulo: "Clase" })).rejects.toThrow(/15 minutos/)
      expect(hechos).toHaveLength(0)
      await programarLargoRedes(k, "fuente_1", { redes: ["facebook", "telegram", "linkedin"], titulo: "Clase" })
      expect(hechos.map((p) => [p.redes, p.medios.length])).toEqual([[["facebook"], 1], [["telegram", "linkedin"], 0]])
      expect(hechos[1].url).toBe(urlYoutube(YT))
      expect(hechos[1].textos.telegram).toContain("Míralo completo: {{liga}}")
      await expect(programarLargoRedes(k, "fuente_1", { redes: ["facebook"], titulo: "Clase" })).rejects.toThrow(/ya está programado/)
    } finally {
      jest.dontMock("../social-hub"); jest.dontMock("../fabrica/estudio"); jest.resetModules()
      for (const [n, v] of [["FILE_UPLOAD_DIR", antes.d], ["FILE_BACKEND_URL", antes.b]] as const) v === undefined ? delete process.env[n] : (process.env[n] = v)
      fs.rmSync(dir, { recursive: true, force: true })
    }
  })
})

describe("cola de varios videos", () => {
  const viejo = new Date(Date.now() - 20 * 60_000).toISOString()
  const enCola = (id: string, x: any = {}) => fuente({ id, url: `https://hetnacnc.com/static/${id}.mp4`, estado: "en_cola", largo: null, ...x })
  const k1 = (x: any = {}) => ({ id: "c1", ini: 0, fin: 30, estado: "listo", titulo: "A", descripcion: "", ...x })
  // Hace lo que procesarFuente al terminar, sin FFmpeg
  const arma = (knex: any, orden: string[], filas: any, alPaso?: (id: string) => any) => async (_s: any, id: string, _l: any, o: any = {}) => {
    orden.push(o.solo ? `${id}/${o.solo}` : id)
    await alPaso?.(id)
    const f = filas.estudio_cortos.find((x: any) => x.id === id)
    if (!f) return
    f.estado = "listo"
    for (const c of f.cortos) if (c.id === o.solo) c.rehacer = null
  }
  afterEach(() => { COLA.activa = false; TRABAJO.fuente = null })

  it("van de uno en uno por orden de llegada, y los cortos por rehacer pasan antes", async () => {
    // La lista guarda el más nuevo arriba
    const { knex, scope, filas } = knexFalso([enCola("tres"), enCola("dos"), enCola("uno"), fuente({ id: "viejo", cortos: [k1({ rehacer: viejo })] })])
    const orden: string[] = []
    await atenderCola(scope, null, arma(knex, orden, filas))
    expect(orden).toEqual(["viejo/c1", "uno", "dos", "tres"])
    expect(COLA.activa).toBe(false)
  })
  it("lo que se agrega mientras trabaja también se atiende, y nunca hay dos a la vez", async () => {
    const { knex, scope, filas } = knexFalso([enCola("uno")])
    const orden: string[] = []
    let dentro = 0, maximo = 0
    const procesar: any = arma(knex, orden, filas, async (id) => {
      maximo = Math.max(maximo, ++dentro)
      if (id === "uno") { filas.estudio_cortos.unshift(enCola("dos")); await atenderCola(scope, null, procesar) }
      dentro--
    })
    await atenderCola(scope, null, procesar)
    expect(orden).toEqual(["uno", "dos"])
    expect(maximo).toBe(1)
  })
  it("si algo no avanza no se queda dando vueltas; con otro armándose, espera", async () => {
    const { scope } = knexFalso([enCola("uno")])
    const nada = jest.fn(async () => {})
    await atenderCola(scope, null, nada)
    expect(nada).toHaveBeenCalledTimes(1)
    expect(siguienteEnCola([enCola("b"), fuente({ id: "a", estado: "procesando" })])).toBeNull()
    expect(siguienteEnCola([enCola("b"), fuente({ id: "a", estado: "procesando", updated_at: viejo })])).toEqual({ id: "b" })
  })
  it("tras un reinicio vuelve a la cola una sola vez, y nunca repite sola una transcripción", async () => {
    const p = { estado: "procesando", updated_at: viejo, largo: null }
    const { knex } = knexFalso([
      fuente({ id: "medias", ...p, cortos: [k1(), k1({ id: "c2", estado: "procesando" })] }),
      fuente({ id: "analisis", ...p }),
      fuente({ id: "con_costo", ...p, transcribir: true }),
      fuente({ id: "segunda", ...p, reintentos: 1, cortos: [k1({ estado: "procesando" })] }),
      fuente({ id: "viva", ...p, updated_at: new Date().toISOString() }),
    ])
    await recuperarColgadas(knex)
    const e = Object.fromEntries((await leer(knex)).map((f) => [f.id, f]))
    expect(Object.fromEntries(Object.entries(e).map(([i, f]: any) => [i, f.estado]))).toEqual({ medias: "en_cola", analisis: "en_cola", con_costo: "error", segunda: "error", viva: "procesando" })
    expect(e.medias.cortos.map((c: any) => c.estado)).toEqual(["listo", "procesando"])
    expect(e.segunda.cortos[0].estado).toBe("error")
  })
  it("con la lista llena sale el más viejo ya terminado, nunca uno con trabajo pendiente", () => {
    const lista = [enCola("nuevo"), fuente({ id: "hecho1", largo: null }), fuente({ id: "hecho2", largo: null }), fuente({ id: "por_programar", largo: null, cortos: [k1()] }), fuente({ id: "sube", largo: { estado: "subiendo" } })]
    expect(hacerLugar(lista, 6)).toHaveLength(5)
    expect(hacerLugar(lista, 5).map((f) => f.id)).toEqual(["nuevo", "hecho1", "por_programar", "sube"])
    expect(() => hacerLugar([lista[0], lista[3], lista[4]], 3)).toThrow(/lista está llena/)
  })
  it("rehacer se forma aunque haya otro video armándose; uno programado ya no se rehace", async () => {
    const { knex, scope } = knexFalso([fuente({ id: "otro", estado: "procesando" }), fuente({ id: "f", cortos: [k1(), k1({ id: "c2", estado: "programado" })] })])
    COLA.activa = true
    await rehacerCorto(scope, "f", "c1")
    expect((await leer(knex))[1].cortos[0].rehacer).toBeTruthy()
    await expect(rehacerCorto(scope, "f", "c2")).rejects.toThrow(/ya no se puede/)
    await expect(rehacerCorto(scope, "f", "nada")).rejects.toThrow(/No encontré/)
  })
  it("el panel ve el turno de cada uno y cuántos caben", async () => {
    const { knex } = knexFalso([enCola("dos"), enCola("uno"), fuente({ id: "a", estado: "procesando", largo: null })])
    const r: any = await resumenCortos(knex)
    expect(r.fuentes.map((f: any) => f.turno)).toEqual([2, 1, null])
    expect(r).toMatchObject({ ocupado: true, cola_libre: MAX_COLA - 2 })
  })
})
