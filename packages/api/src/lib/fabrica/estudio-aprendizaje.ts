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
import { GANCHOS_CURIOSIDAD, candidatosCuriosidad } from "./estudio-curiosidad"

export const CAMPANA_ESTUDIO = "estudio"
export const DIAS_APRENDIZAJE = 30
export const MIN_MEDIDOS = 5
export const EXPLORACION = 0.25
export const REDES_VIDEO = ["youtube", "instagram", "tiktok", "facebook"] as const
/**
 * Todas las redes donde sale el video del Estudio. Las que no están en REDES_VIDEO llevan el video
 * principal y no entran a la prueba de ganchos. Threads sólo si está conectado. YouTube va primero:
 * LinkedIn no recibe el video y enlaza al de YouTube (social-hub.ts → publicar).
 */
export const redesVideo = (o: { threads: boolean }) => [...REDES_VIDEO, "instagram_historia", ...(o.threads ? ["threads"] : []), "telegram", "linkedin"]
/** Textos de esas redes. Threads no pasa de 500 caracteres y nunca pierde la liga. */
export function textosExtra(g: { titulo_seo: string; descripcion: string }, etiqueta = "") {
  const sinLiga = String(g.descripcion || "").replace(/\{\{liga\}\}/g, "").trim()
  const completo = `${g.titulo_seo}\n\n${sinLiga}${etiqueta}\n\n{{liga}}`
  const cabe = 400 - g.titulo_seo.length - etiqueta.length
  const corto = sinLiga.length <= cabe ? sinLiga : `${sinLiga.slice(0, Math.max(0, cabe - 1)).replace(/\s+\S*$/, "")}…`
  return { telegram: completo, linkedin: completo, threads: `${g.titulo_seo}\n\n${corto}${etiqueta}\n\n{{liga}}` }
}
// Redes de las que sí se leen las vistas (social-estadisticas.ts)
const REDES_CON_VISTAS = ["instagram", "youtube"]

/** Tipos de gancho, en el mismo orden que FORMULAS.ganchos (estudio.ts). */
export const GANCHOS = ["error", "pregunta", "resultado", "contradiccion", "numero", "suspenso"] as const
/** Los de siempre y los del modo curiosidad: todo lo que se sabe medir (lo ya publicado sigue contando). */
export const TODOS_GANCHOS: readonly string[] = [...GANCHOS, ...GANCHOS_CURIOSIDAD]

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
      gancho: TODOS_GANCHOS.includes(v.guion?.gancho_estilo) ? v.guion.gancho_estilo : null,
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
// Tres ganchos por video (puro)
// ---------------------------------------------------------------------
//
// El mismo video sale con hasta 3 aperturas distintas (lo que se dice, el texto
// grande y la primera línea de la publicación), una por red. Como cada red sólo
// recibe una variante, la variante de una visita o conversión se sabe por
// (utm_content = id del video, utm_source = red): no hace falta otro parámetro
// y la medición por video sigue sumando igual.

export const MAX_VARIANTES = 3
const LETRAS = ["a", "b", "c"]
export type Variante = { id: string; estilo: string; redes: string[]; linea?: string; pantalla?: string; video_url?: string | null; motivo?: string | null }

/** Número de día (para rotar): cambia en 1 cada día. */
export const diaIndice = (dia: string) => Math.floor(Date.parse(dia) / 86_400_000) || 0

/**
 * Reparte los estilos entre las redes. Se hacen sólo las variantes que caben
 * (una por red, máximo 3) y el reparto se recorre un lugar cada día, para que
 * un estilo no quede siempre en la misma red (si no, se confundiría el efecto
 * del gancho con el de la red).
 */
export function asignarVariantes(estilos: readonly string[], redes: readonly string[], dia: number): Variante[] {
  const rs = [...new Set(redes)]
  const es = [...new Set(estilos.filter(Boolean))]
  const n = Math.min(MAX_VARIANTES, es.length, rs.length)
  if (n <= 0) return []
  const vs: Variante[] = es.slice(0, n).map((estilo, i) => ({ id: LETRAS[i], estilo, redes: [] }))
  const d = ((Math.floor(dia) % n) + n) % n
  rs.forEach((r, i) => vs[(i + d) % n].redes.push(r))
  return vs
}

/**
 * Si una variante no se pudo hacer o no pasó la revisión, sus redes salen con
 * la primera variante válida y queda anotado el motivo. Sin ninguna válida, null.
 */
export function repartirFallidas(variantes: Variante[], fallas: Record<string, string | null | undefined>) {
  const buena = variantes.find((v) => !fallas[v.id])
  if (!buena) return null
  const out = variantes.map((v) => ({ ...v, redes: [...v.redes] }))
  const b = out.find((v) => v.id === buena.id)!
  for (const v of out) {
    if (!fallas[v.id]) continue
    b.redes.push(...v.redes)
    v.redes = []
    v.video_url = null
    v.motivo = String(fallas[v.id]).slice(0, 300)
  }
  return { principal: b.id, variantes: out }
}

/** Variante que le toca a una red (la primera con video si la red no está repartida). */
export function varianteDeRed(variantes: Variante[] | null | undefined, red: string) {
  const vs = (variantes || []).filter((v) => v && v.redes?.length)
  return vs.find((v) => v.redes.includes(red)) || null
}

const palabras = (x: unknown) => String(x ?? "").trim().split(/\s+/).filter(Boolean)

/**
 * Revisa las aperturas alternativas que escribió la IA: una por estilo pedido,
 * cortas, y sin cifras, precios ni promesas que no estén en el resto del guion
 * (el gancho anuncia lo que el video enseña; no agrega nada).
 */
export function limpiarAperturas(aperturas: any, pedidos: readonly string[], guion: any): { estilo: string; narracion: string; pantalla: string }[] {
  const resto = [guion?.titulo_seo, guion?.descripcion, guion?.cta, ...(guion?.escenas || []).map((e: any) => e?.narracion)].join(" ").toLowerCase()
  const out: { estilo: string; narracion: string; pantalla: string }[] = []
  for (const estilo of pedidos) {
    const a = (Array.isArray(aperturas) ? aperturas : []).find((x: any) => x?.estilo === estilo)
    const narracion = String(a?.narracion || "").replace(/\s+/g, " ").trim()
    const pantalla = String(a?.pantalla || "").replace(/\s+/g, " ").trim()
    if (!narracion || !pantalla || palabras(narracion).length > 16 || palabras(pantalla).length > 8) continue
    const t = `${narracion} ${pantalla}`.toLowerCase()
    // Cifras de 2 o más dígitos, pesos, porcentajes y promesas: sólo si el guion ya las trae
    const nuevos = [...(t.match(/\d{2,}|[$%]|gratis|garant|descuento|oferta/g) || [])].filter((x) => !resto.includes(x))
    if (nuevos.length) continue
    out.push({ estilo, narracion, pantalla })
  }
  return out
}

/** Una publicación = un video en una red, con el gancho que le tocó. */
export type MedicionPub = {
  video: string
  variante: string
  estilo: string | null
  red: string
  publicado: boolean
  vistas: number | null
  retencion: number | null
  visitas: number | null
  cotizaciones: number | null
  registros: number | null
}

/**
 * Lo medido por publicación. Los videos de un solo gancho cuentan como una
 * variante en todas sus redes, para aprovechar lo ya publicado.
 */
export function medirVariantes(
  videos: { id: string; guion?: any; post_id?: string | null; retencion?: any }[],
  d: {
    posts?: { id: string; estado?: string; publicada_en?: any; estadisticas?: any }[]
    ligas?: { post_id: string; red?: string; clics: any }[]
    eventos?: { post_id: string; red?: string; tipo: string; n: any }[]
    solicitudes?: { trabajo?: any }[]
    prospectos?: { datos?: any }[]
  }
): MedicionPub[] {
  const porUtm = (filas: any[], campo: string) => {
    const m: Record<string, number> = {}
    for (const f of filas || []) {
      const o = limpiarOrigen(f?.[campo]?.origen)
      if (o?.campana === CAMPANA_ESTUDIO && o.contenido && o.fuente) m[`${o.contenido}|${o.fuente}`] = (m[`${o.contenido}|${o.fuente}`] || 0) + 1
    }
    return m
  }
  const solUtm = porUtm(d.solicitudes || [], "trabajo")
  const regUtm = porUtm(d.prospectos || [], "datos")
  const out: MedicionPub[] = []
  for (const v of videos) {
    const g = v.guion || {}
    const propias: Variante[] = Array.isArray(g.variantes) ? g.variantes.filter((x: any) => x?.redes?.length) : []
    const vs: Variante[] = propias.length ? propias : TODOS_GANCHOS.includes(g.gancho_estilo) ? [{ id: "a", estilo: g.gancho_estilo, redes: [...REDES_VIDEO] }] : []
    const post = v.post_id ? (d.posts || []).find((p) => p.id === v.post_id) : null
    for (const va of vs) {
      for (const red of va.redes) {
        const ligas = post ? (d.ligas || []).filter((l) => l.post_id === post.id && l.red === red) : []
        const ev = (t: string) => (post ? (d.eventos || []).filter((e) => e.post_id === post.id && e.red === red && e.tipo === t).reduce((s, e) => s + num(e.n), 0) : 0)
        const publicado = ligas.length > 0
        const k = `${soloId(v.id)}|${red}`
        const est = REDES_CON_VISTAS.includes(red) ? post?.estadisticas?.[red] : null
        const final = red === "youtube" ? v.retencion?.al_final : null
        out.push({
          video: v.id, variante: va.id, estilo: TODOS_GANCHOS.includes(va.estilo as any) ? va.estilo : null, red, publicado,
          vistas: est && est.vistas != null ? num(est.vistas) : null,
          retencion: final != null && Number.isFinite(Number(final)) ? Number(final) : null,
          visitas: publicado ? ligas.reduce((s, l) => s + num(l.clics), 0) : null,
          cotizaciones: publicado ? Math.max(ev("solicitud"), solUtm[k] || 0) : null,
          registros: publicado ? ev("registro_cliente") + Math.max(ev("registro_taller"), regUtm[k] || 0) : null,
        })
      }
    }
  }
  return out
}

/**
 * Puntos por tipo de gancho. Cada publicación se compara contra el promedio de
 * SU red (puntos ÷ promedio de la red) y luego se promedia por estilo: así una
 * red grande no decide sola, y 1.0 = lo normal en esa red.
 */
export function puntajeGanchos(pubs: MedicionPub[]) {
  const ok = pubs.filter((p) => p.publicado && p.estilo)
  const red: Record<string, { s: number; n: number }> = {}
  for (const p of ok) {
    const r = (red[p.red] ??= { s: 0, n: 0 })
    r.s += puntosVideo(p)
    r.n++
  }
  const m: Record<string, { clave: string; videos: number; puntos: number; vistas: number | null; visitas: number; cotizaciones: number; registros: number }> = {}
  for (const p of ok) {
    const media = red[p.red].s / red[p.red].n
    const e = (m[p.estilo!] ??= { clave: p.estilo!, videos: 0, puntos: 0, vistas: null, visitas: 0, cotizaciones: 0, registros: 0 })
    e.videos++
    e.puntos += media > 0 ? puntosVideo(p) / media : 0
    if (p.vistas != null) e.vistas = num(e.vistas) + num(p.vistas) // null = sin datos, no cero
    e.visitas += num(p.visitas)
    e.cotizaciones += num(p.cotizaciones)
    e.registros += num(p.registros)
  }
  return Object.values(m)
    .map((e) => ({ ...e, puntos: +(e.puntos / e.videos).toFixed(2) }))
    .sort((a, b) => b.puntos - a.puntos || b.videos - a.videos || a.clave.localeCompare(b.clave))
}

/**
 * Los estilos de gancho de mañana: los mejores más, siempre, al menos uno de
 * exploración. Con menos de `minimo` publicaciones medidas (o nada con puntos)
 * se rota parejo, empezando después del principal de la vez anterior.
 */
export function elegirGanchos(o: {
  candidatos: readonly string[]
  puntajes: { clave: string; puntos: number }[]
  medidos: number
  ultimo?: string | null
  semilla: string | number
  n?: number
  minimo?: number
}): Eleccion[] {
  const todos = [...o.candidatos]
  const n = Math.max(0, Math.min(o.n ?? MAX_VARIANTES, todos.length))
  if (!n) return []
  const rotar = (): Eleccion[] => {
    const i = todos.indexOf(String(o.ultimo))
    return Array.from({ length: n }, (_, k) => ({ clave: todos[(i + 1 + k) % todos.length], modo: "rotacion" as const }))
  }
  if (o.medidos < (o.minimo ?? MIN_MEDIDOS)) return rotar()
  const conPuntos = o.puntajes.filter((p) => p.puntos > 0 && todos.includes(p.clave)).sort((a, b) => b.puntos - a.puntos || a.clave.localeCompare(b.clave))
  if (!conPuntos.length) return rotar()
  // Los mejores ocupan todos los lugares menos uno (con una sola variante, ese lugar es del mejor)
  const mejores = conPuntos.slice(0, Math.max(1, n - 1)).map((m) => m.clave)
  const azar = azarCon(o.semilla)
  const resto = todos.filter((c) => !mejores.includes(c)).map((c) => ({ c, k: azar() })).sort((a, b) => a.k - b.k).map((x) => x.c)
  return [...mejores.map((clave) => ({ clave, modo: "mejor" as const })), ...resto.slice(0, n - mejores.length).map((clave) => ({ clave, modo: "exploracion" as const }))]
}

/** "Qué está funcionando" por tipo de gancho; misma regla que los temas (5 o más y diferencia real). */
export function resumenGanchos(pubs: MedicionPub[], minimo = MIN_MEDIDOS) {
  const ok = pubs.filter((p) => p.publicado && p.estilo)
  if (ok.length < minimo) return null
  const estilos = puntajeGanchos(ok)
  if (estilos.length < 2 || estilos[0].puntos <= estilos[estilos.length - 1].puntos) return null
  return { dias: DIAS_APRENDIZAJE, muestra: ok.length, mejor: estilos[0], peor: estilos[estilos.length - 1], estilos }
}

/** Cuál de los seis ganchos del modo curiosidad trae más; `resumen` es null mientras haya pocos datos. */
export function resumenCuriosidad(pubs: MedicionPub[], minimo = MIN_MEDIDOS) {
  const suyas = pubs.filter((p) => p.publicado && GANCHOS_CURIOSIDAD.includes(p.estilo as any))
  return { muestra: suyas.length, minimo, resumen: resumenGanchos(suyas, minimo) }
}

/** Para el panel: cada variante de un video con lo que ha traído (suma de sus redes; null = sin datos). */
export function variantesConMedicion(guion: any, pubs: MedicionPub[], videoId: string) {
  const vs: Variante[] = Array.isArray(guion?.variantes) ? guion.variantes : []
  if (vs.length < 2) return null
  const suma = (xs: MedicionPub[], k: "vistas" | "visitas" | "cotizaciones" | "registros") => {
    const con = xs.filter((x) => x[k] != null)
    return con.length ? con.reduce((s, x) => s + num(x[k]), 0) : null
  }
  return vs.map((v) => {
    const xs = pubs.filter((p) => p.video === videoId && p.variante === v.id)
    return {
      id: v.id, estilo: v.estilo, redes: v.redes || [], gancho: v.pantalla || null, linea: v.linea || null, motivo: v.motivo || null,
      publicado: xs.some((x) => x.publicado),
      vistas: suma(xs, "vistas"), retencion: xs.find((x) => x.retencion != null)?.retencion ?? null,
      visitas: suma(xs, "visitas"), cotizaciones: suma(xs, "cotizaciones"), registros: suma(xs, "registros"),
    }
  })
}

// ---------------------------------------------------------------------
// Lectura de la base
// ---------------------------------------------------------------------

/** Lo que se lee de la base para medir (videos, ligas por red, eventos, solicitudes y registros). */
async function datosMedicion(knex: any, dias = DIAS_APRENDIZAJE) {
  const E = require("./estudio")
  const { T_POST, T_LIGA, T_EVENTO_S } = require("../social-hub")
  await require("./estudio-datos").asegurarDatos(knex)
  const desde = new Date(Date.now() - dias * 86_400_000)
  const videos = await knex(E.T_ESTUDIO).where("created_at", ">=", desde).whereNotIn("tipo", ["explicativo", "explicativo_largo"]).orderBy("created_at", "desc").limit(200).select("id", "guion", "post_id", "retencion")
  const ids = videos.map((v: any) => v.post_id).filter(Boolean)
  if (!ids.length) return { videos, d: {} }
  const posts = await knex(T_POST).whereIn("id", ids).select("id", "estado", "publicada_en", "estadisticas")
  const ligas = await knex(T_LIGA).whereIn("post_id", ids).select("post_id", "red", "clics")
  const eventos = await knex(`${T_EVENTO_S} as e`).join(`${T_LIGA} as l`, "l.codigo", "e.codigo").whereIn("l.post_id", ids).whereNot("e.tipo", "clic").groupBy("l.post_id", "l.red", "e.tipo").select("l.post_id", "l.red", "e.tipo").count({ n: "*" })
  const solicitudes = await knex(require("../licitacion").T_SOLICITUD).where("created_at", ">=", desde).whereRaw(`trabajo->'origen'->>'campana' = ?`, [CAMPANA_ESTUDIO]).select("trabajo").catch(() => [])
  const prospectos = await knex("hetna_taller_prospecto").where("created_at", ">=", desde).whereRaw(`datos->'origen'->>'campana' = ?`, [CAMPANA_ESTUDIO]).select("datos").catch(() => [])
  return { videos, d: { posts, ligas, eventos, solicitudes, prospectos } }
}

/** Lo medido de los videos del Estudio de los últimos `dias` días. */
export async function medicionEstudio(knex: any, dias = DIAS_APRENDIZAJE): Promise<MedicionVideo[]> {
  const { videos, d } = await datosMedicion(knex, dias)
  return medirVideos(videos, d)
}

/** Lo medido de videos sueltos que no viven en la tabla del Estudio (los cortos): `[{ id, post_id }]`. */
export async function medicionSueltos(knex: any, videos: { id: string; post_id?: string | null }[]): Promise<MedicionVideo[]> {
  const { T_POST, T_LIGA, T_EVENTO_S } = require("../social-hub")
  const ids = videos.map((v) => v.post_id).filter(Boolean)
  if (!ids.length) return medirVideos(videos, {})
  const posts = await knex(T_POST).whereIn("id", ids).select("id", "estado", "publicada_en", "estadisticas")
  const ligas = await knex(T_LIGA).whereIn("post_id", ids).select("post_id", "red", "clics")
  const eventos = await knex(`${T_EVENTO_S} as e`).join(`${T_LIGA} as l`, "l.codigo", "e.codigo").whereIn("l.post_id", ids).whereNot("e.tipo", "clic").groupBy("l.post_id", "e.tipo").select("l.post_id", "e.tipo").count({ n: "*" })
  return medirVideos(videos, { posts, ligas, eventos })
}

/** Lo medido por video y por publicación (video × red, con su gancho), con una sola lectura. */
export async function medicionCompleta(knex: any, dias = DIAS_APRENDIZAJE): Promise<{ videos: MedicionVideo[]; pubs: MedicionPub[] }> {
  const { videos, d } = await datosMedicion(knex, dias)
  return { videos: medirVideos(videos, d), pubs: medirVariantes(videos, d) }
}

/**
 * Ganchos de hoy (pura): los de siempre o, en modo curiosidad, los seis nuevos. Sólo
 * cuenta lo medido de los candidatos: un modo recién prendido empieza rotando parejo.
 */
export function ganchosDelDia(o: { medidos: MedicionVideo[]; pubs: MedicionPub[]; tema?: string | null; ultimo?: string | null; semilla: string; n?: number; curiosidad?: boolean; por_tema?: Record<string, number> }): { gancho: string | null; ganchos?: string[] } {
  const candidatos: readonly string[] = o.curiosidad ? candidatosCuriosidad(o.tema, o.por_tema) : GANCHOS
  if ((o.n || 1) > 1) {
    const ok = o.pubs.filter((p) => p.publicado && p.estilo)
    const ganchos = elegirGanchos({ candidatos, puntajes: puntajeGanchos(ok), medidos: ok.filter((p) => candidatos.includes(p.estilo!)).length, ultimo: o.ultimo, semilla: `ganchos-${o.semilla}`, n: o.n })
    return { gancho: ganchos[0]?.clave || null, ganchos: ganchos.map((g) => g.clave) }
  }
  const gancho = elegirConAprendizaje({ candidatos, puntajes: puntajePor(o.medidos, "gancho"), medidos: o.medidos.filter((v) => candidatos.includes(v.gancho as any)).length, ultimo: o.ultimo, semilla: `gancho-${o.semilla}` })
  return { gancho: gancho?.clave || null }
}

/**
 * Tema y tipo de gancho para el video de hoy, según lo que ha funcionado. Con
 * `nGanchos` > 1 regresa además los estilos de las variantes (el primero es el principal).
 */
export async function temaDelDia(knex: any, semilla?: string, nGanchos = 1, o: { curiosidad?: boolean; por_tema?: Record<string, number> } = {}) {
  const E = require("./estudio")
  const { videos, pubs } = await medicionCompleta(knex)
  const medidos = videos.filter((v) => v.publicado)
  const ultimo = await knex(E.T_ESTUDIO).whereNotIn("tipo", ["explicativo", "explicativo_largo"]).whereIn("estado", ["listo", "haciendo"]).whereNotNull("guion").orderBy("created_at", "desc").first("guion")
  const s = semilla || E.diaMx()
  const tema = elegirConAprendizaje({ candidatos: TEMAS_CLIP, puntajes: puntajePor(medidos, "tema"), medidos: medidos.filter((v) => v.tema).length, ultimo: temaDeVideo(ultimo?.guion), semilla: `tema-${s}` })
  return { tema: tema?.clave || null, modo: tema?.modo || null, ...ganchosDelDia({ medidos, pubs, tema: tema?.clave, ultimo: ultimo?.guion?.gancho_estilo || null, semilla: s, n: nGanchos, ...o }) }
}
