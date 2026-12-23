// "Publicar producto" fácil para los talleres, por pasos, como Mercado Libre:
// fotos → título → categoría → precio y existencias → envío → descripción.
//
// La pantalla vive en el panel del taller (apps/vendor/src/routes/publicar) y
// llama a POST /vendor/hetna-publicar, que hace aquí en un solo paso lo que el
// formulario de Mercur pide en varias pantallas:
//   1. el producto (publicado de una vez: product_request está apagado, ver
//      medusa-config.ts) con una sola presentación,
//   2. el permiso del taller para venderlo,
//   3. la OFERTA con su precio y sus existencias (sin oferta el producto sale
//      en la tienda pero no se puede comprar),
//   4. y los envíos del taller (aprovisionarEnvios), si le faltaban.
// Si el taller no tiene almacén todavía, se le crea uno con su dirección.
import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { createProductsWorkflow } from "@medusajs/medusa/core-flows"
import { createOffersWorkflow, createSellerStockLocationsWorkflow } from "@mercurjs/core/workflows"
import { MercurModules, type CreateOfferDTO } from "@mercurjs/types"
import { randomBytes } from "crypto"

import { aprovisionarEnvios } from "./envios-automaticos"
import { precioEnDolares } from "./publicar-diseno"

export class ErrorPublicar extends Error {}

export const PRESENTACION_SIN_PERSONALIZAR = "Sin personalizar"
export const PRESENTACION_PERSONALIZADA = "Personalizado"

export type DatosPublicar = {
  titulo: string
  descripcion?: string
  categoria_id: string
  fotos: string[]
  precio: number
  existencias: number
  condicion?: "nuevo" | "usado" | "reacondicionado"
  peso_kg: number
  largo_cm: number
  ancho_cm: number
  alto_cm: number
  sku?: string
  // Fresas y brocas: varias medidas = varias presentaciones, cada una con su precio,
  // existencias y medidas (de ahí sale solo el dibujo con medidas)
  medidas?: MedidaPublicar[]
  // Cargo extra por personalizar: se publica en dos presentaciones,
  // "Sin personalizar" (precio) y "Personalizado" (precio + cargo); la
  // personalización (lib/personalizacion.ts) se pide sólo en la segunda.
  cargo_personalizacion?: number
}

export type MedidaPublicar = {
  valor: string
  precio: number
  existencias: number
  sku?: string
  medidas_fresa: Record<string, string | number>
}

/** Nombre corto de una medida: "Ø 6 mm · corte 22 mm · total 50 mm". */
export function nombreMedida(m: Record<string, unknown>): string {
  const n = (x: unknown) => (Number(x) > 0 ? `${+Number(x).toFixed(3)} mm` : "")
  const punta = ["v", "diamante"].includes(String(m.tipo)) && Number(m.angulo) > 0
    ? `${m.angulo}°`
    : Number(m.radio) > 0 ? `R ${n(m.radio)}` : Number(m.diametro) > 0 ? `Ø ${n(m.diametro)}` : ""
  return [punta, Number(m.corte) > 0 ? `corte ${n(m.corte)}` : "", Number(m.total) > 0 ? `total ${n(m.total)}` : ""].filter(Boolean).join(" · ").slice(0, 60)
}

const CONDICIONES = { nuevo: "Nuevo", usado: "Usado", reacondicionado: "Reacondicionado" } as const

const escapar = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;")

const slug = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60) || "producto"

/**
 * El texto del taller a HTML (la tienda pinta la descripción como HTML): cada
 * párrafo en <p>, y los renglones que empiezan con "-", "•" o "*" en una lista.
 */
export function descripcionAHtml(texto: string): string {
  const bloques: string[] = []
  let lista: string[] = []
  const cerrarLista = () => {
    if (lista.length) bloques.push(`<ul>${lista.map((l) => `<li>${escapar(l)}</li>`).join("")}</ul>`)
    lista = []
  }
  // Lo que quedó vacío de la plantilla ("- " sin texto, "Material: " sin dato)
  // no se publica: en la ficha salía "Qué incluye: --" (21 nov 2026).
  const renglones = String(texto || "")
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => !/^[-•*]+$/.test(l))
  const utiles = renglones.filter((l, i) => {
    if (!/^[^:]{1,40}:$/.test(l)) return true
    const sig = renglones.slice(i + 1).find(Boolean) || ""
    return /^[-•*]\s*\S/.test(sig)
  })
  for (const r of utiles) {
    const vineta = r.match(/^[-•*]\s*(.+)$/)
    if (vineta) {
      lista.push(vineta[1])
      continue
    }
    cerrarLista()
    if (r) bloques.push(`<p>${escapar(r)}</p>`)
  }
  cerrarLista()
  return bloques.join("")
}

const num = (v: unknown) => {
  const n = Number(String(v ?? "").replace(",", "."))
  return Number.isFinite(n) ? n : NaN
}

/** Revisa y limpia lo que manda la pantalla. Lanza ErrorPublicar con un mensaje para el taller. */
export function validar(cuerpo: Record<string, unknown>): DatosPublicar {
  const titulo = String(cuerpo.titulo || "").replace(/\s+/g, " ").trim()
  if (titulo.length < 8) throw new ErrorPublicar("El título es muy corto: di qué es, la marca o el material y la medida.")
  if (titulo.length > 120) throw new ErrorPublicar("El título es muy largo (máximo 120 letras).")

  const fotos = (Array.isArray(cuerpo.fotos) ? cuerpo.fotos : [])
    .map((f) => String(f || "").trim())
    .filter((f) => /^https?:\/\//.test(f) || f.startsWith("/"))
    .slice(0, 10)
  if (!fotos.length) throw new ErrorPublicar("Sube al menos una foto del producto.")

  const categoria_id = String(cuerpo.categoria_id || "").trim()
  if (!categoria_id) throw new ErrorPublicar("Elige la categoría del producto.")

  const conMedidas = Array.isArray(cuerpo.medidas) && cuerpo.medidas.length > 0
  if (conMedidas) {
    const ms = validarMedidas(cuerpo.medidas)!
    cuerpo = { ...cuerpo, precio: ms[0].precio, existencias: Math.max(1, ...ms.map((m) => m.existencias)) }
  }
  const precio = Math.round(num(cuerpo.precio) * 100) / 100
  if (!(precio > 0)) throw new ErrorPublicar("Escribe el precio en pesos.")
  if (precio > 5_000_000) throw new ErrorPublicar("Revisa el precio: parece demasiado alto.")

  const existencias = Math.floor(num(cuerpo.existencias))
  if (!(existencias >= 1)) throw new ErrorPublicar("Escribe cuántas piezas tienes disponibles (al menos 1).")
  if (existencias > 100_000) throw new ErrorPublicar("Revisa las existencias: máximo 100,000.")

  const peso_kg = num(cuerpo.peso_kg)
  const largo_cm = num(cuerpo.largo_cm)
  const ancho_cm = num(cuerpo.ancho_cm)
  const alto_cm = num(cuerpo.alto_cm)
  if (!(peso_kg > 0) || peso_kg > 1000) throw new ErrorPublicar("Escribe el peso del paquete en kilos (por ejemplo 1.5).")
  for (const [n, v] of [["largo", largo_cm], ["ancho", ancho_cm], ["alto", alto_cm]] as const) {
    if (!(v > 0) || v > 500) throw new ErrorPublicar(`Escribe el ${n} del paquete en centímetros.`)
  }

  const condicion = (["nuevo", "usado", "reacondicionado"] as const).find((c) => c === cuerpo.condicion) || "nuevo"
  const descripcion = String(cuerpo.descripcion || "").slice(0, 8000)
  const sku = String(cuerpo.sku || "").replace(/[^A-Za-z0-9._-]/g, "").slice(0, 40) || undefined

  // Cargo extra por personalizar (opcional; no con varias medidas)
  let cargo_personalizacion: number | undefined
  if (cuerpo.cargo_personalizacion !== undefined && cuerpo.cargo_personalizacion !== null && String(cuerpo.cargo_personalizacion).trim() !== "") {
    const c = Math.round(num(cuerpo.cargo_personalizacion) * 100) / 100
    if (c > 0) {
      if (conMedidas) throw new ErrorPublicar("El cargo por personalizar no se puede usar con varias medidas.")
      if (c > 1_000_000) throw new ErrorPublicar("Revisa el cargo por personalizar: parece demasiado alto.")
      cargo_personalizacion = c
    }
  }

  return { titulo, descripcion, categoria_id, fotos, precio, existencias, condicion, peso_kg, largo_cm, ancho_cm, alto_cm, sku, medidas: validarMedidas(cuerpo.medidas), cargo_personalizacion }
}

/** Revisa la lista de medidas (fresas y brocas). */
export function validarMedidas(crudo: unknown): MedidaPublicar[] | undefined {
  if (!Array.isArray(crudo) || !crudo.length) return undefined
  if (crudo.length > 30) throw new ErrorPublicar("Máximo 30 medidas por producto.")
  const out: MedidaPublicar[] = []
  const vistos = new Set<string>()
  for (const [i, x] of crudo.entries()) {
    const o = (x || {}) as Record<string, unknown>
    const mf = (o.medidas_fresa || {}) as Record<string, unknown>
    const medidas_fresa: Record<string, string | number> = { tipo: String(mf.tipo || "").slice(0, 20) }
    for (const k of ["zanco", "diametro", "radio", "corte", "total", "filos", "angulo"]) if (num(mf[k]) > 0) medidas_fresa[k] = num(mf[k])
    const precio = Math.round(num(o.precio) * 100) / 100
    if (!(precio > 0)) throw new ErrorPublicar(`Medida ${i + 1}: escribe el precio.`)
    const existencias = Math.floor(num(o.existencias))
    if (!(existencias >= 0) || existencias > 100_000) throw new ErrorPublicar(`Medida ${i + 1}: revisa las existencias.`)
    const valor = (String(o.valor || "").replace(/\s+/g, " ").trim() || nombreMedida(medidas_fresa) || `Medida ${i + 1}`).slice(0, 60)
    if (vistos.has(valor.toLowerCase())) throw new ErrorPublicar(`La medida "${valor}" está repetida.`)
    vistos.add(valor.toLowerCase())
    const sku = String(o.sku || "").replace(/[^A-Za-z0-9._-]/g, "").slice(0, 40) || undefined
    out.push({ valor, precio, existencias, sku, medidas_fresa })
  }
  if (!out.some((m) => m.existencias >= 1)) throw new ErrorPublicar("Pon existencias (al menos 1) en alguna medida.")
  return out
}

/** Categorías para elegir, con su ruta ("Herramientas › Fresas"). Sin las internas ni las apagadas. */
export async function categoriasParaPublicar(container: MedusaContainer) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({
    entity: "product_category",
    fields: ["id", "name", "handle", "parent_category_id", "is_active", "is_internal"],
  })
  type Cat = { id: string; name: string; handle: string; parent_category_id: string | null; is_active?: boolean; is_internal?: boolean }
  const todas = (data as Cat[]).filter((c) => c.is_active !== false && c.is_internal !== true)
  const porId = new Map(todas.map((c) => [c.id, c]))
  const hijos = new Set(todas.map((c) => c.parent_category_id).filter(Boolean) as string[])
  const ruta = (c: Cat) => {
    const partes = [c.name]
    let p = c.parent_category_id ? porId.get(c.parent_category_id) : undefined
    for (let i = 0; p && i < 6; i++) {
      partes.unshift(p.name)
      p = p.parent_category_id ? porId.get(p.parent_category_id) : undefined
    }
    return partes.join(" › ")
  }
  return todas
    .map((c) => ({ id: c.id, nombre: c.name, ruta: ruta(c), final: !hijos.has(c.id) }))
    .sort((a, b) => a.ruta.localeCompare(b.ruta, "es"))
}

type SellerConDireccion = {
  id: string
  name: string
  address?: Record<string, string | null>
  stock_locations?: { id: string }[]
}

/** El almacén del taller; si no tiene, se le crea uno con su dirección. */
export async function almacenDelTaller(container: MedusaContainer, seller: SellerConDireccion): Promise<string> {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  let locationId = seller.stock_locations?.[0]?.id
  if (!locationId) {
    const a = seller.address ?? {}
    const { result } = await createSellerStockLocationsWorkflow(container).run({
      input: {
        seller_id: seller.id,
        locations: [
          {
            name: `${seller.name} — Almacén`,
            address: {
              address_1: a.address_1 || seller.name,
              city: a.city || undefined,
              province: a.province || undefined,
              postal_code: a.postal_code || undefined,
              country_code: String(a.country_code || "mx").toLowerCase(),
            },
          },
        ],
      },
    })
    locationId = (result as { id: string }[])[0]?.id
    if (!locationId) throw new Error("No se pudo crear el almacén del taller")
    logger.info(`[publicar] almacén creado para ${seller.name}`)
  }

  return locationId
}

export async function publicarRapido(
  container: MedusaContainer,
  sellerId: string,
  memberId: string | undefined,
  d: DatosPublicar,
  // De dónde se publicó (metadata del producto): la pantalla del panel o "whatsapp"
  publicadoCon = "publicar-facil"
): Promise<{ product_id: string; handle: string; offer_id: string | null; ofertas: { id: string; valor: string }[] }> {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)

  const { data: sellers } = await query.graph({
    entity: "seller",
    fields: ["id", "name", "handle", "address.*", "stock_locations.id"],
    filters: { id: sellerId },
  })
  // query.graph tipa address como SellerAddress; aquí sólo se leen sus textos
  const seller = sellers[0] as unknown as
    | { id: string; name: string; handle?: string; address?: Record<string, string | null>; stock_locations?: { id: string }[] }
    | undefined
  if (!seller) throw new ErrorPublicar("No encontramos tu tienda. Vuelve a iniciar sesión.")

  const { data: cats } = await query.graph({
    entity: "product_category",
    fields: ["id", "is_active", "is_internal"],
    filters: { id: d.categoria_id },
  })
  const cat = cats[0] as { id: string; is_active?: boolean; is_internal?: boolean } | undefined
  if (!cat || cat.is_active === false || cat.is_internal === true) throw new ErrorPublicar("Esa categoría ya no existe. Elige otra.")

  const locationId = await almacenDelTaller(container, seller)

  // Perfil de envío físico: el mismo que usa envios-automaticos.ts
  const { data: perfiles } = await query.graph({ entity: "shipping_profile", fields: ["id", "name"] })
  const perfil = ((perfiles as { id: string; name: string }[]).find((x) => x.name === "Marketplace Shipping") ||
    (perfiles as { id: string; name: string }[]).find((x) => x.name !== "Producto digital")) as { id: string } | undefined
  if (!perfil?.id) throw new Error("No hay perfil de envío")
  const { data: canales } = await query.graph({ entity: "sales_channel", fields: ["id"] })

  const sku = d.sku || `${slug(seller.handle || seller.name).slice(0, 12).toUpperCase()}-${randomBytes(3).toString("hex").toUpperCase()}`
  const handle = `${slug(d.titulo)}-${randomBytes(2).toString("hex")}`
  const medidas = { weight: d.peso_kg, length: d.largo_cm, width: d.ancho_cm, height: d.alto_cm }
  const condicion = CONDICIONES[d.condicion || "nuevo"]
  // Sin medidas: una sola presentación (lo que vende el 90% de los talleres).
  // Con medidas (fresas y brocas): una presentación por medida, cada una con su
  // precio, existencias y medidas en metadata (de ahí sale el dibujo automático).
  const lista: MedidaPublicar[] = d.medidas?.length
    ? d.medidas
    : d.cargo_personalizacion
      ? [
          { valor: PRESENTACION_SIN_PERSONALIZAR, precio: d.precio, existencias: d.existencias, sku: d.sku, medidas_fresa: undefined as any },
          { valor: PRESENTACION_PERSONALIZADA, precio: Math.round((d.precio + d.cargo_personalizacion) * 100) / 100, existencias: d.existencias, medidas_fresa: undefined as any },
        ]
      : [{ valor: "Única", precio: d.precio, existencias: d.existencias, sku: d.sku, medidas_fresa: undefined as any }]
  const opcion = d.medidas?.length ? "Medida" : d.cargo_personalizacion ? "Personalización" : "Presentación"
  const skus = lista.map((m, i) => m.sku || (i === 0 ? sku : `${sku}-${i + 1}`))

  const { result } = await createProductsWorkflow(container).run({
    input: {
      products: [
        {
          title: d.titulo,
          description: descripcionAHtml(d.descripcion || ""),
          handle,
          status: "published" as const,
          discountable: true,
          thumbnail: d.fotos[0],
          images: d.fotos.map((url) => ({ url })),
          shipping_profile_id: perfil.id,
          category_ids: [cat.id],
          sales_channels: (canales as { id: string }[]).map((c) => ({ id: c.id })),
          ...medidas,
          // seller_id: el suscriptor de redes lo lee sin esperar el vínculo producto↔taller
          metadata: { condicion, publicado_con: publicadoCon, seller_id: sellerId },
          options: [{ title: opcion, values: lista.map((m) => m.valor) }],
          variants: lista.map((m, i) => ({
            title: m.valor,
            sku: skus[i],
            // Las existencias viven en la oferta (Mercur), no en la variante
            manage_inventory: false,
            options: { [opcion]: m.valor },
            prices: [],
            ...medidas,
            ...(m.medidas_fresa?.tipo ? { metadata: { medidas_fresa: m.medidas_fresa } } : {}),
          })),
        },
      ],
    },
  })
  const p = result[0]

  await container.resolve(ContainerRegistrationKeys.LINK).create([
    {
      [Modules.PRODUCT]: { product_id: p.id },
      [MercurModules.SELLER]: { seller_id: seller.id },
    },
  ])

  // Precio en pesos y, si la plataforma acepta dólares, también en dólares
  const { data: stores } = await query.graph({ entity: "store", fields: ["supported_currencies.currency_code"] })
  const aceptadas = new Set(
    ((stores[0]?.supported_currencies ?? []) as { currency_code?: string }[]).map((c) => c?.currency_code)
  )
  const preciosDe = (precio: number) => {
    const pr = [{ currency_code: "mxn", amount: precio }]
    if (aceptadas.has("usd")) pr.push({ currency_code: "usd", amount: precioEnDolares(precio) })
    return pr
  }

  let offerId: string | null = null
  const ofertas: { id: string; valor: string }[] = []
  for (const [i, m] of lista.entries()) {
    const variante = (p.variants || []).find((v: { sku?: string | null }) => v.sku === skus[i])
    if (!variante) continue
    const { result: creadas } = await createOffersWorkflow(container).run({
      input: {
        offers: [
          {
            seller_id: seller.id,
            created_by: memberId || "publicar-facil",
            sku: skus[i],
            variant_id: variante.id,
            shipping_profile_id: perfil.id,
            manage_inventory: true,
            allow_backorder: false,
            inventory_items: [{ sku: skus[i], stock_levels: [{ location_id: locationId, stocked_quantity: m.existencias }] }],
            prices: preciosDe(m.precio),
          } as CreateOfferDTO,
        ],
      },
    })
    const nueva = (creadas as { id: string }[] | undefined)?.[0]?.id ?? null
    offerId ??= nueva
    if (nueva) ofertas.push({ id: nueva, valor: m.valor })
  }

  await aprovisionarEnvios(container, {
    sellerId: seller.id,
    log: (m: string) => logger.info(`[envios-auto] ${m}`),
  }).catch((e) => logger.warn(`[publicar] envíos de ${seller.name}: ${(e as Error).message}`))

  logger.info(`[publicar] ${seller.name} publicó ${p.handle}`)
  return { product_id: p.id, handle: p.handle, offer_id: offerId, ofertas }
}
