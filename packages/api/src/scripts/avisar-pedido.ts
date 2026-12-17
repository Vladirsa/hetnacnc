// Le manda por WhatsApp al cliente de una solicitud el estado de su pedido y la
// liga para verlo (el mismo aviso que sale solo en cada etapa). Sirve para
// ponerse al corriente con quien recibió un mensaje viejo sin su liga.
//
//   cd /root/hetnacnc/packages/api
//   FOLIO=11 NODE_ENV=production bunx medusa exec ./src/scripts/avisar-pedido.ts
//
// Sin ENVIAR=1 sólo muestra el mensaje y si se podría mandar (el cliente tiene
// que haber confirmado su WhatsApp y no haber escrito BAJA).
import type { ExecArgs } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

import { textoEtapaWhatsapp } from "../lib/aviso-pedido-whatsapp"
import { avisarClienteWhatsapp } from "../lib/cliente-whatsapp"
import { T_SOLICITUD, folioTexto, ligaPropuestas } from "../lib/licitacion"
import { normalizarNumero, whatsappListo } from "../lib/whatsapp"

export default async function avisarPedido({ container }: ExecArgs) {
  const folio = Number(String(process.env.FOLIO || "").replace(/\D/g, ""))
  if (!folio) return console.log("✘ Falta FOLIO. Ejemplo: FOLIO=11 ... (o HET-00011)")
  const knex = container.resolve(ContainerRegistrationKeys.PG_CONNECTION)
  const s = await knex(T_SOLICITUD).where({ folio }).first()
  if (!s) return console.log(`✘ No existe la solicitud ${folioTexto(folio)}`)

  const base = textoEtapaWhatsapp(s, s.etapa, {}) || [
    `Su solicitud *${folioTexto(s.folio)}* sigue en proceso.`,
    "",
    `Su pedido: ${ligaPropuestas(s.token)}`,
  ].join("\n")
  const texto = [
    "Hola, le escribe HETNA CNC. El enlace de nuestro mensaje anterior no era el de su pedido; éste sí.",
    "",
    base,
  ].join("\n")

  const numero = normalizarNumero(s.contacto?.whatsapp || s.contacto?.telefono || "")
  console.log(`Solicitud ${folioTexto(s.folio)} · etapa ${s.etapa} · WhatsApp ${numero ? "…" + numero.slice(-4) : "sin número"}`)
  console.log(`WhatsApp confirmado: ${s.wa_confirmada_en ? "sí" : "NO (no se le puede escribir)"} · servicio listo: ${whatsappListo() ? "sí" : "NO"}\n`)
  console.log(texto + "\n")
  if (process.env.ENVIAR !== "1") return console.log("Sólo vista previa. Para mandarlo agrega ENVIAR=1")
  const ok = await avisarClienteWhatsapp(knex, s, texto)
  console.log(ok ? "✔ Enviado" : "✘ No se envió (revisa que haya WhatsApp confirmado y servicio activo)")
}
