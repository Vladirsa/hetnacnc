// POST https://hetnacnc.com/api/cotizador-solicitudes/tarjeta { proveedor?: "stripe" | "mercadopago" }
// Liga para verificar la tarjeta (lo que pide el panel para cotizar) desde la
// app. Al terminar regresa a /tarjeta-lista. Ver lib/cotizador-activar.ts.
import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

import { REGRESO_TARJETA, cuentaDe } from "../../../../lib/cotizador-activar"
import { ErrorSuscripcion } from "../../../../lib/cotizador-suscripciones"
import { tallerApp } from "../../../../lib/cotizador-solicitudes"
import { estadoRequisitos, ligaMercadoPago, ligaStripe } from "../../../../lib/requisitos-vendedor"
import { responderTaller } from "../../cotizador-catalogo/responder"
import { tokenDe } from "../../cotizador-suscripcion/respuesta"

export const POST = (req: MedusaRequest, res: MedusaResponse) =>
  responderTaller(req, res, "tarjeta", async () => {
    const knex = req.scope.resolve(ContainerRegistrationKeys.PG_CONNECTION) as any
    const { correo, usuarioId, seller } = await tallerApp(knex, tokenDe(req))
    const cuenta = cuentaDe(seller, usuarioId, correo)
    if (!seller || cuenta.estado !== "falta_tarjeta") throw new ErrorSuscripcion(cuenta.mensaje, 409)
    const metodos = estadoRequisitos(seller).metodos
    const pedido = String((req.body as any)?.proveedor || "")
    // Stripe primero: verifica sin cobrar
    const usarStripe = pedido === "stripe" || (pedido !== "mercadopago" && metodos.stripe)
    try {
      return { url: usarStripe ? await ligaStripe(seller, REGRESO_TARJETA) : await ligaMercadoPago(seller, REGRESO_TARJETA) }
    } catch (e) {
      if ((e as any).status) throw new ErrorSuscripcion((e as Error).message, (e as any).status)
      throw e
    }
  })
