// Saca la huella de los diseños que ya estaban en la tienda antes de que existiera
// el registro (lib/origen-disenos.ts), para que "Subir diseños" también los
// reconozca. Sólo LEE el archivo y escribe en la tabla del registro: no toca el
// producto. También anota qué trae cada paquete viejo, para ligarlo con sus diseños
// sueltos (lib/paquete-disenos.ts). La corre jobs/huellas-disenos.ts.
import { getSignedDownloadUrl } from "./backblaze"
import { asegurarOrigen, contenidoDe, T_ORIGEN, type Contenido } from "./origen-disenos"

export async function huellasPendientes(knex: any, logger: { info: (m: string) => void; warn: (m: string) => void }, cuantos = 5) {
  await asegurarOrigen(knex)
  const r = await knex.raw(
    `select p.id, p.metadata->>'digital_factory_sku' as sku, p.metadata->>'archivo_storage_key' as llave
       from product p
      where p.deleted_at is null
        and p.metadata->>'archivo_storage_key' like 'originales/%'
        and coalesce(p.metadata->>'digital_factory_sku', '') <> ''
        and not exists (select 1 from ${T_ORIGEN} o where o.sku = p.metadata->>'digital_factory_sku'
              and (o.contiene is not null or not (array_to_string(o.huellas, ' ') like 'p:%')))
      order by p.created_at limit ?`,
    [cuantos]
  )
  let listas = 0
  for (const f of r.rows as { id: string; sku: string; llave: string }[]) {
    let c: Contenido = { huellas: [], contiene: [], piezas: 0 }
    let error: string | null = null
    try {
      const liga = await getSignedDownloadUrl(f.llave, 900)
      if (!liga.ok) throw new Error(liga.reason)
      const d = await fetch(liga.url, { signal: AbortSignal.timeout(120_000) })
      if (!d.ok) throw new Error(`descarga ${d.status}`)
      c = contenidoDe(f.llave, Buffer.from(await d.arrayBuffer()))
      listas++
    } catch (e) {
      error = (e as Error).message.slice(0, 200)
      logger.warn(`[huellas-disenos] ${f.sku}: ${error}`)
      // Backblaze no contestó: se intenta en la siguiente vuelta. Que el archivo
      // no exista (404) sí se anota, para no pedirlo cada vez.
      if (!/descarga 40[34]/.test(error)) continue
    }
    // Si ya tenía registro (un paquete de antes), sólo se le agrega lo que trae
    const paquete = { contiene: c.contiene, piezas: c.piezas }
    await knex(T_ORIGEN).insert({ sku: f.sku, product_id: f.id, huellas: c.huellas, error, ...paquete }).onConflict("sku").merge(paquete)
  }
  if (listas) logger.info(`[huellas-disenos] ${listas} listas`)
  return listas
}
