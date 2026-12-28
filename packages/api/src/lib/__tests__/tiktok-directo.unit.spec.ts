// Conexión por dueño y publicación directa en TikTok. Nada sale a internet: fetch
// es de mentira. Corre con una base en memoria; con PRUEBA_PG=postgres://… corre
// igual contra un Postgres de verdad (para comprobar el SQL).
import fs from "fs"
import os from "os"
import path from "path"
import { spawnSync } from "child_process"
import { Readable } from "stream"

import * as TT from "../tiktok"
import * as D from "../tiktok-directo"
import { ERRORES_TIKTOK, ErrorTikTok } from "../tiktok-errores"
import { T_CONFIG_S } from "../social-hub"

jest.mock("../social-hub", () => ({ T_CONFIG_S: "hetna_social_config", asegurarSocial: async () => {} }))

// ------------------------------------------------ base en memoria (sólo lo que usan estas librerías)
function baseFalsa() {
  const t: Record<string, any[]> = {}
  const tabla = (n: string) => (t[n] ??= [])
  const ahora = { __ahora: true }
  const val = (v: any) => (v === ahora ? new Date() : typeof v === "string" && /^\{[^]*\}$/.test(v) ? JSON.parse(v) : v)
  const consulta = (n: string) => {
    const f: ((r: any) => boolean)[] = []
    let max = Infinity, accion: () => any = () => filas().slice(0, max).map((r) => ({ ...r }))
    const filas = () => tabla(n).filter((r) => f.every((x) => x(r)))
    const q: any = {
      where: (a: any, op?: string, v?: string) => (f.push(typeof a === "object" ? (r) => Object.entries(a).every(([k, x]) => r[k] === x) : (r) => r[a].startsWith(v!.replace("%", ""))), q),
      whereNot: (a: any) => (f.push((r) => !Object.entries(a).every(([k, x]) => r[k] === x)), q),
      whereIn: (k: string, l: any[]) => (f.push((r) => l.includes(r[k])), q),
      whereNotIn: (k: string, l: any[]) => (f.push((r) => !l.includes(r[k])), q),
      whereNotNull: (k: string) => (f.push((r) => r[k] != null), q),
      whereRaw: (s: string) => {
        const m = /(\w+) ([<>]) now\(\) - interval '(\d+) (\w+)'/.exec(s)!
        const ms = Number(m[3]) * ({ seconds: 1e3, minutes: 6e4, hours: 36e5, days: 864e5 } as any)[m[4]]
        f.push((r) => (s.includes("is null") && r[m[1]] == null) || (m[2] === "<" ? +new Date(r[m[1]]) < Date.now() - ms : +new Date(r[m[1]]) > Date.now() - ms))
        return q
      },
      orderBy: () => q, forUpdate: () => q, select: () => q,
      limit: (x: number) => ((max = x), q),
      count: () => ((accion = () => [{ n: filas().length }]), q),
      first: async () => (await q)[0],
      returning: () => q,
      insert: (d: any) => ((accion = () => { tabla(n).push(Object.fromEntries(Object.entries({ created_at: ahora, ...d }).map(([k, v]) => [k, val(v)]))); return [] }), q),
      update: (d: any) => ((accion = () => filas().map((r) => Object.assign(r, Object.fromEntries(Object.entries(d).map(([k, v]) => [k, val(v)]))))), q),
      del: () => ((accion = () => { const x = filas(); t[n] = tabla(n).filter((r) => !x.includes(r)); return x.length }), q),
      then: (ok: any, no: any) => Promise.resolve().then(() => accion()).then(ok, no),
    }
    return q
  }
  const knex: any = (n: string) => consulta(n)
  knex.fn = { now: () => ahora }
  knex.transaction = (g: any) => g(knex)
  knex.raw = async (s: string, p: any[]) => {
    if (/^insert into/.test(s)) {
      const [n, col, id, json] = p
      const r = tabla(n).find((x) => x[col] === id)
      if (r) r.valor = { ...r.valor, ...JSON.parse(json) }
      else tabla(n).push({ [col]: id, valor: JSON.parse(json) })
    }
    if (/^update/.test(s)) {
      const [n, col, id, state, hoy] = p
      const r = tabla(n).find((x) => x[col] === id && x.valor.state === state && x.valor.state_hasta > hoy)
      if (r) { const { state: _a, state_hasta: _b, ...resto } = r.valor; r.valor = resto }
      return { rows: r ? [{ ok: 1 }] : [] }
    }
    if (/^select dueno/.test(s)) return { rows: tabla(p[0]).filter((x) => x.valor.state === p[1] && x.valor.state_hasta > p[2]) }
    return { rows: [] }
  }
  knex.destroy = async () => {}
  return knex
}

// ------------------------------------------------ TikTok de mentira
type Llamada = { ruta: string; cuerpo: any; auth: string; form: URLSearchParams | null }
let llamadas: Llamada[] = []
let contesta: Record<string, (l: Llamada) => any> = {}
const CREADOR = { creator_username: "taller_cnc", creator_nickname: "Taller CNC", creator_avatar_url: "https://p16.tiktokcdn.com/a.jpg", privacy_level_options: ["PUBLIC_TO_EVERYONE", "MUTUAL_FOLLOW_FRIENDS", "SELF_ONLY"], comment_disabled: false, duet_disabled: true, stitch_disabled: false, max_video_post_duration_sec: 300 }
const ok = (data: any) => ({ s: 200, b: { data, error: { code: "ok", message: "" } } })
const mal = (code: string, s = 200) => ({ s, b: { data: {}, error: { code, message: "x" } } })
let nTok = 0
const NORMAL: typeof contesta = {
  "/oauth/token/": () => ({ s: 200, b: { access_token: `acc-${++nTok}`, refresh_token: `ref-${nTok}`, expires_in: 86400, refresh_expires_in: 31536000, open_id: "o1", scope: TT.ALCANCES } }),
  "/oauth/revoke/": () => ({ s: 200, b: {} }),
  "/user/info/": () => ok({ user: { display_name: "Taller CNC", open_id: "o1" } }),
  "/post/publish/creator_info/query/": () => ok(CREADOR),
  "/post/publish/video/init/": () => ok({ publish_id: "v_pub~1" }),
  "/post/publish/status/fetch/": () => ok({ status: "PROCESSING_DOWNLOAD" }),
}
const cuantas = (r: string) => llamadas.filter((l) => l.ruta === r).length

let knex: any
let dir = ""
let clip = ""
const env = { ...process.env }
const A = TT.duenoTaller("sel_A")
const B = TT.duenoTaller("sel_B")
const stateDe = (u: string) => new URL(u).searchParams.get("state") as string
const conectar = async (dueno: string) => TT.conectarConCodigo(knex, "codigo", stateDe(await TT.ligaConectar(knex, dueno)), dueno)
const cuenta = async (dueno: string) => (dueno === TT.HETNA ? await knex(T_CONFIG_S).where({ clave: "tiktok" }).first() : await knex(TT.T_CUENTAS).where({ dueno }).first())?.valor
const vencer = async (dueno: string) => {
  const v = { ...(await cuenta(dueno)), access_hasta: 1 }
  const [t, c, id] = dueno === TT.HETNA ? [T_CONFIG_S, "clave", "tiktok"] : [TT.T_CUENTAS, "dueno", dueno]
  await knex(t).where({ [c]: id }).update({ valor: JSON.stringify(v) })
}
const subir = async (dueno: string) => {
  const b = fs.readFileSync(clip)
  const s = await D.iniciarVideo(knex, dueno, { nombre: "pieza.mp4", bytes: b.length, derechos: true })
  await D.parteVideo(knex, dueno, s.id, 0, Readable.from([b]))
  return D.terminarVideo(knex, dueno, s.id)
}
const BIEN = { titulo: "Corte láser #cnc", privacidad: "SELF_ONLY", acepta: true }
const codigo = (p: Promise<any>) => p.then(() => "ok", (e) => e.codigo || e.message)

beforeAll(async () => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "tt-"))
  clip = path.join(dir, "clip.mp4")
  const r = spawnSync("ffmpeg", ["-y", "-v", "error", "-f", "lavfi", "-i", "color=c=red:s=64x64:d=2", "-pix_fmt", "yuv420p", clip])
  if (r.status !== 0) clip = ""
  if (process.env.PRUEBA_PG) {
    knex = require("@medusajs/framework/mikro-orm/knex").knex({ client: "pg", connection: process.env.PRUEBA_PG, pool: { min: 0, max: 8 } })
    await knex.raw(`create table if not exists seller (id text primary key, name text, email text, metadata jsonb)`)
    await knex.raw(`create table if not exists ${T_CONFIG_S} (clave text primary key, valor jsonb not null)`)
  } else knex = baseFalsa()
  await D.asegurarPublicaciones(knex)
})
afterAll(async () => {
  process.env = env
  fs.rmSync(dir, { recursive: true, force: true })
  await knex.destroy()
})
beforeEach(async () => {
  process.env = { ...env, TIKTOK_CLIENT_KEY: "llave", TIKTOK_CLIENT_SECRET: "secreto", TIKTOK_SANDBOX_CLIENT_KEY: "llave-sb", TIKTOK_SANDBOX_CLIENT_SECRET: "secreto-sb", LLAVES_CIFRADO: "ab".repeat(32), FILE_UPLOAD_DIR: dir, FILE_BACKEND_URL: "https://hetnacnc.com/static" }
  delete process.env.TIKTOK_AUDITADA
  llamadas = []
  contesta = { ...NORMAL }
  for (const t of [T_CONFIG_S, TT.T_CUENTAS, D.T_PUB, "seller"]) await knex(t).del()
  global.fetch = jest.fn(async (u: any, o: any = {}) => {
    const url = new URL(String(u))
    if (url.hostname !== "open.tiktokapis.com") throw new Error(`salió a ${url.hostname}`)
    const l = { ruta: url.pathname.replace("/v2", ""), cuerpo: typeof o.body === "string" ? JSON.parse(o.body) : null, auth: o.headers?.Authorization || "", form: o.body instanceof URLSearchParams ? o.body : null }
    llamadas.push(l)
    await new Promise((r) => setTimeout(r, 5))
    const r = contesta[l.ruta](l)
    if (r instanceof Error) throw r
    return { ok: r.s < 400, status: r.s, json: async () => r.b } as any
  }) as any
})
const conVideo = (n: string, f: () => Promise<void>) => it(n, async () => { if (clip) await f(); else console.warn("sin ffmpeg: se salta") }, 30_000)

describe("conexión por dueño", () => {
  it("el state de un taller no sirve para otro, ni dos veces, ni vencido", async () => {
    const s = stateDe(await TT.ligaConectar(knex, A))
    expect(s).toMatch(/^t[a-f0-9]{32}$/)
    await TT.ligaConectar(knex, B)
    expect(await codigo(TT.conectarConCodigo(knex, "c", s, B))).toBe("liga_vencida")
    expect(await codigo(TT.conectarConCodigo(knex, "c", s, TT.HETNA))).toBe("liga_vencida")
    expect(cuantas("/oauth/token/")).toBe(0)
    // Dos regresos iguales a la vez: sólo pasa uno
    const r = await Promise.all([codigo(TT.conectarConCodigo(knex, "c", s, A)), codigo(TT.conectarConCodigo(knex, "c", s, A))])
    expect(r.sort()).toEqual(["liga_vencida", "ok"])
    const s2 = stateDe(await TT.ligaConectar(knex, A))
    const reloj = jest.spyOn(Date, "now").mockReturnValue(Date.now() + 16 * 60_000)
    expect(await codigo(TT.conectarConCodigo(knex, "c", s2, A))).toBe("liga_vencida")
    reloj.mockRestore()
  })

  it("cada quien ve y desconecta sólo la suya", async () => {
    await conectar(TT.HETNA); await conectar(A); await conectar(B)
    await TT.desconectarTikTok(knex, A)
    expect(await TT.tiktokConectado(knex, A)).toBe(false)
    expect(await TT.tiktokConectado(knex, B)).toBe(true)
    expect(await TT.tiktokConectado(knex)).toBe(true)
    // Se quita el permiso en TikTok con el token de A (el segundo que se dio)
    expect(llamadas.filter((l) => l.ruta === "/oauth/revoke/").map((l) => l.form?.get("token"))).toEqual(["acc-" + (nTok - 1)])
    expect(() => TT.duenoTaller("")).toThrow()
    expect(TT.duenoTaller("hetna")).not.toBe(TT.HETNA)
  })

  it("los tokens quedan cifrados y no salen en ninguna respuesta", async () => {
    await conectar(A)
    const v = await cuenta(A)
    expect(v.access).toMatch(/^enc:v1:/)
    expect(v.refresh).toMatch(/^enc:v1:/)
    expect(v.state).toBeUndefined()
    const salidas = JSON.stringify([await TT.estadoTikTok(knex, A), await D.estadoPanel(knex, A), await D.pantallaCreador(knex, A)])
    expect(salidas).not.toMatch(/enc:v1|acc-\d|ref-\d|secreto|open_id|"dueno"/)
  })

  it("sin LLAVES_CIFRADO un taller no puede conectar", async () => {
    delete process.env.LLAVES_CIFRADO
    expect(await codigo(TT.ligaConectar(knex, A))).toBe("falta_cifrado")
  })

  it("lo que HETNA ya tenía guardado sigue sirviendo (incluso en texto plano)", async () => {
    await knex(T_CONFIG_S).insert({ clave: "tiktok", valor: JSON.stringify({ access: "viejo", access_hasta: Date.now() + 1e6, refresh: "r", usuario: "HETNA", modo: "borrador" }) })
    expect(await TT.tokenTikTok(knex)).toBe("viejo")
    expect(await TT.estadoTikTok(knex)).toMatchObject({ conectado: true, usuario: "HETNA", modo: "borrador" })
    expect(stateDe(await TT.ligaConectar(knex))).toMatch(/^[a-f0-9]{32}$/)
    expect(await TT.tokenTikTok(knex)).toBe("viejo") // pedir la liga no toca los tokens
  })

  it("dos usos a la vez con el token vencido lo renuevan una sola vez", async () => {
    await conectar(A); await vencer(A)
    llamadas = []
    const t = await Promise.all([1, 2, 3].map(() => TT.tokenTikTok(knex, A)))
    expect(new Set(t).size).toBe(1)
    expect(cuantas("/oauth/token/")).toBe(1)
    expect(await TT.tokenTikTok(knex, A)).toBe(t[0])
  })

  it("Sandbox va aparte: su registro, sus llaves para renovar y nunca auditada", async () => {
    await conectar(TT.HETNA)
    const buena = await cuenta(TT.HETNA)
    const s = stateDe(await TT.ligaConectar(knex, TT.SANDBOX))
    expect(s).toMatch(/^s[a-f0-9]{32}$/)
    await TT.conectarConCodigo(knex, "c", s, TT.SANDBOX)
    await vencer(TT.SANDBOX)
    llamadas = []
    await TT.tokenTikTok(knex, TT.SANDBOX)
    expect(llamadas[0].form?.get("client_key")).toBe("llave-sb")
    expect(llamadas[0].form?.get("client_secret")).toBe("secreto-sb")
    await TT.desconectarTikTok(knex, TT.SANDBOX)
    expect(await cuenta(TT.HETNA)).toEqual(buena)
    process.env.TIKTOK_AUDITADA = "1"
    expect(D.tiktokAuditada()).toBe(true)
    expect(D.tiktokAuditada(TT.SANDBOX)).toBe(false)
  })
})

describe("talleres de prueba (Sandbox)", () => {
  const taller = (id: string, metadata: any = {}) => knex("seller").insert({ id, name: `Taller ${id}`, metadata: JSON.stringify(metadata) })
  it("sólo los marcados por HETNA usan las llaves de Sandbox; los demás, producción", async () => {
    process.env.TIKTOK_AUDITADA = "1"
    process.env.TALLERES_PRUEBA_EMAILS = "demo@ejemplo.com"
    await taller("sel_demo", { prueba: true }); await taller("sel_A"); await taller("sel_B", { prueba: "true", es_prueba: true })
    const llave = async (id: string) => new URL(await TT.ligaConectar(knex, await TT.duenoDeTaller(knex, id))).searchParams.get("client_key")
    expect(await llave("sel_demo")).toBe("llave-sb")
    for (const id of ["sel_A", "sel_B", "sel_no_existe"]) expect(await llave(id)).toBe("llave")
    const demo = await TT.duenoDeTaller(knex, "sel_demo")
    expect(D.tiktokAuditada(demo)).toBe(false)
    expect(D.tiktokAuditada(await TT.duenoDeTaller(knex, "sel_A"))).toBe(true)
    expect(await D.estadoPanel(knex, demo)).toMatchObject({ sandbox: true, auditada: false })
    // La conexión de prueba no se mezcla con la buena
    await conectar(demo)
    expect(await TT.tiktokConectado(knex, TT.duenoTaller("sel_demo"))).toBe(false)
  })
  it("conectar desde el celular: sólo Sandbox, dice el taller y se gasta una vez", async () => {
    expect(await codigo(TT.ligaConectar(knex, A, true))).toBe("sin_celular")
    expect(await codigo(TT.ligaConectar(knex, TT.HETNA, true))).toBe("sin_celular")
    await taller("sel_demo", { prueba: true })
    const dueno = await TT.duenoDeTaller(knex, "sel_demo")
    const s = stateDe(await TT.ligaConectar(knex, dueno, true))
    expect(s).toMatch(/^m[a-f0-9]{32}$/)
    expect(await TT.tallerDeState(knex, s)).toEqual({ dueno, nombre: "Taller sel_demo" })
    expect(await TT.tallerDeState(knex, "m" + "0".repeat(32))).toBeNull()
    // La liga de siempre ("t") no se puede terminar sin la sesión del taller
    expect(await TT.tallerDeState(knex, stateDe(await TT.ligaConectar(knex, B)))).toBeNull()
    await TT.conectarConCodigo(knex, "c", s, dueno)
    expect(await TT.tallerDeState(knex, s)).toBeNull()
    expect(await TT.tiktokConectado(knex, dueno)).toBe(true)
    // Si HETNA le quita la marca, una liga pendiente deja de servir
    const s2 = stateDe(await TT.ligaConectar(knex, dueno, true))
    await knex("seller").where({ id: "sel_demo" }).update({ metadata: "{}" })
    expect(await TT.tallerDeState(knex, s2)).toBeNull()
  })
})

describe("reglas de TikTok", () => {
  const c = D.leerCreador(CREADOR)
  const rev = (x: any, dur: number | null = 10, aud = true, cr = c) => D.revisarDatos(D.leerDatos({ ...BIEN, ...x }), cr, dur, aud)?.codigo || null
  it("cada regla", () => {
    expect(rev({})).toBeNull()
    expect(rev({ titulo: "a".repeat(2201) })).toBe("titulo_largo")
    expect(rev({ privacidad: "" })).toBe("falta_privacidad")
    expect(rev({ privacidad: "FOLLOWER_OF_CREATOR" })).toBe("privacy_level_option_mismatch")
    expect(rev({ duos: true })).toBe("duos_apagados")
    expect(rev({ comentarios: true, pegar: true })).toBeNull()
    expect(rev({ comentarios: true }, 10, true, { ...c, sin_comentarios: true })).toBe("comentarios_apagados")
    expect(rev({ pegar: true }, 10, true, { ...c, sin_pegar: true })).toBe("pegar_apagado")
    expect(rev({ comercial: true })).toBe("falta_comercial")
    expect(rev({ comercial: true, tu_marca: true })).toBeNull()
    expect(rev({ comercial: true, contenido_de_marca: true })).toBe("marca_privada")
    expect(rev({ comercial: true, contenido_de_marca: true, privacidad: "PUBLIC_TO_EVERYONE" })).toBeNull()
    expect(rev({}, 301)).toBe("video_largo")
    expect(rev({}, null)).toBe("sin_duracion")
    expect(rev({ acepta: false })).toBe("falta_aceptar")
    expect(rev({ acepta: "true" })).toBe("falta_aceptar")
  })
  it("sin auditoría sólo «Sólo yo»", () => {
    expect(rev({ privacidad: "PUBLIC_TO_EVERYONE" }, 10, false)).toBe("sin_auditoria")
    expect(rev({ privacidad: "SELF_ONLY" }, 10, false)).toBeNull()
    expect(D.tiktokAuditada()).toBe(false)
  })
  it("si TikTok no dice que algo está permitido, se toma como apagado", () => {
    expect(D.leerCreador({})).toMatchObject({ sin_comentarios: true, sin_duos: true, sin_pegar: true, privacidades: [], avatar: null })
  })
  it("arma el cuerpo exacto y no marca nada por su cuenta", () => {
    expect(D.cuerpoDirecto(D.leerDatos(BIEN), "https://hetnacnc.com/static/a.mp4")).toEqual({
      post_info: { title: "Corte láser #cnc", privacy_level: "SELF_ONLY", disable_comment: true, disable_duet: true, disable_stitch: true, brand_content_toggle: false, brand_organic_toggle: false, is_aigc: false },
      source_info: { source: "PULL_FROM_URL", video_url: "https://hetnacnc.com/static/a.mp4" },
    })
    // Con lo comercial apagado, una marca suelta no cuenta
    expect(D.cuerpoDirecto(D.leerDatos({ ...BIEN, contenido_de_marca: true, comentarios: true, ia: true }), "x").post_info).toMatchObject({ brand_content_toggle: false, disable_comment: false, is_aigc: true })
  })
  it("todos los errores tienen texto en los dos idiomas", () => {
    for (const m of Object.values(ERRORES_TIKTOK)) { expect(m.es).toBeTruthy(); expect(m.en).toBeTruthy(); expect(m.es === m.en).toBe(false) }
  })
  it("los errores internos no se cuentan", () => {
    expect(JSON.stringify(D.respuestaError(new Error("tabla secreta")))).not.toContain("secreta")
  })
})

describe("video y envío", () => {
  it("subir pide derechos, MP4/MOV y hasta 95 MB; sólo ligas de este sitio", async () => {
    expect(await codigo(D.iniciarVideo(knex, A, { nombre: "a.mp4", bytes: 10 }))).toBe("faltan_derechos")
    expect(await codigo(D.iniciarVideo(knex, A, { nombre: "a.webm", bytes: 10, derechos: true }))).toBe("formato")
    expect(await codigo(D.iniciarVideo(knex, A, { nombre: "a.mp4", bytes: 96 * 1048576, derechos: true }))).toBe("muy_pesado")
    expect(D.archivoDelSitio("https://hetnacnc.com/static/a%20b.mp4?x=1")).toBe("a b.mp4")
    for (const u of ["https://otro.com/static/a.mp4", "https://hetnacnc.com/static/..%2F.env.mp4", "https://hetnacnc.com/static/a.png", "https://hetnacnc.com/static/%zz.mp4"]) expect(D.archivoDelSitio(u)).toBeNull()
  })

  conVideo("un archivo que no es video se rechaza y se borra", async () => {
    const b = Buffer.concat([Buffer.from([0, 0, 0, 24]), Buffer.from("ftypmp42"), Buffer.alloc(200)])
    const s = await D.iniciarVideo(knex, A, { nombre: "falso.mp4", bytes: b.length, derechos: true })
    await D.parteVideo(knex, A, s.id, 0, Readable.from([b]))
    expect(await codigo(D.terminarVideo(knex, A, s.id))).toBe("video_danado")
    expect(fs.readdirSync(dir).filter((f) => f.includes("falso"))).toEqual([])
  })

  conVideo("doble clic: un solo envío; otro taller no lo ve ni lo toca", async () => {
    await conectar(A); await conectar(B)
    const v = await subir(A)
    expect(v).toMatchObject({ estado: "lista", duracion: 2 })
    expect(await codigo(D.publicarDirecto(knex, B, v.id, BIEN))).toBe("no_existe")
    expect(await codigo(D.mandarBorrador(knex, B, v.id))).toBe("no_existe")
    expect(await D.publicaciones(knex, B)).toEqual([])
    const r = await Promise.all([D.publicarDirecto(knex, A, v.id, BIEN), D.publicarDirecto(knex, A, v.id, BIEN)])
    expect(r.map((x) => x.ya).sort()).toEqual([false, true])
    expect((await D.publicarDirecto(knex, A, v.id, BIEN)).ya).toBe(true)
    expect(cuantas("/post/publish/video/init/")).toBe(1)
    const ini = llamadas.find((l) => l.ruta === "/post/publish/video/init/")!
    expect(ini.cuerpo.source_info.video_url).toMatch(/^https:\/\/hetnacnc\.com\/static\/.+\.mp4$/)
    // El estado se pregunta y queda publicada
    contesta["/post/publish/status/fetch/"] = () => ok({ status: "PUBLISH_COMPLETE" })
    expect((await D.publicaciones(knex, A))[0]).toMatchObject({ estado: "publicada", modo: "directo", privacidad: "SELF_ONLY" })
    expect(JSON.stringify(await D.publicaciones(knex, A))).not.toContain("v_pub")
  })

  conVideo("el servidor valida otra vez y no llama a TikTok si algo falta", async () => {
    await conectar(A)
    const v = await subir(A)
    expect(await codigo(D.publicarDirecto(knex, A, v.id, { ...BIEN, privacidad: "PUBLIC_TO_EVERYONE" }))).toBe("sin_auditoria")
    expect(await codigo(D.publicarDirecto(knex, A, v.id, { ...BIEN, duos: true }))).toBe("duos_apagados")
    expect(await codigo(D.publicarDirecto(knex, A, v.id, { ...BIEN, acepta: false }))).toBe("falta_aceptar")
    contesta["/post/publish/creator_info/query/"] = () => mal("spam_risk_too_many_posts") // con HTTP 200
    expect(await codigo(D.publicarDirecto(knex, A, v.id, BIEN))).toBe("spam_risk_too_many_posts")
    expect(await D.pantallaCreador(knex, A)).toMatchObject({ puede: false, codigo: "spam_risk_too_many_posts" })
    expect(cuantas("/post/publish/video/init/")).toBe(0)
    contesta["/post/publish/creator_info/query/"] = NORMAL["/post/publish/creator_info/query/"]
    process.env.TIKTOK_AUDITADA = "1"
    expect((await D.publicarDirecto(knex, A, v.id, { ...BIEN, privacidad: "PUBLIC_TO_EVERYONE" })).ya).toBe(false)
  })

  conVideo("error claro: se puede corregir y reintentar; dudoso: nunca se manda otra vez", async () => {
    await conectar(A)
    const v = await subir(A)
    contesta["/post/publish/video/init/"] = () => mal("url_ownership_unverified", 403)
    let r = await D.publicarDirecto(knex, A, v.id, BIEN)
    expect(r.publicacion).toMatchObject({ estado: "error", motivo: { codigo: "url_ownership_unverified" } })
    contesta["/post/publish/video/init/"] = () => new Error("timeout")
    r = await D.publicarDirecto(knex, A, v.id, BIEN)
    expect(r.publicacion.estado).toBe("dudoso")
    contesta["/post/publish/video/init/"] = NORMAL["/post/publish/video/init/"]
    expect((await D.publicarDirecto(knex, A, v.id, BIEN)).ya).toBe(true)
    expect((await D.mandarBorrador(knex, A, v.id)).ya).toBe(true)
    expect(cuantas("/post/publish/video/init/")).toBe(2)
    for (const x of [() => ({ s: 502, b: null }), () => ok({})]) {
      const w = await subir(A)
      contesta["/post/publish/video/init/"] = x
      expect((await D.publicarDirecto(knex, A, w.id, BIEN)).publicacion.estado).toBe("dudoso")
    }
  })

  conVideo("el borrador usa la cuenta del taller y guarda por qué falló", async () => {
    await conectar(A)
    const v = await subir(A)
    let tarea: Promise<void> | null = null
    // La descarga del propio sitio falla en la prueba (fetch sólo conoce a TikTok)
    await D.mandarBorrador(knex, A, v.id, (p) => (tarea = p))
    await tarea
    expect((await D.publicaciones(knex, A))[0]).toMatchObject({ estado: "error", modo: "borrador" })
  })

  conVideo("un borrador en la bandeja pasa a publicada, y ningún otro aviso lo mueve", async () => {
    await conectar(A)
    const v = await subir(A)
    await knex(D.T_PUB).where({ id: v.id }).update({ estado: "bandeja", publish_id: "v_inbox", enviado_en: new Date(), revisado_en: null })
    contesta["/post/publish/status/fetch/"] = () => ok({ status: "FAILED", fail_reason: "internal" })
    expect((await D.publicaciones(knex, A))[0].estado).toBe("bandeja")
    contesta["/post/publish/status/fetch/"] = () => ok({ status: "PUBLISH_COMPLETE" })
    await knex(D.T_PUB).where({ id: v.id }).update({ revisado_en: null })
    await D.publicaciones(knex, A)
    expect(await D.estadosDe(knex, A, [v.id])).toMatchObject([{ id: v.id, estado: "publicada" }])
    expect(await D.estadosDe(knex, B, [v.id])).toEqual([])
  })

  it("la versión para TikTok de un corto no se marca con logo", () => {
    expect(D.SIN_LOGO.test("1797265696457-corto-tiktok-corto_1.mp4")).toBe(true)
    expect(D.SIN_LOGO.test("1797265696457-corto-corto_1.mp4")).toBe(false)
  })

  conVideo("la limpieza borra videos viejos de talleres y nunca los del Social Hub", async () => {
    const v = await subir(A)
    const archivoA = decodeURIComponent(v.video!.split("/").pop()!)
    fs.copyFileSync(clip, path.join(dir, "1797-estudio-x.mp4"))
    const h = await D.prepararDelHub(knex, "https://hetnacnc.com/static/1797-estudio-x.mp4", "Reel", TT.SANDBOX)
    expect(h.con_logo).toBe(true)
    await knex(D.T_PUB).whereIn("id", [v.id, h.id]).update({ created_at: new Date(Date.now() - 8 * 864e5) })
    await D.iniciarVideo(knex, B, { nombre: "b.mp4", bytes: 10, derechos: true })
    expect(fs.existsSync(path.join(dir, archivoA))).toBe(false)
    expect(fs.existsSync(path.join(dir, "1797-estudio-x.mp4"))).toBe(true)
    await conectar(A)
    expect(await codigo(D.publicarDirecto(knex, A, v.id, BIEN))).toBe("video_borrado")
  })

  it("lee el estado de TikTok", () => {
    expect(D.leerEstado({ status: "PROCESSING_UPLOAD" })).toBeNull()
    expect(D.leerEstado({ status: "SEND_TO_USER_INBOX" })).toEqual({ estado: "bandeja" })
    expect(D.leerEstado({ status: "FAILED", fail_reason: "video_pull_failed" })).toMatchObject({ estado: "error" })
    expect(new ErrorTikTok("x", { es: "a", en: "b" }).en).toBe("b")
  })
})
