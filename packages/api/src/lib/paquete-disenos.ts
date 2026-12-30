// Liga los diseños sueltos con el paquete que los trae, por el contenido de sus
// archivos (la huella): no importa cuál se publicó primero, y también junta los que se
// subieron en días distintos. Sólo cuenta lo que está a la venta.
import { asegurarOrigen, T_ORIGEN } from "./origen-disenos"

export type PaqueteDeDiseno = {
  /** El paquete que trae este diseño */
  paquete: { id: string; handle: string; titulo: string; imagen: string | null; piezas: number } | null
  /** Si este producto es un paquete: sus diseños que también se venden sueltos */
  sueltos: string[]
}

export async function paqueteDeDiseno(knex: any, productId: string): Promise<PaqueteDeDiseno> {
  await asegurarOrigen(knex)
  const yo = await knex(T_ORIGEN).where({ product_id: productId }).first("huellas", "contiene")
  if (!yo) return { paquete: null, sueltos: [] }
  if (yo.contiene?.length) {
    const r = await knex.raw(
      `select p.handle from ${T_ORIGEN} o join product p on p.id = o.product_id and p.deleted_at is null and p.status = 'published'
        where o.huellas <@ string_to_array(?, ' ') and cardinality(o.huellas) > 0 and p.id <> ?
        order by p.created_at desc limit 24`,
      [yo.contiene.join(" "), productId]
    )
    return { paquete: null, sueltos: r.rows.map((x: { handle: string }) => x.handle) }
  }
  if (!yo.huellas?.length) return { paquete: null, sueltos: [] }
  const r = await knex.raw(
    `select p.id, p.handle, p.title as titulo, p.thumbnail as imagen, o.piezas
       from ${T_ORIGEN} o join product p on p.id = o.product_id and p.deleted_at is null and p.status = 'published'
      where o.contiene @> string_to_array(?, ' ') and o.piezas > 1 and p.id <> ?
      order by p.created_at desc limit 1`,
    [yo.huellas.join(" "), productId]
  )
  return { paquete: r.rows[0] || null, sueltos: [] }
}
