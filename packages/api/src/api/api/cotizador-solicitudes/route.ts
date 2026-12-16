import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

import { cuentaDe, datosAlta, veSolicitudesDelPanel } from "../../../lib/cotizador-activar"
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
