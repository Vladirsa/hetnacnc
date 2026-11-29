// GET /store/maquinas/comparar?handles=a,b,c,d -> hasta 4 máquinas DEL MISMO TIPO con
// los mismos campos en la misma fila (el comparador marca la mejor de cada fila).
import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { CAMPOS_OFERTA, MAX_COMPARAR, camposDe, categoriaPorSlug } from "../../../../lib/maquinas/catalogo"
import { cargarMaquinas } from "../../../../lib/maquinas/datos"

export const GET = async (req: MedusaRequest, res: MedusaResponse) => {
  const handles = String((req.query as any)?.handles || "").split(",").map((s) => s.trim()).filter(Boolean).slice(0, MAX_COMPARAR)
  const todas = await cargarMaquinas(req.scope)
  const elegidas = handles.map((h) => todas.find((m) => m.handle === h)).filter(Boolean) as typeof todas
  if (!elegidas.length) return res.json({ maquinas: [], campos: [] })
  // Sólo se comparan máquinas del mismo tipo que la primera
  const cat = categoriaPorSlug(elegidas[0].categoria)!
  const mismas = elegidas.filter((m) => m.categoria === cat.slug)
  res.json({
    categoria: { slug: cat.slug, nombre: cat.nombre },
    campos: camposDe(cat),
    campos_oferta: CAMPOS_OFERTA,
    maquinas: mismas,
    descartadas: elegidas.length - mismas.length,
  })
}
