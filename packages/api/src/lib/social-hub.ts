// @ts-nocheck
// Licitaciones 3.0 — Fase 5A: HETNA Social Hub.
// (docs/licitaciones-especificacion-maestra.md, sección 3)
//
// Central de publicaciones en redes desde el Admin:
//   - Borradores automáticos: licitación (sólo con autorización del cliente y
//     resumen sin datos sensibles), taller aprobado, producto nuevo y tema del
//     foro. Cada tipo puede salir solo o esperar visto bueno (configuración).
//   - Publicaciones manuales con fotos.
//   - La IA (si hay llave) adapta el texto a cada red; si no, plantillas.
//   - Calendario: se programan y un job publica a su hora, dentro del horario
//     configurado (por omisión 9:00 a 20:00, hora del centro de México).
//   - Publica n8n (flujo "Social Hub - Publicar"): ahí viven las conexiones a
//     Facebook, Instagram, Telegram, LinkedIn y Discord. Las redes que no se
//     pueden automatizar (grupos de Facebook, WhatsApp, Reddit) quedan como
//     "copiar y pegar" con su liga medida.
//   - Medición: cada publicación y red lleva su liga corta hetnacnc.com/r/xxxx.
//     Se cuentan clics y lo que esa persona hace después (registro de cliente
//     o taller, solicitud y venta) durante 30 días.
import { randomBytes } from "crypto"
import Anthropic from "@anthropic-ai/sdk"

import { STORE_URL, esc, nuevoId } from "./licitacion"
import { publicarThreads, threadsListo } from "./threads"
import { tiktokConectado } from "./tiktok"
import { pinterestConectado, publicarPinterest } from "./pinterest"
import { sendEmail } from "./resend"
import { modeloIA } from "./ia-modelo"
import { limpiarTextoRed, sinLigasCrudas, tieneBasura } from "./limpiar-texto"
import type { RitmoSemanal } from "./social-ritmo"

export const T_POST = "hetna_social_post"
export const T_LIGA = "hetna_social_liga"
export const T_EVENTO_S = "hetna_social_evento"
export const T_CONFIG_S = "hetna_social_config"

export type Red = "facebook" | "instagram" | "instagram_historia" | "threads" | "google_business" | "telegram" | "linkedin" | "discord" | "grupos_facebook" | "whatsapp" | "reddit" | "pinterest" | "tiktok" | "youtube"
export const REDES: Record<Red, { nombre: string; auto: boolean; max: number; imagen?: "requerida" | "opcional"; estilo: string }> = {
  facebook: { nombre: "Facebook (página)", auto: true, max: 1500, imagen: "opcional", estilo: "cercano, 2-4 líneas, 1-2 emojis, pregunta o llamada a la acción" },
  instagram: { nombre: "Instagram", auto: true, max: 2000, imagen: "requerida", estilo: "visual, emojis, 3-5 hashtags específicos al final en el idioma del mercado (#CNC #CorteLaser y el país). La liga no es clicable: di 'liga en la bio'" },
  // Historia: sólo la imagen o el video (vertical de preferencia); el texto no se publica
  instagram_historia: { nombre: "Instagram (historia)", auto: true, max: 2200, imagen: "requerida", estilo: "la historia no lleva texto publicado: sólo la imagen o el video" },
  // Threads: se activa solo cuando hay THREADS_TOKEN en el servidor (lib/threads)
  threads: { nombre: "Threads", auto: false, max: 500, imagen: "opcional", estilo: "conversacional, como si platicaras con colegas; una idea o pregunta que invite a responder; máximo 1 etiqueta de tema; la liga sí se puede tocar" },
  // Ficha de Google (Maps): a mano hasta que Google apruebe el acceso a su API
  google_business: { nombre: "Google (ficha de Maps)", auto: false, max: 1500, imagen: "requerida", estilo: "novedad u oferta del negocio, clara y local (menciona la ciudad o el servicio que la gente busca en Google); sin hashtags ni emojis de más; termina con la acción (cotizar, ver más)" },
  telegram: { nombre: "Telegram (canal)", auto: true, max: 900, imagen: "opcional", estilo: "directo, informativo, con la liga" },
  linkedin: { nombre: "LinkedIn (empresa)", auto: true, max: 2500, imagen: "opcional", estilo: "profesional B2B, enfocado en compradores industriales y empresas; sin muchos emojis" },
  discord: { nombre: "Discord", auto: true, max: 1500, imagen: "opcional", estilo: "comunidad técnica, breve" },
  grupos_facebook: { nombre: "Grupos de Facebook", auto: false, max: 1500, estilo: "como miembro de la comunidad, útil y no vendedor; invita a opinar" },
  whatsapp: { nombre: "WhatsApp (compartir)", auto: false, max: 700, estilo: "muy breve, para reenviar a contactos o estados" },
  reddit: { nombre: "Reddit", auto: false, max: 1500, estilo: "técnico y honesto, sin tono de anuncio; aporta valor primero" },
  pinterest: { nombre: "Pinterest", auto: false, max: 450, imagen: "requerida", estilo: "descriptivo con palabras clave" },
  // Video: por ahora se suben a mano (servicio aprobado en la etapa 5B)
  tiktok: { nombre: "TikTok", auto: false, max: 2200, imagen: "requerida", estilo: "muy corto y directo; palabras clave del tema dichas en el texto (TikTok funciona como buscador); 3 a 5 hashtags; la liga va en el perfil" },
  youtube: { nombre: "YouTube (Shorts)", auto: false, max: 3000, imagen: "requerida", estilo: "título con la palabra clave al inicio; descripción con la liga en la primera línea; 2 o 3 hashtags" },
}
export const ORIGENES = ["manual", "licitacion", "taller", "producto", "foro", "taller_video"] as const
export type Origen = (typeof ORIGENES)[number]

export type ConfigSocial = {
  redes: Red[] // redes activas para los automáticos
  automatico: Record<Exclude<Origen, "manual" | "taller_video">, boolean>
  horario: { desde: number; hasta: number } // horas, hora del centro de México
  retraso_min: number
  // Piloto automático: los borradores generados (plan, promociones, Fábrica) con
  // material y buen puntaje se programan solos
  piloto: { activo: boolean; minimo: number; redes: Red[] }
  aviso_hora: number // hora (centro de México) del mensaje diario de aprobación por Telegram
  primer_comentario: boolean // en Facebook, la liga medida también va en el primer comentario
  imagen_pro: boolean // imágenes "pro": foto realista con IA de una persona en taller + diseño de anuncio (fal.ai)
  imagen_nueva: boolean // imágenes con el estilo nuevo (fondos de tema, como los videos); si Chrome falla, la de siempre
  borrar_medios_dias: number // días para borrar del servidor las imágenes y videos generados (0 = nunca)
  max_dia: number // publicaciones de feed al día por mercado (las historias no cuentan)
  separacion_h: number // horas mínimas entre publicaciones
  ritmo_semanal: RitmoSemanal // videos de taller y tope de anuncios por semana en Instagram y Facebook (lib/social-ritmo)
  mercados_redes: string[] // mercados que salen en las cuentas de HETNA (por omisión sólo México)
  // 28 nov 2026 (con permiso del dueño): cuentas propias por mercado. Lo que no es de México
  // sólo sale en las redes de su mercado que estén aquí (p. ej. { us: ["facebook", "instagram"] }),
  // nunca en las cuentas mexicanas; si su mercado no tiene cuentas, se queda en borrador.
  // El flujo de n8n recibe "mercado" y publica con las credenciales de ese mercado.
  cuentas_mercado: Record<string, Red[]>
  solo_imagenes: boolean // 1 dic 2026: el dueño pidió no hacer videos automáticos (cuestan y salían malos); sólo imágenes. Los videos los hace él a mano
  video_animado: boolean // videos del plan con HyperFrames (estilo «¿Máquina parada?»); apagado hasta que el dueño lo apruebe
  youtube_auto: boolean // YouTube conectado en n8n: los videos verticales salen solos como Shorts
  cortos_dia: number // cortos del Estudio al día (1 a 5), en su propio turno
  auto_respuestas: boolean // la IA contesta sola las preguntas frecuentes y los elogios en comentarios
}
const CONFIG_INICIAL: ConfigSocial = {
  redes: ["facebook", "telegram"],
  // promociones: todo el contenido generado con imagen y video: promociones diarias de productos, blog y
  // herramientas (lib/fabrica/promociones), Oportunidades, Estudio diario y Fechas especiales
  automatico: { licitacion: true, taller: true, producto: true, foro: true, promociones: false },
  horario: { desde: 9, hasta: 20 },
  retraso_min: 10,
  piloto: { activo: false, minimo: 75, redes: [] },
  aviso_hora: 8,
  primer_comentario: true,
  imagen_pro: true,
  imagen_nueva: true,
  borrar_medios_dias: 30,
  max_dia: 3,
  separacion_h: 3,
  ritmo_semanal: { activo: true, videos: 4, anuncios: 1 },
  mercados_redes: ["mx"],
  cuentas_mercado: {},
  solo_imagenes: true,
  video_animado: false,
  youtube_auto: false,
  cortos_dia: 1,
  auto_respuestas: false,
}

let listo = false
export async function asegurarSocial(knex: any) {
  if (listo) return
  const crear = async (t: string, fn: (tb: any) => void) => {
    if (!(await knex.schema.hasTable(t))) await knex.schema.createTable(t, fn)
  }
  await crear(T_POST, (t) => {
    t.text("id").primary()
    t.text("origen").notNullable()
    t.text("origen_id")
    t.text("titulo").notNullable()
    t.text("texto_base").notNullable()
    t.jsonb("textos").notNullable() // { red: texto }
    t.jsonb("redes").notNullable() // [red]
    t.jsonb("medios") // [{ url, tipo: "imagen" | "video" }]
    t.text("url_destino")
    t.text("estado").notNullable() // borrador | programada | publicando | publicada | parcial | error | descartada
    t.timestamp("programada_para", { useTz: true })
    t.timestamp("publicada_en", { useTz: true })
    t.jsonb("resultado") // { red: { ok, url, error, en } }
    t.boolean("adaptada_ia")
    t.timestamps(true, true)
    t.unique(["origen", "origen_id"])
  })
  await knex.raw(`alter table ?? add column if not exists mercado text`, [T_POST]).catch(() => {})
  await knex.raw(`alter table ?? add column if not exists notas text`, [T_POST]).catch(() => {})
  // Estadísticas de cada red (alcance, me gusta, comentarios, compartidos, guardados, vistas)
  await knex.raw(`alter table ?? add column if not exists estadisticas jsonb`, [T_POST]).catch(() => {})
  // De dónde salió el borrador (plan | promo | fabrica) y si lo programó el piloto automático
  await knex.raw(`alter table ?? add column if not exists fuente text`, [T_POST]).catch(() => {})
  await knex.raw(`alter table ?? add column if not exists piloto boolean`, [T_POST]).catch(() => {})
  // La aprobó o programó una persona: el tope semanal de anuncios no la detiene (lib/social-ritmo)
  await knex.raw(`alter table ?? add column if not exists aprobada boolean`, [T_POST]).catch(() => {})
  // Revisor con IA: si ya se revisó y la versión anterior de los textos (para deshacer)
  await knex.raw(`alter table ?? add column if not exists revisada_ia boolean`, [T_POST]).catch(() => {})
  await knex.raw(`alter table ?? add column if not exists version_anterior jsonb`, [T_POST]).catch(() => {})
  // Prueba A/B de ganchos: { variante: "A" | "B", pareja, gancho, decision? }
  await knex.raw(`alter table ?? add column if not exists ab jsonb`, [T_POST]).catch(() => {})
  // Emoción que vende la pieza (mapa emocional de lib/estrategia)
  await knex.raw(`alter table ?? add column if not exists emocion text`, [T_POST]).catch(() => {})
  // Fecha especial (Día de las Madres, Muertos…): después de esta fecha ya no se publica ni se recicla
  await knex.raw(`alter table ?? add column if not exists vence timestamptz`, [T_POST]).catch(() => {})
  // Retenida para revisión (taller sin verificar o dado de alta solo): el piloto automático nunca la programa
  await knex.raw(`alter table ?? add column if not exists en_revision boolean`, [T_POST]).catch(() => {})
  await crear(T_LIGA, (t) => {
    t.text("codigo").primary()
    t.text("post_id").index()
    t.text("red").notNullable()
    t.text("grupo") // p. ej. el nombre del grupo de Facebook donde se pegó
    t.text("destino").notNullable()
    t.integer("clics").notNullable().defaultTo(0)
    t.timestamp("created_at", { useTz: true }).defaultTo(knex.fn.now())
  })
  await crear(T_EVENTO_S, (t) => {
    t.text("id").primary()
    t.text("codigo").notNullable().index()
    t.text("tipo").notNullable() // clic | registro_cliente | registro_taller | solicitud | venta
    t.decimal("valor", 14, 2)
    t.text("ref")
    t.timestamp("created_at", { useTz: true }).defaultTo(knex.fn.now())
    t.unique(["codigo", "tipo", "ref"])
  })
  await crear(T_CONFIG_S, (t) => {
    t.text("clave").primary()
    t.jsonb("valor").notNullable()
  })
  listo = true
}

// ---------------------------------------------------------------------
// Configuración
// ---------------------------------------------------------------------

/** Cortos al día: 1, 2 o 3. */
export const CORTOS_DIA_MAX = 5
export const limpiarCortosDia = (x: unknown) => Math.max(1, Math.min(CORTOS_DIA_MAX, Math.round(Number(x)) || 1))

export async function leerConfig(knex: any): Promise<ConfigSocial> {
  await asegurarSocial(knex)
  const r = await knex(T_CONFIG_S).where({ clave: "general" }).first()
  const v = r?.valor || {}
  return {
    redes: Array.isArray(v.redes) ? v.redes.filter((x: string) => x in REDES) : CONFIG_INICIAL.redes,
    automatico: { ...CONFIG_INICIAL.automatico, ...(v.automatico || {}) },
    horario: { ...CONFIG_INICIAL.horario, ...(v.horario || {}) },
    retraso_min: Number.isFinite(Number(v.retraso_min)) ? Math.max(0, Math.min(1440, Number(v.retraso_min))) : CONFIG_INICIAL.retraso_min,
    piloto: {
      activo: !!v.piloto?.activo,
      minimo: Number.isFinite(Number(v.piloto?.minimo)) ? Math.max(40, Math.min(100, Number(v.piloto.minimo))) : CONFIG_INICIAL.piloto.minimo,
      redes: Array.isArray(v.piloto?.redes) ? v.piloto.redes.filter((x: string) => x in REDES) : [],
    },
    aviso_hora: Number.isFinite(Number(v.aviso_hora)) ? Math.max(0, Math.min(23, Math.round(Number(v.aviso_hora)))) : CONFIG_INICIAL.aviso_hora,
    primer_comentario: v.primer_comentario !== false,
    imagen_pro: v.imagen_pro !== false,
    imagen_nueva: v.imagen_nueva !== false,
    borrar_medios_dias: Number.isFinite(Number(v.borrar_medios_dias)) ? Math.max(0, Math.min(365, Number(v.borrar_medios_dias))) : 30,
    max_dia: Number.isFinite(Number(v.max_dia)) ? Math.max(0, Math.min(12, Number(v.max_dia))) : 3,
    separacion_h: Number.isFinite(Number(v.separacion_h)) ? Math.max(0, Math.min(12, Number(v.separacion_h))) : 3,
    ritmo_semanal: require("./social-ritmo").limpiarRitmo(v.ritmo_semanal),
    mercados_redes: Array.isArray(v.mercados_redes) && v.mercados_redes.length ? v.mercados_redes.filter((x: string) => x in MERCADOS) : ["mx"],
    cuentas_mercado: limpiarCuentas(v.cuentas_mercado),
    solo_imagenes: v.solo_imagenes != null ? !!v.solo_imagenes : true,
    video_animado: !!v.video_animado,
    youtube_auto: !!v.youtube_auto,
    cortos_dia: limpiarCortosDia(v.cortos_dia),
    auto_respuestas: !!v.auto_respuestas,
  }
}

// Mercados en otro idioma: nunca salen en las cuentas de México (en español), sólo en las suyas
export const MERCADOS_IDIOMA_PROPIO = ["us", "br"]

/** Redes en las que puede salir una publicación de este mercado; null = las de siempre (México). */
export function redesDelMercado(cfg: ConfigSocial, mercado: string): Red[] | null {
  const propias = cfg.cuentas_mercado?.[mercado] || []
  if (propias.length) return propias
  if (MERCADOS_IDIOMA_PROPIO.includes(mercado)) return []
  return null
}

const limpiarCuentas = (v: any): Record<string, Red[]> =>
  Object.fromEntries(
    Object.entries(v && typeof v === "object" ? v : {})
      .filter(([m]) => m !== "mx" && m in MERCADOS)
      .map(([m, r]) => [m, (Array.isArray(r) ? r : []).filter((x: string) => x in REDES) as Red[]])
      .filter(([, r]) => (r as Red[]).length)
  )

/** Revisa el horario que llega del panel. Devuelve el mensaje de error o null si está bien. */
export function validarHorario(h: { desde?: unknown; hasta?: unknown } | null | undefined, actual: { desde: number; hasta: number }): string | null {
  const desde = Number(h?.desde ?? actual.desde)
  const hasta = Number(h?.hasta ?? actual.hasta)
  if (!Number.isFinite(desde) || !Number.isFinite(hasta)) return "El horario debe ser un número de hora (0 a 24)."
  const d = Math.max(0, Math.min(23, Math.round(desde)))
  const a = Math.max(1, Math.min(24, Math.round(hasta)))
  if (a <= d) return `El horario no es válido: la hora final (${a} h) debe ser después de la inicial (${d} h). No se guardó nada.`
  return null
}

export async function guardarConfig(knex: any, c: Partial<ConfigSocial>) {
  const actual = await leerConfig(knex)
  // Un horario al revés ya no se descarta en silencio: se avisa al panel (la ruta responde 400)
  const malHorario = validarHorario(c.horario, actual.horario)
  if (malHorario) throw Object.assign(new Error(malHorario), { status: 400 })
  const nueva: ConfigSocial = {
    redes: Array.isArray(c.redes) ? (c.redes.filter((x) => x in REDES) as Red[]) : actual.redes,
    automatico: { ...actual.automatico, ...Object.fromEntries(Object.entries(c.automatico || {}).filter(([k]) => k in actual.automatico).map(([k, v]) => [k, !!v])) },
    horario: {
      desde: Math.max(0, Math.min(23, Math.round(Number(c.horario?.desde ?? actual.horario.desde)))),
      hasta: Math.max(1, Math.min(24, Math.round(Number(c.horario?.hasta ?? actual.horario.hasta)))),
    },
    retraso_min: c.retraso_min != null ? Math.max(0, Math.min(1440, Math.round(Number(c.retraso_min)))) : actual.retraso_min,
    piloto: c.piloto
      ? {
          activo: !!c.piloto.activo,
          minimo: Math.max(40, Math.min(100, Math.round(Number(c.piloto.minimo ?? actual.piloto.minimo)) || actual.piloto.minimo)),
          redes: Array.isArray(c.piloto.redes) ? (c.piloto.redes.filter((x) => x in REDES) as Red[]) : actual.piloto.redes,
        }
      : actual.piloto,
    aviso_hora: c.aviso_hora != null && Number.isFinite(Number(c.aviso_hora)) ? Math.max(0, Math.min(23, Math.round(Number(c.aviso_hora)))) : actual.aviso_hora,
    primer_comentario: c.primer_comentario != null ? !!c.primer_comentario : actual.primer_comentario,
    imagen_pro: c.imagen_pro != null ? !!c.imagen_pro : actual.imagen_pro,
    imagen_nueva: c.imagen_nueva != null ? !!c.imagen_nueva : actual.imagen_nueva,
    borrar_medios_dias: c.borrar_medios_dias != null ? Math.max(0, Math.min(365, Number(c.borrar_medios_dias) || 0)) : actual.borrar_medios_dias,
    max_dia: c.max_dia != null ? Math.max(0, Math.min(12, Number(c.max_dia) || 0)) : actual.max_dia,
    separacion_h: c.separacion_h != null ? Math.max(0, Math.min(12, Number(c.separacion_h) || 0)) : actual.separacion_h,
    ritmo_semanal: require("./social-ritmo").limpiarRitmo(c.ritmo_semanal, actual.ritmo_semanal),
    mercados_redes: Array.isArray(c.mercados_redes) && c.mercados_redes.length ? (c.mercados_redes as string[]).filter((x) => x in MERCADOS) : actual.mercados_redes,
    cuentas_mercado: c.cuentas_mercado != null ? limpiarCuentas(c.cuentas_mercado) : actual.cuentas_mercado,
    solo_imagenes: c.solo_imagenes != null ? !!c.solo_imagenes : actual.solo_imagenes,
    video_animado: c.video_animado != null ? !!c.video_animado : actual.video_animado,
    cortos_dia: c.cortos_dia != null ? limpiarCortosDia(c.cortos_dia) : actual.cortos_dia,
    youtube_auto: c.youtube_auto != null ? !!c.youtube_auto : actual.youtube_auto,
    auto_respuestas: c.auto_respuestas != null ? !!c.auto_respuestas : actual.auto_respuestas,
  }
  await knex.raw(`insert into ?? (clave, valor) values ('general', ?::jsonb) on conflict (clave) do update set valor = excluded.valor`, [T_CONFIG_S, JSON.stringify(nueva)])
  return nueva
}

// ---------------------------------------------------------------------
// Horario: mueve una fecha a la siguiente hora permitida (centro de México)
// ---------------------------------------------------------------------

const ZONA = "America/Mexico_City"
export const horaEn = (d: Date, zona = ZONA) => Number(new Intl.DateTimeFormat("en-US", { timeZone: zona, hour: "numeric", hourCycle: "h23" }).format(d))

// Mercados (Marketing HETNA): zona horaria, idioma y cómo escribirle a cada país.
// Todos los mercados publican desde las mismas cuentas de HETNA (decisión del
// dueño): cada publicación sale en el idioma de su mercado y a sus horas.
export const MERCADOS: Record<string, { nombre: string; zona: string; idioma: string; nota: string }> = {
  mx: { nombre: "México", zona: "America/Mexico_City", idioma: "es-MX", nota: "español de México, pesos (MXN), milímetros" },
  us: { nombre: "Estados Unidos", zona: "America/Chicago", idioma: "en-US", nota: "inglés de EE.UU., dólares (USD), pulgadas; enfoque en talleres mexicanos verificados (nearshoring, T-MEC)" },
  co: { nombre: "Colombia", zona: "America/Bogota", idioma: "es-CO", nota: "español de Colombia, pesos colombianos (COP), milímetros" },
  cl: { nombre: "Chile", zona: "America/Santiago", idioma: "es-CL", nota: "español de Chile, pesos chilenos (CLP), milímetros" },
  pe: { nombre: "Perú", zona: "America/Lima", idioma: "es-PE", nota: "español de Perú, soles (PEN), milímetros" },
  ar: { nombre: "Argentina", zona: "America/Argentina/Buenos_Aires", idioma: "es-AR", nota: "español rioplatense (voseo), pesos argentinos (ARS), milímetros" },
  br: { nombre: "Brasil", zona: "America/Sao_Paulo", idioma: "pt-BR", nota: "portugués de Brasil, reales (BRL), milímetros" },
  // Fase 5.2: pre-registro de EUA hispano y España (lib/latam-campana)
  us_es: { nombre: "Hispanos en EE. UU.", zona: "America/Chicago", idioma: "es-US", nota: "español neutro para hispanos en EE. UU., dólares (USD), pulgadas y milímetros" },
  es: { nombre: "España", zona: "Europe/Madrid", idioma: "es-ES", nota: "español de España (tú, no vosotros en los llamados a la acción), euros (EUR), milímetros" },
}
export const zonaDe = (mercado?: string | null) => MERCADOS[mercado || "mx"]?.zona || ZONA

/** Si `d` cae fuera del horario (en la zona del mercado), la recorre a la siguiente apertura (+15 min). */
export function dentroDeHorario(d: Date, h: { desde: number; hasta: number }, zona = ZONA): Date {
  let x = new Date(d)
  for (let i = 0; i < 48; i++) {
    const hh = horaEn(x, zona)
    if (hh >= h.desde && hh < h.hasta) return x
    // Avanza a la siguiente hora en punto y vuelve a probar
    x = new Date(Math.floor(x.getTime() / 3_600_000 + 1) * 3_600_000 + 15 * 60_000)
  }
  return x
}

// ---------------------------------------------------------------------
// Textos por red
// ---------------------------------------------------------------------

const corta = (s: string, n: number) => (s.length <= n ? s : s.slice(0, n - 1).replace(/\s+\S*$/, "") + "…")
const LIGA_MARCA = "{{liga}}"

/** Texto base según de dónde viene la publicación. Siempre con {{liga}}. */
export function textoBase(origen: Origen, d: { titulo: string; resumen?: string; lugar?: string; precio?: string; tipo?: string }) {
  const r = d.resumen ? `\n\n${d.resumen}` : ""
  const l = d.lugar ? `\n📍 ${d.lugar}` : ""
  if (origen === "licitacion") {
    // Título que llama al taller de la zona: "¿Tienes CNC en Querétaro? Un cliente busca quién le cotice…"
    const estado = (d.lugar || "").split(",").map((x) => x.trim()).filter(Boolean).pop()
    const t = d.titulo && !/^Trabajo de fabricación/i.test(d.titulo) ? d.titulo.replace(/ - /g, " en ").toLowerCase() : "un trabajo de fabricación"
    const que = /^(un |una |trabajo )/.test(t) ? (t.startsWith("trabajo ") ? `un ${t}` : t) : t
    // Suministro (herramienta, insertos, material): se busca proveedor, no taller
    if (d.tipo === "suministro")
      return `📢 ¿Vendes herramienta o material CNC${estado ? ` en ${estado}` : ""}? Un cliente busca proveedor de ${que.replace(/^un trabajo en /, "")}${l}${r}\n\n👉 Regístrate gratis como proveedor y manda tu cotización hoy: ${LIGA_MARCA}`
    return `📢 ¿Tienes CNC${estado ? ` en ${estado}` : ""}? Un cliente busca quién le cotice ${que}${l}${r}\n\n👉 Regístrate gratis y manda tu cotización hoy: ${LIGA_MARCA}`
  }
  if (origen === "taller") return `🏭 Nuevo taller en HETNA CNC: ${d.titulo}${l}${r}\n\nConoce sus trabajos y pídele cotización: ${LIGA_MARCA}`
  if (origen === "producto") return `🛒 Nuevo en la tienda HETNA: ${d.titulo}${d.precio ? ` — ${d.precio}` : ""}${r}\n\nVelo aquí: ${LIGA_MARCA}`
  if (origen === "taller_video") return `🔧 ${d.titulo}${r}\n\nCotiza con este taller: ${LIGA_MARCA}`
  if (origen === "foro") return `💬 Nuevo en el Foro CNC México: ${d.titulo}${r}\n\nParticipa: ${LIGA_MARCA}`
  return `${d.titulo}${r}\n\n${LIGA_MARCA}`
}

/** Adaptación sin IA: recorta y agrega lo propio de cada red. */
export function adaptarSinIa(base: string, red: Red) {
  const cfg = REDES[red]
  let t = base
  if (red === "instagram") t = t.replace(LIGA_MARCA, "liga en la bio 👆") + "\n\n#CNC #Mexico #HETNACNC #Manufactura #Taller"
  if (red === "linkedin") t = t.replace(/[🔧🏭🛒💬📍👆]/gu, "").replace(/\n{3,}/g, "\n\n").trim()
  return corta(t, cfg.max)
}

let ia: Anthropic | null = null
export const iaSocial = () => !!process.env.ANTHROPIC_API_KEY && (process.env.SOCIAL_IA || "").toLowerCase() !== "off"
/** Por qué no hay IA: falta la llave o está apagada a propósito con SOCIAL_IA=off. */
export const motivoSinIa = () =>
  process.env.ANTHROPIC_API_KEY ? "La IA está apagada en el servidor (SOCIAL_IA=off). Quita esa variable para usarla." : "Falta la llave de IA (ANTHROPIC_API_KEY) en el servidor."

/** Pide a Claude un texto por red. Devuelve null si no hay IA o falla. */
export async function adaptarConIa(base: string, redes: Red[], logger?: any, mercado = "mx"): Promise<Record<string, string> | null> {
  if (!iaSocial() || !redes.length) return null
  try {
    ia ??= new Anthropic()
    const guia = redes.map((r) => `- ${r}: máximo ${REDES[r].max} caracteres; estilo: ${REDES[r].estilo}`).join("\n")
    const resp = await ia.beta.messages.create({
      ...modeloIA(),
      max_tokens: 4000,
      output_config: { effort: "low", format: { type: "json_schema", schema: { type: "object", properties: Object.fromEntries(redes.map((r) => [r, { type: "string" }])), required: redes, additionalProperties: false } } },
      system:
        "Eres el community manager de HETNA CNC, marketplace mexicano de fabricación CNC (talleres, clientes industriales y proveedores). " +
        `Adapta la publicación a cada red para el mercado ${MERCADOS[mercado]?.nombre || "México"}: escribe en ${MERCADOS[mercado]?.nota || "español de México"}. Si el texto original está en otro idioma, tradúcelo y adáptalo (no traduzcas literal). Reglas: usa SOLO los datos del texto original; no inventes precios, capacidades, ` +
        "clientes, cifras ni promociones. Conserva exactamente la marca {{liga}} donde va la liga (en Instagram reemplázala por 'liga en la bio'). " +
        "Nunca incluyas teléfonos, correos ni nombres de clientes.",
      messages: [{ role: "user", content: `Texto original:\n${base}\n\nRedes:\n${guia}` }],
    } as any)
    if (resp.stop_reason === "refusal") return null
    const txt = resp.content.filter((b: any) => b.type === "text").map((b: any) => b.text).join("")
    const json = JSON.parse(txt)
    const out: Record<string, string> = {}
    for (const r of redes) if (typeof json[r] === "string" && json[r].trim()) out[r] = corta(json[r].trim(), REDES[r].max)
    return Object.keys(out).length ? out : null
  } catch (e) {
    logger?.warn?.(`[social] IA no disponible: ${(e as Error).message}`)
    return null
  }
}

export async function adaptar(base: string, redes: Red[], logger?: any, mercado = "mx") {
  // La historia no publica texto: no se gasta IA en ella
  const conIa = await adaptarConIa(base, redes.filter((r) => r !== "instagram_historia"), logger, mercado)
  const textos: Record<string, string> = {}
  for (const r of redes) textos[r] = conIa?.[r] || adaptarSinIa(base, r)
  return { textos, ia: !!conIa }
}

// ---------------------------------------------------------------------
// Ligas medidas
// ---------------------------------------------------------------------

const ALFABETO = "abcdefghijkmnpqrstuvwxyz23456789"
const nuevoCodigo = () => Array.from(randomBytes(7), (b) => ALFABETO[b % ALFABETO.length]).join("")
export const urlCorta = (codigo: string) => `${STORE_URL}/r/${codigo}`

export async function ligaPara(knex: any, postId: string | null, red: string, destino: string, grupo?: string | null) {
  await asegurarSocial(knex)
  const previa = await knex(T_LIGA).where({ post_id: postId, red, grupo: grupo || null }).first()
  if (previa) return previa.codigo
  for (let i = 0; i < 5; i++) {
    const codigo = nuevoCodigo()
    try {
      await knex(T_LIGA).insert({ codigo, post_id: postId, red, grupo: grupo || null, destino })
      return codigo
    } catch {}
  }
  throw new Error("No se pudo crear la liga")
}

/** Clic en hetnacnc.com/r/:codigo -> destino con UTM. */
export async function registrarClic(knex: any, codigo: string) {
  await asegurarSocial(knex)
  const l = await knex(T_LIGA).where({ codigo }).first()
  if (!l) return null
  await knex(T_LIGA).where({ codigo }).increment("clics", 1)
  await knex(T_EVENTO_S).insert({ id: nuevoId("sev"), codigo, tipo: "clic", ref: nuevoId("c") }).catch(() => {})
  const u = new URL(l.destino, STORE_URL)
  if (u.origin === new URL(STORE_URL).origin) {
    u.searchParams.set("utm_source", l.red)
    u.searchParams.set("utm_medium", "social")
    // Si el destino ya trae su campaña (p. ej. los videos del Estudio: utm_content = id del video), se respeta
    if (!u.searchParams.get("utm_campaign")) u.searchParams.set("utm_campaign", l.post_id || "hetna")
    if (l.grupo && !u.searchParams.get("utm_content")) u.searchParams.set("utm_content", l.grupo.slice(0, 60))
  }
  return { destino: u.toString(), red: l.red }
}

export const TIPOS_EVENTO = ["registro_cliente", "registro_taller", "solicitud", "venta", "prueba_cotizador", "pago_cotizador", "compra_creditos"] as const

/**
 * Conversión que pasa en el servidor (pago confirmado por Mercado Pago, alta en
 * el Cotizador): se atribuye a la publicación por la que esa persona se
 * registró (registro_cliente guarda su correo), si fue en los últimos 120 días.
 */
export async function eventoPorCorreo(knex: any, correo: string | null | undefined, tipo: string, valor?: number | null, ref?: string | null) {
  try {
    const c = String(correo || "").trim().toLowerCase()
    if (!c.includes("@")) return false
    await asegurarSocial(knex)
    const r = await knex(T_EVENTO_S)
      .where({ tipo: "registro_cliente" })
      .whereRaw("lower(ref) = ?", [c])
      .where("created_at", ">=", knex.raw("now() - interval '120 days'"))
      .orderBy("created_at", "desc")
      .first("codigo")
    return r?.codigo ? await registrarEvento(knex, r.codigo, tipo, valor, ref) : false
  } catch {
    return false // medir nunca rompe un pago
  }
}

/** Igual, a partir del cliente de la tienda. */
export async function eventoPorCliente(knex: any, customerId: string | null | undefined, tipo: string, valor?: number | null, ref?: string | null) {
  try {
    if (!customerId) return false
    const c = await knex("customer").where({ id: customerId }).first("email")
    return eventoPorCorreo(knex, c?.email, tipo, valor, ref)
  } catch {
    return false
  }
}

/** Conversión atribuida a una liga (desde la tienda, con la cookie hetna_ref). */
export async function registrarEvento(knex: any, codigo: string, tipo: string, valor?: number | null, ref?: string | null) {
  await asegurarSocial(knex)
  if (!(TIPOS_EVENTO as readonly string[]).includes(tipo)) return false
  if (!/^[a-z0-9]{7}$/.test(codigo) || !(await knex(T_LIGA).where({ codigo }).first("codigo"))) return false
  await knex(T_EVENTO_S)
    .insert({ id: nuevoId("sev"), codigo, tipo, valor: valor != null && Number.isFinite(Number(valor)) ? Number(valor) : null, ref: ref ? String(ref).slice(0, 80) : null })
    .onConflict(["codigo", "tipo", "ref"])
    .ignore()
  return true
}

// ---------------------------------------------------------------------
// Publicaciones
// ---------------------------------------------------------------------

type NuevaPub = {
  origen: Origen
  origen_id?: string | null
  titulo: string
  resumen?: string
  lugar?: string
  precio?: string
  texto_base?: string
  url: string
  medios?: { url: string; tipo?: string }[]
  redes?: Red[]
  programada_para?: Date | string | null
  estado?: "borrador" | "programada"
  mercado?: string
  textos?: Record<string, string> // textos ya escritos por red (no se vuelve a llamar a la IA)
  notas?: string // p. ej. el guion del video (no se publica)
}

/** Crea una publicación con sus textos por red (IA o plantillas). */
export async function crearPublicacion(knex: any, d: NuevaPub, logger?: any) {
  await asegurarSocial(knex)
  const cfg = await leerConfig(knex)
  const redes = (d.redes?.length ? d.redes : cfg.redes).filter((r) => r in REDES) as Red[]
  const base = limpiarTextoRed(d.texto_base?.trim() || "") || textoBase(d.origen, d)
  const mercado = d.mercado && MERCADOS[d.mercado] ? d.mercado : "mx"
  const conLiga = base.includes(LIGA_MARCA) ? base : `${base}\n\n${LIGA_MARCA}`
  const { textos, ia: conIa } = d.textos
    ? { textos: Object.fromEntries(redes.map((r) => [r, d.textos![r] ? limpiarTextoRed(d.textos![r]) : adaptarSinIa(conLiga, r)])), ia: true }
    : await adaptar(conLiga, redes, logger, mercado)
  const id = nuevoId("spost")
  const prog = d.programada_para ? new Date(d.programada_para) : null
  await knex(T_POST).insert({
    id, origen: d.origen, origen_id: d.origen_id || null, titulo: corta(d.titulo, 160), texto_base: base,
    textos: JSON.stringify(textos), redes: JSON.stringify(redes), medios: JSON.stringify((d.medios || []).filter((m) => /^https:\/\//.test(m.url)).slice(0, 10)),
    url_destino: d.url, estado: d.estado || "borrador", programada_para: prog, adaptada_ia: conIa, mercado, notas: d.notas || null,
    fuente: (d as any).fuente || null,
    vence: (d as any).vence || null,
    en_revision: (d as any).en_revision ? true : null,
  })
  return id
}

/**
 * Publicación automática desde un evento del sitio. No repite (origen + id).
 * Según la configuración sale sola (programada dentro del horario) o queda
 * como borrador esperando visto bueno.
 */
export async function publicacionAutomatica(
  knex: any,
  d: NuevaPub & { origen: Exclude<Origen, "manual" | "taller_video">; origen_id: string },
  logger?: any,
  // revision: queda en borrador aunque la configuración sea automática (talleres
  // nuevos sin verificar: nadie los revisó antes de salir en las redes de HETNA)
  opc: { revision?: boolean } = {}
) {
  try {
    await asegurarSocial(knex)
    if (await knex(T_POST).where({ origen: d.origen, origen_id: d.origen_id }).first("id")) return null
    const cfg = await leerConfig(knex)
    const auto = !opc.revision && !!cfg.automatico[d.origen]
    const cuando = auto ? dentroDeHorario(new Date(Date.now() + cfg.retraso_min * 60_000), cfg.horario) : null
    return await crearPublicacion(knex, { ...d, estado: auto ? "programada" : "borrador", programada_para: d.programada_para || cuando, ...(opc.revision ? { en_revision: true } : {}) } as any, logger)
  } catch (e) {
    logger?.warn?.(`[social] no se creó la publicación automática (${d.origen}): ${(e as Error).message}`)
    return null
  }
}

/** URL del flujo de n8n que publica. Por omisión, junto al de avisos actual. */
export function urlN8nSocial() {
  if (process.env.N8N_SOCIAL_URL) return process.env.N8N_SOCIAL_URL
  const u = process.env.N8N_REDES_URL
  return u ? u.replace(/redes-contenido-nuevo\/?$/, "social-hub-publicar") : null
}

/** `topeMs`: espera máxima (subir un video largo a YouTube tarda minutos). Si n8n no alcanza a contestar, `sin_respuesta` avisa que la publicación pudo haber salido. */
export async function enviarAN8n(cuerpo: any, o: { topeMs?: number } = {}) {
  const url = urlN8nSocial()
  if (!url) return { ok: false, error: "Falta N8N_REDES_URL o N8N_SOCIAL_URL en el servidor." }
  try {
    const r = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-hetna-token": process.env.N8N_REDES_TOKEN || "" },
      body: JSON.stringify(cuerpo),
      signal: AbortSignal.timeout(o.topeMs || 45_000),
    })
    const d = await r.json().catch(() => ({}))
    // 502/504/524: el proxy se cansó de esperar, pero n8n pudo seguir trabajando
    if (!r.ok) return { ok: false, error: d?.error || d?.message || `n8n respondió ${r.status}`, ...([502, 504, 524].includes(r.status) ? { sin_respuesta: true } : {}) }
    if (d?.pendiente) return { ok: false, pendiente: true, contenedor: String(d.contenedor || ""), error: null }
    // "Bad request" de Meta casi siempre es el token vencido o sin permiso
    if (d?.ok === false && /bad request/i.test(String(d?.error || ""))) d.error = `${d.error}. Suele ser el token de Facebook vencido: pon uno nuevo en n8n (credencial "Facebook Graph account 2").`
    return { ok: d?.ok !== false, url: d?.url || null, id: d?.id ? String(d.id) : null, datos: d?.datos || null, usuario: d?.usuario || null, canal: d?.canal || null, suscriptores: d?.suscriptores ?? null, error: d?.ok === false ? d?.error || "La red rechazó la publicación" : null }
  } catch (e) {
    return { ok: false, error: (e as Error).message, sin_respuesta: true }
  }
}

/** Publica en las redes automáticas; las manuales quedan listas para copiar. */
export async function publicar(knex: any, postId: string, logger?: any, soloRedes?: Red[]) {
  await asegurarSocial(knex)
  const n = await knex(T_POST).where({ id: postId }).whereIn("estado", ["programada", "borrador", "error", "parcial"]).whereRaw("(vence is null or vence > now())").update({ estado: "publicando", updated_at: knex.fn.now() })
  if (!n) return null
  const p = await knex(T_POST).where({ id: postId }).first()
  // Otro idioma (EE. UU. en inglés, Brasil) o mercado con cuentas propias: sólo en sus cuentas,
  // también al publicar a mano
  const mercadoP = p.mercado || "mx"
  const permitidas = mercadoP === "mx" ? null : redesDelMercado(await leerConfig(knex), mercadoP)
  if (permitidas && !permitidas.length) {
    await knex(T_POST).where({ id: postId }).update({ estado: "borrador", notas: `Es para ${MERCADOS[mercadoP]?.nombre || mercadoP.toUpperCase()}: conecta sus cuentas (Configuración → Cuentas por mercado) para publicarla; no sale en las de México.`, updated_at: knex.fn.now() })
    return { estado: "borrador", resultado: p.resultado || {} }
  }
  if (permitidas) soloRedes = (soloRedes || permitidas).filter((r) => permitidas.includes(r))
  // Borradores viejos que la IA escribió con instrucciones internas: sus imágenes ya
  // salieron con ese texto (p. ej. "**CARRUSEL – Instagram…"). No se publican.
  const crudoTodo = [p.titulo, p.texto_base, ...Object.values(p.textos || {})].join("\n")
  if (/diapositiva\s*\d|carrusel\s*[–-]|nota antes de publicar|contexto no incluye/i.test(crudoTodo)) {
    await knex(T_POST).where({ id: postId }).update({ estado: "descartada", notas: "La IA escribió instrucciones internas en el texto; se descartó para no publicar algo mal hecho. El plan la vuelve a hacer.", updated_at: knex.fn.now() })
    logger?.warn?.(`[social] ${postId} descartada: texto con instrucciones internas de la IA`)
    return { estado: "descartada", resultado: {} }
  }
  const resultado = { ...(p.resultado || {}) }
  const medio = (p.medios || [])[0] || null
  const esVideo = medio?.tipo === "video" || /\.(mp4|mov|webm)(\?|$)/i.test(String(medio?.url || ""))
  const imagen = medio && !esVideo ? medio.url : ""
  const video = medio && esVideo ? medio.url : ""
  // Varias imágenes: carrusel en Instagram (hasta 10)
  const imagenes = esVideo ? [] : (p.medios || []).filter((m: any) => m?.url && m.tipo !== "video" && !/\.(mp4|mov|webm)(\?|$)/i.test(String(m.url))).map((m: any) => m.url).slice(0, 10)
  const cfgPub = await leerConfig(knex)
  // TikTok: si está conectado y hay video, se manda como borrador a la app (el dueño lo publica con un toque)
  const tiktok = (p.redes as Red[]).includes("tiktok") && !!video && (await tiktokConectado(knex))
  // Pinterest: si está conectado y hay imagen, sale como pin (los videos se quedan a mano)
  const pinterest = (p.redes as Red[]).includes("pinterest") && !!(imagen || imagenes[0]) && (await pinterestConectado(knex).catch(() => false))
  const esAuto = (r: string) => (r === "youtube" ? cfgPub.youtube_auto : r === "threads" ? threadsListo() : r === "tiktok" ? tiktok : r === "pinterest" ? pinterest : !!REDES[r]?.auto)
  for (const red of (p.redes as Red[]).filter((r) => !soloRedes || soloRedes.includes(r))) {
    if (resultado[red]?.ok) continue
    // Videos con variantes (Estudio, tres ganchos): un medio puede traer las redes donde sale
    const medioRed = esVideo ? (p.medios || []).find((m: any) => Array.isArray(m?.redes) && m.redes.includes(red) && m.url) || medio : medio
    const videoRed = medioRed && esVideo ? medioRed.url : ""
    const codigo = await ligaPara(knex, p.id, red, p.url_destino)
    const liga = urlCorta(codigo)
    const crudo = String(p.textos?.[red] || adaptarSinIa(p.texto_base, red))
    let texto = limpiarTextoRed(crudo).split(LIGA_MARCA).join(liga)
    // Cortos sacados de un video largo: si el largo ya está en YouTube, la descripción lo enlaza
    if (red === "youtube" && p.fuente === "estudio") texto = await require("./fabrica/cortos-video").textoConLargo(knex, p.id, texto).catch(() => texto)
    // Instagram y TikTok: las ligas no se pueden tocar en el texto
    if (["instagram", "instagram_historia", "tiktok"].includes(red)) texto = sinLigasCrudas(texto)
    // Si todavía trae instrucciones internas, no sale (mejor no publicar que publicar mal)
    if (tieneBasura(texto)) {
      resultado[red] = { ok: false, error: "El texto traía instrucciones internas de la IA; no se publicó.", en: new Date().toISOString() }
      continue
    }
    if (!esAuto(red)) {
      resultado[red] = { ok: true, manual: true, en: new Date().toISOString() }
      continue
    }
    if (REDES[red].imagen === "requerida" && !imagen && !videoRed) {
      resultado[red] = { ok: false, error: "Esta red necesita una imagen.", en: new Date().toISOString() }
      continue
    }
    const esIg = red === "instagram" || red === "instagram_historia"
    // Instagram: si ya hay contenedor en proceso, sólo se intenta terminarlo
    if (esIg && resultado[red]?.pendiente && resultado[red]?.contenedor) {
      resultado[red] = { ...(await terminarContenedorIg(resultado[red].contenedor, resultado[red].creado)), en: new Date().toISOString() }
      continue
    }
    // Un video completo tarda más en llegar y procesarse que un corto
    const largo = esLargo(p) && !!videoRed
    let videoN8n = videoRed
    if (red === "telegram" && videoRed && require("./fabrica/cortos-video").pesoLocal(videoRed) > TELEGRAM_MAX) {
      videoN8n = ""
      const yt = resultado.youtube?.ok && resultado.youtube.url
      if (yt) texto = `${texto}\n\n▶️ ${yt}`
    }
    // LinkedIn no recibe videos por n8n: sale el texto con la liga del video en YouTube
    if (red === "linkedin" && videoRed) {
      videoN8n = ""
      const yt = resultado.youtube?.ok && resultado.youtube.url
      if (yt) texto = `${texto}\n\n▶️ ${yt}`
    }
    let r: any =
      red === "threads"
        ? await publicarThreads(knex, { texto, imagen, video: videoRed, imagenes, ...(largo ? { topeSeg: 600 } : {}) })
        : red === "tiktok" && esCorto(p)
        ? await require("./fabrica/cortos-video").tiktokProgramado(knex, p.id)
        : red === "tiktok"
        ? await require("./tiktok-directo").borradorDelHub(knex, videoRed, p.titulo)
        : red === "pinterest"
        ? await publicarPinterest(knex, { texto, titulo: p.titulo, imagen: imagen || imagenes[0], liga })
        : red === "youtube"
        ? await enviarAN8n({ ...youtubeDe(texto, p.titulo, videoRed, { largo: medioRed?.formato === "horizontal" }), mercado: p.mercado || "mx" })
        : red === "instagram_historia"
        ? await enviarAN8n({ red: "instagram", historia: true, texto: texto || p.titulo, imagen: videoRed ? "" : imagen || imagenes[0] || "", video: videoRed, url: liga, post_id: p.id, mercado: p.mercado || "mx" })
        : await enviarAN8n({ red, texto, imagen, video: videoN8n, imagenes, url: liga, titulo: p.titulo, post_id: p.id, mercado: p.mercado || "mx" }, largo ? { topeMs: 5 * 60_000 } : {})
    if (largo && r.sin_respuesta) r = { ...r, error: `No llegó respuesta (${String(r.error || "sin detalle").slice(0, 120)}). El video pudo haber salido: revisa ${REDES[red].nombre} antes de reintentar.` }
    if (esIg && r.pendiente && r.contenedor) {
      // Instagram procesa el archivo: fotos en segundos, reels hasta unos minutos.
      // Se espera un poco aquí; si no termina, el job lo publica después.
      const creado = new Date().toISOString()
      r = { ...r, creado }
      for (let i = 0; i < (videoRed ? 4 : 3); i++) {
        await new Promise((ok) => setTimeout(ok, videoRed ? 15_000 : 5_000))
        const t = await terminarContenedorIg(r.contenedor, creado)
        r = t
        if (!t.pendiente) break
      }
    }
    // Primer comentario con la liga medida (Facebook la deja tocar en comentarios)
    if (red === "facebook" && r.ok && r.id && (await leerConfig(knex)).primer_comentario) {
      const c: any = await enviarAN8n({ red: "comentar", objeto: r.id, mercado: p.mercado || "mx", texto: p.mercado === "us" ? `👉 Get a quote or join here: ${liga}` : `👉 Cotiza o regístrate aquí: ${liga}` })
      r = { ...r, comentario: c.ok ? "ok" : String(c.error || "no se pudo").slice(0, 200) }
    }
    // TikTok en borrador: el texto no viaja con el video. Se guarda y se manda por Telegram
    // cuando TikTok confirma que llegó (lib/social-tiktok.ts)
    if (red === "tiktok" && r.ok && r.borrador) r = { ...r, texto }
    resultado[red] = { ...r, en: new Date().toISOString() }
    if (!r.ok && !r.pendiente) logger?.warn?.(`[social] ${p.id} ${red}: ${r.error}`)
  }
  const autos = (p.redes as Red[]).filter((r) => esAuto(r))
  const oks = autos.filter((r) => resultado[r]?.ok).length
  const enProceso = autos.some((r) => resultado[r]?.pendiente)
  const estado = !autos.length || oks === autos.length ? "publicada" : oks || enProceso ? "parcial" : "error"
  await knex(T_POST).where({ id: p.id }).update({ estado, resultado: JSON.stringify(resultado), publicada_en: oks || !autos.length ? knex.fn.now() : null, updated_at: knex.fn.now() })
  return { estado, resultado }
}

/** YouTube: primera línea = título (con #Shorts si cabe), el resto = descripción con la liga.
 *  `largo`: video horizontal (explicativo largo), se sube como video normal, sin #Shorts. */
export function youtubeDe(texto: string, tituloPub: string, video: string, o: { largo?: boolean } = {}) {
  const lineas = String(texto || "").split("\n")
  const i = lineas.findIndex((l) => l.trim())
  const base = (i >= 0 ? lineas[i] : tituloPub).replace(/[<>]/g, "").trim()
  const titulo = o.largo ? base.slice(0, 100) : base.length <= 90 ? `${base} #Shorts` : base.slice(0, 100)
  const descripcion = (i >= 0 ? lineas.slice(i + 1) : lineas).join("\n").trim() || base
  return { red: "youtube", titulo, texto: descripcion.slice(0, 4900), video }
}

/** Pregunta a Instagram si ya procesó el contenedor y, si sí, lo publica. Caduca a las 24 h. */
export async function terminarContenedorIg(contenedor: string, creado?: string) {
  const r: any = await enviarAN8n({ red: "instagram_publicar", contenedor, texto: "" })
  if (r.pendiente) {
    const viejo = creado && Date.now() - new Date(creado).getTime() > 23 * 3600_000
    if (viejo) return { ok: false, error: "Instagram no terminó de procesar el archivo en 24 horas." }
    return { ok: false, pendiente: true, contenedor, creado: creado || new Date().toISOString(), error: null }
  }
  return r
}

/** Termina las publicaciones de Instagram que quedaron procesándose. */
export async function terminarPendientesIg(knex: any, logger?: any) {
  const filas = await knex(T_POST).whereIn("estado", ["parcial", "error"]).whereRaw(`(resultado->'instagram'->>'pendiente' = 'true' or resultado->'instagram_historia'->>'pendiente' = 'true')`).where("updated_at", ">=", knex.raw("now() - interval '2 days'")).limit(10).select("id")
  let n = 0
  for (const { id } of filas) {
    const r = await publicar(knex, id, logger, ["instagram", "instagram_historia"])
    if (r?.resultado?.instagram?.ok || r?.resultado?.instagram_historia?.ok) n++
  }
  return n
}

/** Las de fecha especial que ya pasó su día no salen tarde: se descartan con nota. */
export async function descartarVencidas(knex: any, logger?: any) {
  const n = await knex(T_POST)
    .whereIn("estado", ["borrador", "programada", "error"])
    .whereNotNull("vence")
    .where("vence", "<", knex.fn.now())
    .update({ estado: "descartada", notas: knex.raw(`trim(coalesce(notas, '') || ' · Se venció la fecha especial')`), updated_at: knex.fn.now() })
    .catch(() => 0)
  if (n) logger?.info?.(`[social] ${n} publicaciones de fecha especial vencidas (descartadas)`)
  return n
}

/** Título con el que los cortos del Estudio llegan al Social Hub (lib/fabrica/cortos-video.ts). */
export const PREFIJO_CORTO = "✂️ Corto"
/** Título con el que un video completo llega al Social Hub para las otras redes. */
export const PREFIJO_LARGO = "🎥 Video completo"

export const esCorto = (p: { fuente?: string | null; titulo?: string | null }) => p.fuente === "estudio" && String(p.titulo || "").startsWith(PREFIJO_CORTO)
export const esLargo = (p: { fuente?: string | null; titulo?: string | null }) => p.fuente === "estudio" && String(p.titulo || "").startsWith(PREFIJO_LARGO)

/** Telegram baja por liga videos de hasta 20 MB; si pesa más, sale el texto con su liga. */
export const TELEGRAM_MAX = 20 * 1024 * 1024

/** Job: publica las programadas que ya tocan. */
export async function publicarPendientes(knex: any, logger?: any) {
  await asegurarSocial(knex)
  const cfg = await leerConfig(knex)
  // Las que se quedaron "publicando" más de 30 min (reinicio del servidor) vuelven a la cola
  await knex(T_POST).where({ estado: "publicando" }).where("updated_at", "<", knex.raw("now() - interval '30 minutes'")).update({ estado: "programada" })
  await descartarVencidas(knex, logger)
  // Las solicitudes de cotización van primero: tienen fecha de cierre y cada hora cuenta
  const listas = await knex(T_POST).where({ estado: "programada" }).where("programada_para", "<=", knex.fn.now()).orderByRaw("(origen = 'licitacion') desc, (titulo like ?) desc", [`${PREFIJO_CORTO}%`]).orderBy("programada_para").limit(10).select("id", "mercado", "redes", "medios", "fuente", "origen", "titulo", "aprobada", "notas")
  const Ritmo = require("./social-ritmo")
  // Las cuentas de HETNA son de México: lo de otros mercados (EE. UU., Colombia…) no
  // sale en las mismas cuentas salvo que se active en Configuración (mercados_redes)
  const mercadosOk: string[] = Array.isArray(cfg.mercados_redes) && cfg.mercados_redes.length ? cfg.mercados_redes : ["mx"]
  const ritmo = { max: Number(cfg.max_dia ?? 3), separacion: Number(cfg.separacion_h ?? 3) }
  let n = 0
  for (const { id, mercado, redes, medios, fuente, origen, titulo, aprobada, notas } of listas) {
    const m = mercado || "mx"
    // Con cuentas propias (cuentas_mercado), sólo ahí; inglés y portugués, nunca en las de México
    const cuentasM = m === "mx" ? null : redesDelMercado(cfg, m)
    if (cuentasM && !cuentasM.length) {
      await knex(T_POST).where({ id }).update({ estado: "borrador", notas: `Es para ${MERCADOS[m]?.nombre || m.toUpperCase()}: va en otro idioma y sale en sus propias cuentas, no en las de México. Conéctalas y actívalas en Configuración → Cuentas por mercado.`, updated_at: knex.fn.now() })
      continue
    }
    if (!cuentasM && !mercadosOk.includes(m)) {
      await knex(T_POST).where({ id }).update({ estado: "borrador", notas: `Es para el mercado ${String(m).toUpperCase()}; las cuentas son de México. Actívalo en Configuración si quieres publicarlo.`, updated_at: knex.fn.now() })
      continue
    }
    // Tope semanal de anuncios en Instagram y Facebook: ya con el cupo lleno, sale sólo en las demás redes
    if (!cuentasM && cfg.ritmo_semanal.activo && !aprobada && Ritmo.esAnuncio({ origen, fuente, redes })) {
      const quedan = Ritmo.redesConCupo({ origen, fuente, redes, aprobada }, cfg.ritmo_semanal, (await Ritmo.salidasSemana(knex, cfg)).anuncios)
      if (quedan) {
        const nota = quedan.length
          ? "No salió en Instagram ni Facebook: ya se publicaron los anuncios de esta semana."
          : "No se publicó: ya salieron los anuncios de esta semana en Instagram y Facebook (Configuración → Ritmo semanal)."
        await knex(T_POST).where({ id, estado: "programada" }).update({
          ...(quedan.length ? { redes: JSON.stringify(quedan) } : { estado: "descartada" }),
          notas: [notas, nota].filter(Boolean).join(" · "), updated_at: knex.fn.now(),
        })
        // Con menos redes vuelve a pasar en la siguiente corrida (cada 5 min)
        continue
      }
    }
    // Ritmo: pocas publicaciones al día y separadas (muchas seguidas se ven como spam y el algoritmo las castiga).
    // Las historias no cuentan.
    // Las historias y las solicitudes de cotización no esperan turno ni cuentan para el tope:
    // una solicitud que sale al día siguiente ya llegó tarde (los talleres cotizan en horas).
    const soloHistoria = Array.isArray(redes) && redes.length > 0 && redes.every((r: string) => r === "instagram_historia")
    // Los cortos se programan con semanas de anticipación, uno por día: si esperaran turno con
    // lo demás, casi todos se descartarían por «viejos». Tienen su propio turno (cortos_dia) y nunca se descartan.
    // Los videos completos los programa el dueño uno por uno: tampoco esperan turno ni se descartan.
    const corto = esCorto({ fuente, titulo })
    if (corto) {
      const zonaCorto = zonaDe(mercado)
      const salidos = await knex(T_POST).where("publicada_en", ">=", knex.raw(`date_trunc('day', now() at time zone ?) at time zone ?`, [zonaCorto, zonaCorto])).whereIn("estado", ["publicada", "parcial"]).where({ fuente: "estudio" }).where("titulo", "like", `${PREFIJO_CORTO}%`).select("id")
      if (salidos.length >= cfg.cortos_dia) {
        await knex(T_POST).where({ id }).update({ programada_para: dentroDeHorario(new Date(Date.now() + 24 * 3600_000), cfg.horario, zonaCorto) })
        continue
      }
    }
    if (!corto && !esLargo({ fuente, titulo }) && !soloHistoria && origen !== "licitacion" && ritmo.max > 0) {
      const salidasHoy = await knex(T_POST).where("publicada_en", ">=", knex.raw(`date_trunc('day', now() at time zone ?) at time zone ?`, [zonaDe(mercado), zonaDe(mercado)])).whereIn("estado", ["publicada", "parcial"]).whereNot("origen", "licitacion").where((q: any) => q.whereNull("titulo").orWhere("titulo", "not like", `${PREFIJO_CORTO}%`)).whereRaw(`not (redes::jsonb <@ '["instagram_historia"]'::jsonb)`).select("publicada_en", "origen", "fuente", "redes", "medios").orderBy("publicada_en", "desc")
      // Los videos de una serie programada a mano (hasta 5 al día) tienen su propio turno: si contaran
      // aquí, llenarían el tope y las promociones esperarían hasta descartarse a los 4 días.
      const { esSerieYoutube } = require("./social-serie-youtube")
      const hoy = salidasHoy.filter((x: any) => !esSerieYoutube(x))
      const ultima = hoy[0]?.publicada_en ? new Date(hoy[0].publicada_en).getTime() : 0
      const espera = ultima + ritmo.separacion * 3600_000 - Date.now()
      if (hoy.length >= ritmo.max || espera > 0) {
        // Si ya lleva días esperando turno, se descarta: lo nuevo es mejor que lo acumulado
        const vieja = await knex(T_POST).where({ id }).where("created_at", "<", knex.raw("now() - interval '4 days'")).first("id")
        if (vieja) {
          await knex(T_POST).where({ id }).update({ estado: "descartada", notas: "Esperó turno más de 4 días (tope de publicaciones por día).", updated_at: knex.fn.now() })
          continue
        }
        const cuando = hoy.length >= ritmo.max ? new Date(Date.now() + 24 * 3600_000) : new Date(Date.now() + espera + 5 * 60_000)
        await knex(T_POST).where({ id }).update({ programada_para: dentroDeHorario(cuando, cfg.horario, zonaDe(mercado)) })
        continue
      }
    }
    // Cada mercado publica dentro de su propio horario
    const zona = zonaDe(mercado)
    const hh = horaEn(new Date(), zona)
    if (hh < cfg.horario.desde || hh >= cfg.horario.hasta) {
      await knex(T_POST).where({ id }).update({ programada_para: dentroDeHorario(new Date(), cfg.horario, zona) })
      continue
    }
    await publicar(knex, id, logger, cuentasM || undefined)
    if (++n >= 5) break
  }
  await terminarPendientesIg(knex, logger).catch((e: Error) => logger?.warn?.(`[social] Instagram pendientes: ${e.message}`))
  return n
}

/** Vista de una publicación para el panel (con textos ya con su liga). */
export async function vistaPublicacion(knex: any, p: any) {
  const ligas = await knex(T_LIGA).where({ post_id: p.id }).select("codigo", "red", "grupo", "clics")
  const eventos = ligas.length
    ? await knex(T_EVENTO_S).whereIn("codigo", ligas.map((l: any) => l.codigo)).groupBy("codigo", "tipo").select("codigo", "tipo").count({ n: "*" }).sum({ valor: "valor" })
    : []
  return {
    ...p,
    ligas: ligas.map((l: any) => ({
      ...l,
      url: urlCorta(l.codigo),
      eventos: Object.fromEntries(eventos.filter((e: any) => e.codigo === l.codigo).map((e: any) => [e.tipo, Number(e.n)])),
    })),
  }
}

// ---------------------------------------------------------------------
// Resultados
// ---------------------------------------------------------------------

export async function metricas(knex: any, dias = 30) {
  await asegurarSocial(knex)
  const desde = knex.raw(`now() - (? || ' days')::interval`, [String(Math.max(1, Math.min(365, dias)))])
  const ev = await knex(`${T_EVENTO_S} as e`)
    .join(`${T_LIGA} as l`, "l.codigo", "e.codigo")
    .where("e.created_at", ">=", desde)
    .groupBy("l.red", "e.tipo")
    .select("l.red", "e.tipo")
    .count({ n: "*" })
    .sum({ valor: "e.valor" })
  const clics = await knex(`${T_EVENTO_S} as e`).join(`${T_LIGA} as l`, "l.codigo", "e.codigo").where("e.tipo", "clic").where("e.created_at", ">=", desde).groupBy("l.red").select("l.red").count({ n: "*" })
  const porRed: Record<string, any> = {}
  for (const r of [...Object.keys(REDES), "talleres"]) porRed[r] = { red: r, nombre: REDES[r as Red]?.nombre || "Difusión de los talleres", clics: 0, registro_cliente: 0, registro_taller: 0, solicitud: 0, venta: 0, ventas_mxn: 0 }
  for (const c of clics) if (porRed[c.red]) porRed[c.red].clics = Number(c.n)
  for (const e of ev) {
    if (!porRed[e.red] || e.tipo === "clic") continue
    porRed[e.red][e.tipo] = Number(e.n)
    if (e.tipo === "venta") porRed[e.red].ventas_mxn = Number(e.valor || 0)
  }
  // Comunidades (ligas con grupo) y publicaciones que más traen
  const grupos = await knex(`${T_LIGA} as l`)
    .leftJoin(`${T_EVENTO_S} as e`, function () {
      this.on("e.codigo", "=", "l.codigo").andOn("e.created_at", ">=", desde)
    })
    .whereNotNull("l.grupo")
    .groupBy("l.codigo", "l.grupo", "l.red")
    .select("l.codigo", "l.grupo", "l.red")
    .select(knex.raw(`count(*) filter (where e.tipo = 'clic') as clics`))
    .select(knex.raw(`count(*) filter (where e.tipo in ('registro_cliente','registro_taller','solicitud','venta')) as conversiones`))
    .orderBy("conversiones", "desc")
    .limit(30)
  const posts = await knex(`${T_POST} as p`)
    .join(`${T_LIGA} as l`, "l.post_id", "p.id")
    .leftJoin(`${T_EVENTO_S} as e`, function () {
      this.on("e.codigo", "=", "l.codigo").andOn("e.created_at", ">=", desde)
    })
    .groupBy("p.id", "p.titulo", "p.origen")
    .select("p.id", "p.titulo", "p.origen")
    .select(knex.raw(`count(*) filter (where e.tipo = 'clic') as clics`))
    .select(knex.raw(`count(*) filter (where e.tipo in ('registro_cliente','registro_taller','solicitud','venta')) as conversiones`))
    .orderBy("conversiones", "desc")
    .orderBy("clics", "desc")
    .limit(15)
  return {
    dias,
    por_red: Object.values(porRed).filter((r: any) => r.clics || r.registro_cliente || r.registro_taller || r.solicitud || r.venta),
    grupos: grupos.map((g: any) => ({ ...g, clics: Number(g.clics), conversiones: Number(g.conversiones), url: urlCorta(g.codigo) })),
    publicaciones: posts.map((p: any) => ({ ...p, clics: Number(p.clics), conversiones: Number(p.conversiones) })),
  }
}

/** Revisión semanal de integraciones: errores recientes y conexión con n8n. */
export async function revisarIntegraciones(knex: any, logger?: any) {
  await asegurarSocial(knex)
  const errores = await knex(T_POST).whereIn("estado", ["error", "parcial"]).where("updated_at", ">=", knex.raw("now() - interval '7 days'")).select("id", "titulo", "resultado")
  const prueba = await enviarAN8n({ red: "salud", texto: "", url: "" })
  const conN8n = prueba.ok || /desconocida|unknown/i.test(String(prueba.error || ""))
  const porRed: Record<string, string> = {}
  for (const e of errores) for (const [red, r] of Object.entries(e.resultado || {})) if (!(r as any).ok) porRed[red] = (r as any).error || "error"
  if ((!conN8n || Object.keys(porRed).length) && process.env.HETNA_LEADS_EMAIL) {
    await sendEmail({
      to: process.env.HETNA_LEADS_EMAIL,
      subject: "Social Hub: revisa las conexiones con redes",
      html:
        `<p>Revisión semanal del Social Hub.</p>` +
        (!conN8n ? `<p><b>No hay conexión con n8n</b>: ${esc(String(prueba.error || ""))}</p>` : "") +
        (Object.keys(porRed).length
          ? `<p>Redes con errores esta semana:</p><ul>${Object.entries(porRed).map(([r, e]) => `<li>${esc(REDES[r as Red]?.nombre || r)}: ${esc(String(e).slice(0, 200))}</li>`).join("")}</ul><p>Suele ser un permiso vencido: reconéctalo en n8n.</p>`
          : ""),
    }).catch(() => {})
  }
  logger?.info?.(`[social] revisión: n8n ${conN8n ? "ok" : "sin conexión"}, ${errores.length} con errores`)
  return { n8n: conN8n, errores: porRed }
}
