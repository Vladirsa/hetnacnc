// GET /admin/hetna-solicitudes/:id
// Detalle para el dashboard: historial completo (también las notas internas),
// propuestas, ligas de 1 hora a los archivos del cliente (registradas, ver
// lib/archivo-acceso) y quién ha bajado cada archivo.
import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

import { accesosDe, ligaArchivo } from "../../../../lib/archivo-acceso"
import { planosConLigas, planosDe } from "../../../../lib/licitacion-plano"
import { T_PROPUESTA, T_SOLICITUD, folioTexto } from "../../../../lib/licitacion"
import { asegurarPropuestaFormal } from "../../../../lib/licitacion-propuesta"
import { getSignedDownloadUrls } from "../../../../lib/backblaze"
import { NOMBRE_ETAPA, T_EVENTO, asegurarSeguimiento, type Etapa } from "../../../../lib/seguimiento"

export const GET = async (req: AuthenticatedMedusaRequest, res: MedusaResponse) => {
  const knex = req.scope.resolve(ContainerRegistrationKeys.PG_CONNECTION) as any
  await asegurarSeguimiento(knex)
  await asegurarPropuestaFormal(knex) // columna adjuntos de las propuestas
  const s = await knex(T_SOLICITUD).where({ id: String(req.params.id) }).first()
  if (!s) return res.status(404).json({ message: "Solicitud no encontrada." })

  const [eventos, propuestas] = await Promise.all([
    knex(T_EVENTO).where({ solicitud_id: s.id }).orderBy("created_at", "asc").select("*"),
    knex(`${T_PROPUESTA} as p`)
      .join("seller as v", "v.id", "p.seller_id")
      .where("p.solicitud_id", s.id)
      .orderBy("p.precio", "asc")
      .select("p.id", "p.precio", "p.dias", "p.incluye_envio", "p.condiciones", "p.estado", "p.adjuntos", "v.name as taller", "v.email as taller_email"),
  ])

  const adminId = String((req as any).auth_context?.actor_id || "admin")
  const archivos: { clave: string; nombre: string; tamano: number; url: string | null }[] = []
  for (const a of s.trabajo?.archivos || []) {
    archivos.push({ clave: a.clave, nombre: a.nombre, tamano: a.tamano, url: ligaArchivo({ s: s.id, k: a.clave, a: "hetna", i: adminId }) })
  }
  const accesos = await accesosDe(knex, s.id).catch(() => [])

  res.json({
    folio: folioTexto(s.folio),
    archivos,
    // Planos del taller y qué respondió el cliente: la prueba si hay reclamo
    planos: await (async () => {
      const crudo = new Map(((await planosDe(knex, s.id)) as any[]).map((f) => [f.id, f]))
      return (await planosConLigas(knex, s.id)).map((p) => ({ ...p, sha256: crudo.get(p.id)?.sha256 || null, ip: crudo.get(p.id)?.ip || null }))
    })().catch(() => []),
    archivos_borrados_en: s.trabajo?.archivos_borrados_en || null,
    accesos: (accesos as any[]).map((x) => ({
      fecha: x.created_at, archivo: x.nombre, quien: x.actor_nombre || x.actor, actor: x.actor, accion: x.accion, ip: x.ip,
    })),
    eventos: (eventos as any[]).map((e) => ({
      fecha: e.created_at,
      etapa: e.etapa,
      etapa_nombre: e.etapa ? NOMBRE_ETAPA[e.etapa as Etapa] || e.etapa : null,
      actor: e.actor,
      nota: e.nota,
      visible_cliente: e.visible_cliente,
    })),
    // Con los archivos que el taller adjuntó (PDF de cotización, fotos), con liga de 1 hora
    propuestas: await (async () => {
      const lista = propuestas as any[]
      const claves = lista.flatMap((p) => (Array.isArray(p.adjuntos) ? p.adjuntos : []).map((a: any) => a.clave))
      const ligas = claves.length ? await getSignedDownloadUrls(claves, 3600).catch(() => new Map<string, string>()) : new Map<string, string>()
      return lista.map((p) => ({
        ...p,
        precio: Number(p.precio),
        adjuntos: (Array.isArray(p.adjuntos) ? p.adjuntos : []).map((a: any) => ({ nombre: a.nombre, tamano: a.tamano, url: ligas.get(a.clave) || null, contacto: Array.isArray(a.contacto) ? a.contacto : [] })),
      }))
    })(),
  })
}
