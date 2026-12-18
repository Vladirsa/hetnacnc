// PUT /vendor/hetna-gobierno/:id/documentos { listos: string[] }
// El taller marca cuáles documentos de la lista ya tiene listos para una
// licitación a la que ya se anotó. Sólo se guardan claves válidas de la lista
// (DOCUMENTOS_TIPICOS); cualquier otra cosa se ignora.
import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { guardarDocumentosListos } from "../../../../../lib/licitaciones-gobierno"
import { DOCUMENTOS_TIPICOS, claveDocumento } from "../../../../../lib/licitaciones-gobierno-avisos"

export const PUT = async (req: AuthenticatedMedusaRequest, res: MedusaResponse) => {
  const ctx = (req as any).seller_context as { seller_id?: string } | undefined
  const sellerId = ctx?.seller_id
  if (!sellerId) return res.status(401).json({ message: "Vuelve a iniciar sesión." })

  const validas = new Set(DOCUMENTOS_TIPICOS.map((d) => claveDocumento(d.doc)))
  const crudo = (req.body as any)?.listos
  const listos = Array.isArray(crudo) ? Array.from(new Set(crudo.map(String).filter((c) => validas.has(c)))) : []

  const knex = req.scope.resolve(ContainerRegistrationKeys.PG_CONNECTION) as any
  try {
    await guardarDocumentosListos(knex, { licitacionId: String(req.params.id), sellerId, listos })
    res.json({ ok: true, listos })
  } catch (e) {
    res.status(400).json({ message: (e as Error).message })
  }
}
