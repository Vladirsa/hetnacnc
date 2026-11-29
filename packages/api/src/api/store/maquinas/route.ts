// GET /store/maquinas -> tipos de máquina con cuántos modelos hay y el precio "desde",
// y los modelos más recientes. Catálogo de maquinaria CNC (lib/maquinas).
import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { CATEGORIAS } from "../../../lib/maquinas/catalogo"
import { asegurarCategoriasMaquinas, cargarMaquinas, resumen } from "../../../lib/maquinas/datos"

export const GET = async (req: MedusaRequest, res: MedusaResponse) => {
  await asegurarCategoriasMaquinas(req.scope).catch(() => {})
  const maquinas = await cargarMaquinas(req.scope)
  const categorias = CATEGORIAS.map((c) => {
    const de = maquinas.filter((m) => m.categoria === c.slug)
    const precios = de.map((m) => m.precio).filter((x): x is number => x != null)
    return { slug: c.slug, nombre: c.nombre, descripcion: c.descripcion, subtipos: c.subtipos, total: de.length, desde: precios.length ? Math.min(...precios) : null }
  })
  const usadas = maquinas.filter((m) => m.ficha.condicion && m.ficha.condicion !== "Nueva").length
  const recientes = [...maquinas].sort((a, b) => b.creado.localeCompare(a.creado)).slice(0, 12).map(resumen)
  res.set("Cache-Control", "public, max-age=60")
  res.json({ total: maquinas.length, usadas, categorias, recientes })
}
