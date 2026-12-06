// Quién puede vender lo que da derechos (auditoría run-1).
//
// En Mercur cualquier taller puede crear una oferta sobre cualquier variante del
// catálogo, con el precio que quiera. Los productos que otorgan derechos —trabajos
// CAM y créditos 3D (de la tienda HETNA) o un curso (de su taller)— no deben
// entregarse si la línea pagada vino de la oferta de otro taller: bastaba ofrecer
// el producto a $1 y comprarlo uno mismo.
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import type { MedusaContainer } from "@medusajs/framework/types"
import { camSellerHandle } from "../modules/cam/catalog"

export type LineaConOferta = { offer?: { seller_id?: string | null } | null } | null | undefined

/** La línea se pagó con una oferta de ese taller. */
export const lineaDeVendedor = (linea: LineaConOferta, sellerId: string | null | undefined): boolean =>
  !!sellerId && linea?.offer?.seller_id === sellerId

/** Id del taller de la tienda HETNA (CAM_SELLER_HANDLE), o null si no existe. */
export async function idTiendaHetna(container: Pick<MedusaContainer, "resolve">): Promise<string | null> {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({ entity: "seller", fields: ["id"], filters: { handle: camSellerHandle() } })
  return (data?.[0] as { id?: string } | undefined)?.id ?? null
}
