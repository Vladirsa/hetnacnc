// Panel del taller > Publicar producto (lib/publicar-rapido.ts)
//   GET  /vendor/hetna-publicar  -> { categorias, fondo_blanco }
//   POST /vendor/hetna-publicar  { titulo, fotos, categoria_id, precio, existencias,
//                                  condicion, peso_kg, largo_cm, ancho_cm, alto_cm,
//                                  descripcion, sku? } -> { product_id, handle }
import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { LEYENDA, fondoBlancoModo, revisarFoto } from "../fondo-blanco/middlewares"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

import { ErrorPublicar, PRESENTACION_PERSONALIZADA, categoriasParaPublicar, publicarRapido, validar } from "../../../lib/publicar-rapido"
import { leerConfig } from "../../../lib/personalizacion"
import { guardarPersonalizacion } from "../../../lib/personalizacion-oferta"


export const GET = async (req: AuthenticatedMedusaRequest, res: MedusaResponse) => {
  try {
    const modo = fondoBlancoModo()
    // fondo_blanco: si bloquea; fondo_revisar: si se revisan las fotos para avisar
    res.json({ categorias: await categoriasParaPublicar(req.scope), fondo_blanco: modo === "bloquear", fondo_revisar: modo !== "apagado" })
  } catch (e) {
    req.scope.resolve("logger").error(`[publicar] categorías: ${(e as Error).message}`)
    res.status(500).json({ message: "No se pudieron cargar las categorías." })
  }
}

export const POST = async (req: AuthenticatedMedusaRequest, res: MedusaResponse) => {
  const ctx = (req as any).seller_context as { seller_id?: string; seller_member?: { member_id?: string } } | undefined
  const sellerId = ctx?.seller_id
  if (!sellerId) return res.status(401).json({ message: "Vuelve a iniciar sesión." })
  try {
    const datos = validar((req.body || {}) as Record<string, unknown>)
    // La misma regla del formulario de Mercur (fondo-blanco/middlewares.ts)
    if (fondoBlancoModo() === "bloquear") {
      for (let i = 0; i < datos.fotos.length; i++) {
        if ((await revisarFoto(datos.fotos[i])) === false) {
          throw new ErrorPublicar(`La foto ${i + 1} no tiene fondo blanco. ${LEYENDA}`)
        }
      }
    }
    // Personalización (opcional): se revisa antes de publicar para no dejar el producto a medias
    const crudoPer = (req.body as Record<string, unknown> | undefined)?.personalizacion
    if (crudoPer && !leerConfig(crudoPer)) throw new ErrorPublicar("Revisa la personalización: cada campo necesita su nombre y, si es para elegir, al menos dos opciones.")
    if (datos.cargo_personalizacion && !crudoPer) throw new ErrorPublicar("Para cobrar extra por personalizar, agrega qué se personaliza.")
    const memberId = ctx?.seller_member?.member_id || req.auth_context?.actor_id
    const r = await publicarRapido(req.scope, sellerId, memberId, datos)
    if (crudoPer) {
      // a todas las ofertas del taller en este producto (varias medidas = varias ofertas);
      // con cargo por personalizar, sólo a la presentación "Personalizado"
      const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
      const { data: todas } = await query.graph({ entity: "offer", fields: ["id"], filters: { seller_id: sellerId, product_id: r.product_id } as any })
      const data = datos.cargo_personalizacion ? r.ofertas.filter((o) => o.valor === PRESENTACION_PERSONALIZADA) : (todas as { id: string }[])
      for (const o of data as { id: string }[]) {
        const g = await guardarPersonalizacion(req.scope, sellerId, o.id, crudoPer).catch((e: Error) => ({ error: e.message }))
        if ("error" in g) req.scope.resolve("logger").warn(`[publicar] personalización de ${o.id}: ${g.error}`)
      }
    }
    res.json(r)
  } catch (e) {
    if (e instanceof ErrorPublicar) return res.status(400).json({ message: e.message })
    req.scope.resolve("logger").error(`[publicar] ${sellerId}: ${(e as Error).message}`)
    res.status(500).json({ message: "No se pudo publicar. Intenta de nuevo; si sigue, avísanos por WhatsApp." })
  }
}
