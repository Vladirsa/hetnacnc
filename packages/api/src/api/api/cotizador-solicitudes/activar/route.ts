// POST https://hetnacnc.com/api/cotizador-solicitudes/activar  (sesión de Supabase del taller)
// Cuerpo: { confirmar: true, acepto_terminos?: "<versión vigente>" }
// El taller de la app activa su taller de HETNA con sus mismos datos (sin otra
// contraseña). Responde { cuenta } con el paso en que queda. Ver lib/cotizador-activar.ts.
import { randomBytes } from "crypto"

import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { createSellerAccountWorkflow } from "@mercurjs/core/workflows"
import { MercurModules } from "@mercurjs/types"

import { mandarConfirmacion } from "../../../../lib/alta-taller"
import { correoVincular, cuentaDe, datosAlta, ligaVincular, puedeMandar, usuarioLigado } from "../../../../lib/cotizador-activar"
import { ErrorSuscripcion } from "../../../../lib/cotizador-suscripciones"
import { sellerDeCorreos, tallerApp } from "../../../../lib/cotizador-solicitudes"
import { crearCuentaTaller } from "../../../../lib/cuenta-taller"
import { ipCliente } from "../../../../lib/ip-cliente"
import { TERMINOS_VERSION, aceptarTerminos, estadoRequisitos } from "../../../../lib/requisitos-vendedor"
import { sendEmail } from "../../../../lib/resend"
import { responderTaller } from "../../cotizador-catalogo/responder"
import { tokenDe } from "../../cotizador-suscripcion/respuesta"

export const POST = (req: MedusaRequest, res: MedusaResponse) =>
  responderTaller(req, res, "activar", async () => {
    const knex = req.scope.resolve(ContainerRegistrationKeys.PG_CONNECTION) as any
    const logger = req.scope.resolve("logger") as any
    const b = (req.body || {}) as { confirmar?: unknown; acepto_terminos?: unknown }
    if (b.confirmar !== true) throw new ErrorSuscripcion("Confirma que quieres activar tu taller.")
    const acepta = b.acepto_terminos === TERMINOS_VERSION
    if (b.acepto_terminos && !acepta) throw new ErrorSuscripcion("Los términos cambiaron. Vuelve a abrir esta pantalla.", 409)

    const { negocio, correo, usuarioId, seller: antes } = await tallerApp(knex, tokenDe(req))
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo)) throw new ErrorSuscripcion("Tu cuenta de la app no tiene un correo válido.")
    let seller = antes

    if (!seller) {
      // Tienda nueva: el suscriptor de seller.created le manda "confirma tu correo"
      if (!acepta) throw new ErrorSuscripcion("Para activar tu taller acepta los Términos para vendedores.")
      const r = await crearCuentaTaller(
        {
          auth: req.scope.resolve(Modules.AUTH) as any,
          tiendas: req.scope.resolve(MercurModules.SELLER) as any,
          crearCuenta: async (input) => (await createSellerAccountWorkflow(req.scope).run({ input: input as any })).result as any,
        },
        {
          ...datosAlta(negocio, correo),
          password: randomBytes(24).toString("base64url"),
          confiarCorreo: true,
          origen: "cotizador_app",
          metadata: { cotizador_usuarios: [usuarioId], cotizador_negocio: negocio.id },
        }
      )
      logger.info(`[cotizador-activar] ${correo}: ${r.estado}`)
      seller = await sellerDeCorreos(knex, [correo])
      // Su acceso ya es de otro taller (con otro correo): eso lo revisa HETNA
      if (!seller && r.estado === "existente") throw new ErrorSuscripcion("Tu correo ya entra al panel de otro taller de HETNA. Escríbenos por WhatsApp para revisarlo.", 409)
      if (!seller) throw new Error(`no quedó la tienda (${r.estado})`)
    } else if (!usuarioLigado(seller, usuarioId)) {
      // Ya tenía taller: el dueño del correo decide con la liga
      if (seller.status !== "suspended" && seller.status !== "terminated" && puedeMandar(`vincular:${seller.id}:${usuarioId}`)) {
        const liga = ligaVincular(seller.id, usuarioId, String(seller.email || correo))
        if (liga) {
          const r = await sendEmail({
            to: String(seller.email || correo),
            subject: "Usa tu taller de HETNA desde la app del Cotizador",
            html: correoVincular(seller.name || negocio.nombre || "", liga),
          })
          if (!r.sent) logger.warn(`[cotizador-activar] no se mandó la liga a ${correo}: ${r.reason}`)
        } else {
          logger.error("[cotizador-activar] sin secreto para firmar la liga de vincular (BAJA_SECRET)")
        }
      }
      return { cuenta: cuentaDe(seller, usuarioId, correo) }
    }

    const cuenta = cuentaDe(seller, usuarioId, correo)
    if (cuenta.estado === "falta_correo" && antes) {
      // Volvió a presionar "Activar": se le manda otra vez (mandarConfirmacion no repite en menos de un minuto)
      const r = await mandarConfirmacion(seller as any).catch((e: Error) => ({ sent: false, reason: e.message }))
      if (!r.sent) logger.warn(`[cotizador-activar] confirmación a ${correo}: ${r.reason}`)
    }
    if (acepta && !estadoRequisitos(seller).terminos.ok) {
      await aceptarTerminos(knex, seller.id, {
        version: TERMINOS_VERSION,
        ip: ipCliente(req as any),
        agente: String(req.headers["user-agent"] || ""),
        quien: `${correo} (app Cotizador)`,
      })
      seller = (await sellerDeCorreos(knex, [correo])) || seller
    }
    return { cuenta: cuentaDe(seller, usuarioId, correo) }
  })
