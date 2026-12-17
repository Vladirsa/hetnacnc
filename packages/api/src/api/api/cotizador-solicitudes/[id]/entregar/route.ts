import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

import { cuentaDe, veSolicitudesDelPanel } from "../../../../../lib/cotizador-activar"
import { ErrorSuscripcion } from "../../../../../lib/cotizador-suscripciones"
import { comoTaller, lanzarSiError, tallerApp } from "../../../../../lib/cotizador-solicitudes"
import { POST as avanceDelPanel } from "../../../../vendor/hetna-solicitudes/[id]/avance/route"
import { responderTaller } from "../../../cotizador-catalogo/responder"
import { tokenDe } from "../../../cotizador-suscripcion/respuesta"

// POST https://hetnacnc.com/api/cotizador-solicitudes/<id>/entregar  (sesión de Supabase del taller)
// Cuerpo: { paqueteria?, guia?, nota? }
// El taller marca el pedido como entregado desde la app, igual que en su panel
// (vendor/hetna-solicitudes/:id/avance, tipo "entregada"): sólo con el pago
// confirmado; el cliente ve la guía y puede confirmar que lo recibió.
export const POST = (req: MedusaRequest, res: MedusaResponse) =>
  responderTaller(req, res, "entregar", async () => {
    const knex = req.scope.resolve(ContainerRegistrationKeys.PG_CONNECTION) as any
    const { correo, usuarioId, seller } = await tallerApp(knex, tokenDe(req))
    const cuenta = cuentaDe(seller, usuarioId, correo)
    if (!seller || !veSolicitudesDelPanel(cuenta.estado)) throw new ErrorSuscripcion(cuenta.mensaje, 403)
    const id = String((req.params as any)?.id || "").slice(0, 80)
    const b = ((req.body as any) || {}) as Record<string, unknown>
    const texto = (v: unknown, max: number) => String(v ?? "").slice(0, max)
    const body = { tipo: "entregada", paqueteria: texto(b.paqueteria, 60), guia: texto(b.guia, 80), nota: texto(b.nota, 1000) }
    return lanzarSiError(await comoTaller(avanceDelPanel, req, seller.id, { params: { id }, body }))
  })
