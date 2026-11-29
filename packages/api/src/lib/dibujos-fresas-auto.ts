// Dibujos con medidas automáticos para fresas y brocas (29 nov 2026).
//
// Cada variante (medida) de un producto puede traer sus medidas en
// variant.metadata.medidas_fresa (las pone la importación por Excel o el
// formulario «Publicar producto»). Un job cada pocos minutos:
//   - arma el dibujo de cada medida (lib/dibujo-fresa.ts),
//   - lo guarda UNA sola vez por juego de medidas (tabla hetna_dibujo_fresa,
//     llave = hash de las medidas): si otro taller vende la misma fresa, usa
//     el mismo archivo y no se llena el servidor de imágenes repetidas,
//   - lo agrega AL FINAL de las fotos del producto (nunca cambia la portada),
//   - y anota en product.metadata.dibujos_fresa qué medidas ya dibujó, para no
//     repetir trabajo ni entrar en ciclos.
import { createHash } from "crypto"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { updateProductsWorkflow } from "@medusajs/medusa/core-flows"

import { MedidasFresa, TIPOS_FRESA, pngFresa, problemaMedidas } from "./dibujo-fresa"

export const T_DIBUJO = "hetna_dibujo_fresa"
const MARCA_URL = "dibujo-fresa-"
const MAX_DIBUJOS = 6 // por producto (los primeros 6 juegos de medidas distintos)

const num = (x: unknown) => {
  if (x === null || x === undefined || x === "") return null
  const v = Number(String(x).replace(",", ".").replace(/[^\d.]/g, ""))
  return isFinite(v) && v > 0 ? v : null
}

/** Normaliza lo que venga en metadata.medidas_fresa; null si no alcanza para dibujar. */
export function leerMedidas(crudo: unknown): MedidasFresa | null {
  if (!crudo || typeof crudo !== "object") return null
  const o = crudo as Record<string, unknown>
  const tipo = String(o.tipo || "").trim().toLowerCase().replace(/\s+/g, "_") as MedidasFresa["tipo"]
  const m: MedidasFresa = {
    tipo,
    zanco: num(o.zanco) as number,
    total: num(o.total) as number,
    corte: num(o.corte) as number,
    diametro: num(o.diametro),
    radio: num(o.radio),
    angulo: num(o.angulo),
    filos: num(o.filos) ? Math.round(num(o.filos)!) : null,
  }
  if (!TIPOS_FRESA.includes(tipo)) return null
  return problemaMedidas(m) ? null : m
}

/** Huella de un juego de medidas (mismas medidas = mismo dibujo). */
export function huella(m: MedidasFresa): string {
  const r = (x: number | null | undefined) => (x ? +x.toFixed(3) : 0)
  const llave = [m.tipo, r(m.zanco), r(m.total), r(m.corte), r(m.diametro), r(m.radio), r(m.angulo), m.filos || 0].join("|")
  return createHash("sha1").update(llave).digest("hex").slice(0, 16)
}

/** Imágenes finales: las del taller (sin dibujos viejos) y al final los dibujos. */
export function imagenesConDibujos(actuales: string[], dibujos: string[]): string[] {
  const propias = actuales.filter((u) => !u.includes(MARCA_URL))
  return [...propias, ...dibujos.filter((u) => !propias.includes(u))]
}

async function asegurarTabla(knex: any) {
  if (!(await knex.schema.hasTable(T_DIBUJO)))
    await knex.schema.createTable(T_DIBUJO, (t: any) => {
      t.string("hash").primary()
      t.text("url").notNullable()
      t.jsonb("medidas")
      t.timestamp("created_at").defaultTo(knex.fn.now())
    })
}

/** URL del dibujo de esas medidas: lo reutiliza si ya existe, si no lo hace y lo sube. */
export async function urlDibujo(scope: any, knex: any, m: MedidasFresa): Promise<string> {
  const h = huella(m)
  const ya = await knex(T_DIBUJO).where({ hash: h }).first("url")
  if (ya?.url) return ya.url
  const png = await pngFresa(m)
  const [f] = await scope.resolve(Modules.FILE).createFiles([{ filename: `${MARCA_URL}${h}.png`, mimeType: "image/png", content: png.toString("base64"), access: "public" }])
  await knex(T_DIBUJO).insert({ hash: h, url: f.url, medidas: JSON.stringify(m) }).onConflict("hash").ignore()
  const fila = await knex(T_DIBUJO).where({ hash: h }).first("url")
  return fila?.url || f.url
}

/** Job: pone o actualiza los dibujos de los productos con medidas. */
export async function dibujosFresasPendientes(scope: any, logger?: any, limite = 25) {
  const knex = scope.resolve(ContainerRegistrationKeys.PG_CONNECTION)
  await asegurarTabla(knex)
  // Productos con alguna variante que trae medidas
  const filas = await knex("product_variant as v")
    .join("product as p", "p.id", "v.product_id")
    .whereNull("v.deleted_at").whereNull("p.deleted_at")
    .whereRaw("v.metadata->'medidas_fresa' is not null")
    .select("p.id as product_id", "p.metadata as pmeta", "v.metadata as vmeta", "v.variant_rank as rank", "v.created_at")
    .orderBy([{ column: "p.id" }, { column: "v.variant_rank" }, { column: "v.created_at" }])
  const porProducto = new Map<string, { pmeta: any; medidas: MedidasFresa[] }>()
  for (const f of filas) {
    const m = leerMedidas(f.vmeta?.medidas_fresa)
    if (!m) continue
    const e = porProducto.get(f.product_id) || { pmeta: f.pmeta || {}, medidas: [] }
    if (!e.medidas.some((x) => huella(x) === huella(m)) && e.medidas.length < MAX_DIBUJOS) e.medidas.push(m)
    porProducto.set(f.product_id, e)
  }
  const query = scope.resolve(ContainerRegistrationKeys.QUERY)
  let hechos = 0
  for (const [id, e] of porProducto) {
    if (hechos >= limite) break
    const firma = e.medidas.map(huella).join(",")
    if (e.pmeta?.dibujos_fresa === firma) continue
    try {
      const urls: string[] = []
      for (const m of e.medidas) urls.push(await urlDibujo(scope, knex, m))
      const { data } = await query.graph({ entity: "product", fields: ["id", "thumbnail", "images.url", "metadata"], filters: { id } })
      const p = (data as any[])[0]
      if (!p) continue
      const imagenes = imagenesConDibujos((p.images || []).map((i: any) => i.url), urls)
      await updateProductsWorkflow(scope).run({
        input: {
          selector: { id },
          update: {
            images: imagenes.map((url) => ({ url })),
            // Sin portada (producto sin fotos), el primer dibujo hace de portada
            ...(p.thumbnail ? {} : { thumbnail: imagenes[0] }),
            metadata: { ...(p.metadata || {}), dibujos_fresa: firma },
          } as any,
        },
      })
      hechos++
    } catch (err) {
      logger?.warn?.(`[dibujos-fresas] ${id}: ${(err as Error).message}`)
    }
  }
  if (hechos) logger?.info?.(`[dibujos-fresas] dibujos puestos o actualizados en ${hechos} productos`)
  return hechos
}
