// GET  /admin/hetna-social/palabras -> palabras clave («Comenta GUÍA y te la mando»), conteos por regla y destinos sugeridos
// POST /admin/hetna-social/palabras { reglas?, tope_corrida?, tope_dia?, cta_estudio?, cta_texto? } -> guarda
import { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

import { asegurarComentarios } from "../../../../lib/social-comentarios"
import { leerConfig } from "../../../../lib/social-hub"
import { AVISO_PUBLICO, CTA_INICIAL, DESTINOS_SUGERIDOS, MENSAJE_INICIAL, ctaComentario, estadisticasPalabras, guardarPalabras, leerPalabras } from "../../../../lib/social-palabras"

async function vista(knex: any, cfg: Awaited<ReturnType<typeof leerPalabras>>) {
  await asegurarComentarios(knex)
  return {
    ...cfg,
    conteos: await estadisticasPalabras(knex, cfg.reglas),
    destinos: DESTINOS_SUGERIDOS,
    mensaje_inicial: MENSAJE_INICIAL,
    cta_inicial: CTA_INICIAL,
    aviso_publico: AVISO_PUBLICO,
    cta_hoy: ctaComentario(cfg),
    auto_respuestas: !!(await leerConfig(knex)).auto_respuestas,
  }
}

export const GET = async (req: AuthenticatedMedusaRequest, res: MedusaResponse) => {
  const knex = req.scope.resolve(ContainerRegistrationKeys.PG_CONNECTION)
  res.json(await vista(knex, await leerPalabras(knex)))
}

export const POST = async (req: AuthenticatedMedusaRequest, res: MedusaResponse) => {
  const knex = req.scope.resolve(ContainerRegistrationKeys.PG_CONNECTION)
  try {
    res.json(await vista(knex, await guardarPalabras(knex, req.body || {})))
  } catch (e) {
    if ((e as any)?.status === 400) return res.status(400).json({ message: (e as Error).message })
    throw e
  }
}
