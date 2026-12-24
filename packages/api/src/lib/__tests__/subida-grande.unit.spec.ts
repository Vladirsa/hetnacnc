import crypto from "crypto"
import fs from "fs"
import http from "http"
import os from "os"
import path from "path"
import { Readable } from "stream"

import {
  ErrorSubida, MB, PARTE_BYTES, agregarParte, cancelarSubida, esSubidaGrande, estadoSubida, extVideo, iniciarSubida, limpiarAbandonadas, maxBytes, nombreSeguro, pareceVideo, terminarSubida,
} from "../fabrica/subida-grande"
import * as ruta from "../../api/admin/hetna-fabrica/subida/route"

/** Bytes con cabecera de MP4 (caja ftyp) y relleno al azar. */
const mp4 = (n: number) => {
  const b = crypto.randomBytes(n)
  Buffer.from([0, 0, 0, 0x18]).copy(b, 0)
  b.write("ftypisom", 4, "latin1")
  return b
}
const sha = (b: Buffer) => crypto.createHash("sha256").update(b).digest("hex")
const flujo = (b: Buffer, trozo = 64 * 1024) => Readable.from((function* () { for (let i = 0; i < b.length; i += trozo) yield b.subarray(i, i + trozo) })())
const codigo = async (p: Promise<any> | (() => any)) => { try { await (typeof p === "function" ? p() : p); return 0 } catch (e) { return e instanceof ErrorSubida ? e.codigo : -1 } }

let dir = ""
const antes = { ...process.env }
beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "subida-"))
  process.env.FILE_UPLOAD_DIR = dir
  process.env.FILE_BACKEND_URL = "https://hetnacnc.com/static"
  delete process.env.ESTUDIO_SUBIDA_MAX_MB
})
afterEach(() => {
  fs.rmSync(dir, { recursive: true, force: true })
  process.env = { ...antes }
})

describe("subida por partes: nombre y tipo", () => {
  it("sólo acepta mp4, mov, m4v y webm", () => {
    expect(["a.mp4", "a.MOV", "a.m4v", "a.webm"].map(extVideo)).toEqual(["mp4", "mov", "m4v", "webm"])
    for (const malo of ["a.html", "a.mp4.exe", "a.svg", "a", "a.mkv", "a.php", ""]) {
      expect(extVideo(malo)).toBeNull()
      expect(() => nombreSeguro(malo)).toThrow(ErrorSubida)
    }
  })
  it("limpia el nombre: sin carpetas, sin puntos al inicio, sin caracteres raros", () => {
    expect(nombreSeguro("../../etc/passwd.mp4")).toBe("passwd.mp4")
    expect(nombreSeguro("C:\\Users\\yo\\Mi vídeo (final) #2.MOV")).toBe("Mi-video-final-2.mov")
    expect(nombreSeguro("..mp4")).toBe("video.mp4")
    expect(nombreSeguro(".htaccess.mp4")).toBe("htaccess.mp4")
    expect(nombreSeguro("a/b\0c.webm")).toBe("b-c.webm")
    expect(nombreSeguro(`${"x".repeat(300)}.mp4`).length).toBeLessThanOrEqual(64)
    for (const n of ["../../x.mp4", "..\\..\\x.mp4", "/abs/x.mp4", "%2e%2e%2fx.mp4"]) expect(nombreSeguro(n)).toMatch(/^[A-Za-z0-9_-]+\.mp4$/)
  })
  it("revisa que el contenido sea un video", () => {
    expect(pareceVideo(mp4(64), "mp4")).toBe(true)
    expect(pareceVideo(mp4(64), "mov")).toBe(true)
    expect(pareceVideo(Buffer.concat([Buffer.from([0x1a, 0x45, 0xdf, 0xa3]), Buffer.alloc(20)]), "webm")).toBe(true)
    expect(pareceVideo(mp4(64), "webm")).toBe(false)
    expect(pareceVideo(Buffer.from("<!doctype html><script>alert(1)</script>"), "mp4")).toBe(false)
    expect(pareceVideo(Buffer.alloc(4), "mp4")).toBe(false)
  })
  it("reconoce sus propios archivos y sólo esos", () => {
    expect(esSubidaGrande("/x/static/1798000000000-videolargo-mi-video.mp4")).toBe(true)
    expect(esSubidaGrande("1798000000000-estudio-corto_1.mp4")).toBe(false)
    expect(esSubidaGrande("1798000000000-mi-video.mp4")).toBe(false)
  })
})

describe("subida por partes: tope de tamaño", () => {
  it("2 GB si no se configura; ESTUDIO_SUBIDA_MAX_MB lo cambia", () => {
    expect(maxBytes()).toBe(2048 * MB)
    process.env.ESTUDIO_SUBIDA_MAX_MB = "500"
    expect(maxBytes()).toBe(500 * MB)
    process.env.ESTUDIO_SUBIDA_MAX_MB = "nada"
    expect(maxBytes()).toBe(2048 * MB)
  })
  it("rechaza lo que pasa del tope, lo que no trae tamaño y lo que no cabe en el disco", async () => {
    process.env.ESTUDIO_SUBIDA_MAX_MB = "10"
    expect(await codigo(() => iniciarSubida({ nombre: "a.mp4", bytes: 10 * MB + 1 }))).toBe(413)
    expect(await codigo(() => iniciarSubida({ nombre: "a.mp4", bytes: 0 }))).toBe(400)
    expect(await codigo(() => iniciarSubida({ nombre: "a.mp4", bytes: NaN }))).toBe(400)
    expect(await codigo(() => iniciarSubida({ nombre: "a.mp4", bytes: 5 * MB }, { libre: 100 * MB }))).toBe(507)
    expect(iniciarSubida({ nombre: "a.mp4", bytes: 10 * MB }, { libre: null }).recibidos).toBe(0)
  })
  it("no deja mandar más datos de los declarados ni partes más grandes que el máximo", async () => {
    const s = iniciarSubida({ nombre: "a.mp4", bytes: 1000 }, { libre: null })
    expect(await codigo(agregarParte(s.id, 0, flujo(mp4(1001))))).toBe(413)
    expect(estadoSubida(s.id).recibidos).toBe(0)
    const g = iniciarSubida({ nombre: "g.mp4", bytes: PARTE_BYTES * 2 }, { libre: null })
    expect(await codigo(agregarParte(g.id, 0, flujo(mp4(PARTE_BYTES + 1), MB)))).toBe(413)
    expect(estadoSubida(g.id).recibidos).toBe(0)
  })
})

describe("subida por partes: orden, reanudación y armado", () => {
  it("arma el archivo en orden y lo deja con liga pública", async () => {
    const datos = mp4(300_000)
    const s = iniciarSubida({ nombre: "Mi video.mp4", bytes: datos.length }, { libre: null })
    expect((await agregarParte(s.id, 0, flujo(datos.subarray(0, 100_000)))).recibidos).toBe(100_000)
    expect((await agregarParte(s.id, 100_000, flujo(datos.subarray(100_000, 250_000)))).recibidos).toBe(250_000)
    expect(await codigo(() => terminarSubida(s.id))).toBe(409)
    await agregarParte(s.id, 250_000, flujo(datos.subarray(250_000)))
    const fin = terminarSubida(s.id, { ahora: 1798000000000 })
    expect(fin.url).toBe("https://hetnacnc.com/static/1798000000000-videolargo-Mi-video.mp4")
    expect(sha(fs.readFileSync(path.join(dir, fin.archivo)))).toBe(sha(datos))
    expect(esSubidaGrande(fin.archivo)).toBe(true)
    // Ya no queda nada a medias
    expect(fs.readdirSync(path.join(dir, ".subidas"))).toEqual([])
    expect(await codigo(() => estadoSubida(s.id))).toBe(404)
  })
  it("una parte repetida o fuera de orden no se escribe: contesta 409 con lo recibido", async () => {
    const datos = mp4(200_000)
    const s = iniciarSubida({ nombre: "a.mp4", bytes: datos.length }, { libre: null })
    await agregarParte(s.id, 0, flujo(datos.subarray(0, 80_000)))
    for (const desde of [0, 40_000, 120_000, -1, NaN]) {
      const e: any = await agregarParte(s.id, desde, flujo(datos.subarray(0, 10))).catch((x) => x)
      expect(e.codigo).toBe(409)
      expect(e.extra.recibidos).toBe(80_000)
    }
    expect(estadoSubida(s.id).recibidos).toBe(80_000)
  })
  it("si la conexión se corta a media parte, esa parte se descarta y se reanuda desde la anterior", async () => {
    const datos = mp4(200_000)
    const s = iniciarSubida({ nombre: "a.mp4", bytes: datos.length }, { libre: null })
    await agregarParte(s.id, 0, flujo(datos.subarray(0, 80_000)))
    const cortado = Readable.from((async function* () { yield datos.subarray(80_000, 100_000); throw new Error("ECONNRESET") })())
    const e: any = await agregarParte(s.id, 80_000, cortado).catch((x) => x)
    expect(e).toBeInstanceOf(ErrorSubida)
    expect(e.extra.recibidos).toBe(80_000)
    // El panel pregunta dónde se quedó y sigue
    const donde = estadoSubida(s.id).recibidos
    expect(donde).toBe(80_000)
    await agregarParte(s.id, donde, flujo(datos.subarray(donde)))
    expect(sha(fs.readFileSync(path.join(dir, terminarSubida(s.id).archivo)))).toBe(sha(datos))
  })
  it("no acepta dos partes a la vez de la misma subida", async () => {
    const datos = mp4(100_000)
    const s = iniciarSubida({ nombre: "a.mp4", bytes: datos.length }, { libre: null })
    const r = await Promise.allSettled([agregarParte(s.id, 0, flujo(datos)), agregarParte(s.id, 0, flujo(datos))])
    expect(r.filter((x) => x.status === "fulfilled").length).toBe(1)
    expect(estadoSubida(s.id).recibidos).toBe(datos.length)
  })
  it("rechaza al cerrar un archivo que no es video y lo borra", async () => {
    const malo = Buffer.from(`<!doctype html><script>alert(1)</script>${"x".repeat(200)}`)
    const s = iniciarSubida({ nombre: "a.mp4", bytes: malo.length }, { libre: null })
    await agregarParte(s.id, 0, flujo(malo))
    expect(await codigo(() => terminarSubida(s.id))).toBe(400)
    expect(fs.readdirSync(dir).filter((n) => n !== ".subidas")).toEqual([])
    expect(fs.readdirSync(path.join(dir, ".subidas"))).toEqual([])
  })
  it("un id que no salió del servidor no toca el disco", async () => {
    for (const id of ["../../etc/passwd", "", "abc", "A".repeat(32), `${"a".repeat(31)}/`]) {
      expect(await codigo(() => estadoSubida(id))).toBe(404)
      expect(await codigo(agregarParte(id, 0, flujo(mp4(20))))).toBe(404)
      expect(await codigo(() => terminarSubida(id))).toBe(404)
      expect(await codigo(() => cancelarSubida(id))).toBe(404)
    }
  })
})

describe("subida por partes: limpieza de abandonadas", () => {
  it("borra las de más de un día y deja las recientes y lo que no es suyo", async () => {
    const vieja = iniciarSubida({ nombre: "v.mp4", bytes: 1000 }, { libre: null })
    const nueva = iniciarSubida({ nombre: "n.mp4", bytes: 1000 }, { libre: null })
    await agregarParte(vieja.id, 0, flujo(mp4(500)))
    const partes = path.join(dir, ".subidas")
    const ayer = new Date(Date.now() - 30 * 3600_000)
    for (const e of ["parte", "json"]) fs.utimesSync(path.join(partes, `${vieja.id}.${e}`), ayer, ayer)
    fs.writeFileSync(path.join(partes, "otro.txt"), "x")
    fs.utimesSync(path.join(partes, "otro.txt"), ayer, ayer)
    fs.writeFileSync(path.join(dir, "1798000000000-videolargo-ya-terminado.mp4"), "x")
    expect(limpiarAbandonadas()).toBe(1)
    expect(fs.readdirSync(partes).sort()).toEqual([`${nueva.id}.json`, `${nueva.id}.parte`, "otro.txt"].sort())
    expect(fs.existsSync(path.join(dir, "1798000000000-videolargo-ya-terminado.mp4"))).toBe(true)
    expect(await codigo(() => estadoSubida(vieja.id))).toBe(404)
  })
  it("una subida vieja que sigue recibiendo partes no se borra; al empezar otra se limpia sola", async () => {
    const s = iniciarSubida({ nombre: "v.mp4", bytes: 1000 }, { libre: null })
    const partes = path.join(dir, ".subidas")
    const ayer = new Date(Date.now() - 30 * 3600_000)
    fs.utimesSync(path.join(partes, `${s.id}.json`), ayer, ayer)
    // La parte se acaba de tocar: sigue viva
    expect(limpiarAbandonadas()).toBe(0)
    fs.utimesSync(path.join(partes, `${s.id}.parte`), ayer, ayer)
    iniciarSubida({ nombre: "otra.mp4", bytes: 1000 }, { libre: null })
    expect(await codigo(() => estadoSubida(s.id))).toBe(404)
  })
  it("cancelar borra la subida a medias", () => {
    const s = iniciarSubida({ nombre: "v.mp4", bytes: 1000 }, { libre: null })
    cancelarSubida(s.id)
    expect(fs.readdirSync(path.join(dir, ".subidas"))).toEqual([])
  })
})

describe("subida por partes: ida y vuelta por HTTP con un archivo de 20 MB", () => {
  // Servidor mínimo que llama a los mismos manejadores de la ruta (el cuerpo de la parte llega como flujo, igual que en Medusa)
  let srv: http.Server
  let base = ""
  beforeAll(async () => {
    srv = http.createServer(async (req: any, res) => {
      const u = new URL(req.url, "http://x")
      req.query = Object.fromEntries(u.searchParams)
      if (/json/.test(String(req.headers["content-type"] || ""))) {
        const t: Buffer[] = []
        for await (const c of req) t.push(c)
        req.body = JSON.parse(Buffer.concat(t).toString() || "{}")
      }
      const r: any = { status: (n: number) => { res.statusCode = n; return r }, json: (x: any) => { res.setHeader("content-type", "application/json"); res.end(JSON.stringify(x)); return r } }
      const m = (ruta as any)[req.method]
      if (!m) { res.statusCode = 405; return res.end() }
      await m(req, r)
    })
    await new Promise<void>((ok) => srv.listen(0, "127.0.0.1", ok))
    base = `http://127.0.0.1:${(srv.address() as any).port}/admin/hetna-fabrica/subida`
  })
  afterAll(() => new Promise((ok) => srv.close(ok)))

  it("sube en partes de 8 MB, reanuda tras un corte y el archivo armado es idéntico", async () => {
    const datos = mp4(20 * MB + 12_345)
    const json = async (r: Response) => ({ status: r.status, ...(await r.json()) })
    const post = (b: any) => fetch(base, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(b) }).then(json)
    const put = (id: string, desde: number, b: Buffer, tipo = "application/octet-stream") => fetch(`${base}?id=${id}&desde=${desde}`, { method: "PUT", headers: { "content-type": tipo }, body: b as any }).then(json)

    const s: any = await post({ accion: "iniciar", nombre: "Taller día 1.mp4", bytes: datos.length })
    expect(s.status).toBe(200)
    expect(s.parte_bytes).toBe(8 * MB)
    // Primera parte
    expect((await put(s.id, 0, datos.subarray(0, s.parte_bytes))).recibidos).toBe(8 * MB)
    // Se "pierde" la respuesta y el panel repite la misma parte: 409 con lo recibido, sin duplicar
    const repetida: any = await put(s.id, 0, datos.subarray(0, s.parte_bytes))
    expect(repetida.status).toBe(409)
    expect(repetida.recibidos).toBe(8 * MB)
    // Sólo se acepta el cuerpo binario, y no más de 8 MB por parte
    expect((await put(s.id, 8 * MB, datos.subarray(8 * MB, 9 * MB), "text/plain")).status).toBe(415)
    expect((await put(s.id, 8 * MB, datos.subarray(8 * MB, 16 * MB + 1))).status).toBe(413)
    // Reanudación: se pregunta dónde va y se sigue hasta el final
    let hecho = (await fetch(`${base}?id=${s.id}`).then(json) as any).recibidos
    expect(hecho).toBe(8 * MB)
    let partes = 1
    while (hecho < datos.length) {
      const r: any = await put(s.id, hecho, datos.subarray(hecho, Math.min(datos.length, hecho + s.parte_bytes)))
      expect(r.status).toBe(200)
      hecho = r.recibidos
      partes++
    }
    expect(partes).toBe(3)
    const fin: any = await post({ accion: "terminar", id: s.id })
    expect(fin.status).toBe(200)
    expect(fin.url).toMatch(/^https:\/\/hetnacnc\.com\/static\/\d+-videolargo-Taller-dia-1\.mp4$/)
    const armado = fs.readFileSync(path.join(dir, decodeURIComponent(fin.url.split("/").pop())))
    expect(armado.length).toBe(datos.length)
    expect(sha(armado)).toBe(sha(datos))
    // Cerrar dos veces no hace nada raro
    expect((await post({ accion: "terminar", id: s.id })).status).toBe(404)
  }, 60_000)

  it("la ruta rechaza tipos no permitidos y tamaños de más", async () => {
    const post = (b: any) => fetch(base, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(b) })
    expect((await post({ accion: "iniciar", nombre: "virus.exe", bytes: 10 })).status).toBe(400)
    expect((await post({ accion: "iniciar", nombre: "pagina.html", bytes: 10 })).status).toBe(400)
    expect((await post({ accion: "iniciar", nombre: "a.mp4", bytes: 3000 * MB })).status).toBe(413)
    expect((await post({ accion: "otra" })).status).toBe(400)
  })
})
