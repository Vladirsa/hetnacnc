// GET /store/maquinas/esquema -> tipos de máquina, campos de cada ficha, datos de la
// oferta y etiquetas. Lo usan el formulario del vendedor y la plantilla de Excel.
import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { CAMPOS_OFERTA, CATEGORIAS, ETIQUETAS, MAX_ETIQUETAS, MIN_FOTOS, camposDe } from "../../../../lib/maquinas/catalogo"

export const GET = async (_req: MedusaRequest, res: MedusaResponse) => {
  res.set("Cache-Control", "public, max-age=300")
  res.json({
    categorias: CATEGORIAS.map((c) => ({ slug: c.slug, nombre: c.nombre, descripcion: c.descripcion, campos: camposDe(c) })),
    campos_oferta: CAMPOS_OFERTA,
    etiquetas: ETIQUETAS,
    max_etiquetas: MAX_ETIQUETAS,
    min_fotos: MIN_FOTOS,
  })
}
