// @ts-nocheck
// La plática de WhatsApp con HETNA en la cuenta del cliente (pedido de Vlado,
// 29 nov 2026: «que se agreguen las conversaciones en la cuenta de los clientes»).
//
// Sólo del número VERIFICADO de esa misma cuenta y desde historia_desde (30 días
// antes de verificarlo; si el número pasó de otra cuenta, desde ese momento),
// para que nadie vea lo que platicó otra persona con ese número.
// No incluye códigos de verificación (nunca se guardan en la plática).
import { T_WA, asegurarWhatsapp } from "./whatsapp"

const ROL: Record<string, "tu" | "hetna"> = { cliente: "tu", agente: "hetna", equipo: "hetna", aviso: "hetna" }

export async function historiaCliente(knex: any, d: { customer_id?: string | null; seller_id?: string | null }, limite = 300) {
  await asegurarWhatsapp(knex)
  const id = d.customer_id ? { customer_id: d.customer_id } : d.seller_id ? { seller_id: d.seller_id } : null
  if (!id) return { verificado: false, mensajes: [] }
  const f = await knex(T_WA).where(id).whereNotNull("verificado_en").orderBy("verificado_en", "desc").first()
  if (!f) return { verificado: false, mensajes: [] }
  const { T_MSG, asegurar } = require("./whatsapp-bot")
  await asegurar(knex)
  const desde = f.historia_desde || new Date(new Date(f.verificado_en).getTime() - 30 * 864e5)
  const filas = (await knex(T_MSG).where({ numero: f.numero }).where("created_at", ">=", desde).orderBy("id", "desc").limit(limite).select("rol", "texto", "created_at")) as any[]
  return {
    verificado: true,
    numero: f.numero,
    mensajes: filas.reverse().map((m) => ({
      de: ROL[m.rol] || "hetna",
      audio: String(m.texto).startsWith("🎤"),
      texto: String(m.texto).replace(/^🎤\s*/, ""),
      fecha: m.created_at,
      persona: m.rol === "equipo",
    })),
  }
}
