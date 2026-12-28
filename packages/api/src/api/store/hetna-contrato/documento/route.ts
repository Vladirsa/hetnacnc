// GET /store/hetna-contrato/documento?tipo=taller|cliente[&formato=txt]  el vigente, público
// GET /store/hetna-contrato/documento?folio=CC-000123[&formato=txt]       el que aceptó este cliente
import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

import { listarAceptaciones } from "../../../../lib/contratos/aceptaciones"
import { anexoTarifas } from "../../../../lib/contratos/anexo"
import { responderAceptacion, responderPdf, responderTexto } from "../../../../lib/contratos/avisos"
import { filtroDelCliente } from "../../../../lib/contratos/cliente"
import { pdfContrato } from "../../../../lib/contratos/pdf"
import { CONTRATOS, textoPlano } from "../../../../lib/contratos/texto"

// El PDF vigente se arma una vez cada 10 minutos (la lista de precios puede cambiar)
const guardado = new Map<string, { hasta: number; pdf: Uint8Array }>()

export const GET = async (req: AuthenticatedMedusaRequest, res: MedusaResponse) => {
  const q = req.query as { tipo?: string; folio?: string; formato?: string }
  if (q.folio) {
    const knex = req.scope.resolve(ContainerRegistrationKeys.PG_CONNECTION) as any
    const f = await filtroDelCliente(knex, req.auth_context?.actor_id)
    if (!f) return res.status(401).json({ message: "Inicia sesión." })
    const [a] = await listarAceptaciones(knex, { ...f, tipo: "cliente", folio: String(q.folio), limite: 1 })
    return responderAceptacion(knex, res, a, q.formato)
  }
  if (q.tipo !== "taller" && q.tipo !== "cliente") return res.status(400).json({ message: "Falta el tipo de contrato." })
  const tipo = q.tipo
  const { version, es } = CONTRATOS[tipo]
  const nombre = `contrato-hetna-${tipo === "taller" ? "talleres" : "clientes"}-v${version}`
  res.setHeader("Cache-Control", "public, max-age=600")
  if (q.formato === "txt") return responderTexto(res, nombre, textoPlano(es, version))
  let g = guardado.get(tipo)
  if (!g || g.hasta < Date.now()) {
    const anexo = tipo === "taller" ? await anexoTarifas(req.scope) : null
    g = { hasta: Date.now() + 600_000, pdf: await pdfContrato({ tipo, version, texto: es, anexo }) }
    guardado.set(tipo, g)
  }
  return responderPdf(res, nombre, g.pdf)
}
