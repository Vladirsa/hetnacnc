import {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

import { prepararCarritos } from "../../../lib/carritos-whatsapp"
import { tienePagoPendiente } from "../../../lib/pago-pendiente"
import { asegurarWhatsapp, normalizarNumero, T_WA } from "../../../lib/whatsapp"

// Medusa no expone un "listar todos los carritos" en su Admin API (solo
// GET /admin/carts/:id, por carrito individual). Esta ruta existe para que
// el workflow de n8n de recordatorio de carrito abandonado por WhatsApp
// pueda traer los carritos abiertos en un solo request, igual que ya hace
// el job de email de carrito abandonado (src/jobs/abandoned-cart-reminder.ts)
// usando el query service directo.
//
// Sólo los que cambiaron en los últimos 8 días (n8n escribe entre 3 y 72 horas
// después): antes se traían TODOS los carritos abiertos de la historia.
// A qué número se puede escribir lo decide lib/carritos-whatsapp.ts (BAJA y
// WhatsApp verificado del cliente).
const VENTANA_MS = 8 * 24 * 60 * 60 * 1000

export const GET = async (
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse
) => {
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)

  const { data } = await query.graph({
    entity: "cart",
    fields: [
      "id",
      "email",
      "customer_id",
      "currency_code",
      "total",
      "metadata",
      "updated_at",
      "completed_at",
      "items.title",
      "items.quantity",
      "shipping_address.phone",
    ],
    filters: {
      completed_at: null,
      updated_at: { $gte: new Date(Date.now() - VENTANA_MS) },
    },
  })

  // A quien ya tiene su ficha de OXXO o SPEI no se le escribe «dejaste algo en tu carrito»
  const carts = (data as any[]).filter((c) => !tienePagoPendiente(c.metadata))

  const bajas = new Set<string>()
  const verificados = new Map<string, string>()
  try {
    const knex = req.scope.resolve(ContainerRegistrationKeys.PG_CONNECTION)
    await asegurarWhatsapp(knex)
    const numeros = [
      ...new Set(
        (carts as any[])
          .map((c) => normalizarNumero(String(c.shipping_address?.phone || "")))
          .filter(Boolean) as string[]
      ),
    ]
    const clientes = [...new Set((carts as any[]).map((c) => c.customer_id).filter(Boolean))]
    if (numeros.length || clientes.length) {
      const filas = await knex(T_WA)
        .select("numero", "customer_id", "avisos", "verificado_en")
        .where((q: any) => {
          if (numeros.length) q.orWhereIn("numero", numeros)
          if (clientes.length) q.orWhereIn("customer_id", clientes)
        })
      for (const f of filas) {
        if (f.avisos === false) bajas.add(f.numero)
        else if (f.customer_id && f.verificado_en) verificados.set(f.customer_id, f.numero)
      }
    }
  } catch (e) {
    // Sin la tabla de WhatsApp no se puede saber quién pidió BAJA: mejor no
    // mandar teléfonos que arriesgarse a escribirle a quien no quiere.
    req.scope.resolve("logger").warn(`[abandoned-carts] no pude revisar las BAJAS de WhatsApp: ${(e as Error).message}`)
    res.json({ carts: (carts as any[]).map((c) => ({ ...c, shipping_address: { ...(c.shipping_address || {}), phone: null } })) })
    return
  }

  res.json({ carts: prepararCarritos(carts as any[], bajas, verificados) })
}
