// GET /api/muse/publicaciones → lo que Muse puede publicar hoy (con su token).
//   ?destino=Nombre del grupo  → sin lo que ya se publicó (o se omitió) ahí
//   ?red=grupos_facebook|linkedin|instagram|reddit|threads|whatsapp → trae `texto_red`
//   ?token=...  sólo si Muse no puede mandar cabeceras (mejor x-muse-token)
import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

import { anunciosAbiertos } from "../../../../lib/anuncios-solicitudes"
import { servicioBlog } from "../../../../lib/blog"
import { adaptarSinIa, REDES, type Red } from "../../../../lib/social-hub"
import {
  asegurarMuse, conImagenPrimero, destinosPor, pendientesEn, piezasDeArticulos, piezasDeHerramientas, porTemporada, REGLAS_MUSE, rotar, T_MUSE, tokenMuseValido, type FilaRegistro,
} from "../../../../lib/muse"

export const GET = async (req: MedusaRequest, res: MedusaResponse) => {
  if (!tokenMuseValido(req)) return res.status(401).json({ message: "No autorizado." })
  res.setHeader("Cache-Control", "private, no-store")
  const knex = req.scope.resolve(ContainerRegistrationKeys.PG_CONNECTION) as any
  const destino = String(req.query.destino || "").trim().slice(0, 120)
  const red = String(req.query.red || "") in REDES ? (String(req.query.red) as Red) : null

  await asegurarMuse(knex)
  const registros = (await knex(T_MUSE).where("created_at", ">=", knex.raw("now() - interval '120 days'")).select("item_id", "destino", "estado", "created_at").catch(() => [])) as FilaRegistro[]

  const solicitudes = await anunciosAbiertos(knex, 7)
  const articulos = (await servicioBlog(req.scope)
    .listLearningArticles({ published_at: { $ne: null } }, { take: 12, order: { published_at: "DESC" }, select: ["slug", "title", "excerpt", "cover_image_url"] })
    .catch(() => [])) as any[]
  // Primero lo de temporada (hasta 4, para dejar lugar al resto); lo que está fuera de fecha no sale
  const { temporada, resto } = porTemporada(piezasDeHerramientas())
  const evergreen = conImagenPrimero(rotar([...piezasDeArticulos(articulos), ...resto]))

  const donde = destinosPor(registros)
  const dar = <T extends { id: string; texto: string }>(xs: T[], evergreen: boolean) =>
    (destino ? pendientesEn(xs, registros, destino, evergreen) : xs).map((x) => ({
      ...x,
      ya_publicado_en: donde.get(x.id) || [],
      ...(red ? { texto_red: adaptarSinIa(x.texto, red) } : {}),
    }))

  res.json({
    reglas: REGLAS_MUSE,
    destino: destino || null,
    red,
    // Solicitudes abiertas y métricas del mes: traen talleres y proveedores
    solicitudes: dar(solicitudes, false),
    // Herramientas y artículos: traen clientes y comunidad
    contenido: [...dar(rotar(temporada), true).slice(0, 4), ...dar(evergreen, true)].slice(0, 12),
  })
}
