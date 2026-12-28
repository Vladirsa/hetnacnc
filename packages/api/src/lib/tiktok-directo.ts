// Publicación directa en TikTok (Direct Post, video.publish) para los talleres y
// para la cuenta de HETNA. Reglas que manda TikTok (content-sharing-guidelines):
//
//   - Una persona revisa cada video y acepta antes de enviarlo. Aquí NO hay
//     publicación automática: lo automático de HETNA sigue llegando como borrador
//     (borradorDelHub; si llegó o no se revisa en lib/social-tiktok.ts).
//   - Quién lo ve, comentarios, dúos, «pegar» y contenido comercial los elige la
//     persona; el servidor vuelve a preguntar a TikTok qué permite la cuenta y
//     valida todo otra vez, aunque la pantalla ya lo haya hecho.
//   - TIKTOK_AUDITADA=1 sólo cuando TikTok apruebe la auditoría de la app. Antes,
//     TikTok sólo deja publicar en «Sólo yo» y con la cuenta en privado.
//
// Un renglón de hetna_tiktok_publicaciones = un video que se publica una vez.
// Enviar es pasar el renglón de lista/error a "enviando" con un solo UPDATE: el
// doble clic o dos pestañas no publican dos veces. Si no se sabe si TikTok lo
// recibió queda "dudoso" y nunca se reintenta solo.
import { execFile } from "child_process"
import crypto from "crypto"
import fs from "fs"
import path from "path"
import type { Readable } from "stream"

import { agregarParte, cancelarSubida, carpetaFinal, ErrorSubida, iniciarSubida, PARTE_BYTES, terminarSubida } from "./fabrica/subida-grande"
import { ffmpegBin } from "./fabrica/video"
import { apiTikTok, asegurarCuentas, borradorTikTok, estadoTikTok, esSandbox, HETNA } from "./tiktok"
import { ErrorTikTok, mensajeTikTok, type Mensaje } from "./tiktok-errores"

export const T_PUB = "hetna_tiktok_publicaciones"
export const MAX_TITULO = 2200
export const MAX_MB = 95
export const MAX_SUBIDAS_DIA = 15
/** Los videos que sube un taller se borran del servidor a los 7 días (TikTok ya tiene su copia). */
export const DIAS_VIDEO = 7
/** Un envío que lleva más que esto sin contestar (p. ej. se reinició el servidor) pasa a "dudoso". */
const MIN_ENVIANDO = 30

/** ¿TikTok ya aprobó la auditoría? En Sandbox nunca: ahí sólo se publica en «Sólo yo». */
export const tiktokAuditada = (dueno: string = HETNA) => !esSandbox(dueno) && /^(1|true|si|sí|on)$/i.test(String(process.env.TIKTOK_AUDITADA || "").trim())

const err = (codigo: string, es: string, en: string, estado = 400) => new ErrorTikTok(codigo, { es, en }, estado)

// ---------------------------------------------------------------- lo que permite la cuenta

export type Creador = {
  usuario: string
  apodo: string
  avatar: string | null
  privacidades: string[]
  sin_comentarios: boolean
  sin_duos: boolean
  sin_pegar: boolean
  max_segundos: number | null
}

export const leerCreador = (d: any): Creador => ({
  usuario: String(d?.creator_username || ""),
  apodo: String(d?.creator_nickname || d?.creator_username || ""),
  avatar: /^https:\/\//.test(String(d?.creator_avatar_url || "")) ? d.creator_avatar_url : null,
  privacidades: Array.isArray(d?.privacy_level_options) ? d.privacy_level_options.map(String) : [],
  // Si TikTok no lo dice, se toma como apagado
  sin_comentarios: d?.comment_disabled !== false,
  sin_duos: d?.duet_disabled !== false,
  sin_pegar: d?.stitch_disabled !== false,
  max_segundos: Number(d?.max_video_post_duration_sec) > 0 ? Number(d.max_video_post_duration_sec) : null,
})

/** Siempre se pregunta fresco: cambia con la cuenta y con lo publicado en el día. */
export const creadorTikTok = async (knex: any, dueno: string) => leerCreador(await apiTikTok(knex, "/post/publish/creator_info/query/", undefined, "POST", dueno))

export async function pantallaCreador(knex: any, dueno: string) {
  try {
    return { puede: true, auditada: tiktokAuditada(dueno), creador: await creadorTikTok(knex, dueno) }
  } catch (e) {
    if (!(e instanceof ErrorTikTok)) throw e
    return { puede: false, auditada: tiktokAuditada(dueno), codigo: e.codigo, message: e.message, message_en: e.en }
  }
}

// ---------------------------------------------------------------- reglas

export type Datos = {
  titulo: string
  privacidad: string
  comentarios: boolean
  duos: boolean
  pegar: boolean
  comercial: boolean
  tu_marca: boolean
  contenido_de_marca: boolean
  ia: boolean
  acepta: boolean
}

/** Sólo cuenta un `true` de verdad: lo que falte queda apagado, como en la pantalla. */
export const leerDatos = (b: any): Datos => ({
  titulo: String(b?.titulo ?? "").replace(/\r\n/g, "\n").trim(),
  privacidad: String(b?.privacidad || ""),
  comentarios: b?.comentarios === true,
  duos: b?.duos === true,
  pegar: b?.pegar === true,
  comercial: b?.comercial === true,
  tu_marca: b?.tu_marca === true,
  contenido_de_marca: b?.contenido_de_marca === true,
  ia: b?.ia === true,
  acepta: b?.acepta === true,
})

/** Revisa todas las reglas; null si se puede publicar. */
export function revisarDatos(d: Datos, c: Creador, duracion: number | null, auditada = tiktokAuditada()): ErrorTikTok | null {
  if (d.titulo.length > MAX_TITULO) return err("titulo_largo", `El texto pasa de ${MAX_TITULO} caracteres.`, `The caption is longer than ${MAX_TITULO} characters.`)
  if (!d.privacidad) return err("falta_privacidad", "Elige quién puede ver este video.", "Choose who can view this video.")
  if (!c.privacidades.includes(d.privacidad)) return new ErrorTikTok("privacy_level_option_mismatch", mensajeTikTok("privacy_level_option_mismatch"))
  if (!auditada && d.privacidad !== "SELF_ONLY")
    return err("sin_auditoria", "Mientras TikTok termina de aprobar esta app, sólo se puede publicar en «Sólo yo».", "Until TikTok finishes approving this app, it can only post as “Only me”.")
  if (d.comentarios && c.sin_comentarios) return err("comentarios_apagados", "Los comentarios están apagados en la cuenta de TikTok.", "Comments are turned off in the TikTok account.")
  if (d.duos && c.sin_duos) return err("duos_apagados", "Los dúos están apagados en la cuenta de TikTok.", "Duets are turned off in the TikTok account.")
  if (d.pegar && c.sin_pegar) return err("pegar_apagado", "«Pegar» está apagado en la cuenta de TikTok.", "Stitch is turned off in the TikTok account.")
  if (d.comercial && !d.tu_marca && !d.contenido_de_marca)
    return err("falta_comercial", "Indica si tu contenido te promociona a ti, a un tercero o a ambos.", "You need to indicate if your content promotes yourself, a third party, or both.")
  if (d.comercial && d.contenido_de_marca && d.privacidad === "SELF_ONLY")
    return err("marca_privada", "El contenido de marca no se puede publicar en privado.", "Branded content visibility cannot be set to private.")
  if (duracion == null) return err("sin_duracion", "No se pudo leer la duración del video. Súbelo otra vez.", "The video’s duration could not be read. Upload it again.")
  if (c.max_segundos && duracion > c.max_segundos)
    return err("video_largo", `El video dura ${Math.ceil(duracion)} s y esta cuenta puede publicar hasta ${c.max_segundos} s.`, `The video is ${Math.ceil(duracion)} s long and this account can post up to ${c.max_segundos} s.`)
  if (!d.acepta) return err("falta_aceptar", "Falta aceptar la declaración de TikTok.", "You must accept TikTok’s declaration.")
  return null
}

/** Cuerpo exacto de POST /post/publish/video/init/ */
export const cuerpoDirecto = (d: Datos, video: string) => ({
  post_info: {
    title: d.titulo,
    privacy_level: d.privacidad,
    disable_comment: !d.comentarios,
    disable_duet: !d.duos,
    disable_stitch: !d.pegar,
    brand_content_toggle: d.comercial && d.contenido_de_marca,
    brand_organic_toggle: d.comercial && d.tu_marca,
    is_aigc: d.ia,
  },
  source_info: { source: "PULL_FROM_URL", video_url: video },
})

// ---------------------------------------------------------------- tabla

let listo = false
export async function asegurarPublicaciones(knex: any) {
  await asegurarCuentas(knex)
  if (listo) return
  await knex.raw(
    `create table if not exists ?? (
      id text primary key,
      dueno text not null,
      subida_id text,
      video text,
      archivo text,
      nombre text,
      duracion double precision,
      con_logo boolean not null default false,
      estado text not null,
      modo text,
      datos jsonb,
      publish_id text,
      motivo jsonb,
      derechos_en timestamptz,
      acepta_en timestamptz,
      enviado_en timestamptz,
      revisado_en timestamptz,
      created_at timestamptz not null default now(),
      updated_at timestamptz not null default now()
    )`,
    [T_PUB]
  )
  await knex.raw(`create index if not exists hetna_tiktok_publicaciones_dueno on ?? (dueno, created_at desc)`, [T_PUB])
  listo = true
}

// Lo que ve el panel: nunca publish_id, dueño ni la ruta del archivo
const paraPanel = (p: any) => ({
  id: p.id,
  nombre: p.nombre,
  video: p.archivo ? p.video : null,
  duracion: p.duracion == null ? null : Number(p.duracion),
  con_logo: !!p.con_logo,
  estado: p.estado,
  modo: p.modo,
  titulo: p.datos?.titulo || "",
  privacidad: p.datos?.privacidad || null,
  motivo: p.motivo || null,
  fecha: p.enviado_en || p.created_at,
})

const noExiste = () => err("no_existe", "No encontramos ese video.", "We could not find that video.", 404)
async function propia(knex: any, dueno: string, id: string) {
  await asegurarPublicaciones(knex)
  const p = id ? await knex(T_PUB).where({ id: String(id), dueno }).first() : null
  if (!p) throw noExiste()
  return p
}
const cambiar = (knex: any, p: { id: string; dueno: string }, d: any) => knex(T_PUB).where({ id: p.id, dueno: p.dueno }).update({ ...d, updated_at: knex.fn.now() })
const nuevoId = () => `ttp_${crypto.randomBytes(12).toString("hex")}`

// ---------------------------------------------------------------- video

const enSubida = async <T>(f: () => T | Promise<T>): Promise<T> => {
  try {
    return await f()
  } catch (e) {
    // El inglés de la subida es general: el detalle va en español en message
    if (e instanceof ErrorSubida) throw Object.assign(err("subida", e.message, "The upload could not be completed. Check that the file is an MP4 or MOV video and try again.", e.codigo), { extra: e.extra })
    throw e
  }
}

/** Duración en segundos si es un video que se puede leer; null si no. */
export const duracionVideo = (archivo: string) =>
  new Promise<number | null>((ok) => {
    execFile(ffmpegBin().replace(/ffmpeg$/, "ffprobe"), ["-v", "error", "-select_streams", "v:0", "-show_entries", "stream=codec_type:format=duration", "-of", "json", archivo], { timeout: 60_000 }, (e, salida) => {
      try {
        const j = JSON.parse(String(salida))
        const s = Number(j.format?.duration)
        ok(!e && j.streams?.length && s > 0 ? s : null)
      } catch {
        ok(null)
      }
    })
  })

const borrarArchivo = (archivo: string | null) => {
  if (archivo && path.basename(archivo) === archivo) fs.rmSync(path.join(carpetaFinal(), archivo), { force: true })
}

/** Borra los videos con más de 7 días que subieron los TALLERES. Los de HETNA no se tocan: son los del Social Hub. */
async function limpiarVideos(knex: any) {
  const viejos = await knex(T_PUB)
    .where("dueno", "like", "taller%")
    .whereNotNull("archivo")
    .whereRaw(`created_at < now() - interval '${DIAS_VIDEO} days'`)
    .whereNotIn("estado", ["enviando", "procesando"])
    .limit(50)
  for (const p of viejos) {
    borrarArchivo(p.archivo)
    await knex(T_PUB).where({ id: p.id }).update({ archivo: null })
  }
}

export async function iniciarVideo(knex: any, dueno: string, b: { nombre?: string; bytes?: number; derechos?: boolean }) {
  await asegurarPublicaciones(knex)
  if (b.derechos !== true) throw err("faltan_derechos", "Confirma que el video es tuyo o que tienes permiso para publicarlo.", "Confirm that the video is yours or that you have permission to post it.")
  if (!/\.(mp4|mov)$/i.test(String(b.nombre || ""))) throw err("formato", "Sólo se aceptan videos MP4 o MOV.", "Only MP4 or MOV videos are accepted.")
  if (Number(b.bytes) > MAX_MB * 1024 * 1024) throw err("muy_pesado", `El video pesa más de ${MAX_MB} MB.`, `The video is larger than ${MAX_MB} MB.`, 413)
  const hoy = await knex(T_PUB).where({ dueno }).whereRaw(`created_at > now() - interval '24 hours'`).count("* as n").first()
  if (Number(hoy?.n) >= MAX_SUBIDAS_DIA) throw err("muchas_subidas", `Ya subiste ${MAX_SUBIDAS_DIA} videos hoy. Intenta mañana.`, `You have already uploaded ${MAX_SUBIDAS_DIA} videos today. Try again tomorrow.`, 429)
  await limpiarVideos(knex).catch(() => {})
  const s = await enSubida(() => iniciarSubida({ nombre: String(b.nombre), bytes: Number(b.bytes) }))
  const id = nuevoId()
  await knex(T_PUB).insert({ id, dueno, subida_id: s.id, nombre: String(b.nombre).slice(0, 120), estado: "subiendo", derechos_en: knex.fn.now() })
  return { id, bytes: s.bytes, recibidos: 0, parte_bytes: PARTE_BYTES }
}

const enCurso = async (knex: any, dueno: string, id: string) => {
  const p = await propia(knex, dueno, id)
  if (p.estado !== "subiendo" || !p.subida_id) throw noExiste()
  return p
}

export async function parteVideo(knex: any, dueno: string, id: string, desde: number, cuerpo: Readable) {
  const p = await enCurso(knex, dueno, id)
  const r = await enSubida(() => agregarParte(p.subida_id, desde, cuerpo))
  return { recibidos: r.recibidos, bytes: r.bytes }
}

export async function terminarVideo(knex: any, dueno: string, id: string) {
  const p = await enCurso(knex, dueno, id)
  const r = await enSubida(() => terminarSubida(p.subida_id))
  const duracion = await duracionVideo(path.join(carpetaFinal(), r.archivo))
  if (duracion == null) {
    borrarArchivo(r.archivo)
    await knex(T_PUB).where({ id: p.id, dueno }).del()
    throw err("video_danado", "No pudimos leer ese video. Expórtalo como MP4 (H.264) y súbelo otra vez.", "We could not read that video. Export it as MP4 (H.264) and upload it again.")
  }
  await cambiar(knex, p, { estado: "lista", subida_id: null, video: r.url, archivo: r.archivo, duracion })
  return paraPanel(await propia(knex, dueno, id))
}

export async function cancelarVideo(knex: any, dueno: string, id: string) {
  const p = await enCurso(knex, dueno, id)
  cancelarSubida(p.subida_id)
  await knex(T_PUB).where({ id: p.id, dueno }).del()
  return { ok: true }
}

/** Nombre del archivo si la liga es de un video guardado en este sitio (/static); null si no. */
export function archivoDelSitio(url: string): string | null {
  const base = `${(process.env.FILE_BACKEND_URL || "http://localhost:9000/static").replace(/\/$/, "")}/`
  const u = String(url || "").split(/[?#]/)[0]
  if (!u.startsWith(base)) return null
  try {
    const n = decodeURIComponent(u.slice(base.length))
    return n && path.basename(n) === n && !n.startsWith(".") && /\.(mp4|mov)$/i.test(n) ? n : null
  } catch {
    return null
  }
}

/** Videos sin el logo de HETNA encima: los que grabó el dueño y la versión para TikTok de los cortos. */
export const SIN_LOGO = /-(videolargo|corto-tiktok)-/

/** HETNA (cuenta buena o Sandbox): prepara un video que ya está en el Social Hub. Los que hace el sistema llevan el logo. */
export async function prepararDelHub(knex: any, url: string, titulo = "", dueno: string = HETNA) {
  await asegurarPublicaciones(knex)
  const archivo = archivoDelSitio(url)
  const ruta = archivo && path.join(carpetaFinal(), archivo)
  if (!archivo || !ruta || !fs.existsSync(ruta)) throw err("no_existe", "Sólo se pueden publicar videos MP4 o MOV guardados en HETNA. Súbelo aquí mismo.", "Only MP4 or MOV videos stored in HETNA can be posted. Upload it here.", 404)
  const duracion = await duracionVideo(ruta)
  if (duracion == null) throw err("video_danado", "No pudimos leer ese video.", "We could not read that video.")
  const id = nuevoId()
  await knex(T_PUB).insert({ id, dueno, nombre: String(titulo || archivo).slice(0, 120), video: String(url).split(/[?#]/)[0], archivo, duracion, con_logo: !SIN_LOGO.test(archivo), estado: "lista" })
  const antes = await knex(T_PUB).where({ dueno, archivo }).whereNotNull("enviado_en").whereNot({ estado: "error" }).orderBy("enviado_en", "desc").first()
  return { ...paraPanel(await propia(knex, dueno, id)), enviado_antes: antes?.enviado_en || null }
}

/** Videos recientes del Social Hub que se pueden elegir. */
export async function videosDelHub(knex: any, tabla: string) {
  const filas = await knex(tabla).whereRaw(`medios::text ~* '[.](mp4|mov)'`).orderBy("created_at", "desc").limit(40).select("titulo", "medios", "created_at")
  const vistos = new Set<string>()
  const lista: { url: string; titulo: string; fecha: string }[] = []
  for (const f of filas)
    for (const m of Array.isArray(f.medios) ? f.medios : []) {
      if (!m?.url || vistos.has(m.url)) continue
      vistos.add(m.url)
      const a = archivoDelSitio(m.url)
      if (a && fs.existsSync(path.join(carpetaFinal(), a))) lista.push({ url: m.url, titulo: f.titulo, fecha: f.created_at })
    }
  return lista.slice(0, 30)
}

// ---------------------------------------------------------------- enviar

/** Aparta el video para un solo envío. null si otro clic ya lo apartó o ya se envió. */
async function apartar(knex: any, p: any, d: any) {
  const r = await knex(T_PUB)
    .where({ id: p.id, dueno: p.dueno })
    .whereIn("estado", ["lista", "error"])
    .update({ ...d, estado: "enviando", motivo: null, publish_id: null, enviado_en: knex.fn.now(), updated_at: knex.fn.now() })
    .returning("*")
  return r?.[0] || null
}

const DUDOSO: Mensaje = {
  es: "No supimos si TikTok recibió el video. Antes de enviarlo otra vez, revisa en la app de TikTok si ya está.",
  en: "We could not confirm whether TikTok received the video. Before sending it again, check in the TikTok app whether it is already there.",
}
const falla = (codigo: string, m: Mensaje, dudoso: boolean) => ({ estado: dudoso ? "dudoso" : "error", motivo: JSON.stringify({ codigo, ...(dudoso ? DUDOSO : m) }) })

const revisarEnviable = (p: any) => {
  if (p.estado === "subiendo") throw err("subiendo", "El video todavía se está subiendo.", "The video is still uploading.", 409)
  if (!["lista", "error"].includes(p.estado)) return false
  if (!p.archivo) throw err("video_borrado", "Ese video ya se borró del servidor. Súbelo otra vez.", "That video has been deleted from the server. Upload it again.", 410)
  return true
}

/** Publica directo. `ya: true` si ese video ya se había enviado (no se manda otra vez). */
export async function publicarDirecto(knex: any, dueno: string, id: string, cuerpo: any) {
  const p = await propia(knex, dueno, id)
  const ya = async () => ({ ya: true, publicacion: paraPanel(await propia(knex, dueno, id)) })
  if (!revisarEnviable(p)) return ya()
  if (!/^https:\/\//.test(String(p.video))) throw err("sin_https", "TikTok sólo puede descargar videos por https (revisa FILE_BACKEND_URL en el servidor).", "TikTok can only download videos over https.", 503)
  const cuenta = await estadoTikTok(knex, dueno)
  if (cuenta.alcances && !String(cuenta.alcances).split(",").includes("video.publish")) throw new ErrorTikTok("scope_not_authorized", mensajeTikTok("scope_not_authorized"))
  const d = leerDatos(cuerpo)
  // Se pregunta otra vez a TikTok: la pantalla pudo quedarse abierta horas
  const mal = revisarDatos(d, await creadorTikTok(knex, dueno), p.duracion == null ? null : Number(p.duracion), tiktokAuditada(dueno))
  if (mal) throw mal
  if (!(await apartar(knex, p, { modo: "directo", datos: JSON.stringify(d), acepta_en: knex.fn.now() }))) return ya()
  let r: any
  try {
    r = await apiTikTok(knex, "/post/publish/video/init/", cuerpoDirecto(d, p.video), "POST", dueno)
  } catch (e) {
    const t = e instanceof ErrorTikTok ? e : null
    await cambiar(knex, p, falla(t?.codigo || "sin_respuesta", t ? { es: t.message, en: t.en } : DUDOSO, t ? t.dudoso : true))
  }
  // Sin publish_id no hay cómo saber qué pasó
  if (r) await cambiar(knex, p, r.publish_id ? { estado: "procesando", publish_id: String(r.publish_id) } : falla("sin_id", DUDOSO, true))
  return { ya: false, publicacion: paraPanel(await propia(knex, dueno, id)) }
}

/** Manda el video como borrador a la bandeja de TikTok. Contesta de inmediato; la subida sigue sola. */
export async function mandarBorrador(knex: any, dueno: string, id: string, alEmpezar?: (p: Promise<void>) => void) {
  const p = await propia(knex, dueno, id)
  const ya = async () => ({ ya: true, publicacion: paraPanel(await propia(knex, dueno, id)) })
  if (!revisarEnviable(p)) return ya()
  if (!(await estadoTikTok(knex, dueno)).conectado) throw new ErrorTikTok("sin_conexion", mensajeTikTok("sin_conexion"))
  if (!(await apartar(knex, p, { modo: "borrador", datos: null, acepta_en: knex.fn.now() }))) return ya()
  const tarea = (async () => {
    const r: any = await borradorTikTok(knex, p.video, dueno)
    if (r.ok) await cambiar(knex, p, r.id ? { estado: "procesando", publish_id: String(r.id) } : { estado: "bandeja" })
    else await cambiar(knex, p, falla(r.codigo || "borrador", { es: r.error, en: r.en || "The draft could not be sent to TikTok. Try again." }, !!r.dudoso))
  })().catch(() => {}) // si ni el estado se pudo guardar, se queda "enviando" y luego pasa a "dudoso"
  alEmpezar?.(tarea)
  return { ya: false, publicacion: paraPanel(await propia(knex, dueno, id)) }
}

/**
 * Social Hub: manda un video como borrador, espera la subida y deja apuntado el envío
 * para preguntarle después a TikTok si llegó (lib/social-tiktok.ts).
 */
export async function borradorDelHub(knex: any, url: string, titulo = "", dueno: string = HETNA) {
  await asegurarPublicaciones(knex)
  const archivo = archivoDelSitio(url)
  const p = { id: nuevoId(), dueno }
  await knex(T_PUB).insert({ ...p, nombre: String(titulo || archivo || "Video").slice(0, 120), video: String(url).split(/[?#]/)[0], archivo, con_logo: !SIN_LOGO.test(archivo || ""), estado: "enviando", modo: "borrador", enviado_en: knex.fn.now() })
  const r: any = await borradorTikTok(knex, url, dueno)
  if (!r.ok) {
    await cambiar(knex, p, falla(r.codigo || "borrador", { es: r.error, en: r.en || "The draft could not be sent to TikTok. Try again." }, !!r.dudoso))
    return { ok: false, error: r.dudoso ? DUDOSO.es : r.error, envio: p.id }
  }
  await cambiar(knex, p, r.id ? { estado: "procesando", publish_id: String(r.id) } : { estado: "bandeja" })
  return { ok: true, id: r.id, borrador: true, envio: p.id, entrega: "procesando" }
}

/** TikTok deja tener 5 borradores sin publicar en 24 horas. */
export const MAX_BORRADORES = 5
/** Borradores de las últimas 24 h que, hasta donde sabemos, siguen sin publicarse. */
export async function borradoresPendientes(knex: any, dueno: string = HETNA) {
  await asegurarPublicaciones(knex)
  const filas = await knex(T_PUB).where({ dueno, modo: "borrador" }).whereIn("estado", ["procesando", "bandeja"]).whereRaw(`enviado_en > now() - interval '24 hours'`).select("id")
  return filas.length
}

// ---------------------------------------------------------------- estado

/** Qué guardar con lo que contesta Get Post Status; null = sigue igual. */
export function leerEstado(d: any): { estado: string; motivo?: string } | null {
  const s = String(d?.status || "")
  if (s === "PUBLISH_COMPLETE") return { estado: "publicada" }
  if (s === "SEND_TO_USER_INBOX") return { estado: "bandeja" }
  if (s === "FAILED") {
    const codigo = String(d.fail_reason || "internal")
    return { estado: "error", motivo: JSON.stringify({ codigo, ...mensajeTikTok(codigo) }) }
  }
  return null
}

/** Lista del dueño. Pregunta a TikTok por las que siguen en proceso (a lo más una vez cada 5 s por video). */
export async function publicaciones(knex: any, dueno: string) {
  await asegurarPublicaciones(knex)
  await knex(T_PUB)
    .where({ dueno, estado: "enviando" })
    .whereRaw(`enviado_en < now() - interval '${MIN_ENVIANDO} minutes'`)
    .update({ ...falla("sin_respuesta", DUDOSO, true), updated_at: knex.fn.now() })
  const pend = await knex(T_PUB)
    .where({ dueno, estado: "procesando" })
    .whereNotNull("publish_id")
    .whereRaw(`(revisado_en is null or revisado_en < now() - interval '5 seconds')`)
    .orderBy("enviado_en", "desc")
    .limit(5)
  // Un borrador en la bandeja pasa a «publicada» cuando la persona lo publica desde la app de TikTok
  const bandeja = await knex(T_PUB)
    .where({ dueno, estado: "bandeja" })
    .whereNotNull("publish_id")
    .whereRaw(`enviado_en > now() - interval '7 days' and (revisado_en is null or revisado_en < now() - interval '2 minutes')`)
    .orderBy("enviado_en", "desc")
    .limit(5)
  for (const p of [...pend, ...bandeja]) {
    await knex(T_PUB).where({ id: p.id }).update({ revisado_en: knex.fn.now() })
    try {
      const n = leerEstado(await apiTikTok(knex, "/post/publish/status/fetch/", { publish_id: p.publish_id }, "POST", dueno))
      // De la bandeja sólo se sale publicando: otro aviso no cambia lo que ya llegó
      if (n && (p.estado === "procesando" || n.estado === "publicada")) await knex(T_PUB).where({ id: p.id, estado: p.estado }).update({ ...n, updated_at: knex.fn.now() })
    } catch {} // sin respuesta: se queda en proceso y se vuelve a preguntar
  }
  const filas = await knex(T_PUB).where({ dueno }).whereNotIn("estado", ["subiendo"]).orderBy("created_at", "desc").limit(30)
  return filas.map(paraPanel)
}

/** Estado guardado de unos envíos, por id (sin preguntarle a TikTok). */
export async function estadosDe(knex: any, dueno: string, ids: string[]) {
  await asegurarPublicaciones(knex)
  return ids.length ? (await knex(T_PUB).where({ dueno }).whereIn("id", ids)).map(paraPanel) : []
}

export async function estadoPanel(knex: any, dueno: string) {
  const c = await estadoTikTok(knex, dueno)
  return { disponible: c.configurado, conectado: c.conectado, usuario: c.usuario, sandbox: esSandbox(dueno), auditada: tiktokAuditada(dueno), max_mb: MAX_MB, publicaciones: await publicaciones(knex, dueno) }
}

// ---------------------------------------------------------------- rutas (taller y HETNA contestan igual)

/** Acciones de la pantalla que comparten /vendor/hetna-tiktok y /admin/hetna-social/tiktok/directo. */
export async function accionTikTok(knex: any, dueno: string, b: any) {
  const id = String(b?.id || "")
  switch (b?.accion) {
    case "creador":
      return pantallaCreador(knex, dueno)
    case "subir":
      return iniciarVideo(knex, dueno, b)
    case "subida_lista":
      return terminarVideo(knex, dueno, id)
    case "subida_cancelar":
      return cancelarVideo(knex, dueno, id)
    case "publicar":
      return publicarDirecto(knex, dueno, id, b)
    case "borrador":
      return mandarBorrador(knex, dueno, id)
  }
  throw err("accion", "Acción no válida.", "Invalid action.")
}

/** Error para el navegador: los de TikTok y de la subida se explican; lo demás no se cuenta. */
export function respuestaError(e: unknown) {
  if (e instanceof ErrorTikTok) return { estado: e.estado, cuerpo: { ...((e as any).extra || {}), codigo: e.codigo, message: e.message, message_en: e.en } }
  return { estado: 500, cuerpo: { codigo: "interno", message: "No se pudo completar. Intenta de nuevo en un momento.", message_en: "Something went wrong. Please try again in a moment." } }
}

/** PUT de una parte (application/octet-stream, hasta 8 MB): pasa directo al disco. */
export async function recibirParte(knex: any, dueno: string, req: any) {
  if (!/^application\/octet-stream/i.test(String(req.headers["content-type"] || ""))) throw err("tipo", "Se esperaba la parte como application/octet-stream.", "Expected application/octet-stream.", 415)
  if (Number(req.headers["content-length"] || 0) > PARTE_BYTES) throw err("parte", "La parte es demasiado grande.", "The chunk is too large.", 413)
  return parteVideo(knex, dueno, String(req.query?.id || ""), Number(req.query?.desde), req)
}
