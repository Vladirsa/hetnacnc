// GET https://hetnacnc.com/api/cotizador-solicitudes/tarjeta-lista?stripe=<sesión> | ?mp=1
// Regreso de la verificación de tarjeta iniciada desde la app. La sesión se
// consulta a Stripe (no se confía en la liga) y es idempotente; Mercado Pago
// confirma solo por su aviso (api/api/mp-tarjeta).
import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

import { pagina } from "../../../../lib/cotizador-activar"
import { esc } from "../../../../lib/licitacion"
import { confirmarStripe } from "../../../../lib/requisitos-vendedor"

const p = (t: string) => `<p style="line-height:1.5;color:#40403A">${esc(t)}</p>`

export const GET = async (req: MedusaRequest, res: MedusaResponse) => {
  const knex = req.scope.resolve(ContainerRegistrationKeys.PG_CONNECTION) as any
  const logger = req.scope.resolve("logger") as any
  const q = (req.query || {}) as Record<string, unknown>
  const stripe = String(q.stripe || "")
  let titulo = "Listo"
  let texto = "Regresa a la app del Cotizador y presiona \"Ya la verifiqué\"."
  if (stripe === "cancelado" || q.mp === "error") {
    titulo = "No se verificó la tarjeta"
    texto = "Regresa a la app e inténtalo otra vez, o usa otra tarjeta."
  } else if (stripe) {
    const r = await confirmarStripe(knex, stripe, logger).catch((e: Error) => {
      logger.error(`[cotizador-tarjeta] ${e.message}`)
      return { ok: false, motivo: "No pudimos revisar la verificación. Intenta en un momento." }
    })
    if (r.ok) titulo = "Tarjeta verificada"
    else {
      titulo = "No se verificó la tarjeta"
      texto = `${r.motivo || "Intenta otra vez."} Regresa a la app para intentarlo de nuevo.`
    }
  } else if (q.mp) {
    titulo = "Recibimos tu pago de verificación"
    texto = "En unos segundos queda lista y se te devuelve. Regresa a la app y presiona \"Ya la verifiqué\"."
  }
  res.setHeader("Content-Type", "text/html; charset=utf-8")
  res.setHeader("Cache-Control", "no-store")
  res.status(200).send(pagina(titulo, p(texto)))
}
