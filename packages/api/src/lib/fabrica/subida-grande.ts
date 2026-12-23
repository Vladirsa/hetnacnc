// Subida de videos grandes por partes (Estudio › Cortos desde un video).
//
// La subida normal (/admin/uploads) pasa el archivo entero en una sola
// petición: Nginx y Cloudflare la cortan en 100 MB y Medusa lo carga completo
// en memoria. Aquí el panel manda el video en partes de 8 MB que se van
// pegando a un archivo en el mismo almacenamiento que sirve el sitio
// (/static, FILE_UPLOAD_DIR); al terminar se le da su nombre final y queda con
// liga pública, igual que cualquier otra subida.
//
// Se puede reanudar: el servidor dice cuántos bytes lleva y el panel sigue
// desde ahí. Las subidas a medias se borran solas al día siguiente.
import crypto from "crypto"
import fs from "fs"
import path from "path"
import { Readable } from "stream"

export const MB = 1024 * 1024
/** Tamaño de cada parte: cabe de sobra en el límite por petición de Nginx y Cloudflare (100 MB). */
export const PARTE_BYTES = 8 * MB
export const EXT_VIDEO = ["mp4", "mov", "m4v", "webm"] as const
/** Horas que se guarda una subida a medias antes de borrarla. */
export const HORAS_ABANDONO = 24
const CARPETA_PARTES = ".subidas"

export const maxBytes = () => {
  const mb = Number(process.env.ESTUDIO_SUBIDA_MAX_MB)
  return (Number.isFinite(mb) && mb > 0 ? Math.floor(mb) : 2048) * MB
}

export const carpetaFinal = () => path.resolve(process.env.FILE_UPLOAD_DIR || "static")
const carpetaPartes = (dir = carpetaFinal()) => path.join(dir, CARPETA_PARTES)

export class ErrorSubida extends Error {
  constructor(mensaje: string, public codigo = 400, public extra: Record<string, unknown> = {}) { super(mensaje) }
}

/** Extensión permitida del nombre (sin punto, en minúsculas) o null. */
export function extVideo(nombre: string): string | null {
  const ext = path.extname(String(nombre || "").trim()).slice(1).toLowerCase()
  return (EXT_VIDEO as readonly string[]).includes(ext) ? ext : null
}

/**
 * Nombre seguro para guardar: sin carpetas, sin puntos al inicio, sólo letras,
 * números, guiones y un punto antes de la extensión. Lanza si el tipo no se permite.
 */
export function nombreSeguro(nombre: string): string {
  // Sólo el último tramo, venga con / o con \ (no se confía en la ruta que manda el navegador)
  const ultimo = String(nombre || "").split(/[\\/]/).pop() || ""
  const ext = extVideo(ultimo)
  if (!ext) throw new ErrorSubida(`Sólo se aceptan videos ${EXT_VIDEO.map((e) => e.toUpperCase()).join(", ")}.`)
  const base = ultimo.slice(0, -(ext.length + 1)).normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^A-Za-z0-9_-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60)
  return `${base || "video"}.${ext}`
}

/** ¿Los primeros bytes son de un video del tipo que dice el nombre? (MP4/MOV/M4V: caja ftyp y similares; WebM: EBML) */
export function pareceVideo(inicio: Buffer, ext: string): boolean {
  if (inicio.length < 12) return false
  if (ext === "webm") return inicio.readUInt32BE(0) === 0x1a45dfa3
  const caja = inicio.toString("latin1", 4, 8)
  return ["ftyp", "moov", "mdat", "free", "wide", "skip"].includes(caja)
}

const ID_OK = /^[a-f0-9]{32}$/
type Meta = { id: string; nombre: string; bytes: number; creado: string }
const rutas = (id: string, dir?: string) => {
  // El id sale del servidor; si llega otra cosa no se toca el disco
  if (!ID_OK.test(String(id || ""))) throw new ErrorSubida("Subida no válida.", 404)
  const base = path.join(carpetaPartes(dir), id)
  return { parte: `${base}.parte`, meta: `${base}.json` }
}
function leerMeta(id: string, dir?: string): Meta {
  const r = rutas(id, dir)
  try {
    const m = JSON.parse(fs.readFileSync(r.meta, "utf8"))
    if (m?.id === id && fs.existsSync(r.parte)) return m
  } catch {}
  throw new ErrorSubida("No encontré esa subida (pudo haberse borrado por vieja). Empieza de nuevo.", 404)
}
const recibidos = (id: string, dir?: string) => fs.statSync(rutas(id, dir).parte).size

/** Borra las subidas a medias de más de `horas` (por la última parte recibida). Devuelve cuántas. */
export function limpiarAbandonadas(o: { horas?: number; ahora?: number; dir?: string } = {}) {
  const dir = carpetaPartes(o.dir)
  if (!fs.existsSync(dir)) return 0
  const limite = (o.ahora ?? Date.now()) - (o.horas ?? HORAS_ABANDONO) * 3600_000
  const viejos = new Set<string>()
  for (const n of fs.readdirSync(dir)) {
    const id = n.replace(/\.(parte|json)$/, "")
    if (!ID_OK.test(id) || EN_CURSO.has(id)) continue
    // Cuenta el archivo más reciente de los dos (la parte se toca en cada trozo)
    const reciente = ["parte", "json"].map((e) => { try { return fs.statSync(path.join(dir, `${id}.${e}`)).mtimeMs } catch { return 0 } }).reduce((a, b) => Math.max(a, b), 0)
    if (reciente < limite) viejos.add(id)
  }
  for (const id of viejos) for (const e of ["parte", "json"]) fs.rmSync(path.join(dir, `${id}.${e}`), { force: true })
  return viejos.size
}

/** Espacio libre del disco de la carpeta, en bytes (null si el sistema no lo dice). */
export function espacioLibre(dir = carpetaFinal()): number | null {
  try {
    const s = (fs as any).statfsSync(dir)
    return Number(s.bavail) * Number(s.bsize)
  } catch { return null }
}

/** Empieza una subida: valida nombre y tamaño, limpia las abandonadas y aparta el archivo. */
export function iniciarSubida(d: { nombre: string; bytes: number }, o: { dir?: string; libre?: number | null } = {}) {
  const nombre = nombreSeguro(d.nombre)
  const bytes = Number(d.bytes)
  if (!Number.isSafeInteger(bytes) || bytes <= 0) throw new ErrorSubida("Falta el tamaño del video.")
  const tope = maxBytes()
  if (bytes > tope) throw new ErrorSubida(`El video pesa más de ${Math.round(tope / MB)} MB, que es el máximo.`, 413)
  const dir = carpetaPartes(o.dir)
  fs.mkdirSync(dir, { recursive: true })
  limpiarAbandonadas({ dir: o.dir })
  // Se deja un margen: el mismo disco guarda los cortos y los temporales de FFmpeg
  const libre = o.libre === undefined ? espacioLibre(o.dir) : o.libre
  if (libre != null && libre < bytes + 1024 * MB) throw new ErrorSubida("No hay espacio suficiente en el disco del servidor para ese video. Borra videos viejos (Estudio › Limpiar) o sube uno más ligero.", 507)
  const id = crypto.randomBytes(16).toString("hex")
  const r = rutas(id, o.dir)
  fs.writeFileSync(r.parte, "")
  fs.writeFileSync(r.meta, JSON.stringify({ id, nombre, bytes, creado: new Date().toISOString() } satisfies Meta))
  return { id, nombre, bytes, recibidos: 0, parte_bytes: PARTE_BYTES }
}

export function estadoSubida(id: string, o: { dir?: string } = {}) {
  const m = leerMeta(id, o.dir)
  return { id, nombre: m.nombre, bytes: m.bytes, recibidos: recibidos(id, o.dir), parte_bytes: PARTE_BYTES }
}

/** Una sola escritura por subida a la vez (dos pestañas o un reintento encimado no revuelven el archivo). */
const EN_CURSO = new Set<string>()

/**
 * Pega una parte al final. `desde` debe ser exactamente lo que ya se recibió:
 * si no coincide (parte repetida, fuera de orden o reanudación), no se escribe
 * nada y se contesta 409 con lo recibido para que el panel siga desde ahí.
 * Si la parte llega incompleta (se cortó la conexión) se descarta entera.
 */
export async function agregarParte(id: string, desde: number, cuerpo: Readable | AsyncIterable<Buffer>, o: { dir?: string } = {}) {
  const m = leerMeta(id, o.dir)
  const r = rutas(id, o.dir)
  if (EN_CURSO.has(id)) throw new ErrorSubida("Ya se está recibiendo una parte de esta subida.", 409, { recibidos: recibidos(id, o.dir) })
  EN_CURSO.add(id)
  try {
    const antes = recibidos(id, o.dir)
    if (!Number.isSafeInteger(desde) || desde !== antes) throw new ErrorSubida("La parte no sigue donde se quedó la subida.", 409, { recibidos: antes })
    const cabe = Math.min(PARTE_BYTES, m.bytes - antes)
    if (cabe <= 0) throw new ErrorSubida("La subida ya está completa.", 409, { recibidos: antes })
    const f = fs.openSync(r.parte, "r+")
    let n = 0
    try {
      for await (const trozo of cuerpo as AsyncIterable<Buffer>) {
        const b = Buffer.isBuffer(trozo) ? trozo : Buffer.from(trozo)
        if (n + b.length > cabe) throw new ErrorSubida(antes + n + b.length > m.bytes ? "Llegaron más datos de los que dijo pesar el video." : `Cada parte debe ser de ${PARTE_BYTES / MB} MB como máximo.`, 413)
        fs.writeSync(f, b, 0, b.length, antes + n)
        n += b.length
      }
      if (!n) throw new ErrorSubida("La parte llegó vacía.")
    } catch (e) {
      // Se regresa al punto anterior: lo recibido siempre son partes completas
      fs.ftruncateSync(f, antes)
      throw e instanceof ErrorSubida ? e : new ErrorSubida("Se cortó la conexión a media parte. Reintenta.", 400, { recibidos: antes })
    } finally {
      fs.closeSync(f)
    }
    return { id, bytes: m.bytes, recibidos: antes + n }
  } finally {
    EN_CURSO.delete(id)
  }
}

/** Cierra la subida: revisa que esté completa y que sea un video, y la deja con su nombre final y liga pública. */
export function terminarSubida(id: string, o: { dir?: string; ahora?: number } = {}) {
  const m = leerMeta(id, o.dir)
  const r = rutas(id, o.dir)
  if (EN_CURSO.has(id)) throw new ErrorSubida("Todavía se está recibiendo una parte.", 409)
  const hay = recibidos(id, o.dir)
  if (hay !== m.bytes) throw new ErrorSubida("La subida no está completa.", 409, { recibidos: hay })
  const ext = extVideo(m.nombre) as string
  const inicio = Buffer.alloc(16)
  const f = fs.openSync(r.parte, "r")
  try { fs.readSync(f, inicio, 0, 16, 0) } finally { fs.closeSync(f) }
  if (!pareceVideo(inicio, ext)) {
    cancelarSubida(id, o)
    throw new ErrorSubida("El archivo no es un video válido (no es lo que dice su nombre).")
  }
  const dir = o.dir ? path.resolve(o.dir) : carpetaFinal()
  // Mismo formato que las demás subidas ("<hora>-<nombre>"); «videolargo» no entra en la limpieza automática de medios
  const archivo = `${o.ahora ?? Date.now()}-videolargo-${m.nombre}`
  const destino = path.resolve(dir, archivo)
  if (path.dirname(destino) !== dir) throw new ErrorSubida("Nombre de archivo no válido.")
  fs.renameSync(r.parte, destino)
  fs.rmSync(r.meta, { force: true })
  const base = (process.env.FILE_BACKEND_URL || "http://localhost:9000/static").replace(/\/$/, "")
  return { url: `${base}/${encodeURIComponent(archivo)}`, archivo, nombre: m.nombre, bytes: m.bytes }
}

export function cancelarSubida(id: string, o: { dir?: string } = {}) {
  const r = rutas(id, o.dir)
  fs.rmSync(r.parte, { force: true })
  fs.rmSync(r.meta, { force: true })
}

/** ¿El archivo es una subida grande de aquí? (para borrarlo del disco al quitar el video de la lista) */
export const esSubidaGrande = (archivo: string) => /^\d{10,}-videolargo-[A-Za-z0-9_-]+\.(mp4|mov|m4v|webm)$/.test(path.basename(String(archivo || "")))
