import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { crearSuscripcionPaypal } from "../../../lib/cotizador-paypal"
import { crearSuscripcionStripe } from "../../../lib/cotizador-stripe"
import { crearSuscripcion, ErrorSuscripcion, preciosCotizador } from "../../../lib/cotizador-suscripciones"
import { responder, tokenDe } from "./respuesta"

// POST https://hetnacnc.com/api/cotizador-suscripcion  { plan, proveedor?, correo_pago?, periodo? }
// La app del Cotizador pide suscribirse; devuelve { url } para pagar.
// proveedor: "mercadopago" (México, MXN; por defecto), "paypal" (USD) o "stripe" (tarjeta, MXN).
// periodo: "mensual" (por defecto) o "anual" (12 meses al precio de 10; sólo Mercado Pago).
export const POST = (req: MedusaRequest, res: MedusaResponse) =>
  responder(req, res, () => {
    const b = (req.body || {}) as { plan?: string; proveedor?: string; correo_pago?: string; periodo?: string }
    const plan = String(b.plan || "")
    if (b.periodo === "anual" && b.proveedor && b.proveedor !== "mercadopago")
      throw new ErrorSuscripcion("El plan anual por ahora se paga con Mercado Pago.")
    if (b.proveedor === "paypal") return crearSuscripcionPaypal({ token: tokenDe(req), plan })
    if (b.proveedor === "stripe") return crearSuscripcionStripe({ token: tokenDe(req), plan })
    return crearSuscripcion({ token: tokenDe(req), plan, correoPago: b.correo_pago, periodo: b.periodo })
  })

// GET: precios en MXN y USD y qué medios de pago están activos (para la pantalla de planes)
export const GET = (req: MedusaRequest, res: MedusaResponse) => responder(req, res, async () => preciosCotizador())
