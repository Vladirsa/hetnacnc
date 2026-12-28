// @ts-nocheck
// Marketing HETNA — estadísticas de cada publicación y aprendizaje.
// Cada pocas horas se leen de Facebook e Instagram (vía n8n, ruta "metricas")
// el alcance, me gusta, comentarios, compartidos, guardados y vistas de lo
// publicado en los últimos 30 días; de YouTube, las vistas, me gusta y
// comentarios (con el Google conectado en el Estudio). Con eso se calcula qué formato, mercado y
// hora funcionan mejor en cada red; el agente de estrategia lo usa al llenar
// el plan semanal y el panel lo muestra en Resultados.
import { REDES, T_EVENTO_S, T_LIGA, T_POST, asegurarSocial, enviarAN8n, horaEn, zonaDe } from "./social-hub"

const n = (x: any) => (Number.isFinite(Number(x)) ? Number(x) : 0)

/** Intentos de campos por tipo de objeto (si una métrica no existe, se prueba la siguiente lista). */
export function camposPara(red: string, id: string): string[] {
  const base = "reactions.summary(total_count).limit(0),comments.summary(total_count).limit(0)"
  if (red === "instagram") return ["like_count,comments_count,insights.metric(reach,saved,shares,views)", "like_count,comments_count,insights.metric(reach,saved)", "like_count,comments_count"]
  if (red === "facebook") return id.includes("_") ? [`${base},shares,insights.metric(post_impressions_unique)`, `${base},shares`, base] : [base]
  return []
}

/** Id del objeto en la red: guardado al publicar o sacado de la liga. */
export function idDe(red: string, r: any): string | null {
  if (!r?.ok) return null
  if (r.id && /^[0-9_]+$/.test(String(r.id))) return String(r.id)
  if (red === "facebook") {
    const m = String(r.url || "").match(/facebook\.com\/([0-9]+(?:_[0-9]+)?)/)
    return m ? m[1] : null
  }
  return null
}

const metrica = (datos: any, nombre: string) => {
  const m = (datos?.insights?.data || []).find((x: any) => x.name === nombre)
  return n(m?.values?.[0]?.value ?? m?.total_value?.value)
}

/** YouTube (videos.list › statistics) al formato común. Un número oculto queda en null, nunca en cero. */
export function normalizarYoutube(s: any) {
  const o = (x: any) => (x == null || !Number.isFinite(Number(x)) ? null : Number(x))
  const e: any = { me_gusta: o(s?.likeCount), comentarios: o(s?.commentCount), compartidos: null, guardados: null, alcance: null, vistas: o(s?.viewCount) }
  e.interaccion = n(e.me_gusta) + n(e.comentarios) * 2
  return e
}

/** Convierte lo que regresa Graph a un formato común. */
export function normalizar(red: string, d: any) {
  const e: any = red === "instagram"
    ? { me_gusta: n(d.like_count), comentarios: n(d.comments_count), compartidos: metrica(d, "shares"), guardados: metrica(d, "saved"), alcance: metrica(d, "reach"), vistas: metrica(d, "views") }
    : { me_gusta: n(d.reactions?.summary?.total_count), comentarios: n(d.comments?.summary?.total_count), compartidos: n(d.shares?.count), guardados: 0, alcance: metrica(d, "post_impressions_unique"), vistas: 0 }
  // Puntos de interacción: lo que más pesa en los algoritmos (compartir y guardar) vale más
  e.interaccion = e.me_gusta + e.comentarios * 2 + e.compartidos * 3 + e.guardados * 3
  return e
}

export const formatoDe = (medios: any[]) => {
  const m = (medios || []).filter((x) => x?.url)
  if (m.some((x) => x.tipo === "video" || /\.(mp4|mov|webm)(\?|$)/i.test(String(x.url)))) return "video"
  if (m.length >= 2) return "carrusel"
  return m.length ? "imagen" : "texto"
}

/** Job: actualiza las estadísticas de lo publicado en los últimos 30 días. */
export async function actualizarEstadisticas(knex: any, logger?: any, limite = 40) {
  await asegurarSocial(knex)
  const posts = await knex(T_POST)
    .whereIn("estado", ["publicada", "parcial"])
    .where("publicada_en", ">=", knex.raw("now() - interval '30 days'"))
    .orderBy("publicada_en", "desc")
    .limit(200)
    .select("id", "resultado", "estadisticas")
  let leidas = 0
  for (const p of posts) {
    if (leidas >= limite) break
    const est = { ...(p.estadisticas || {}) }
    let cambio = false
    for (const red of ["facebook", "instagram"]) {
      const id = idDe(red, p.resultado?.[red])
      if (!id) continue
      // Cada publicación se lee como mucho cada 6 horas
      if (est[red]?.en && Date.now() - new Date(est[red].en).getTime() < 6 * 3600_000) continue
      // Si falta un permiso (p. ej. instagram_manage_insights) o una métrica ya no
      // existe, se prueba con menos campos; sólo se avisa si fallan todos
      let ultimo = ""
      for (const campos of camposPara(red, id)) {
        const r: any = await enviarAN8n({ red: "metricas", objeto: id, campos, texto: "" })
        if (r.ok && r.datos) {
          est[red] = { ...normalizar(red, r.datos), en: new Date().toISOString() }
          cambio = true
          ultimo = ""
          break
        }
        ultimo = String(r.error || "sin respuesta")
        if (/fetch failed|timeout|abort|N8N_/i.test(ultimo)) break
      }
      if (ultimo) logger?.warn?.(`[social] estadísticas ${p.id} ${red}: ${ultimo}`)
      leidas++
    }
    if (cambio) await knex(T_POST).where({ id: p.id }).update({ estadisticas: JSON.stringify(est) })
  }
  const youtube = await actualizarYoutube(knex, posts, logger)
  return { leidas: leidas + youtube.leidas, youtube }
}

/** Vistas de YouTube de lo publicado: una sola consulta por cada 50 videos. Si falla, lo ya guardado se queda. */
export async function actualizarYoutube(knex: any, posts: { id: string; resultado?: any }[], logger?: any): Promise<{ leidas: number; conectado: boolean; error: string | null }> {
  const D = require("./fabrica/estudio-datos")
  try {
    if (!(await D.estadoGoogle(knex)).conectado) return { leidas: 0, conectado: false, error: null }
    const videos = posts.map((p) => ({ id: p.id, video: p.resultado?.youtube?.ok ? D.idYoutube(p.resultado.youtube) : null })).filter((x) => x.video)
    const numeros = videos.length ? await D.numerosYoutube(knex, videos.map((x) => x.video)) : {}
    let leidas = 0
    for (const { id, video } of videos) {
      const e = numeros[video] ? normalizarYoutube(numeros[video]) : null
      if (!e || e.vistas == null) continue
      // Se suma a lo de las otras redes sin pisarlo
      await knex(T_POST).where({ id }).update({ estadisticas: knex.raw(`coalesce(estadisticas, '{}'::jsonb) || ?::jsonb`, [JSON.stringify({ youtube: { ...e, en: new Date().toISOString() } })]) })
      leidas++
    }
    return { leidas, conectado: true, error: null }
  } catch (e) {
    const error = (e as Error).message.slice(0, 200)
    logger?.warn?.(`[social] estadísticas de YouTube: ${error}`)
    return { leidas: 0, conectado: true, error }
  }
}

/** Promedios por red y formato, mercado y hora; y frases con lo aprendido. */
export async function aprendizaje(knex: any, dias = 60) {
  await asegurarSocial(knex)
  const posts = await knex(T_POST)
    .whereNotNull("estadisticas")
    .where("publicada_en", ">=", knex.raw(`now() - (? || ' days')::interval`, [String(Math.max(7, Math.min(365, dias)))]))
    .select("id", "titulo", "medios", "mercado", "origen", "publicada_en", "estadisticas", "resultado", "emocion")
  const grupos: Record<string, any> = {}
  const sumar = (clave: string, base: any, e: any) => {
    const g = (grupos[clave] ??= { ...base, n: 0, interaccion: 0, alcance: 0 })
    g.n++
    g.interaccion += e.interaccion
    g.alcance += e.alcance
  }
  const mejores: any[] = []
  for (const p of posts) {
    const formato = formatoDe(p.medios)
    for (const [red, e] of Object.entries(p.estadisticas || {}) as any) {
      if (!e || !REDES[red]) continue
      const hora = horaEn(new Date(p.publicada_en), zonaDe(p.mercado))
      sumar(`f|${red}|${formato}`, { tipo: "formato", red, formato }, e)
      sumar(`m|${red}|${p.mercado || "mx"}`, { tipo: "mercado", red, mercado: p.mercado || "mx" }, e)
      sumar(`h|${red}|${hora}`, { tipo: "hora", red, hora }, e)
      sumar(`o|${red}|${p.origen}`, { tipo: "origen", red, origen: p.origen }, e)
      if (p.emocion) sumar(`e|${red}|${p.emocion}`, { tipo: "emocion", red, emocion: p.emocion }, e)
      mejores.push({ id: p.id, titulo: p.titulo, red, formato, mercado: p.mercado || "mx", url: p.resultado?.[red]?.url || null, ...e })
    }
  }
  const lista = Object.values(grupos).map((g: any) => ({ ...g, interaccion_media: +(g.interaccion / g.n).toFixed(1), alcance_medio: Math.round(g.alcance / g.n) }))
  const de = (tipo: string) => lista.filter((g) => g.tipo === tipo).sort((a, b) => b.interaccion_media - a.interaccion_media)
  // Frases: sólo con al menos 3 publicaciones por grupo, para no sacar conclusiones de un caso
  const resumen: string[] = []
  for (const red of ["instagram", "facebook", "youtube"]) {
    const f = de("formato").filter((g) => g.red === red && g.n >= 3)
    if (f.length >= 2 && f[f.length - 1].interaccion_media > 0) {
      const x = f[0].interaccion_media / f[f.length - 1].interaccion_media
      if (x >= 1.3) resumen.push(`En ${REDES[red].nombre}, ${f[0].formato} rinde ${x.toFixed(1)} veces más que ${f[f.length - 1].formato} (${f[0].n} y ${f[f.length - 1].n} publicaciones).`)
    }
    const h = de("hora").filter((g) => g.red === red && g.n >= 3)
    if (h.length >= 2) resumen.push(`En ${REDES[red].nombre}, la mejor hora ha sido las ${h[0].hora}:00 (hora local del mercado).`)
    const em = de("emocion").filter((g) => g.red === red && g.n >= 3)
    if (em.length >= 2) resumen.push(`En ${REDES[red].nombre}, la emoción que más conecta es "${em[0].emocion}".`)
    const m = de("mercado").filter((g) => g.red === red && g.n >= 3)
    if (m.length >= 2) resumen.push(`En ${REDES[red].nombre}, el mercado que más responde es ${m[0].mercado.toUpperCase()}.`)
  }
  // Lo que más importa: qué trajo pagos y registros (no sólo "me gusta"); el plan semanal lo lee
  const v = await ventasPorPublicacion(knex, Math.max(dias, 90)).catch(() => null)
  for (const f of (v?.publicaciones || []).filter((x: any) => x.pagos || x.pruebas || x.registros).slice(0, 3)) {
    const partes = [f.pagos ? `${f.pagos} pagos ($${Math.round(f.ingresos)})` : "", f.pruebas ? `${f.pruebas} pruebas del Cotizador` : "", f.registros ? `${f.registros} registros` : ""].filter(Boolean).join(", ")
    resumen.push(`Lo que más vende: "${String(f.titulo || "").slice(0, 70)}" trajo ${partes}. Haz más publicaciones con ese tema y ese enfoque.`)
  }
  return {
    dias,
    publicaciones: posts.length,
    por_formato: de("formato"),
    por_mercado: de("mercado"),
    por_hora: de("hora"),
    por_origen: de("origen"),
    por_emocion: de("emocion"),
    mejores: mejores.sort((a, b) => b.interaccion - a.interaccion).slice(0, 8),
    resumen,
  }
}

/** Lo que deja dinero (o registros) cada publicación: clics de su liga y lo que pasó después. */
export const TIPOS_VENTA = ["venta", "pago_cotizador", "compra_creditos"]
export async function ventasPorPublicacion(knex: any, dias = 90) {
  await asegurarSocial(knex)
  const d = String(Math.max(7, Math.min(365, dias)))
  const clics = await knex(`${T_LIGA} as l`)
    .join(`${T_POST} as p`, "p.id", "l.post_id")
    .where("p.created_at", ">=", knex.raw(`now() - (? || ' days')::interval`, [d]))
    .groupBy("l.post_id")
    .select("l.post_id")
    .sum({ clics: "l.clics" })
  const ev = await knex(`${T_EVENTO_S} as e`)
    .join(`${T_LIGA} as l`, "l.codigo", "e.codigo")
    .where("e.created_at", ">=", knex.raw(`now() - (? || ' days')::interval`, [d]))
    .whereNot("e.tipo", "clic")
    .groupBy("l.post_id", "e.tipo")
    .select("l.post_id", "e.tipo")
    .count({ n: "*" })
    .sum({ valor: "e.valor" })
  const ids = [...new Set([...clics.map((c: any) => c.post_id), ...ev.map((e: any) => e.post_id)])].filter(Boolean)
  if (!ids.length) return { dias: Number(d), publicaciones: [], totales: { clics: 0, registros: 0, pruebas: 0, pagos: 0, ingresos: 0 } }
  const posts = await knex(T_POST).whereIn("id", ids).select("id", "titulo", "fuente", "mercado", "publicada_en", "redes")
  const filas = posts.map((p: any) => {
    const e = ev.filter((x: any) => x.post_id === p.id)
    const n = (t: string) => Number(e.find((x: any) => x.tipo === t)?.n || 0)
    const ingresos = e.filter((x: any) => TIPOS_VENTA.includes(x.tipo)).reduce((s: number, x: any) => s + (Number(x.valor) || 0), 0)
    return {
      id: p.id, titulo: p.titulo, fuente: p.fuente, mercado: p.mercado, publicada_en: p.publicada_en,
      clics: Number(clics.find((c: any) => c.post_id === p.id)?.clics || 0),
      registros: n("registro_cliente") + n("registro_taller"),
      solicitudes: n("solicitud"),
      pruebas: n("prueba_cotizador"),
      pagos: n("venta") + n("pago_cotizador") + n("compra_creditos"),
      pagos_cotizador: n("pago_cotizador"),
      compras_creditos: n("compra_creditos"),
      ventas_tienda: n("venta"),
      ingresos: Math.round(ingresos * 100) / 100,
    }
  })
  filas.sort((a: any, b: any) => b.ingresos - a.ingresos || b.pagos - a.pagos || b.pruebas + b.registros - (a.pruebas + a.registros) || b.clics - a.clics)
  const suma = (k: string) => filas.reduce((s: number, f: any) => s + (f[k] || 0), 0)
  return { dias: Number(d), publicaciones: filas.slice(0, 50), totales: { clics: suma("clics"), registros: suma("registros"), pruebas: suma("pruebas"), pagos: suma("pagos"), ingresos: Math.round(suma("ingresos") * 100) / 100 } }
}

/**
 * Prueba A/B: 36 horas después de publicar la A, si rindió al menos la mediana
 * de su red (últimos 30 días) la B se descarta; si no, la B sale en su fecha.
 * La decisión queda guardada para aprender qué tipo de gancho funciona.
 */
export async function decidirAB(knex: any, logger?: any) {
  await asegurarSocial(knex)
  const listas = await knex(T_POST)
    .whereRaw(`ab->>'variante' = 'A' and ab->>'decision' is null`)
    .where("estado", "publicada")
    .where("publicada_en", "<=", knex.raw("now() - interval '36 hours'"))
    .limit(20)
    .select("id", "redes", "estadisticas", "ab")
  let n = 0
  for (const a of listas) {
    const red = (a.redes || [])[0]
    const ia = a.estadisticas?.[red]?.interaccion
    if (ia == null) continue // todavía sin estadísticas
    const otros = await knex(T_POST).where("estado", "publicada").where("publicada_en", ">=", knex.raw("now() - interval '30 days'")).whereRaw(`estadisticas->?->>'interaccion' is not null`, [red]).pluck(knex.raw(`(estadisticas->?->>'interaccion')::numeric`, [red]))
    const orden = otros.map(Number).sort((x: number, y: number) => x - y)
    const mediana = orden.length ? orden[Math.floor(orden.length / 2)] : 0
    const funciono = ia >= mediana
    await knex(T_POST).where({ id: a.id }).update({ ab: JSON.stringify({ ...a.ab, decision: funciono ? "A funcionó" : "A bajo la mediana", mediana, interaccion: ia }) })
    if (funciono) await knex(T_POST).where({ id: a.ab.pareja }).whereIn("estado", ["borrador", "programada"]).update({ estado: "descartada", notas: knex.raw(`coalesce(notas, '') || ?`, [`\n(A/B: el gancho A funcionó; esta variante no se publica)`]) })
    n++
  }
  if (n) logger?.info?.(`[social] A/B decididas: ${n}`)
  return n
}
