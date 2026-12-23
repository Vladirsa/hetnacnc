// @ts-nocheck
// Estudio — medición por video y aprendizaje.
//
// Medición: cada video del Estudio lleva una liga medida a hetnacnc.com con
// utm_source=<red>, utm_medium=social, utm_campaign=estudio y
// utm_content=<id del video>. La liga corta de la publicación (hetnacnc.com/r/…)
// cuenta el clic (visita) y manda a esa liga; el navegador recuerda de dónde
// llegó (storefront lib/hetna/origen-visita.ts) y lo manda con la cotización o
// el registro de taller. Aquí se junta todo por video. Lo que no se ha podido
// leer queda en null ("sin datos"), nunca en cero.
//
// Aprendizaje: el tema (y el tipo de gancho) del video del día se elige con lo
// que ha funcionado en los últimos 30 días: pesan más las cotizaciones y los
// registros, luego las visitas y al final la retención y las vistas. Siempre
// se explora (1 de cada 4 videos sale de los demás temas), nunca se repite el
// tema del día anterior y con menos de 5 videos medidos se rota parejo.
import { STORE_URL } from "../licitacion"
import { limpiarOrigen } from "../origen-visita"
import { TEMAS_CLIP, temaClipDe } from "./clips-reales"

export const CAMPANA_ESTUDIO = "estudio"
export const DIAS_APRENDIZAJE = 30
export const MIN_MEDIDOS = 5
export const EXPLORACION = 0.25
export const REDES_VIDEO = ["youtube", "instagram", "tiktok", "facebook"] as const
// Redes de las que sí se leen las vistas (social-estadisticas.ts)
const REDES_CON_VISTAS = ["instagram"]

/** Tipos de gancho, en el mismo orden que FORMULAS.ganchos (estudio.ts). */
export const GANCHOS = ["error", "pregunta", "resultado", "contradiccion", "numero", "suspenso"] as const

export const TEMA_GUION: Record<string, string> = {
  falla: "una falla o error común (de máquina, corte o material) y cómo resolverlo",
  principiante: "algo para quien apenas empieza en CNC: qué comprar, por dónde empezar o un error de novato",
  negocio: "el negocio del taller: cómo cobrar, cotizar, conseguir clientes o no perder dinero",
  consejo: "un consejo o truco práctico que ahorra tiempo o material",
  "antes-despues": "un antes y después: cómo estaba la pieza o el proceso y cómo quedó",
  taller: "la vida diaria de un taller: una historia corta con una enseñanza",
}

// ---------------------------------------------------------------------
// Liga medida (pura)
// ---------------------------------------------------------------------

const soloId = (v: unknown, max = 80) => String(v ?? "").toLowerCase().replace(/[^\w.\-]/g, "").slice(0, max)

/**
 * Liga a hetnacnc.com con los UTM del video. Sin `red` no lleva utm_source: la
 * liga corta de la publicación lo pone según la red donde se tocó. Sólo viaja
 * el id del video: nada de la persona.
 */
export function ligaVideo(videoId: string, red?: string | null, base = `${STORE_URL}/mx`) {
  const u = new URL(base)
  const r = soloId(red, 40)
  if (r) u.searchParams.set("utm_source", r)
  u.searchParams.set("utm_medium", "social")
  u.searchParams.set("utm_campaign", CAMPANA_ESTUDIO)
  u.searchParams.set("utm_content", soloId(videoId))
  return u.toString()
}

// ---------------------------------------------------------------------
// Medición por video (pura)
// ---------------------------------------------------------------------

export type MedicionVideo = {
  id: string
  tema: string | null
  gancho: string | null
  publicado: boolean
  vistas: number | null
  retencion: number | null // % que llegó al final (YouTube)
  visitas: number | null
  cotizaciones: number | null
  registros: number | null
}

export const temaDeVideo = (guion: any): string | null => {
  if (!guion?.tema && !guion?.titulo_seo) return null
  return TEMAS_CLIP.includes(guion.tema_clip) ? guion.tema_clip : temaClipDe(`${guion.tema || ""} ${guion.titulo_seo || ""}`)
}

const num = (x: any) => (Number.isFinite(Number(x)) ? Number(x) : 0)

/**
 * Junta lo medido de cada video. Las conversiones llegan por dos caminos que
 * casi siempre son la misma persona (la liga corta deja su marca y además los
 * UTM): de cada uno se toma el mayor, no la suma, para no contar doble.
 */
export function medirVideos(
  videos: { id: string; guion?: any; post_id?: string | null; retencion?: any }[],
  d: {
    posts?: { id: string; estado?: string; publicada_en?: any; estadisticas?: any }[]
    ligas?: { post_id: string; clics: any }[]
    eventos?: { post_id: string; tipo: string; n: any }[]
    solicitudes?: { trabajo?: any }[]
    prospectos?: { datos?: any }[]
  }
): MedicionVideo[] {
  const porUtm = (filas: any[], campo: string) => {
    const m: Record<string, number> = {}
    for (const f of filas || []) {
      const o = limpiarOrigen(f?.[campo]?.origen)
      if (o?.campana === CAMPANA_ESTUDIO && o.contenido) m[o.contenido] = (m[o.contenido] || 0) + 1
    }
    return m
  }
  const solUtm = porUtm(d.solicitudes || [], "trabajo")
  const regUtm = porUtm(d.prospectos || [], "datos")
  return videos.map((v) => {
    const post = v.post_id ? (d.posts || []).find((p) => p.id === v.post_id) : null
    const ligas = post ? (d.ligas || []).filter((l) => l.post_id === post.id) : []
    const ev = (t: string) => (post ? (d.eventos || []).filter((e) => e.post_id === post.id && e.tipo === t).reduce((s, e) => s + num(e.n), 0) : 0)
    const publicado = !!post && (ligas.length > 0 || !!post.publicada_en)
    const conVistas = REDES_CON_VISTAS.map((r) => post?.estadisticas?.[r]).filter((e) => e && e.vistas != null)
    const k = soloId(v.id)
    const final = v.retencion?.al_final
    return {
      id: v.id,
      tema: temaDeVideo(v.guion),
      gancho: GANCHOS.includes(v.guion?.gancho_estilo) ? v.guion.gancho_estilo : null,
      publicado,
      vistas: conVistas.length ? conVistas.reduce((s, e) => s + num(e.vistas), 0) : null,
      retencion: final != null && Number.isFinite(Number(final)) ? Number(final) : null,
      visitas: ligas.length ? ligas.reduce((s, l) => s + num(l.clics), 0) : null,
      cotizaciones: publicado ? Math.max(ev("solicitud"), solUtm[k] || 0) : null,
      registros: publicado ? ev("registro_cliente") + Math.max(ev("registro_taller"), regUtm[k] || 0) : null,
    }
  })
}

// ---------------------------------------------------------------------
// Puntaje y elección (puros)
// ---------------------------------------------------------------------

/** Puntos de un video: conversiones > visitas > retención y vistas. */
export function puntosVideo(m: Pick<MedicionVideo, "vistas" | "retencion" | "visitas" | "cotizaciones" | "registros">) {
  const conv = num(m.cotizaciones) + num(m.registros)
  return +(conv * 10 + num(m.visitas) + (num(m.retencion) / 100) * 2 + Math.log10(1 + num(m.vistas)) * 0.5).toFixed(3)
}

/** Promedio de puntos por tema (o por gancho) de los videos publicados. */
export function puntajePor(medidos: MedicionVideo[], campo: "tema" | "gancho" = "tema") {
  const m: Record<string, { clave: string; videos: number; puntos: number; visitas: number; cotizaciones: number; registros: number }> = {}
  for (const v of medidos) {
    const clave = v[campo]
    if (!v.publicado || !clave) continue
    const e = (m[clave] ??= { clave, videos: 0, puntos: 0, visitas: 0, cotizaciones: 0, registros: 0 })
    e.videos++
    e.puntos += puntosVideo(v)
    e.visitas += num(v.visitas)
    e.cotizaciones += num(v.cotizaciones)
    e.registros += num(v.registros)
  }
  return Object.values(m)
    .map((e) => ({ ...e, puntos: +(e.puntos / e.videos).toFixed(2) }))
    .sort((a, b) => b.puntos - a.puntos || b.videos - a.videos || a.clave.localeCompare(b.clave))
}

/** Azar repetible: la misma semilla da siempre la misma secuencia. */
export function azarCon(semilla: string | number) {
  let h = 2166136261
  for (const c of String(semilla)) h = Math.imul(h ^ c.charCodeAt(0), 16777619)
  let a = h >>> 0
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export type Eleccion = { clave: string; modo: "rotacion" | "mejor" | "exploracion" }

/**
 * Elige el tema (o gancho) del día.
 *  - Menos de `minimo` videos medidos, o nada con puntos: rotación pareja.
 *  - Si no: de los mejores (hasta 3) al azar según sus puntos; 1 de cada 4
 *    veces (`exploracion`, nunca menos de 20%) sale de los demás.
 *  - Nunca el mismo de la vez anterior (si hay más de un candidato).
 */
export function elegirConAprendizaje(o: {
  candidatos: readonly string[]
  puntajes: { clave: string; puntos: number }[]
  medidos: number
  ultimo?: string | null
  semilla: string | number
  minimo?: number
  exploracion?: number
}): Eleccion | null {
  const todos = [...o.candidatos]
  if (!todos.length) return null
  const libres = todos.length > 1 ? todos.filter((c) => c !== o.ultimo) : todos
  const rotar = (): Eleccion => {
    const i = todos.indexOf(String(o.ultimo))
    return { clave: i < 0 ? libres[0] : todos[(i + 1) % todos.length], modo: "rotacion" }
  }
  if (o.medidos < (o.minimo ?? MIN_MEDIDOS)) return rotar()
  const conPuntos = o.puntajes.filter((p) => p.puntos > 0 && libres.includes(p.clave)).sort((a, b) => b.puntos - a.puntos || a.clave.localeCompare(b.clave))
  // Los mejores: hasta 3, dejando siempre al menos uno fuera para explorar
  const mejores = conPuntos.slice(0, Math.max(1, Math.min(3, libres.length - 1)))
  if (!mejores.length) return rotar()
  const resto = libres.filter((c) => !mejores.some((m) => m.clave === c))
  const azar = azarCon(o.semilla)
  const explora = Math.max(0.2, Math.min(1, o.exploracion ?? EXPLORACION))
  if (resto.length && azar() < explora) return { clave: resto[Math.floor(azar() * resto.length) % resto.length], modo: "exploracion" }
  const total = mejores.reduce((s, m) => s + m.puntos, 0)
  let r = azar() * total
  for (const m of mejores) {
    r -= m.puntos
    if (r <= 0) return { clave: m.clave, modo: "mejor" }
  }
  return { clave: mejores[0].clave, modo: "mejor" }
}

/** "Qué está funcionando": mejor y peor tema. Sin datos suficientes, null (el panel no lo muestra). */
export function resumenAprendizaje(medidos: MedicionVideo[], minimo = MIN_MEDIDOS) {
  const publicados = medidos.filter((v) => v.publicado && v.tema)
  if (publicados.length < minimo) return null
  const temas = puntajePor(publicados, "tema")
  if (temas.length < 2 || temas[0].puntos <= temas[temas.length - 1].puntos) return null
  return { dias: DIAS_APRENDIZAJE, muestra: publicados.length, mejor: temas[0], peor: temas[temas.length - 1], temas }
}

// ---------------------------------------------------------------------
// Lectura de la base
// ---------------------------------------------------------------------

/** Lo medido de los videos del Estudio de los últimos `dias` días. */
export async function medicionEstudio(knex: any, dias = DIAS_APRENDIZAJE): Promise<MedicionVideo[]> {
  const E = require("./estudio")
  const { T_POST, T_LIGA, T_EVENTO_S } = require("../social-hub")
  await require("./estudio-datos").asegurarDatos(knex)
  const desde = new Date(Date.now() - dias * 86_400_000)
  const videos = await knex(E.T_ESTUDIO).where("created_at", ">=", desde).whereNotIn("tipo", ["explicativo", "explicativo_largo"]).orderBy("created_at", "desc").limit(200).select("id", "guion", "post_id", "retencion")
  const ids = videos.map((v: any) => v.post_id).filter(Boolean)
  if (!ids.length) return medirVideos(videos, {})
  const posts = await knex(T_POST).whereIn("id", ids).select("id", "estado", "publicada_en", "estadisticas")
  const ligas = await knex(T_LIGA).whereIn("post_id", ids).select("post_id", "clics")
  const eventos = await knex(`${T_EVENTO_S} as e`).join(`${T_LIGA} as l`, "l.codigo", "e.codigo").whereIn("l.post_id", ids).whereNot("e.tipo", "clic").groupBy("l.post_id", "e.tipo").select("l.post_id", "e.tipo").count({ n: "*" })
  const solicitudes = await knex(require("../licitacion").T_SOLICITUD).where("created_at", ">=", desde).whereRaw(`trabajo->'origen'->>'campana' = ?`, [CAMPANA_ESTUDIO]).select("trabajo").catch(() => [])
  const prospectos = await knex("hetna_taller_prospecto").where("created_at", ">=", desde).whereRaw(`datos->'origen'->>'campana' = ?`, [CAMPANA_ESTUDIO]).select("datos").catch(() => [])
  return medirVideos(videos, { posts, ligas, eventos, solicitudes, prospectos })
}

/** Tema y tipo de gancho para el video de hoy, según lo que ha funcionado. */
export async function temaDelDia(knex: any, semilla?: string) {
  const E = require("./estudio")
  const medidos = (await medicionEstudio(knex)).filter((v) => v.publicado)
  const ultimo = await knex(E.T_ESTUDIO).whereNotIn("tipo", ["explicativo", "explicativo_largo"]).whereIn("estado", ["listo", "haciendo"]).whereNotNull("guion").orderBy("created_at", "desc").first("guion")
  const s = semilla || E.diaMx()
  const tema = elegirConAprendizaje({ candidatos: TEMAS_CLIP, puntajes: puntajePor(medidos, "tema"), medidos: medidos.filter((v) => v.tema).length, ultimo: temaDeVideo(ultimo?.guion), semilla: `tema-${s}` })
  const gancho = elegirConAprendizaje({ candidatos: GANCHOS, puntajes: puntajePor(medidos, "gancho"), medidos: medidos.filter((v) => v.gancho).length, ultimo: ultimo?.guion?.gancho_estilo || null, semilla: `gancho-${s}` })
  return { tema: tema?.clave || null, gancho: gancho?.clave || null, modo: tema?.modo || null }
}
