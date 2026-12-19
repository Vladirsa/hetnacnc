// Leer y guardar la ficha de accesorio de las ofertas (lib/ficha-accesorio.ts).
// La usan GET/POST /vendor/hetna-ficha-accesorio y GET /store/accesorios-diseno.
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { updateOffersWorkflow } from "@mercurjs/core/workflows"

import { type FichaAccesorio, leerFichaAccesorio } from "./ficha-accesorio"

/** Las ofertas del taller en ese producto con su ficha de accesorio. */
export async function fichasDelProveedor(scope: any, sellerId: string, productId: string) {
  const query = scope.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({ entity: "offer", fields: ["id", "metadata"], filters: { seller_id: sellerId, product_id: productId } as any })
  return (data as any[]).map((o) => ({ id: o.id as string, ficha: leerFichaAccesorio(o.metadata?.ficha_accesorio) }))
}

/** Guarda (o quita, con null) la ficha de una oferta del proveedor. */
export async function guardarFichaAccesorio(scope: any, sellerId: string, offerId: string, crudo: unknown): Promise<{ error: string } | { ficha: FichaAccesorio | null }> {
  const query = scope.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({ entity: "offer", fields: ["id", "seller_id", "metadata"], filters: { id: offerId } as any })
  const oferta = (data as any[])[0]
  if (!oferta || oferta.seller_id !== sellerId) return { error: "No encontramos esa oferta en tu taller." }
  const ficha = crudo === null ? null : leerFichaAccesorio(crudo)
  if (crudo !== null && !ficha) return { error: "Escoge la forma y pon ancho, alto y fondo en milímetros (de 100 a 3,000)." }
  const metadata = { ...(oferta.metadata || {}) }
  if (ficha) metadata.ficha_accesorio = ficha
  else delete metadata.ficha_accesorio
  await updateOffersWorkflow(scope).run({ input: { offers: [{ id: oferta.id, metadata }] as any } })
  return { ficha }
}

export type FichaAccesorioPublica = FichaAccesorio & { offer_id: string; product_id: string; titulo: string; handle: string; foto: string | null }

const MAX_FICHAS = 500

/** Todas las ofertas vivas con ficha de accesorio, de productos publicados. */
export async function fichasAccesorioPublicas(scope: any): Promise<FichaAccesorioPublica[]> {
  const knex = scope.resolve(ContainerRegistrationKeys.PG_CONNECTION) as any
  const { rows } = await knex.raw(
    `select o.id as offer_id, v.product_id, p.title, p.handle, p.thumbnail, (o.metadata::jsonb -> 'ficha_accesorio') as ficha
     from offer o
     join product_variant v on v.id = o.variant_id and v.deleted_at is null
     join product p on p.id = v.product_id and p.deleted_at is null and p.status = 'published'
     where o.deleted_at is null and (o.metadata::jsonb -> 'ficha_accesorio') is not null
     order by o.id
     limit ${MAX_FICHAS}`
  )
  const fichas: FichaAccesorioPublica[] = []
  for (const r of rows as any[]) {
    let crudo: unknown = r.ficha
    if (typeof crudo === "string") {
      try {
        crudo = JSON.parse(crudo)
      } catch {
        continue
      }
    }
    const ficha = leerFichaAccesorio(crudo)
    if (ficha && r.handle) fichas.push({ ...ficha, offer_id: r.offer_id, product_id: r.product_id, titulo: String(r.title || ""), handle: String(r.handle), foto: r.thumbnail || null })
  }
  return fichas
}

const VIDA_MS = 5 * 60 * 1000
let guardadas: { hasta: number; fichas: Promise<FichaAccesorioPublica[]> } | null = null

/** fichasAccesorioPublicas con 5 minutos en memoria (un error no se queda guardado). */
export function fichasAccesorioGuardadas(scope: any): Promise<FichaAccesorioPublica[]> {
  if (!guardadas || guardadas.hasta < Date.now()) {
    const fichas = fichasAccesorioPublicas(scope)
    guardadas = { hasta: Date.now() + VIDA_MS, fichas }
    fichas.catch(() => {
      if (guardadas?.fichas === fichas) guardadas = null
    })
  }
  return guardadas.fichas
}

export function olvidarFichasAccesorio() {
  guardadas = null
}
