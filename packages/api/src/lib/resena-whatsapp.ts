// El aviso de "califica lo que compraste" también por WhatsApp, a clientes que
// verificaron su número y no escribieron BAJA. Va junto con el correo (una sola
// vez por orden) y RESENA_WHATSAPP=off lo apaga.
import { T_WA, asegurarWhatsapp, enviarTexto, whatsappListo } from "./whatsapp"

export const resenaWhatsappActiva = () => whatsappListo() && (process.env.RESENA_WHATSAPP || "").toLowerCase() !== "off"

export function textoResenaWhatsapp(productos: { titulo: string; url: string }[]): string {
  const lista = productos.slice(0, 3).map((p) => `• ${p.titulo}: ${p.url}`).join("\n")
  return (
    "¡Hola! Somos HETNA CNC. ¿Qué te pareció lo que compraste?\n\n" +
    `Tu opinión ayuda a otros talleres a decidir. Calificarlo toma un minuto:\n${lista}\n\n` +
    "Gracias por tu compra. Si no quieres recibir estos mensajes, responde BAJA."
  )
}

/** Número verificado del cliente que acepta avisos (null si no hay). */
export async function numeroParaAvisos(knex: any, customerId: string): Promise<string | null> {
  await asegurarWhatsapp(knex)
  const f = await knex(T_WA)
    .where({ customer_id: customerId })
    .whereNotNull("verificado_en")
    .where((q: any) => q.where("avisos", true).orWhereNull("avisos"))
    .orderBy("verificado_en", "desc")
    .first("numero")
  return f?.numero || null
}

export async function mandarResenaWhatsapp(knex: any, customerId: string, productos: { titulo: string; url: string }[]): Promise<boolean> {
  if (!resenaWhatsappActiva() || !productos.length) return false
  const numero = await numeroParaAvisos(knex, customerId)
  if (!numero) return false
  await enviarTexto(numero, textoResenaWhatsapp(productos))
  return true
}
