// Grupo y canal de WhatsApp de HETNA.
//
// WhatsApp no tiene una vía oficial para publicar en grupos o canales desde un
// sistema, y hacerlo por la conexión de HETNA pondría en riesgo el número con el que se
// atiende a los clientes. Por eso NADA se manda solo a WhatsApp: una vez al día se
// arma lo que conviene compartir y le llega al dueño por Telegram, listo para mandar.
//
//   Grupo (talleres):  solicitudes abiertas, un video 3 días a la semana, una oferta por semana.
//   Canal (difusión):  los mismos videos y ofertas. Sólo cuando ya hay liga del canal.
//
// Sólo sale lo que ya es público: solicitudes ya anunciadas en redes y publicaciones que
// ya salieron. Cada una se manda una vez por destino, con su liga medida.
import { STORE_URL } from "./licitacion"
import { T_CONFIG_S, T_POST, asegurarSocial, horaEn, ligaPara, urlCorta } from "./social-hub"
import { anunciosAbiertos } from "./anuncios-solicitudes"

const CLAVE = "whatsapp_comunidad"
const ZONA = "America/Mexico_City"
/** Grupo «HetNa CNC®» (liga de invitación que comparte HETNA). */
const GRUPO_INICIAL = "https://chat.whatsapp.com/BmunGUilU67AadfcqGC1Lv"
export const HORA = 10
export const MAX_SOLICITUDES = 2
const DIAS_VIDEO = [2, 4, 6] // martes, jueves y sábado
const DIA_OFERTA = 5 // viernes

export type Destino = "grupo" | "canal"
export type Comunidad = { activo: boolean; grupo: string; canal: string; ultimo: string | null; enviados: Record<string, string> }
export type Mensaje = { clave: string; destino: Destino; tipo: "solicitud" | "video" | "oferta"; post_id: string; texto: string; url: string }

/** Deja la liga limpia; "" si viene vacía, null si no es una liga de grupo o canal. */
export function limpiarLiga(destino: Destino, x: unknown): string | null {
  const t = String(x ?? "").trim()
  if (!t) return ""
  const m = destino === "grupo" ? /^https:\/\/chat\.whatsapp\.com\/([A-Za-z0-9]{15,40})\/?(?:\?.*)?$/.exec(t) : /^https:\/\/(?:www\.)?whatsapp\.com\/channel\/([A-Za-z0-9_-]{15,40})\/?(?:\?.*)?$/.exec(t)
  if (!m) return null
  return destino === "grupo" ? `https://chat.whatsapp.com/${m[1]}` : `https://whatsapp.com/channel/${m[1]}`
}

export async function leerComunidad(knex: any): Promise<Comunidad> {
  await asegurarSocial(knex)
  const v = (await knex(T_CONFIG_S).where({ clave: CLAVE }).first())?.valor || {}
  return {
    activo: v.activo !== false,
    grupo: v.grupo == null ? GRUPO_INICIAL : limpiarLiga("grupo", v.grupo) || "",
    canal: limpiarLiga("canal", v.canal) || "",
    ultimo: v.ultimo || null,
    enviados: v.enviados || {},
  }
}

/** Cambia sólo lo que se pide (jsonb ||): guardar las ligas no borra lo ya enviado. */
async function mezclar(knex: any, cambios: Partial<Comunidad>) {
  await asegurarSocial(knex)
  await knex.raw(`insert into ?? as c (clave, valor) values (?, ?::jsonb) on conflict (clave) do update set valor = c.valor || excluded.valor`, [T_CONFIG_S, CLAVE, JSON.stringify(cambios)])
}

export async function guardarComunidad(knex: any, b: any) {
  const c: Partial<Comunidad> = {}
  if (typeof b?.activo === "boolean") c.activo = b.activo
  for (const d of ["grupo", "canal"] as const) {
    if (b?.[d] === undefined) continue
    const liga = limpiarLiga(d, b[d])
    if (liga === null) throw Object.assign(new Error(d === "grupo" ? "Esa no es la liga de un grupo. Debe empezar con https://chat.whatsapp.com/" : "Esa no es la liga de un canal. Debe empezar con https://whatsapp.com/channel/"), { status: 400 })
    c[d] = liga
  }
  await mezclar(knex, c)
  return leerComunidad(knex)
}

/** Qué toca hoy (0 = domingo … 6 = sábado). */
export const tocaHoy = (dia: number) => ({ video: DIAS_VIDEO.includes(dia), oferta: dia === DIA_OFERTA })

/** Quita la marca de la liga, los hashtags y las ligas sueltas, y recorta sin partir palabras. */
export function limpiarTexto(t: string, max = 450) {
  const s = String(t || "")
    .split("\n")
    .filter((l) => !/\{\{liga\}\}/.test(l) || l.replace(/\{\{liga\}\}/, "").replace(/[^\p{L}]/gu, "").length > 25)
    .join("\n")
    .replace(/\{\{liga\}\}|https?:\/\/\S+/g, "")
    .replace(/(^|\s)#[\p{L}\p{N}_]+/gu, "$1")
    .replace(/[ \t]+$/gm, "")
    .replace(/:\s*$/gm, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
  return s.length <= max ? s : s.slice(0, max - 1).replace(/\s+\S*$/, "") + "…"
}

/** Abre WhatsApp con el texto escrito; ahí se elige el grupo. */
export const ligaCompartir = (texto: string) => `https://wa.me/?text=${encodeURIComponent(texto).replace(/[_*~()!']/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`)}`

const json = (v: any) => (typeof v === "string" ? JSON.parse(v) : v)

async function publicadas(knex: any, tipo: "video" | "oferta") {
  const q = knex(T_POST)
    .whereIn("estado", ["publicada", "parcial"])
    .whereRaw(`publicada_en > now() - interval '7 days' and coalesce(mercado, 'mx') = 'mx' and (vence is null or vence > now()) and en_revision is not true`)
    .orderBy("publicada_en", "desc")
    .limit(20)
    .select("id", "texto_base", "url_destino", "resultado")
  if (tipo === "video") q.whereRaw(`medios::text ~* '[.](mp4|mov|webm)'`).whereRaw(`(fuente in ('estudio', 'fabrica') or origen = 'taller_video')`)
  else q.whereRaw(`(fuente = 'promo' or origen = 'producto')`)
  return (await q) as any[]
}

/** Arma lo que falta mandar. `todo`: sin esperar al día que toca (botón del panel). */
export async function mensajesDeHoy(knex: any, c: Comunidad, o: { dia: number; todo?: boolean }): Promise<Mensaje[]> {
  const destinos = (["grupo", "canal"] as const).filter((d) => c[d])
  const falta = (d: Destino, id: string) => !c.enviados[`${d}:${id}`]
  const out: Mensaje[] = []
  if (c.grupo) {
    const abiertas = (await anunciosAbiertos(knex, 30)).filter((a) => a.tipo !== "metricas" && a.liga && (!a.cierra || +new Date(a.cierra) > Date.now()) && falta("grupo", a.id))
    // Primero la que cierra antes
    abiertas.sort((a, b) => (a.cierra ? +new Date(a.cierra) : Infinity) - (b.cierra ? +new Date(b.cierra) : Infinity))
    for (const a of abiertas.slice(0, MAX_SOLICITUDES)) {
      const url = urlCorta(await ligaPara(knex, a.id, "whatsapp", a.liga!, "Grupo de WhatsApp"))
      out.push({ clave: `grupo:${a.id}`, destino: "grupo", tipo: "solicitud", post_id: a.id, url, texto: a.texto.split(a.liga!).join(url) })
    }
  }
  const toca = tocaHoy(o.dia)
  for (const tipo of ["video", "oferta"] as const) {
    if (!o.todo && !toca[tipo]) continue
    const posts = await publicadas(knex, tipo)
    for (const d of destinos) {
      const p = posts.find((x) => falta(d, x.id) && limpiarTexto(x.texto_base))
      if (!p) continue
      // Los videos llevan a YouTube si ya están ahí: se ven al momento
      const yt = json(p.resultado)?.youtube
      const destino = (tipo === "video" && yt?.ok && yt.url) || p.url_destino || STORE_URL
      const url = urlCorta(await ligaPara(knex, p.id, "whatsapp", destino, d === "grupo" ? "Grupo de WhatsApp" : "Canal de WhatsApp"))
      out.push({ clave: `${d}:${p.id}`, destino: d, tipo, post_id: p.id, url, texto: `${limpiarTexto(p.texto_base)}\n\n👉 ${url}` })
    }
  }
  return out
}

const NOMBRE = { solicitud: "solicitud de cotización", video: "video", oferta: "oferta" }
/** Lo que explica el mensaje; el texto va aparte y solo, para copiarlo de un toque. */
export const encabezado = (m: Mensaje, c: Pick<Comunidad, "canal">) =>
  m.destino === "grupo"
    ? `💬 Para tu GRUPO de WhatsApp (${NOMBRE[m.tipo]}).\nToca esta liga y elige el grupo, o copia el mensaje de abajo:\n\n${ligaCompartir(m.texto)}`
    : `📣 Para tu CANAL de WhatsApp (${NOMBRE[m.tipo]}).\nCopia el mensaje de abajo y pégalo en tu canal:\n\n${c.canal}`

type Mandar = (texto: string) => Promise<{ ok: boolean; error?: string }>

export async function mandarMensajes(knex: any, mandar: Mandar, o: { dia: number; todo?: boolean }) {
  const c = await leerComunidad(knex)
  let enviados = 0
  for (const m of await mensajesDeHoy(knex, c, o)) {
    const r = await mandar(encabezado(m, c))
    const r2 = r.ok ? await mandar(m.texto) : r
    if (!r2.ok) return { enviados, error: r2.error || "Telegram no recibió el mensaje." }
    // Se apunta uno por uno: si algo falla a la mitad, lo que ya llegó no se repite
    const viejo = Date.now() - 60 * 864e5
    c.enviados = { ...Object.fromEntries(Object.entries(c.enviados).filter(([, f]) => +new Date(f) > viejo)), [m.clave]: new Date().toISOString() }
    await mezclar(knex, { enviados: c.enviados })
    enviados++
  }
  return { enviados }
}

/** Job de cada hora: a las 10:30 de la mañana, una vez al día. */
export async function avisoComunidad(knex: any, mandar: Mandar, logger?: any, ahora = new Date()) {
  if (horaEn(ahora) !== HORA) return
  const c = await leerComunidad(knex)
  const hoy = ahora.toLocaleDateString("en-CA", { timeZone: ZONA })
  if (!c.activo || (!c.grupo && !c.canal) || c.ultimo === hoy) return
  await mezclar(knex, { ultimo: hoy })
  const r = await mandarMensajes(knex, mandar, { dia: new Date(`${hoy}T12:00:00Z`).getUTCDay() })
  if (r.error) logger?.warn?.(`[comunidad] ${r.error}`)
  return r
}
