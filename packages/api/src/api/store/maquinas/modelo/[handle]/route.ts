// GET /store/maquinas/modelo/:handle -> ficha completa del modelo, todas sus ofertas
// (vendedor, precio, entrega, garantía…) y máquinas parecidas de la misma categoría.
import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { CAMPOS_OFERTA, camposDe, categoriaPorSlug, parecidas } from "../../../../../lib/maquinas/catalogo"
import { cargarMaquinas, resumen } from "../../../../../lib/maquinas/datos"
import { comunidadModelo } from "../../../../../lib/maquinas/comunidad"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

export const GET = async (req: MedusaRequest, res: MedusaResponse) => {
  const todas = await cargarMaquinas(req.scope)
  const m = todas.find((x) => x.handle === String(req.params.handle || ""))
  const cat = m && categoriaPorSlug(m.categoria)
  if (!m || !cat) return res.status(404).json({ message: "No encontramos esa máquina." })
  const misma = todas.filter((x) => x.categoria === m.categoria)
  res.set("Cache-Control", "public, max-age=60")
  res.json({
    maquina: m,
    categoria: { slug: cat.slug, nombre: cat.nombre, singular: cat.singular },
    campos: camposDe(cat),
    campos_oferta: CAMPOS_OFERTA,
    parecidas: parecidas(m, misma).map(resumen),
    comunidad: await comunidadModelo(req.scope.resolve(ContainerRegistrationKeys.PG_CONNECTION), m.id).catch(() => ({ preguntas: [], opiniones: [], calificacion: null })),
  })
}
