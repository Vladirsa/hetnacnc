import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

import { cuentaDe, datosAlta, mandarVincular, veSolicitudesDelPanel } from "../../../lib/cotizador-activar"
import { sendEmail } from "../../../lib/resend"
import { LIGA_ALTA_TALLER, comoTaller, lanzarSiError, solicitudesAvisadas, tallerApp } from "../../../lib/cotizador-solicitudes"
import { GET as panelSolicitudes } from "../../vendor/hetna-solicitudes/route"
import { responderTaller } from "../cotizador-catalogo/responder"
import { tokenDe } from "../cotizador-suscripcion/respuesta"

// GET https://hetnacnc.com/api/cotizador-solicitudes  (sesión de Supabase del taller)
//   -> { vinculado: true,  cuenta, taller, solicitudes, cupo, cobro_taller }   (las mismas del panel del taller)
//   -> { vinculado: false, cuenta, alta, solicitudes }                         (las que se le avisaron, vista pública)
// cuenta.estado dice en qué paso va para mandar su precio (lib/cotizador-activar.ts).
export const GET = (req: MedusaRequest, res: MedusaResponse) =>
  responderTaller(req, res, "solicitudes", async () => {
    const knex = req.scope.resolve(ContainerRegistrationKeys.PG_CONNECTION) as any
    const { negocio, correo, usuarioId, seller } = await tallerApp(knex, tokenDe(req))
    const cuenta = cuentaDe(seller, usuarioId, correo)
    if (seller && cuenta.estado === "por_vincular") {
      // Ya tenía taller con ese correo: le llega la liga para usarlo desde la app
      // (una vez al día; también a quien tiene la app sin el botón "Activar")
      const logger = req.scope.resolve("logger") as any
      mandarVincular(seller, usuarioId, negocio.nombre || "", sendEmail as any, 24 * 3600_000)
        .then((r) => !r.sent && r.reason !== "ya se mandó hace poco" && logger.warn(`[cotizador-activar] liga a ${correo}: ${r.reason}`))
        .catch((e: Error) => logger.warn(`[cotizador-activar] liga a ${correo}: ${e.message}`))
    }
    if (!seller || !veSolicitudesDelPanel(cuenta.estado)) {
      return {
        vinculado: false,
        cuenta,
        alta: LIGA_ALTA_TALLER, // versiones de la app sin "Activar mi taller"
        // Con lo que se crearía su taller (se le muestra antes de confirmar)
        datos_alta: datosAlta(negocio, correo),
        solicitudes: await solicitudesAvisadas(knex, negocio.id),
      }
    }
    const datos = lanzarSiError(await comoTaller(panelSolicitudes, req, seller.id, { query: { ocultas: req.query.ocultas === "1" ? "1" : "" } }))
    return { vinculado: true, cuenta, taller: { nombre: seller.name || negocio.nombre || "" }, ...datos }
  })
