// GET /store/customers/me/whatsapp/conversacion -> { verificado, numero?, mensajes: [{ de, texto, fecha, audio, persona }] }
// La plática de WhatsApp con HETNA del número verificado de ESTA cuenta (lib/whatsapp-historia).
import { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

import { historiaCliente } from "../../../../../../lib/whatsapp-historia"

export const GET = async (req: AuthenticatedMedusaRequest, res: MedusaResponse) => {
  const customerId = req.auth_context?.actor_id
  if (!customerId) return res.status(401).json({ message: "Inicia sesión." })
  res.json(await historiaCliente(req.scope.resolve(ContainerRegistrationKeys.PG_CONNECTION), { customer_id: customerId }))
}
