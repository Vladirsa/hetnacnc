// POST /admin/hetna-subir-disenos/publicar { ...ficha, sku, archivo_storage_key, imagen_url, derechos_confirmados: true,
//      origen, origen_detalle?, comprobante_key?, huellas?, contiene?, piezas?, giro_360?, permitir_repetido?, borrador? }
// Publica con lib/publicar-diseno.ts (producto + oferta de la tienda HETNA, descarga automática).
// Con borrador: true se guarda sin ponerlo a la venta.
import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { STORE_URL } from "../../../../lib/licitacion"
import { publicarDiseno } from "../../../../lib/publicar-diseno"
import { buscarRepetidos, guardarOrigen, knexDe, limpiarContiene, limpiarHuellas, publicarBorrador } from "../../../../lib/origen-disenos"
import { limpiarImagenes, revisarParaPublicar } from "../../../../lib/subir-disenos"

export const POST = async (req: MedusaRequest, res: MedusaResponse) => {
  const b = (req.body || {}) as Record<string, any>
  const error = revisarParaPublicar(b)
  if (error) return res.status(400).json({ message: error })
  const knex = knexDe(req.scope)
  const sku = String(b.sku)
  const borrador = b.borrador === true
  try {
    const huellas = limpiarHuellas(b.huellas)
    if (b.permitir_repetido !== true) {
      const [ya] = await buscarRepetidos(knex, huellas, sku)
      if (ya) return res.status(409).json({ message: `Este archivo ya está en la tienda: «${ya.titulo}».` })
    }
    // publicarDiseno no crea dos productos con la misma dirección: si es de otro diseño, se avisa
    const otro = await knex("product").whereNull("deleted_at").where({ handle: String(b.handle) }).first(knex.raw("metadata->>'digital_factory_sku' as sku"))
    if (otro && otro.sku !== sku) return res.status(409).json({ message: "Otro producto ya usa esa dirección en la tienda. Cámbiala un poco y vuelve a intentar." })
    // El origen queda escrito ANTES de poner nada a la venta
    await guardarOrigen(knex, sku, { origen: b.origen, detalle: b.origen_detalle, comprobante_key: b.comprobante_key, huellas, contiene: limpiarContiene(b.contiene), piezas: Number(b.piezas) || 0 })
    const r = await publicarDiseno(req.scope as any, {
      sku: String(b.sku),
      titulo: String(b.titulo).trim().slice(0, 120),
      handle: String(b.handle),
      descripcion_corta: String(b.descripcion_corta || "").slice(0, 300),
      descripcion_larga: String(b.descripcion_larga).slice(0, 3000),
      caracteristicas: String(b.caracteristicas || "").slice(0, 800),
      formatos: String(b.formatos || "").slice(0, 80),
      subcategoria: String(b.subcategoria || "") || undefined,
      tags: String(b.tags || "").slice(0, 300),
      imagen_url: String(b.imagen_url),
      imagenes_extra: limpiarImagenes(b.imagenes_extra, b.imagen_url),
      giro_360: limpiarImagenes([b.giro_360], "")[0],
      gratis: b.gratis === true,
      precio_mxn: b.gratis === true ? undefined : Math.round(Number(b.precio_mxn)),
      archivo_storage_key: String(b.archivo_storage_key),
      titulo_seo: String(b.titulo_seo || "").slice(0, 70),
      meta_description: String(b.meta_description || "").slice(0, 160),
      keyword_principal: String(b.keyword_principal || "").slice(0, 80),
      faq: Array.isArray(b.faq) ? b.faq.filter((x: any) => x?.p && x?.r).slice(0, 5) : [],
      borrador,
      licencia: ["personal", "comercial_limitada", "comercial_ampliada"].includes(b.licencia) ? b.licencia : "personal",
    })
    await guardarOrigen(knex, sku, { product_id: r.product_id })
    // Ya existía como borrador (se guardó antes, o se cortó la conexión a medias): ahora sí se publica
    if (!borrador && !r.creado) await publicarBorrador(req.scope, r.product_id)
    res.json({ ...r, url: `${STORE_URL}/mx/products/${r.handle}` })
  } catch (e) {
    req.scope.resolve("logger").warn(`[subir-disenos] publicar ${b.sku}: ${(e as Error).message}`)
    res.status(400).json({ message: (e as Error).message })
  }
}
