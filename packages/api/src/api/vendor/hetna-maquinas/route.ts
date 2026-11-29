// /vendor/hetna-maquinas — Panel del vendedor › Mis máquinas (catálogo de maquinaria).
//   GET  -> sus máquinas (en revisión / publicadas) y el esquema de fichas por tipo
//   POST -> alta de una máquina desde el formulario guiado:
//           { categoria, ficha, etiquetas, imagenes, descripcion, oferta: { precio_mxn, ... } }
//           Modelo nuevo: queda EN REVISIÓN (HETNA lo publica). Modelo que ya existe y
//           está publicado: se agrega su oferta y sale de inmediato.
// El permiso para publicar (taller aprobado) lo pone hetna-alta/middlewares.ts.
import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { tiendaTaller } from "../../../lib/importar-productos/importar"
import { CAMPOS_OFERTA, CATEGORIAS, ETIQUETAS, MAX_ETIQUETAS, MIN_FOTOS, camposDe } from "../../../lib/maquinas/catalogo"
import { ErrorAltaMaquina, publicarMaquina } from "../../../lib/maquinas/publicar"
import { ALTAS_POR_HORA, avisarRevision, misMaquinas, puedeDarDeAlta } from "../../../lib/maquinas/vendedor"


const sellerDe = (req: AuthenticatedMedusaRequest) => ((req as any).seller_context as { seller_id?: string } | undefined)?.seller_id

export const GET = async (req: AuthenticatedMedusaRequest, res: MedusaResponse) => {
  const sellerId = sellerDe(req)
  if (!sellerId) return res.status(401).json({ message: "Vuelve a iniciar sesión." })
  res.json({
    maquinas: await misMaquinas(req.scope, sellerId),
    esquema: {
      categorias: CATEGORIAS.map((c) => ({ slug: c.slug, nombre: c.nombre, descripcion: c.descripcion, campos: camposDe(c) })),
      campos_oferta: CAMPOS_OFERTA, etiquetas: ETIQUETAS, max_etiquetas: MAX_ETIQUETAS, min_fotos: MIN_FOTOS,
    },
  })
}

export const POST = async (req: AuthenticatedMedusaRequest, res: MedusaResponse) => {
  const sellerId = sellerDe(req)
  if (!sellerId) return res.status(401).json({ message: "Vuelve a iniciar sesión." })
  if (!puedeDarDeAlta(sellerId)) return res.status(429).json({ message: `Máximo ${ALTAS_POR_HORA} máquinas por hora. Para muchas, usa la plantilla de Excel.` })
  const b = (req.body || {}) as any
  const logger = req.scope.resolve("logger") as any
  try {
    const tienda = await tiendaTaller(req.scope as any, sellerId) // le crea almacén si no tiene
    const r = await publicarMaquina(req.scope as any, {
      vendedor: { id: sellerId },
      categoria: String(b.categoria || ""),
      ficha: b.ficha || {},
      etiquetas: Array.isArray(b.etiquetas) ? b.etiquetas : [],
      imagenes: Array.isArray(b.imagenes) ? b.imagenes : [],
      descripcion: String(b.descripcion || ""),
      oferta: { ...(b.oferta || {}), precio_mxn: b.oferta?.precio_mxn },
      publicar: false,
    })
    if (r.creado) await avisarRevision(logger, { titulo: String(`${b.ficha?.marca || ""} ${b.ficha?.modelo || ""}`).trim(), vendedor: tienda.nombre, categoria: r.categoria, product_id: r.product_id })
    res.json({ ok: true, ...r, mensaje: r.publicado ? "Tu oferta ya está publicada." : r.creado ? "Recibimos tu máquina. La revisamos y la publicamos en menos de 24 horas hábiles." : "Agregamos tu oferta; sale en cuanto se publique el modelo." })
  } catch (e) {
    if (e instanceof ErrorAltaMaquina) return res.status(400).json({ message: "Le faltan datos a la máquina.", problemas: e.problemas })
    throw e
  }
}
