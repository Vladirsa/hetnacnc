// Archivo de pagos para el banco con lo que se le debe hoy a cada taller.
//   GET /admin/hetna-saldos/archivo -> { csv, filas, omitidos, total }
// No marca nada como pagado: después de transferir, se marca en Pagos a talleres.
import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { archivoACsv, armarArchivoPagos } from "../../../../lib/archivo-pagos"
import { saldosPorTaller } from "../../../../lib/saldos-por-taller"

export const GET = async (req: MedusaRequest, res: MedusaResponse) => {
  const r = armarArchivoPagos(await saldosPorTaller(req.scope))
  res.json({ csv: archivoACsv(r.filas), filas: r.filas.map(({ seller_id, nombre, monto }) => ({ seller_id, nombre, monto })), omitidos: r.omitidos, total: r.total })
}
