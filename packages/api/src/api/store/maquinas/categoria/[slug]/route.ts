// GET /store/maquinas/categoria/:slug?marca=..&min_potencia_w=..&orden=precio
// Modelos de un tipo de máquina con los filtros aplicados y las facetas (con conteo).
import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { CAMPOS_OFERTA, camposDe, categoriaPorSlug } from "../../../../../lib/maquinas/catalogo"
import { cargarMaquinas, facetas, filtrar, resumen } from "../../../../../lib/maquinas/datos"

export const GET = async (req: MedusaRequest, res: MedusaResponse) => {
  const cat = categoriaPorSlug(String(req.params.slug || ""))
  if (!cat) return res.status(404).json({ message: "Ese tipo de máquina no existe." })
  const todas = (await cargarMaquinas(req.scope)).filter((m) => m.categoria === cat.slug)
  const q = (req.query || {}) as Record<string, unknown>
  const lista = filtrar(todas, cat, q)
  res.set("Cache-Control", "public, max-age=60")
  res.json({
    categoria: { slug: cat.slug, nombre: cat.nombre, singular: cat.singular, descripcion: cat.descripcion, subtipos: cat.subtipos },
    campos: camposDe(cat),
    campos_oferta: CAMPOS_OFERTA,
    total: todas.length,
    facetas: facetas(todas, cat),
    maquinas: lista.map(resumen),
  })
}
