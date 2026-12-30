// Agranda la portada de los diseños que se subieron antes del 30 dic 2026: la pieza
// ocupaba sólo ~74 % de la foto y en la tarjeta se veía chica. Se recorta el blanco
// que sobra; la pieza no se toca. Las fotos nuevas ya salen grandes del panel
// (apps/admin/src/lib/fotos-stl.ts). La corre jobs/agrandar-portadas.ts.
import { randomBytes } from "crypto"
import { updateProductsWorkflow } from "@medusajs/medusa/core-flows"

import { subir } from "./fabrica/index"
import { asegurarOrigen, knexDe, T_ORIGEN } from "./origen-disenos"

const LADO = 1200
const LLENAR = 0.93 // cuánto de la foto debe ocupar la pieza
const YA_GRANDE = 0.87

/** La portada con la pieza grande, o null si ya lo está o no se reconoce la pieza. */
export async function agrandarPortada(foto: Buffer): Promise<Buffer | null> {
  const sharp = (await import("sharp")).default
  const { data, info } = await sharp(foto).flatten({ background: "#ffffff" }).greyscale().raw().toBuffer({ resolveWithObject: true })
  // La madera es oscura; la sombra de la mesa es gris claro y no cuenta
  let x0 = info.width, x1 = -1, y0 = info.height, y1 = -1
  for (let y = 0; y < info.height; y++)
    for (let x = 0; x < info.width; x++)
      if (data[y * info.width + x] < 140) {
        if (x < x0) x0 = x
        if (x > x1) x1 = x
        if (y < y0) y0 = y
        if (y > y1) y1 = y
      }
  const mayor = Math.max(x1 - x0, y1 - y0) + 1
  const lado = Math.round(mayor / LLENAR)
  if (x1 < 0 || info.width !== info.height || mayor < info.width * 0.25 || mayor / info.width > YA_GRANDE) return null
  // Cuadro centrado en la pieza; si se sale de la foto, se completa con blanco
  const izq = Math.round((x0 + x1) / 2 - lado / 2), arr = Math.round((y0 + y1) / 2 - lado / 2)
  const m = Math.max(0, -izq, -arr, izq + lado - info.width, arr + lado - info.height)
  const orilla = (a: string, b: string) => `<linearGradient id="${a}${b}" ${a === "x" ? 'y2="0" x2="1"' : 'x2="0" y2="1"'}><stop offset="${b === "0" ? 0 : 0.965}" stop-color="#fff" stop-opacity="${b === "0" ? 1 : 0}"/><stop offset="${b === "0" ? 0.035 : 1}" stop-color="#fff" stop-opacity="${b === "0" ? 0 : 1}"/></linearGradient>`
  const marco = `<svg xmlns="http://www.w3.org/2000/svg" width="${LADO}" height="${LADO}"><defs>${orilla("x", "0")}${orilla("x", "1")}${orilla("y", "0")}${orilla("y", "1")}</defs>${["x0", "x1", "y0", "y1"].map((g) => `<rect width="100%" height="100%" fill="url(#${g})"/>`).join("")}</svg>`
  const ancha = await sharp(foto).flatten({ background: "#ffffff" }).extend({ top: m, bottom: m, left: m, right: m, background: "#ffffff" }).toBuffer()
  return sharp(ancha)
    .extract({ left: izq + m, top: arr + m, width: lado, height: lado })
    .resize(LADO, LADO, { kernel: "lanczos3" })
    .linear(1.035, 0) // el gris casi blanco del fondo queda blanco
    .composite([{ input: Buffer.from(marco) }]) // la sombra se desvanece, no se corta
    .jpeg({ quality: 90 })
    .toBuffer()
}

/** Hasta `cuantos` productos por vuelta. Cada uno se revisa una sola vez. */
export async function agrandarPortadas(scope: any, logger: { info: (m: string) => void; warn: (m: string) => void }, cuantos = 5) {
  const knex = knexDe(scope)
  await asegurarOrigen(knex)
  await knex.raw(`alter table ${T_ORIGEN} add column if not exists portada_revisada boolean not null default false`)
  const { rows } = await knex.raw(
    `select o.sku, p.id, p.thumbnail from ${T_ORIGEN} o join product p on p.id = o.product_id and p.deleted_at is null
      where not o.portada_revisada and o.origen is not null and p.thumbnail like '%/static/disenos/%-portada-%'
      order by p.created_at desc limit ?`,
    [cuantos]
  )
  let listas = 0
  for (const f of rows as { sku: string; id: string; thumbnail: string }[]) {
    try {
      const r = await fetch(f.thumbnail, { signal: AbortSignal.timeout(30_000) })
      if (!r.ok && r.status !== 404) throw new Error(`la foto contestó ${r.status}`)
      const grande = r.ok ? await agrandarPortada(Buffer.from(await r.arrayBuffer())) : null
      if (grande) {
        const url = await subir(scope, `disenos/${randomBytes(4).toString("hex")}-portada-grande.jpg`, "image/jpeg", grande)
        const fotos: { url: string }[] = await knex("image").where({ product_id: f.id }).whereNull("deleted_at").orderBy("rank").select("url")
        const images = fotos.map((x) => ({ url: x.url === f.thumbnail ? url : x.url }))
        await updateProductsWorkflow(scope).run({ input: { selector: { id: f.id }, update: { thumbnail: url, images: images.length ? images : [{ url }] } } })
        listas++
      }
      await knex(T_ORIGEN).where({ sku: f.sku }).update({ portada_revisada: true })
    } catch (e) {
      logger.warn(`[agrandar-portadas] ${f.sku}: ${(e as Error).message}`) // se intenta en la siguiente vuelta
    }
  }
  if (listas) logger.info(`[agrandar-portadas] ${listas} portadas agrandadas`)
  return listas
}
