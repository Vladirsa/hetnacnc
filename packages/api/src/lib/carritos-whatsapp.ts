// Carritos abiertos que se entregan al flujo de n8n del recordatorio por
// WhatsApp (GET /admin/abandoned-carts). Aquí se decide a qué número se puede
// escribir, para que n8n no tenga que saberlo:
//
//   - Si el número escribió BAJA (hetna_whatsapp.avisos = false) no se manda:
//     se quita el teléfono del carrito y n8n lo salta. Antes n8n sólo miraba
//     shipping_address.phone y le escribía también a quien había pedido BAJA.
//   - Si el carrito no trae teléfono pero el cliente tiene su WhatsApp
//     verificado y con avisos activos, se usa ése.
import { normalizarNumero } from "./whatsapp"

export type Carrito = {
  customer_id?: string | null
  shipping_address?: { phone?: string | null } | null
  [k: string]: unknown
}

export function prepararCarritos<C extends Carrito>(
  carritos: C[],
  bajas: Set<string>,
  verificados: Map<string, string>
): (C & { shipping_address: { phone: string | null } })[] {
  return carritos.map((c) => {
    const propio = normalizarNumero(String(c.shipping_address?.phone || ""))
    const delCliente = c.customer_id ? verificados.get(c.customer_id) : undefined
    const numero = propio || delCliente || null
    const telefono: string | null = numero && !bajas.has(numero) ? (propio ? c.shipping_address?.phone ?? numero : numero) : null
    return { ...c, shipping_address: { ...(c.shipping_address || {}), phone: telefono } }
  })
}
