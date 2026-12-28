// @ts-nocheck
// Marketing HETNA — TikTok (Content Posting API de TikTok for Developers).
//
// Cómo funciona:
//   1. El dueño aprieta "Conectar TikTok" en el panel y entra con la cuenta de
//      HETNA; TikTok regresa a hetnacnc.com/r/tiktok-callback y aquí se cambia
//      el código por los tokens (se guardan en la configuración del Social Hub;
//      nunca salen del servidor). El de acceso dura 24 h y se renueva solo con
//      el de renovación (dura 1 año).
//   2. Mientras TikTok no apruebe la auditoría de la app, los videos se mandan
//      como BORRADOR a la bandeja de la app de TikTok (subida "inbox"): al dueño
//      le llega la notificación, pone sonido y publica con un toque. El texto
//      para pegar le llega por Telegram.
//   3. La publicación directa (video.publish) vive en lib/tiktok-directo.ts: sólo
//      con una persona que revisa y acepta cada video en la pantalla de TikTok.
//
// Cada cuenta tiene un dueño: HETNA (configuración del Social Hub, llave
// "tiktok", como siempre) o un taller ("taller:<seller_id>", tabla propia).
// Todas las funciones usan la de HETNA si no se dice otra cosa.
//
// Llaves en el .env del backend: TIKTOK_CLIENT_KEY y TIKTOK_CLIENT_SECRET.
import { randomBytes } from "crypto"

import { cifradoListo, cifrarCampos, descifrar } from "./cifrado-llaves"
import { STORE_URL } from "./licitacion"
import { ErrorTikTok, errorDe, mensajeTikTok } from "./tiktok-errores"
import { T_CONFIG_S, asegurarSocial } from "./social-hub"

const API = "https://open.tiktokapis.com/v2"
const AUTORIZAR = "https://www.tiktok.com/v2/auth/authorize/"
export const ALCANCES = "user.info.basic,video.upload,video.publish"
export const redirectTikTok = () => process.env.TIKTOK_REDIRECT_URI || `${STORE_URL}/r/tiktok-callback`

export const HETNA = "hetna"
/**
 * Cuenta de prueba de HETNA con las llaves de Sandbox (para grabar el video de la
 * auditoría sin tocar la conexión buena).
 */
export const SANDBOX = "hetna-sandbox"
export const T_CUENTAS = "hetna_tiktok_cuentas"
const TALLER = "taller:"
const TALLER_SANDBOX = "taller-sandbox:"
/**
 * Dueño de la cuenta de un taller. El prefijo impide que un id cualquiera caiga en
 * la de HETNA y separa la conexión de prueba (Sandbox) de la buena.
 */
export const duenoTaller = (sellerId: string, sandbox = false) => {
  if (!sellerId) throw new Error("Falta el taller.")
  return `${sandbox ? TALLER_SANDBOX : TALLER}${sellerId}`
}
/**
 * El dueño que le toca a un taller: los de prueba (metadata.prueba, que sólo pone
 * HETNA; lib/taller-prueba.ts) usan siempre las llaves de Sandbox y todos los
 * demás, siempre las de producción. No se usa el correo: el taller lo puede cambiar.
 */
export async function duenoDeTaller(knex: any, sellerId: string) {
  const s = sellerId ? await knex("seller").where({ id: sellerId }).first("metadata") : null
  return duenoTaller(sellerId, s?.metadata?.prueba === true)
}
export const esSandbox = (dueno: string) => dueno === SANDBOX || String(dueno).startsWith(TALLER_SANDBOX)

// El dueño dice con qué app de TikTok se dieron sus tokens: conectar, renovar y
// quitar el permiso usan siempre las llaves de esa misma app.
const llaves = (dueno = HETNA) =>
  esSandbox(dueno)
    ? { llave: process.env.TIKTOK_SANDBOX_CLIENT_KEY || "", secreto: process.env.TIKTOK_SANDBOX_CLIENT_SECRET || "" }
    : { llave: process.env.TIKTOK_CLIENT_KEY || "", secreto: process.env.TIKTOK_CLIENT_SECRET || "" }
export const tiktokConfigurado = (dueno = HETNA) => {
  const k = llaves(dueno)
  return !!(k.llave && k.secreto)
}

let listo = false
export async function asegurarCuentas(knex: any) {
  await asegurarSocial(knex)
  if (listo) return
  await knex.raw(`create table if not exists ?? (dueno text primary key, valor jsonb not null default '{}'::jsonb, created_at timestamptz not null default now())`, [T_CUENTAS])
  listo = true
}

// Dónde vive la cuenta de cada dueño (las dos tablas guardan un jsonb "valor")
const sitio = (dueno: string) => (dueno === HETNA ? { tabla: T_CONFIG_S, col: "clave", id: "tiktok" } : { tabla: T_CUENTAS, col: "dueno", id: dueno })

async function leer(knex: any, dueno = HETNA) {
  await asegurarCuentas(knex)
  const s = sitio(dueno)
  return (await knex(s.tabla).where({ [s.col]: s.id }).first())?.valor || {}
}
// Los tokens se guardan cifrados (lib/cifrado-llaves.ts) y se descifran sólo
// donde se usan. Se mezcla sobre lo guardado (no se reescribe todo) para que
// dos cambios a la vez, como conectar y renovar, no se pisen.
const CAMPOS_SECRETOS = ["access", "refresh"]
async function mezclar(knex: any, dueno: string, cambios: any) {
  const s = sitio(dueno)
  await knex.raw(`insert into ?? (??, valor) values (?, ?::jsonb) on conflict (??) do update set valor = coalesce(??, '{}'::jsonb) || excluded.valor`, [
    s.tabla, s.col, s.id, JSON.stringify(cifrarCampos(cambios, CAMPOS_SECRETOS)), s.col, `${s.tabla}.valor`,
  ])
}

const ESTADO_MIN = 15
const PREFIJO_STATE = (dueno: string) => (dueno === HETNA ? "" : dueno === SANDBOX ? "s" : "t")
/**
 * Liga para entrar con una cuenta de TikTok. El "state" es de un solo uso, dura
 * 15 minutos y queda guardado con su dueño. El de los talleres empieza con "t":
 * así la página de regreso los manda a SU panel, donde la conexión se termina
 * con la sesión del taller (nadie puede colgarle su cuenta a otro).
 *
 * `celular`: para aceptar en otro aparato, sin sesión del panel ("m"). Quien tenga
 * esa liga podría lograr que otra persona conecte SU TikTok a este taller; la
 * página de regreso dice a qué taller se vincula y pide confirmar, pero eso no
 * basta contra un engaño, así que sólo existe para los talleres de Sandbox.
 */
export async function ligaConectar(knex: any, dueno = HETNA, celular = false) {
  if (celular && !dueno.startsWith(TALLER_SANDBOX)) throw new ErrorTikTok("sin_celular", { es: "Conecta TikTok desde este mismo equipo.", en: "Connect TikTok from this same device." }, 403)
  if (!tiktokConfigurado(dueno)) throw new Error("Faltan TIKTOK_CLIENT_KEY y TIKTOK_CLIENT_SECRET en el .env del backend.")
  // Fuera de la cuenta de HETNA de siempre, los tokens nunca se guardan sin cifrar
  if (dueno !== HETNA && !cifradoListo()) throw new ErrorTikTok("falta_cifrado", { es: "La conexión con TikTok todavía no está activa en HETNA.", en: "The TikTok connection is not active in HETNA yet." }, 503)
  const state = `${celular ? "m" : PREFIJO_STATE(dueno)}${randomBytes(16).toString("hex")}`
  await asegurarCuentas(knex)
  await mezclar(knex, dueno, { state, state_hasta: Date.now() + ESTADO_MIN * 60_000 })
  const q = new URLSearchParams({ client_key: llaves(dueno).llave, scope: ALCANCES, response_type: "code", redirect_uri: redirectTikTok(), state })
  // Siempre se ve la pantalla de permisos, aunque ya tenga sesión en TikTok
  if (dueno !== HETNA) q.set("disable_auto_auth", "1")
  return `${AUTORIZAR}?${q}`
}

/** Taller que empezó una conexión desde el celular, sin gastar el "state". null si ya venció o no es de Sandbox. */
export async function tallerDeState(knex: any, state: string): Promise<{ dueno: string; nombre: string } | null> {
  if (!/^m[a-f0-9]{32}$/.test(state)) return null
  await asegurarCuentas(knex)
  const r = await knex.raw(`select dueno from ?? where valor->>'state' = ? and (valor->>'state_hasta')::bigint > ? limit 1`, [T_CUENTAS, state, Date.now()])
  const dueno = String(r?.rows?.[0]?.dueno || "")
  const sellerId = dueno.startsWith(TALLER_SANDBOX) ? dueno.slice(TALLER_SANDBOX.length) : ""
  const s = sellerId ? await knex("seller").where({ id: sellerId }).first("name", "metadata") : null
  return s?.name && s.metadata?.prueba === true ? { dueno, nombre: String(s.name) } : null
}

/** Gasta el "state": sólo si es de ese dueño y sigue vigente. Dos regresos iguales no pasan los dos. */
async function gastarState(knex: any, dueno: string, state: string) {
  await asegurarCuentas(knex)
  const s = sitio(dueno)
  const r = await knex.raw(`update ?? set valor = valor - 'state' - 'state_hasta' where ?? = ? and valor->>'state' = ? and (valor->>'state_hasta')::bigint > ? returning 1 as ok`, [s.tabla, s.col, s.id, state, Date.now()])
  return !!r?.rows?.length
}

async function pedirToken(dueno: string, campos: Record<string, string>) {
  const r = await fetch(`${API}/oauth/token/`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded", "Cache-Control": "no-cache" },
    body: new URLSearchParams({ client_key: llaves(dueno).llave, client_secret: llaves(dueno).secreto, ...campos }),
    signal: AbortSignal.timeout(30_000),
  })
  const d = await r.json().catch(() => ({}))
  if (!r.ok || d.error || !d.access_token) throw errorDe(String(d.error || r.status), String(d.error_description || d.error || r.status))
  return d
}

const camposToken = (d: any) => ({
  access: d.access_token,
  access_hasta: Date.now() + (Number(d.expires_in) || 86_400) * 1000 - 5 * 60_000,
  ...(d.refresh_token ? { refresh: d.refresh_token } : {}),
  ...(d.refresh_expires_in ? { refresh_hasta: Date.now() + Number(d.refresh_expires_in) * 1000 } : {}),
  ...(d.open_id ? { open_id: d.open_id } : {}),
  ...(d.scope ? { alcances: d.scope } : {}),
})

/** Regreso de TikTok (/r/tiktok-callback): cambia el código por los tokens. */
export async function conectarConCodigo(knex: any, code: string, state: string, dueno = HETNA) {
  if (!state || !(await gastarState(knex, dueno, state)))
    throw new ErrorTikTok("liga_vencida", { es: "La liga para conectar ya venció. Vuelve a apretar 'Conectar TikTok'.", en: "The link to connect has expired. Press “Connect TikTok” again." })
  const d = await pedirToken(dueno, { code, grant_type: "authorization_code", redirect_uri: redirectTikTok() })
  // Puede ser otra cuenta: no se deja el nombre de la anterior
  await mezclar(knex, dueno, { usuario: null, ...camposToken(d) })
  const info = await infoTikTok(knex, dueno).catch(() => null)
  if (info?.ok) await mezclar(knex, dueno, { usuario: info.usuario })
  return { ok: true, usuario: info?.usuario || null }
}

const vigente = (v: any) => !!v.access && Date.now() < Number(v.access_hasta || 0)
const renovando = new Map<string, Promise<string>>()

/** Token de acceso vigente (se renueva solo). */
export async function tokenTikTok(knex: any, dueno = HETNA) {
  const v = await leer(knex, dueno)
  if (!v.access) return ""
  if (vigente(v)) return descifrar(v.access)
  if (!v.refresh || !tiktokConfigurado(dueno)) return ""
  // Una sola renovación por cuenta a la vez: TikTok puede cambiar el token de
  // renovación y la segunda lo invalidaría. Entre procesos lo cuida el "for update".
  let p = renovando.get(dueno)
  if (!p) {
    p = renovar(knex, dueno).finally(() => renovando.delete(dueno))
    renovando.set(dueno, p)
  }
  return p
}

async function renovar(knex: any, dueno: string): Promise<string> {
  const s = sitio(dueno)
  return knex.transaction(async (trx: any) => {
    const v = (await trx(s.tabla).where({ [s.col]: s.id }).forUpdate().first())?.valor || {}
    if (vigente(v)) return descifrar(v.access) // otro proceso ya la renovó
    if (!v.access || !v.refresh) return ""
    const d = await pedirToken(dueno, { grant_type: "refresh_token", refresh_token: descifrar(v.refresh) })
    await mezclar(trx, dueno, camposToken(d))
    return d.access_token
  })
}

export async function tiktokConectado(knex: any, dueno = HETNA) {
  if (!tiktokConfigurado(dueno)) return false
  const v = await leer(knex, dueno)
  return !!(v.access || v.refresh)
}

export async function desconectarTikTok(knex: any, dueno = HETNA) {
  // En las cuentas de talleres y de Sandbox también se quita el permiso de la app en TikTok (si TikTok no contesta, igual se borra aquí)
  if (dueno !== HETNA) {
    try {
      const t = await tokenTikTok(knex, dueno)
      if (t)
        await fetch(`${API}/oauth/revoke/`, {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded", "Cache-Control": "no-cache" },
          body: new URLSearchParams({ client_key: llaves(dueno).llave, client_secret: llaves(dueno).secreto, token: t }),
          signal: AbortSignal.timeout(15_000),
        })
    } catch {}
  }
  await asegurarCuentas(knex)
  await mezclar(knex, dueno, { usuario: null, access: null, access_hasta: null, refresh: null, refresh_hasta: null, open_id: null, alcances: null, state: null, state_hasta: null, desconectado: new Date().toISOString() })
}

/** Llamada a TikTok con el token del dueño. Lanza ErrorTikTok (el error puede venir con HTTP 200). */
export async function apiTikTok(knex: any, ruta: string, cuerpo?: any, metodo = "POST", dueno = HETNA) {
  const t = await tokenTikTok(knex, dueno)
  if (!t) {
    if (dueno === HETNA) throw new ErrorTikTok("sin_conexion", { es: "TikTok no está conectado. Aprieta 'Conectar TikTok' en Configuración.", en: mensajeTikTok("sin_conexion").en })
    throw errorDe("sin_conexion")
  }
  let r: any
  try {
    r = await fetch(`${API}${ruta}`, {
      method: metodo,
      headers: { Authorization: `Bearer ${t}`, "Content-Type": "application/json; charset=UTF-8" },
      body: cuerpo ? JSON.stringify(cuerpo) : undefined,
      signal: AbortSignal.timeout(60_000),
    })
  } catch {
    throw new ErrorTikTok("sin_respuesta", { es: "TikTok no respondió. Intenta en unos minutos.", en: "TikTok did not respond. Try again in a few minutes." }, 502, true)
  }
  const d = await r.json().catch(() => null)
  const codigo = String(d?.error?.code || "")
  if (!r.ok || (codigo && codigo !== "ok")) throw errorDe(codigo || String(r.status), d?.error?.message || String(r.status), r.status >= 500 || codigo === "internal_error")
  // Un 200 que no se puede leer tampoco dice si lo recibió
  if (!d) throw errorDe("internal_error", "", true)
  return d.data || {}
}

export async function infoTikTok(knex: any, dueno = HETNA) {
  try {
    const d = await apiTikTok(knex, "/user/info/?fields=open_id,display_name,avatar_url", undefined, "GET", dueno)
    return { ok: true, usuario: d.user?.display_name || null, id: d.user?.open_id || null }
  } catch (e) {
    return { ok: false, error: (e as Error).message }
  }
}

export async function estadoTikTok(knex: any, dueno = HETNA) {
  const v = await leer(knex, dueno)
  return {
    configurado: tiktokConfigurado(dueno),
    conectado: !!(v.access || v.refresh),
    usuario: v.usuario || null,
    alcances: v.alcances || null,
    modo: v.modo || "borrador",
    redirect: redirectTikTok(),
  }
}

/**
 * Partes de la subida según las reglas de TikTok: hasta 64 MB va en una sola
 * parte; más grande, en partes de 10 MB (la última se lleva el sobrante).
 */
export function partes(tam: number) {
  const MB = 1024 * 1024
  if (tam <= 64 * MB) return { chunk: tam, total: 1 }
  const chunk = 10 * MB
  return { chunk, total: Math.floor(tam / chunk) }
}

/** Manda el video como borrador a la bandeja de la app de TikTok (no necesita auditoría aprobada). */
export async function borradorTikTok(knex: any, video: string, dueno = HETNA) {
  let subiendo = false
  try {
    const r = await fetch(video, { signal: AbortSignal.timeout(120_000) })
    if (!r.ok) throw new Error(`No se pudo bajar el video (${r.status})`)
    const buf = Buffer.from(await r.arrayBuffer())
    const { chunk, total } = partes(buf.length)
    const ini = await apiTikTok(knex, "/post/publish/inbox/video/init/", { source_info: { source: "FILE_UPLOAD", video_size: buf.length, chunk_size: chunk, total_chunk_count: total } }, "POST", dueno)
    if (!ini.upload_url) throw new Error("TikTok no dio dónde subir el video")
    for (let i = 0; i < total; i++) {
      const desde = i * chunk
      const hasta = i === total - 1 ? buf.length - 1 : desde + chunk - 1
      const parte = buf.subarray(desde, hasta + 1)
      subiendo = i === total - 1
      const s = await fetch(ini.upload_url, {
        method: "PUT",
        headers: { "Content-Type": "video/mp4", "Content-Length": String(parte.length), "Content-Range": `bytes ${desde}-${hasta}/${buf.length}` },
        body: parte,
        signal: AbortSignal.timeout(180_000),
      })
      if (!s.ok && s.status !== 201 && s.status !== 206) {
        subiendo = s.status >= 500 && i === total - 1
        throw new Error(`TikTok no aceptó el video (${s.status})`)
      }
    }
    return { ok: true, id: ini.publish_id || null, borrador: true, aviso: "Llegó como borrador a la app de TikTok: ábrela, pon sonido y publícalo." }
  } catch (e) {
    // dudoso: se cortó en la última parte y no se sabe si TikTok la alcanzó a recibir
    return { ok: false, error: (e as Error).message, codigo: (e as any).codigo || null, en: (e as any).en || null, dudoso: subiendo }
  }
}
