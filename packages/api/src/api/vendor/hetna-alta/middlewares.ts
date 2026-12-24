// No deja publicar productos ni ofertas a un taller que todavía no está
// aprobado (lib/alta-taller.ts). Editar lo que ya tiene sí se permite.
import type {
  MedusaNextFunction,
  MedusaRequest,
  MedusaResponse,
  MiddlewareRoute,
} from "@medusajs/framework/http"

import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

import { motivoParaNoPublicar, servicioTalleres } from "../../../lib/alta-taller"
import { primeraPropuestaLibre } from "../../../lib/primera-propuesta"
import { motivoRequisitos } from "../../../lib/requisitos-vendedor"

// Para publicar productos sólo se piden los términos; la tarjeta, para cotizar
// licitaciones desde la segunda propuesta (lib/primera-propuesta.ts) y para
// cobrar (admin/hetna-saldos/pagar).
const exigirTallerAprobado = (opc: { tarjeta: boolean }) => async (req: MedusaRequest, res: MedusaResponse, next: MedusaNextFunction) => {
  const r = req as unknown as { seller_context?: { seller_id?: string }; session?: { seller_id?: string } }
  const sellerId = r.seller_context?.seller_id || req.get("x-seller-id") || r.session?.seller_id
  if (!sellerId) return next() // sin taller la ruta original responde el error
  let taller: any
  try {
    taller = await servicioTalleres(req.scope).retrieveSeller(sellerId)
  } catch {
    return next() // taller inexistente: la ruta original responde el error
  }
  const mensaje = motivoParaNoPublicar(taller)
  if (mensaje) return res.status(403).json({ type: "not_allowed", message: mensaje, codigo: "taller_no_aprobado" })
  // Requisitos (4 nov 2026): términos vigentes y, según la ruta, tarjeta verificada
  let falta = motivoRequisitos(taller, opc.tarjeta ? { para: "mandar otra propuesta" } : { tarjeta: false })
  if (falta && opc.tarjeta) {
    const solicitud = /\/hetna-solicitudes\/([^/?#]+)\/propuesta/.exec(req.originalUrl || "")?.[1]
    const knex = req.scope.resolve(ContainerRegistrationKeys.PG_CONNECTION)
    if (await primeraPropuestaLibre(knex, sellerId, solicitud)) {
      falta = motivoRequisitos(taller, { tarjeta: false, para: "mandar tu propuesta" })
    }
  }
  if (falta) return res.status(403).json({ type: "not_allowed", message: falta, codigo: "requisitos_pendientes" })
  next()
}

const publicar = exigirTallerAprobado({ tarjeta: false })
const cotizar = exigirTallerAprobado({ tarjeta: true })

export const vendorAltaMiddlewares: MiddlewareRoute[] = [
  { method: ["POST"], matcher: "/vendor/products", middlewares: [publicar] },
  { method: ["POST"], matcher: "/vendor/offers", middlewares: [publicar] },
  { method: ["POST"], matcher: "/vendor/offers/batch", middlewares: [publicar] },
  { method: ["POST"], matcher: "/vendor/hetna-publicar", middlewares: [publicar] },
  { method: ["POST"], matcher: "/vendor/hetna-publicar/excel", middlewares: [publicar] },
  // Catálogo de maquinaria: alta por formulario, por Excel y cambios de oferta
  { method: ["POST"], matcher: "/vendor/hetna-maquinas", middlewares: [publicar] },
  { method: ["POST"], matcher: "/vendor/hetna-maquinas/excel", middlewares: [publicar] },
  { method: ["POST"], matcher: "/vendor/hetna-maquinas/opinion", middlewares: [publicar] },
  { method: ["POST"], matcher: "/vendor/hetna-planos", middlewares: [publicar] },
  // Impresión 3D bajo pedido: poner o cambiar ofertas de los diseños de HETNA
  { method: ["POST"], matcher: "/vendor/hetna-impresion", middlewares: [publicar] },
  // Servicios: cursos, libros y propuestas de licitación
  { method: ["POST"], matcher: "/vendor/courses", middlewares: [publicar] },
  { method: ["POST"], matcher: "/vendor/hetna-libros", middlewares: [publicar] },
  { method: ["POST"], matcher: "/vendor/hetna-solicitudes/:id/propuesta", middlewares: [cotizar] },
]
