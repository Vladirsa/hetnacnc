// Leer y guardar la ficha de herraje de las ofertas (lib/ficha-herraje.ts).
// La usan GET/POST /vendor/hetna-ficha-herraje y GET /store/herrajes-diseno.
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { updateOffersWorkflow } from "@mercurjs/core/workflows"

import { type FichaHerraje, leerFicha } from "./ficha-herraje"

/** Las ofertas del taller en ese producto, con el nombre de su presentación y su ficha. */
export async function fichasDelTaller(scope: any, sellerId: string, productId: string) {
  const query = scope.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({ entity: "offer", fields: ["id", "variant_id", "metadata"], filters: { seller_id: sellerId, product_id: productId } as any })
  const ofertas = data as any[]
  const ids = [...new Set(ofertas.map((o) => o.variant_id).filter(Boolean))]
  const nombres = new Map<string, string>()
  if (ids.length) {
    const productos = scope.resolve(Modules.PRODUCT)
    const variantes = await productos.listProductVariants({ id: ids }, { select: ["id", "title"] }).catch(() => [])
    for (const v of variantes as any[]) nombres.set(v.id, v.title || "")
  }
  return ofertas.map((o) => ({ id: o.id as string, variante: nombres.get(o.variant_id) || "", ficha: leerFicha(o.metadata?.ficha_herraje) }))
}

/** Guarda (o quita, con null) la ficha de una oferta del taller. */
export async function guardarFicha(scope: any, sellerId: string, offerId: string, crudo: unknown): Promise<{ error: string } | { ficha: FichaHerraje | null }> {
  const query = scope.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({ entity: "offer", fields: ["id", "seller_id", "metadata"], filters: { id: offerId } as any })
  const oferta = (data as any[])[0]
  if (!oferta || oferta.seller_id !== sellerId) return { error: "No encontramos esa oferta en tu taller." }
  const ficha = crudo === null ? null : leerFicha(crudo)
  if (crudo !== null && !ficha) return { error: "Escoge el herraje, su medida si la pide y cuántas trae (al menos 1; hasta 10,000 piezas, 50 pares o 1,000 metros)." }
  const metadata = { ...(oferta.metadata || {}) }
  if (ficha) metadata.ficha_herraje = ficha
  else delete metadata.ficha_herraje
  await updateOffersWorkflow(scope).run({ input: { offers: [{ id: oferta.id, metadata }] as any } })
  return { ficha }
}

export type FichaPublica = FichaHerraje & { offer_id: string; product_id: string }

const MAX_FICHAS = 2000

/** Todas las ofertas vivas con ficha, de productos publicados. */
export async function fichasPublicas(scope: any): Promise<FichaPublica[]> {
  const knex = scope.resolve(ContainerRegistrationKeys.PG_CONNECTION) as any
  const { rows } = await knex.raw(
    `select o.id as offer_id, v.product_id, (o.metadata::jsonb -> 'ficha_herraje') as ficha
     from offer o
     join product_variant v on v.id = o.variant_id and v.deleted_at is null
     join product p on p.id = v.product_id and p.deleted_at is null and p.status = 'published'
     where o.deleted_at is null and (o.metadata::jsonb -> 'ficha_herraje') is not null
     order by o.id
     limit ${MAX_FICHAS}`
  )
  const fichas: FichaPublica[] = []
  for (const r of rows as any[]) {
    let crudo: unknown = r.ficha
    if (typeof crudo === "string") {
      try {
        crudo = JSON.parse(crudo)
      } catch {
        continue
      }
    }
    const ficha = leerFicha(crudo)
    if (ficha) fichas.push({ ...ficha, offer_id: r.offer_id, product_id: r.product_id })
  }
  return fichas
}

const VIDA_MS = 5 * 60 * 1000
let guardadas: { hasta: number; fichas: Promise<FichaPublica[]> } | null = null

/** fichasPublicas con 5 minutos en memoria (un error no se queda guardado). */
export function fichasPublicasGuardadas(scope: any): Promise<FichaPublica[]> {
  if (!guardadas || guardadas.hasta < Date.now()) {
    const fichas = fichasPublicas(scope)
    guardadas = { hasta: Date.now() + VIDA_MS, fichas }
    fichas.catch(() => {
      if (guardadas?.fichas === fichas) guardadas = null
    })
  }
  return guardadas.fichas
}

/** Al guardar una ficha, la siguiente consulta lee de nuevo. */
export function olvidarFichasPublicas() {
  guardadas = null
}
