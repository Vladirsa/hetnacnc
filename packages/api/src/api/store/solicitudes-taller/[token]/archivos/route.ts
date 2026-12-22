// POST /store/solicitudes-taller/:token/archivos  { archivos: [{ clave, nombre, tamano }] }
// El cliente agrega archivos a una solicitud que ya mandó. Antes los sube con
// /store/solicitud-archivos, que revisa el contenido y el antivirus.
import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

import { ErrorArchivos, agregarArchivosCliente } from "../../../../../lib/archivos-cliente"

export const POST = async (req: MedusaRequest<{ archivos?: unknown }>, res: MedusaResponse) => {
  const logger = req.scope.resolve("logger") as any
  const knex = req.scope.resolve(ContainerRegistrationKeys.PG_CONNECTION) as any
  try {
    return res.status(201).json({ ok: true, ...(await agregarArchivosCliente(knex, String(req.params.token || ""), (req.body as any)?.archivos, logger)) })
  } catch (e) {
    if (e instanceof ErrorArchivos) return res.status(e.status).json({ message: e.message })
    logger.error(`[archivos-cliente] ${(e as Error).message}`)
    return res.status(500).json({ message: "No se pudo agregar tu archivo. Intenta de nuevo." })
  }
}
