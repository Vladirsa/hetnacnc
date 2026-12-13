import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { guardarOpciones, leerAjustes, quitarAjustes } from "../../../../lib/cotizacion-ajustable"
import { responder, tokenDe } from "../../cotizador-suscripcion/respuesta"

// /api/cotizacion-ajustes/<id de la cotización>  (sesión de Supabase del taller)
//   GET     opciones, versión actual e historial de versiones del cliente
//   PUT     { opciones }  la hace ajustable (material, tamaño, trabajos, cantidad, extras, anticipo mínimo)
//   DELETE  deja de ser ajustable (las partidas se quedan como estén)
export const GET = (req: MedusaRequest, res: MedusaResponse) =>
  responder(req, res, () => leerAjustes(tokenDe(req), String(req.params.id || "")))

export const PUT = (req: MedusaRequest, res: MedusaResponse) =>
  responder(req, res, () => guardarOpciones(tokenDe(req), String(req.params.id || ""), ((req.body || {}) as any).opciones))

export const DELETE = (req: MedusaRequest, res: MedusaResponse) =>
  responder(req, res, () => quitarAjustes(tokenDe(req), String(req.params.id || "")))
