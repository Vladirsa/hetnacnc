// @ts-nocheck
// Social Hub — «Comenta GUÍA y te la mando».
// El dueño define palabras clave (regla = palabra + destino en hetnacnc.com +
// mensaje). Cuando alguien comenta esa palabra en una publicación nuestra de
// Instagram o Facebook, se le manda la liga medida por mensaje privado (una
// respuesta privada al comentario, por n8n) y se avisa en público. Si el
// privado no sale (falta permiso, pasó el plazo de Meta), la liga va en una
// respuesta pública y se guarda el motivo.
// Sin reglas activas no se manda nada. Nada sale por WhatsApp. No se guarda
// nada de la persona aparte de lo que ya guarda el lector de comentarios.
import { STORE_URL, nuevoId } from "./licitacion"
import { T_CONFIG_S, T_LIGA, asegurarSocial, enviarAN8n, ligaPara, urlCorta } from "./social-hub"

const T_COM = "hetna_social_comentario" // la crea y amplía lib/social-comentarios.ts
const CLAVE = "palabras_clave"

export type Regla = { id: string; palabra: string; destino: string; mensaje: string; activa: boolean }
export type ConfigPalabras = {
  reglas: Regla[]
  tope_corrida: number // respuestas por lectura (cada 15 min)
  tope_dia: number // respuestas en 24 horas
  cta_estudio: boolean | null // null = prendido sólo si hay una regla activa
  cta_texto: string
}

export const MENSAJE_INICIAL = "¡Hola! Aquí tienes lo que pediste: {liga}"
export const AVISO_PUBLICO = "Te la mandé por mensaje 📩"
export const CTA_INICIAL = "Comenta {palabra} y te la mando"
export const DIAS_VENTANA = 7 // Meta sólo deja la respuesta privada dentro de los 7 días del comentario
export const LARGO_MAX = 120 // un comentario más largo es una pregunta: sigue el camino de siempre (IA)
export const CAMPANA_COMENTARIO = "comentario"
// Redes donde el lector de comentarios existe y puede responder (TikTok y YouTube no se leen)
export const REDES_PALABRA = ["instagram", "facebook"]
const INICIAL: ConfigPalabras = { reglas: [], tope_corrida: 10, tope_dia: 100, cta_estudio: null, cta_texto: CTA_INICIAL }

// ---------------------------------------------------------------------
// Puro: palabra, destino, liga y decisiones
// ---------------------------------------------------------------------

/** Minúsculas y sin acentos (la ñ se conserva). */
export const normalizar = (t: unknown) =>
  String(t ?? "").normalize("NFD").replace(/[\u0300-\u0302\u0304-\u036f]/g, "").normalize("NFC").toLowerCase()

const palabras = (t: unknown) => normalizar(t).split(/[^a-z0-9ñ]+/).filter(Boolean)

/** Una sola palabra de 2 a 20 letras o números. Devuelve la forma que se compara, o null. */
export function palabraValida(p: unknown): string | null {
  const n = normalizar(p).trim()
  return /^[a-z0-9ñ]{2,20}$/.test(n) ? n : null
}

/** ¿El comentario trae la palabra completa? («guía!», «GUIA» sí; «guiar» no). */
export function coincide(texto: unknown, palabra: unknown) {
  const p = palabraValida(palabra)
  return !!p && palabras(texto).includes(p)
}

/** Primera regla activa que aplica al comentario. */
export function reglaPara(texto: unknown, reglas: Regla[]): Regla | null {
  if (String(texto ?? "").length > LARGO_MAX) return null
  return (reglas || []).find((r) => r.activa && r.destino && coincide(texto, r.palabra)) || null
}

/** Sólo páginas https de nuestro dominio. Devuelve la URL limpia o null. */
export function destinoValido(url: unknown, base = STORE_URL): string | null {
  try {
    const u = new URL(String(url ?? "").trim())
    const sinWww = (h: string) => h.toLowerCase().replace(/^www\./, "")
    if (u.protocol !== "https:" || u.username || u.password || u.port) return null
    if (sinWww(u.hostname) !== sinWww(new URL(base).hostname)) return null
    u.hash = ""
    return u.toString().slice(0, 500)
  } catch {
    return null
  }
}

const soloId = (v: unknown, max = 80) => String(v ?? "").toLowerCase().replace(/[^\w.\-]/g, "").slice(0, max)

/** Destino con los UTM del comentario: sólo viajan la red y el id del video o la publicación. */
export function destinoMedido(destino: string, red: string, contenido: string) {
  const u = new URL(destino)
  u.searchParams.set("utm_source", soloId(red, 40))
  u.searchParams.set("utm_medium", "social")
  u.searchParams.set("utm_campaign", CAMPANA_COMENTARIO)
  if (soloId(contenido)) u.searchParams.set("utm_content", soloId(contenido))
  return u.toString()
}

/** Mensaje final: pone la liga donde diga {liga}; si la plantilla no la trae, va al final. */
export function textoMensaje(plantilla: unknown, liga: string) {
  const p = String(plantilla ?? "").trim() || MENSAJE_INICIAL
  const t = /\{\{?liga\}?\}/.test(p) ? p.replace(/\{\{?liga\}?\}/g, liga) : `${p} ${liga}`
  return t.slice(0, 1000)
}

export type Accion = "vencido" | "repetido" | "aprobar" | "espera" | "enviar"
/**
 * Qué hacer con un comentario que trae la palabra:
 *  vencido  = el comentario tiene más de 7 días
 *  repetido = a esa persona ya se le mandó por esa publicación y esa regla
 *  aprobar  = «Respuestas automáticas» está apagado: va a Telegram
 *  espera   = se llegó al tope de la lectura o del día: sale en la siguiente
 */
export function decidir(
  c: { fecha?: string | Date | null; ahora?: Date },
  e: { auto: boolean; yaAutor: boolean; enCorrida: number; hoy: number; aprobado?: boolean },
  topes: { tope_corrida: number; tope_dia: number },
): Accion {
  const f = c.fecha ? new Date(c.fecha).getTime() : NaN
  if (Number.isFinite(f) && (c.ahora || new Date()).getTime() - f > DIAS_VENTANA * 86_400_000) return "vencido"
  if (e.yaAutor) return "repetido"
  if (e.aprobado) return "enviar" // lo aprobó el dueño a mano: no cuenta para los topes
  if (!e.auto) return "aprobar"
  if (e.enCorrida >= topes.tope_corrida || e.hoy >= topes.tope_dia) return "espera"
  return "enviar"
}

/** Por qué no salió el mensaje privado, en palabras del panel. */
export function motivoPrivado(error: unknown) {
  const e = String(error || "sin detalle")
  if (/red desconocida|inválid/i.test(e)) return "El flujo de n8n todavía no tiene el paso de mensaje privado."
  if (/window|outside|already|2018278|551|expired/i.test(e)) return "Meta ya no deja mandarle mensaje privado (pasó el plazo, ya se le respondió o no acepta mensajes)."
  if (/\(#(10|200|230)\)|permission|permiso|not authorized|OAuth/i.test(e)) return "Falta el permiso de mensajes en la app de Meta (pages_messaging o instagram_manage_messages)."
  return e.slice(0, 200)
}

/** Tras intentar el privado: privado + aviso público, o la liga en público con el motivo. */
export function trasPrivado(r: { ok?: boolean; error?: unknown }): { via: "privado" | "publico"; motivo: string | null } {
  return r?.ok ? { via: "privado", motivo: null } : { via: "publico", motivo: motivoPrivado(r?.error) }
}

/** Frase «Comenta GUIA y te la mando» para el pie del video; null si no toca. */
export function ctaComentario(cfg: ConfigPalabras): string | null {
  const r = (cfg.reglas || []).find((x) => x.activa)
  if (!r || cfg.cta_estudio === false) return null
  const t = String(cfg.cta_texto || CTA_INICIAL)
  return (/\{palabra\}/.test(t) ? t : CTA_INICIAL).replace(/\{palabra\}/g, r.palabra).slice(0, 120)
}

/** Limpia lo que llega del panel. Lanza un error con status 400 si algo no se puede guardar. */
export function limpiarPalabras(c: any, actual: ConfigPalabras = INICIAL, base = STORE_URL): ConfigPalabras {
  const mal = (m: string) => Object.assign(new Error(m), { status: 400 })
  const num = (v: any, min: number, max: number, d: number) => (Number.isFinite(Number(v)) ? Math.max(min, Math.min(max, Math.round(Number(v)))) : d)
  const vistas = new Set<string>()
  const reglas = (Array.isArray(c?.reglas) ? c.reglas : actual.reglas).slice(0, 20).map((r: any) => {
    const norma = palabraValida(r?.palabra)
    if (!norma) throw mal(`«${String(r?.palabra || "").slice(0, 30)}» no sirve como palabra clave: debe ser una sola palabra de 2 a 20 letras o números.`)
    if (vistas.has(norma)) throw mal(`La palabra «${norma.toUpperCase()}» está repetida.`)
    vistas.add(norma)
    const destino = String(r?.destino || "").trim() ? destinoValido(r.destino, base) : ""
    if (destino === null) throw mal(`El destino de «${norma.toUpperCase()}» debe ser una página https de ${new URL(base).hostname}.`)
    if (r?.activa && !destino) throw mal(`Para activar «${norma.toUpperCase()}» primero elige a dónde lleva la liga.`)
    return {
      id: /^pal_[a-z0-9]{6,30}$/.test(String(r?.id || "")) ? String(r.id) : nuevoId("pal"),
      palabra: String(r.palabra).trim().toUpperCase().slice(0, 20),
      destino,
      mensaje: String(r?.mensaje || "").trim().slice(0, 600) || MENSAJE_INICIAL,
      activa: !!r?.activa,
    }
  })
  return {
    reglas,
    tope_corrida: num(c?.tope_corrida, 1, 50, actual.tope_corrida),
    tope_dia: num(c?.tope_dia, 1, 1000, actual.tope_dia),
    cta_estudio: c?.cta_estudio === undefined ? actual.cta_estudio : c.cta_estudio === null ? null : !!c.cta_estudio,
    cta_texto: c?.cta_texto != null ? String(c.cta_texto).trim().slice(0, 120) || CTA_INICIAL : actual.cta_texto,
  }
}

// ---------------------------------------------------------------------
// Base de datos y envío
// ---------------------------------------------------------------------

export async function leerPalabras(knex: any): Promise<ConfigPalabras> {
  await asegurarSocial(knex)
  const v = (await knex(T_CONFIG_S).where({ clave: CLAVE }).first())?.valor || {}
  return { ...INICIAL, ...v, reglas: Array.isArray(v.reglas) ? v.reglas : [] }
}

export async function guardarPalabras(knex: any, c: any) {
  const nueva = limpiarPalabras(c, await leerPalabras(knex))
  await knex.raw(`insert into ?? (clave, valor) values (?, ?::jsonb) on conflict (clave) do update set valor = excluded.valor`, [T_CONFIG_S, CLAVE, JSON.stringify(nueva)])
  return nueva
}

/** Frase para el pie de los videos del Estudio (Instagram y Facebook); null si no hay regla activa o está apagada. */
export const ctaDeHoy = async (knex: any) => ctaComentario(await leerPalabras(knex))

/** Manda la liga: privado + aviso público; si el privado falla, la liga en público. */
export async function responderPalabra(knex: any, c: { id: string; externo: string; red: string; post_id: string | null }, regla: Regla) {
  // Si la publicación es un video del Estudio, utm_content = id del video (medición por video)
  const video = c.post_id ? (await knex("hetna_estudio").where({ post_id: c.post_id }).first("id").catch(() => null))?.id : null
  const liga = urlCorta(await ligaPara(knex, c.post_id, c.red, destinoMedido(regla.destino, c.red, video || c.post_id || ""), `palabra:${regla.id}`))
  const msg = textoMensaje(regla.mensaje, liga)
  const publica = c.red === "instagram" ? "instagram_responder" : "comentar"
  const priv: any = await enviarAN8n({ red: "mensaje_privado", plataforma: c.red, objeto: c.externo, texto: msg })
  const d = trasPrivado(priv)
  const pub: any = await enviarAN8n({ red: publica, objeto: c.externo, texto: d.via === "privado" ? AVISO_PUBLICO : msg })
  if (d.via === "publico" && !pub.ok) {
    const error = String(pub.error || "").slice(0, 300)
    await knex(T_COM).where({ id: c.id }).update({ estado: "error", respuesta: msg, error, regla_via: "fallo", regla_publica: false, regla_motivo: `${d.motivo} Tampoco salió la respuesta pública: ${error}`.slice(0, 500) })
    return { ok: false, via: "fallo", error }
  }
  await knex(T_COM).where({ id: c.id }).update({ estado: "respondido", respuesta: msg, respondido_en: knex.fn.now(), error: null, regla_via: d.via, regla_publica: !!pub.ok, regla_motivo: d.motivo })
  return { ok: true, via: d.via }
}

/** Respuestas con palabra clave en las últimas 24 horas (para el tope del día). */
export async function enviadasHoy(knex: any) {
  const r = await knex(T_COM).whereIn("regla_via", ["privado", "publico"]).where("respondido_en", ">=", knex.raw("now() - interval '1 day'")).count({ n: "*" }).first()
  return Number(r?.n || 0)
}

/**
 * Atiende un comentario que trae la palabra de una regla. `ctx` lleva la cuenta
 * de la lectura y del día. Devuelve la acción tomada.
 */
export async function atenderPalabra(
  knex: any,
  c: { id: string; externo: string; red: string; post_id: string | null; autor?: string | null; fecha?: any },
  regla: Regla,
  ctx: { auto: boolean; enCorrida: number; hoy: number; topes: { tope_corrida: number; tope_dia: number }; aprobado?: boolean },
): Promise<Accion | "fallo"> {
  const yaAutor = c.autor && c.post_id
    ? !!(await knex(T_COM).where({ post_id: c.post_id, autor: c.autor, regla: regla.id }).whereIn("regla_via", ["privado", "publico"]).whereNot({ id: c.id }).first("id"))
    : false
  const accion = decidir({ fecha: c.fecha }, { auto: ctx.auto, yaAutor, enCorrida: ctx.enCorrida, hoy: ctx.hoy, aprobado: ctx.aprobado }, ctx.topes)
  const base = { regla: regla.id, categoria: "palabra_clave" }
  if (accion === "vencido" || accion === "repetido") await knex(T_COM).where({ id: c.id }).update({ ...base, estado: "ignorado", regla_via: accion })
  else if (accion === "aprobar") await knex(T_COM).where({ id: c.id }).update({ ...base, estado: "propuesta", respuesta: regla.mensaje, regla_via: "pendiente" })
  else if (accion === "espera") await knex(T_COM).where({ id: c.id }).update({ ...base, regla_via: "espera" })
  else {
    await knex(T_COM).where({ id: c.id }).update(base)
    const r = await responderPalabra(knex, c, regla)
    if (!r.ok) return "fallo"
    ctx.enCorrida++
    ctx.hoy++
  }
  return accion
}

/** Los que quedaron en espera por el tope salen en la siguiente lectura (si siguen dentro del plazo). */
export async function atenderEnEspera(knex: any, cfg: ConfigPalabras, ctx: Parameters<typeof atenderPalabra>[3]) {
  const filas = await knex(T_COM).where({ regla_via: "espera" }).orderBy("created_at", "asc").limit(cfg.tope_corrida).select("id", "externo", "red", "post_id", "autor", "fecha", "regla")
  for (const f of filas) {
    const regla = cfg.reglas.find((r) => r.id === f.regla && r.activa && r.destino)
    if (!regla) await knex(T_COM).where({ id: f.id }).update({ estado: "ignorado", regla_via: "inactiva" })
    else await atenderPalabra(knex, f, regla, ctx)
  }
}

/** Conteos por regla para el panel. null = sin datos. */
export async function estadisticasPalabras(knex: any, reglas: Regla[]) {
  const filas = await knex(T_COM).whereNotNull("regla").groupBy("regla").select(
    "regla",
    knex.raw("count(*) as detectados"),
    knex.raw("count(*) filter (where regla_via = 'privado') as enviados"),
    knex.raw("count(*) filter (where regla_publica) as publicas"),
    knex.raw("count(*) filter (where regla_motivo is not null) as fallos"),
    knex.raw("count(*) filter (where regla_via in ('pendiente', 'espera')) as pendientes"),
  ).catch(() => null)
  const motivos = await knex.raw(`select distinct on (regla) regla, regla_motivo from ?? where regla_motivo is not null order by regla, created_at desc`, [T_COM]).then((r: any) => r.rows || []).catch(() => [])
  const clics = await knex(T_LIGA).where("grupo", "like", "palabra:%").groupBy("grupo").select("grupo").sum({ n: "clics" }).catch(() => null)
  return Object.fromEntries(reglas.map((r) => {
    const f = filas ? filas.find((x: any) => x.regla === r.id) : null
    const n = (k: string) => (filas ? Number(f?.[k] || 0) : null)
    return [r.id, {
      detectados: n("detectados"), enviados: n("enviados"), publicas: n("publicas"), fallos: n("fallos"), pendientes: n("pendientes"),
      ultimo_motivo: motivos.find((m: any) => m.regla === r.id)?.regla_motivo || null,
      clics: clics ? Number(clics.find((x: any) => x.grupo === `palabra:${r.id}`)?.n || 0) : null,
    }]
  }))
}

/** Páginas propias que el panel ofrece como destino (el dueño puede escribir otra de hetnacnc.com). */
export const DESTINOS_SUGERIDOS = [
  { url: `${STORE_URL}/mx/calculadora-cnc`, nombre: "Calculadora CNC gratis" },
  { url: `${STORE_URL}/mx/modelos-3d-gratis`, nombre: "Modelos 3D gratis" },
  { url: `${STORE_URL}/mx/disenos`, nombre: "Diseños CNC" },
  { url: `${STORE_URL}/mx/cotizar`, nombre: "Cotizar una pieza" },
  { url: `${STORE_URL}/mx/talleres/unete`, nombre: "Registro de talleres" },
  { url: `${STORE_URL}/mx/talleres/ranking`, nombre: "Ranking de talleres" },
  { url: `${STORE_URL}/mx`, nombre: "Tienda (inicio)" },
]
