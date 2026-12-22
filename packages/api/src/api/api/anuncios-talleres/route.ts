// GET /api/anuncios-talleres → anuncios listos para publicar en grupos de CNC
// (Facebook, WhatsApp, etc.) de las solicitudes que siguen abiertas.
// Lo lee el agente que publica en grupos: título, texto, imagen diseñada y
// liga. Es público: sólo trae el resumen que ya sale en redes (sin nombre,
// contacto ni archivos del cliente).
//   ?dias=7 (1 a 30) · ?formato=texto (uno tras otro, para copiar y pegar)
import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

import { anunciosAbiertos } from "../../../lib/anuncios-solicitudes"

export const GET = async (req: MedusaRequest, res: MedusaResponse) => {
  const knex = req.scope.resolve(ContainerRegistrationKeys.PG_CONNECTION) as any
  const dias = Math.max(1, Math.min(30, Number(req.query.dias) || 7))
  const anuncios = await anunciosAbiertos(knex, dias)

  res.setHeader("Cache-Control", "public, max-age=300")
  if (req.query.formato === "texto") {
    res.setHeader("Content-Type", "text/plain; charset=utf-8")
    return res.status(200).send(
      anuncios.length
        ? anuncios.map((a) => `${a.texto}${a.imagen ? `\n\nImagen: ${a.imagen}` : ""}`).join("\n\n-----\n\n")
        : "Por ahora no hay solicitudes abiertas."
    )
  }
  res.json({ total: anuncios.length, anuncios })
}
