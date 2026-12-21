// Anuncios listos para publicar en grupos: solicitudes abiertas y el post de
// métricas del mes. Los comparten /api/anuncios-talleres (público) y /api/muse.
import { T_SOLICITUD } from "./licitacion"
import { T_POST, textoBase } from "./social-hub"
import { materialClaro, resumenRedes } from "./licitacion-privacidad"

export type AnuncioGrupo = {
  id: string
  tipo: "taller" | "proveedor" | "metricas"
  titulo: string
  texto: string
  imagen: string | null
  liga: string | null
  publicado: string | Date
  cierra: string | Date | null
}

const json = (v: any) => (typeof v === "string" ? (() => { try { return JSON.parse(v) } catch { return null } })() : v)

/** Anuncios de solicitudes abiertas + el de métricas del mes (el de la ruta pública y el de Muse). */
export async function anunciosAbiertos(knex: any, dias: number) {
  const filas = (await knex(`${T_POST} as p`)
    .join(`${T_SOLICITUD} as s`, "s.id", "p.origen_id")
    .where("p.origen", "licitacion")
    .where("s.estado", "abierta")
    .where("p.created_at", ">=", knex.raw(`now() - (? || ' days')::interval`, [String(dias)]))
    .orderBy("p.created_at", "desc")
    .limit(50)
    .select("p.id", "p.titulo", "p.texto_base", "p.medios", "p.url_destino", "p.created_at", "s.cierra_en", "s.trabajo", "s.privacidad", "s.contacto", "s.tipo")
    .catch(() => [])) as any[]

  const anuncios: AnuncioGrupo[] = filas.map((p) => {
    // El texto se arma al momento con la plantilla vigente (título que llama
    // a los talleres del estado), también para anuncios creados antes.
    const s = { trabajo: json(p.trabajo) || {}, privacidad: json(p.privacidad), contacto: json(p.contacto), tipo: p.tipo }
    const resumen = resumenRedes(s)
    // Mismo lugar y mismos datos que ya permite mostrar el resumen (respeta la privacidad)
    const lugar = (resumen.match(/Ubicación: ([^.]+)\./) || [])[1] || ""
    const mat = materialClaro(s.trabajo.material)
    const titulo = s.trabajo.servicio ? [s.trabajo.servicio, mat].filter(Boolean).join(" - ") : mat ? `Trabajo - ${mat}` : "Trabajo de fabricación CNC"
    const texto = textoBase("licitacion", { titulo, lugar, resumen, tipo: p.tipo }).replace(/\{\{liga\}\}/g, p.url_destino || "")
    const imagen = (json(p.medios) || []).find((m: any) => m?.url && m.tipo !== "video")?.url || null
    return {
      id: p.id,
      tipo: p.tipo === "suministro" ? "proveedor" : "taller",
      titulo: texto.split("\n").find((l) => l.trim()) || p.titulo,
      texto,
      imagen,
      liga: p.url_destino,
      publicado: p.created_at,
      cierra: p.cierra_en,
    }
  })

  // El anuncio del mes «HETNA CNC en números» (lib/metricas-extranjeros): una vez en cada grupo
  const metricas = (await knex(T_POST)
    .where({ fuente: "metricas" })
    .where("created_at", ">=", knex.raw("now() - interval '7 days'"))
    .orderBy("created_at", "desc")
    .first("id", "titulo", "texto_base", "medios", "url_destino", "created_at")
    .catch(() => null)) as any
  if (metricas) {
    const texto = String(metricas.texto_base || "").replace(/\{\{liga\}\}/g, metricas.url_destino || "")
    anuncios.push({
      id: metricas.id,
      tipo: "metricas",
      titulo: texto.split("\n").find((l) => l.trim()) || metricas.titulo,
      texto,
      imagen: (json(metricas.medios) || []).find((m: any) => m?.url && m.tipo !== "video")?.url || null,
      liga: metricas.url_destino,
      publicado: metricas.created_at,
      cierra: null,
    })
  }
  return anuncios
}
