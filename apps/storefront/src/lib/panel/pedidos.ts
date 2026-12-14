// HETNA Panel: etiquetas de pago/envío de los pedidos y qué cuenta como
// "por surtir" (pagado y sin enviar). Lo usan Inicio y Pedidos.
export type Color = "verde" | "ambar" | "azul" | "rojo" | "gris"

export const PAGO: Record<string, [string, Color]> = {
  captured: ["Pagado", "verde"],
  authorized: ["Autorizado", "azul"],
  awaiting: ["Sin pagar", "ambar"],
  not_paid: ["Sin pagar", "ambar"],
  requires_action: ["Pago pendiente", "ambar"],
  refunded: ["Reembolsado", "gris"],
  partially_refunded: ["Reembolso parcial", "gris"],
  canceled: ["Cancelado", "rojo"],
}

export const ENVIO: Record<string, [string, Color]> = {
  not_fulfilled: ["Por surtir", "ambar"],
  partially_fulfilled: ["Parcial", "ambar"],
  fulfilled: ["Surtido", "azul"],
  shipped: ["Enviado", "azul"],
  partially_shipped: ["Envío parcial", "azul"],
  delivered: ["Entregado", "verde"],
  partially_delivered: ["Entrega parcial", "azul"],
  canceled: ["Cancelado", "gris"],
}

export const etiquetaPago = (s: string): [string, Color] => PAGO[s] || [s || "—", "gris"]
export const etiquetaEnvio = (s: string): [string, Color] => ENVIO[s] || [s || "—", "gris"]

type Basico = { status?: string; payment_status?: string; fulfillment_status?: string }

/** Pagado (o autorizado) y todavía sin surtir: lo que hay que mover hoy. */
export const porSurtir = (o: Basico) =>
  o.status !== "canceled" &&
  o.status !== "archived" &&
  ["captured", "authorized", "partially_captured"].includes(String(o.payment_status)) &&
  ["not_fulfilled", "partially_fulfilled"].includes(String(o.fulfillment_status))

/** Teléfono para wa.me: sólo dígitos; 10 dígitos de México → +52. */
export function telefonoWhatsApp(tel?: string | null): string {
  const d = String(tel || "").replace(/\D/g, "")
  if (d.length === 10) return `52${d}`
  if (d.length === 12 && d.startsWith("52")) return d
  if (d.length === 13 && d.startsWith("521")) return `52${d.slice(3)}`
  return d.length >= 8 ? d : ""
}
