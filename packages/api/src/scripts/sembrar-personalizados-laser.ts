// Publica los personalizados de corte láser (docs/personalizados-laser/catalogo.json + fotos)
// como productos de la tienda, con una variante por tamaño y la oferta de la tienda HETNA en cada
// una: el precio del catálogo (lib/personalizados-laser.ts: precioTamano), días de entrega y la
// personalización que pide al cliente (nombre, marco, adorno y letra).
//
// Uso (en packages/api):
//   ./node_modules/.bin/medusa exec ./src/scripts/sembrar-personalizados-laser.ts
// CATEGORIA=handle: la categoría donde va (si no, una de regalos o decoración si existe).
// Sólo la tienda HETNA lo puede vender (liga producto↔taller, y el gancho workflows/hooks/oferta-personalizado.ts
// que no deja a otro taller crear ofertas; el carrito también lo revisa).
//
// Es idempotente: un producto que ya existe actualiza su título, descripción y datos (y la foto si
// cambió y la portada era la del script); un tamaño nuevo en el catálogo NO se agrega a un producto
// que ya existe. Una oferta de HETNA que ya existe no cambia de precio: el que pongas en tu panel
// se respeta. A la oferta que no tenga personalización se le pone siempre;
// ACTUALIZAR_PERSONALIZACION=1 la vuelve a poner también en las que ya la tienen.
import { createHash, randomBytes } from "crypto"
import { existsSync, readFileSync } from "fs"
import { join, resolve } from "path"
import type { ExecArgs } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { createProductsWorkflow, updateProductsWorkflow } from "@medusajs/medusa/core-flows"
import { createOffersWorkflow } from "@mercurjs/core/workflows"
import { MercurModules, type CreateOfferDTO } from "@mercurjs/types"

import { camSellerHandle } from "../modules/cam/catalog"
import { guardarPersonalizacion } from "../lib/personalizacion-oferta"
import { OPCION_TAMANO, envioTamano, precioReferencia, precioTamano, type PersonalizadoLaser } from "../lib/personalizados-laser"
import { aprovisionarEnvios } from "../lib/envios-automaticos"
import { almacenDelTaller } from "../lib/publicar-rapido"

const MONEDA = "mxn"
const EXISTENCIAS = 999 // se fabrica al pedirlo: no se acaba
const ACTUALIZAR_PERSONALIZACION = process.env.ACTUALIZAR_PERSONALIZACION === "1"
const esc = (t: string) => t.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!)
const mm = ([x, y, z]: number[]) => `${x} × ${y} × ${z} mm`

const descripcion = (d: PersonalizadoLaser) =>
  [
    `<p>${esc(d.resumen)}</p>`,
    `<ul>${d.tamanos.map((t) => `<li>${esc(t.valor)}: ${mm(t.medidas_mm)}, hasta ${t.max_texto || d.max_texto} letras</li>`).join("")}<li>${esc(d.material)}, cortado en láser por HETNA.</li><li>Para dos renglones, sepáralos con /.</li></ul>`,
    `<p>¿Tienes láser? Diseña el tuyo y descarga el archivo gratis en la herramienta de HETNA.</p>`,
  ].join("")

export default async function sembrarPersonalizadosLaser({ container }: ExecArgs) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const query = container.resolve(ContainerRegistrationKeys.QUERY)

  const carpeta = [resolve(process.cwd(), "../../docs/personalizados-laser"), resolve(__dirname, "../../../../docs/personalizados-laser")].find((c) => existsSync(join(c, "catalogo.json")))
  if (!carpeta) {
    logger.error("[personalizados] no encontré docs/personalizados-laser/catalogo.json")
    return
  }
  const catalogo = JSON.parse(readFileSync(join(carpeta, "catalogo.json"), "utf8")) as PersonalizadoLaser[]

  const { data: sellers } = await query.graph({ entity: "seller", fields: ["id", "name", "handle", "address.*", "stock_locations.id"], filters: { handle: camSellerHandle() } })
  const hetna = (sellers as any[])[0]
  if (!hetna) {
    logger.error(`[personalizados] no existe la tienda ${camSellerHandle()} (corre crear-tienda-hetna.ts)`)
    return
  }
  const { data: perfiles } = await query.graph({ entity: "shipping_profile", fields: ["id", "name"] })
  const perfil = ((perfiles as any[]).find((x) => x.name === "Marketplace Shipping") || (perfiles as any[]).find((x) => x.name !== "Producto digital")) as { id: string }
  const { data: canales } = await query.graph({ entity: "sales_channel", fields: ["id"] })
  const { data: cats } = await query.graph({ entity: "product_category", fields: ["id", "name", "handle", "is_active", "is_internal"] })
  // categoría: la que digas (CATEGORIA=handle) o una de regalos o decoración si existe; NUNCA una
  // de máquinas (p. ej. "laser-cnc"), donde un adorno no va
  const activas = (cats as any[]).filter((c) => c.is_active !== false && !c.is_internal)
  const pedida = String(process.env.CATEGORIA || "").trim()
  const categoria = pedida ? activas.find((c) => c.handle === pedida) : ["productos-personalizados", "personalizados", "regalos", "decoracion", "navidad"].map((h) => activas.find((c) => c.handle === h)).find(Boolean)
  if (pedida && !categoria) logger.warn(`[personalizados] no existe la categoría ${pedida}`)
  if (!categoria) logger.warn("[personalizados] el producto queda sin categoría (ponle una en el panel o corre con CATEGORIA=handle)")
  const archivos = container.resolve(Modules.FILE)
  const subir = async (filename: string, bytes: Buffer) => (await archivos.createFiles([{ filename, mimeType: "image/png", content: bytes.toString("base64"), access: "public" }]))[0]

  for (const d of catalogo) {
    const bytesFoto = readFileSync(join(carpeta, d.foto))
    const shaFoto = createHash("sha1").update(bytesFoto).digest("hex")
    const metadata: Record<string, any> = {
      seller_id: hetna.id,
      personalizado_laser: true,
      procesos: "corte_laser",
      herramienta_url: d.herramienta_url,
      medidas: d.tamanos.map((t) => `${t.valor}: ${mm(t.medidas_mm)}`).join("; "),
      palabras_clave: d.etiquetas.join(", "),
    }
    const { data: existe } = await query.graph({ entity: "product", fields: ["id", "thumbnail", "images.url", "metadata", "categories.id", "variants.id", "variants.title", "variants.metadata"], filters: { handle: d.handle } })
    let producto = (existe as any[])[0]
    if (producto && ((producto.metadata || {}).personalizado_laser !== true || (producto.metadata || {}).seller_id !== hetna.id)) {
      // un producto con el mismo handle que no creó este script (p. ej. de otro taller): no se toca
      throw new Error(`[personalizados] ${d.handle}: ya existe un producto con ese handle que no es de este catálogo; revísalo en el panel antes de volver a correr`)
    }
    if (producto) {
      const previa = (producto.metadata || {}) as Record<string, any>
      const cambios: Record<string, any> = { title: d.titulo, description: descripcion(d) }
      // la categoría: se agrega si el producto no tiene ninguna (la que pongas en el panel se respeta)
      if (categoria && !((producto.categories || []) as { id: string }[]).length) cambios.category_ids = [categoria.id]
      if (previa.foto_sha !== shaFoto && (!producto.thumbnail || producto.thumbnail === previa.foto_url)) {
        const archivo = await subir(`${d.handle}.png`, bytesFoto)
        const otras = ((producto.images || []) as { url: string }[]).filter((i) => i.url !== producto.thumbnail).map((i) => ({ url: i.url }))
        Object.assign(cambios, { thumbnail: archivo.url, images: [{ url: archivo.url }, ...otras] })
        Object.assign(metadata, { foto_url: archivo.url, foto_sha: shaFoto })
      }
      await updateProductsWorkflow(container).run({ input: { selector: { id: producto.id }, update: { ...cambios, metadata: { ...previa, ...metadata } } } as any })
      logger.info(`[personalizados] ${d.handle}: actualizado`)
    } else {
      const archivo = await subir(`${d.handle}.png`, bytesFoto)
      Object.assign(metadata, { foto_url: archivo.url, foto_sha: shaFoto })
      const corto = d.handle.replace(/[^a-z0-9]+/g, "-").slice(0, 24).toUpperCase()
      const { result } = await createProductsWorkflow(container).run({
        input: {
          products: [
            {
              title: d.titulo,
              subtitle: "Corte láser con tu nombre",
              description: descripcion(d),
              handle: d.handle,
              status: "published" as const,
              discountable: true,
              thumbnail: archivo.url,
              images: [{ url: archivo.url }],
              shipping_profile_id: perfil.id,
              ...(categoria ? { category_ids: [categoria.id] } : {}),
              sales_channels: (canales as { id: string }[]).map((c) => ({ id: c.id })),
              metadata,
              options: [{ title: OPCION_TAMANO, values: d.tamanos.map((t) => t.valor) }],
              variants: d.tamanos.map((t) => ({
                title: t.valor,
                sku: `HETNA-LASER-${corto}-${t.ancho}`,
                manage_inventory: false, // las existencias viven en cada oferta (Mercur)
                options: { [OPCION_TAMANO]: t.valor },
                prices: [],
                // el ancho de la herramienta para esta variante: va en la liga del pedido
                metadata: { parametros: { ancho: t.ancho } },
                ...envioTamano(t),
              })),
            },
          ],
        } as any,
      })
      producto = result[0]
      logger.info(`[personalizados] ${d.handle}: creado`)
    }
    // Liga producto↔taller (para el panel; quien de verdad frena a otro taller es el gancho de ofertas): la
    // personalización y la liga al diseño viven en SU oferta; la de otro taller no pediría el nombre.
    {
      const link = container.resolve(ContainerRegistrationKeys.LINK)
      const { data: ligados } = await query.graph({ entity: "product", fields: ["id", "sellers.id"], filters: { id: producto.id } })
      const ya = ((ligados as any[])[0]?.sellers || []).some((x: any) => x?.id === hetna.id)
      if (!ya) await link.create({ [Modules.PRODUCT]: { product_id: producto.id }, [MercurModules.SELLER]: { seller_id: hetna.id } })
    }

    // ofertas de HETNA: una por tamaño que no la tenga (las que existen no se tocan)
    const { data: prod } = await query.graph({ entity: "product", fields: ["id", "variants.id", "variants.title"], filters: { id: producto.id } })
    const variantes = ((prod as any[])[0]?.variants || []) as { id: string; title: string }[]
    const { data: mias } = await query.graph({ entity: "offer", fields: ["id", "variant_id"], filters: { seller_id: hetna.id, product_id: producto.id } as any })
    const tiene = new Map((mias as any[]).map((o) => [o.variant_id, o.id]))
    const crear = variantes.filter((v) => !tiene.has(v.id))
    if (crear.length) {
      const locationId = await almacenDelTaller(container, hetna)
      await createOffersWorkflow(container).run({
        input: {
          offers: crear.map((v) => {
            const t = d.tamanos.find((x) => x.valor === v.title)
            const precio = t ? precioTamano(t) : null
            if (!precio) throw new Error(`[personalizados] ${d.handle} · ${v.title}: no hay precio (¿cambió el catálogo?)`)
            logger.info(`[personalizados] ${d.handle} · ${v.title}: $${precio} MXN (con IVA)`)
            const sku = `HETNA-LASER-${randomBytes(4).toString("hex").toUpperCase()}`
            return {
              seller_id: hetna.id,
              created_by: "personalizados-laser",
              sku,
              variant_id: v.id,
              shipping_profile_id: perfil.id,
              manage_inventory: true,
              allow_backorder: false,
              leadtime_to_ship: d.dias,
              metadata: { producto: d.handle },
              inventory_items: [{ sku, stock_levels: [{ location_id: locationId, stocked_quantity: EXISTENCIAS }] }],
              prices: [{ currency_code: MONEDA, amount: precio }],
            } as CreateOfferDTO
          }),
        },
      })
      // las opciones de envío de la tienda HETNA (como al publicar una oferta de impresión)
      await aprovisionarEnvios(container, { sellerId: hetna.id, log: (m: string) => logger.info(`[envios-auto] ${m}`) }).catch((e: Error) => logger.warn(`[personalizados] envíos: ${e.message}`))
    }
    // la personalización: en toda oferta de HETNA que no la tenga (sin ella se podría pagar el adorno
    // sin nombre); en las que ya la tienen, sólo si se pide (ACTUALIZAR_PERSONALIZACION=1)
    // (todas las ofertas de HETNA, también una segunda que se haya creado a mano en el panel)
    const { data: conMeta } = await query.graph({ entity: "offer", fields: ["id", "variant_id", "metadata"], filters: { seller_id: hetna.id, product_id: producto.id } as any })
    for (const o of conMeta as any[]) {
      const varianteId = o.variant_id
      const ofertaId = o.id
      if (o.metadata?.personalizacion && !ACTUALIZAR_PERSONALIZACION) continue
      // (cada tamaño con su máximo de letras: en el chico caben menos)
      const t = d.tamanos.find((x) => x.valor === variantes.find((v) => v.id === varianteId)?.title)
      const r = await guardarPersonalizacion(container, hetna.id, ofertaId, { campos: t?.campos || d.campos, dias: d.dias })
      if ((r as any)?.error) throw new Error(`[personalizados] ${d.handle}: no se guardó la personalización (${(r as any).error}); vuelve a correr el script`)
    }
    for (const t of d.tamanos) logger.info(`[personalizados] ${t.valor}: precio del catálogo $${precioTamano(t)} MXN (el de la oferta, si ya existía, no se cambió); costo de corte por pieza en lote de 10: $${precioReferencia(t, 10)}`)
  }
}
