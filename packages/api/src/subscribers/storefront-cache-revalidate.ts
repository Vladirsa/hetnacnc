import { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import {
  OfferWorkflowEvents,
  ProductWorkflowEvents,
} from "@mercurjs/core/workflows"

type EventPayload = {
  id?: string
  product_id?: string
}

const resolveProductHandle = async (
  container: SubscriberArgs["container"],
  productId?: string
): Promise<string | undefined> => {
  if (!productId) {
    return undefined
  }

  try {
    const query = container.resolve(ContainerRegistrationKeys.QUERY)
    const { data } = await query.graph({
      entity: "product",
      fields: ["handle"],
      filters: { id: productId },
    })
    return data?.[0]?.handle
  } catch {
    return undefined
  }
}

const buildTags = async (
  container: SubscriberArgs["container"],
  eventName: string,
  payload: EventPayload
): Promise<string[]> => {
  const tags = new Set<string>(["products"])

  const isOffer = eventName.startsWith("offer.")
  const productId = isOffer ? payload.product_id : payload.id

  const handle = await resolveProductHandle(container, productId)
  if (handle) {
    tags.add(`product-${handle}`)
  }

  if (isOffer) {
    tags.add("offers")
    if (payload.id) {
      tags.add(`offer-${payload.id}`)
    }
    if (productId) {
      tags.add(`product-offers-${productId}`)
    }
  }

  return [...tags]
}

export default async function storefrontCacheRevalidateHandler({
  event,
  container,
}: SubscriberArgs<EventPayload | EventPayload[]>) {
  const url = process.env.STOREFRONT_REVALIDATE_URL
  const secret = process.env.STOREFRONT_REVALIDATE_SECRET

  if (!url || !secret) {
    return
  }

  const payloads = Array.isArray(event.data) ? event.data : [event.data]

  const tagSet = new Set<string>()
  for (const payload of payloads) {
    const tags = await buildTags(container, event.name, payload ?? {})
    tags.forEach((tag) => tagSet.add(tag))
  }

  if (tagSet.size === 0) {
    return
  }

  // Las etiquetas globales ("products", "offers") tiran el caché de TODO el
  // catálogo (listados) y la próxima visita lo reconstruye entero. Por eso
  // nunca se mandan al momento de cada evento: se juntan y salen como mucho
  // una vez por ventana. En una edición o un cambio de existencias la ventana
  // es de 10 minutos; en altas, bajas, publicaciones y rechazos, de 1 minuto
  // (el primero tras un rato sin cambios sale enseguida). Antes las altas y
  // bajas de ofertas iban directo, así que un taller que creara y borrara
  // ofertas en bucle tiraba el caché del catálogo en cada petición.
  // La ficha del producto (product-<handle>, offer-<id>…) sí va al momento.
  const inmediato = !/\.updated$/.test(event.name)
  const enviarYa = [...tagSet].filter((t) => !GLOBALES.has(t))
  const globales = [...tagSet].filter((t) => GLOBALES.has(t))
  if (globales.length) diferirGlobales(globales, url, secret, Date.now(), inmediato ? VENTANA_INMEDIATA_MS : VENTANA_MS)
  if (enviarYa.length) await mandar(url, secret, enviarYa)
}

const GLOBALES = new Set(["products", "offers"])
const VENTANA_MS = 10 * 60 * 1000
const VENTANA_INMEDIATA_MS = 60 * 1000
const pendientes = new Set<string>()
let ultimoGlobal = 0
let temporizador: ReturnType<typeof setTimeout> | null = null
let salePendiente = 0

async function mandar(url: string, secret: string, tags: string[]) {
  try {
    await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-revalidate-secret": secret,
      },
      body: JSON.stringify({ tags }),
    })
  } catch (error) {
    console.error("[storefront-cache-revalidate] revalidation failed:", error)
  }
}

/**
 * Junta las globales y las manda una vez por ventana: no antes de `ventana` ms
 * desde el último envío global. Si ya hay un envío programado más tarde (una
 * edición, 10 min) y llega un evento con ventana más corta, se adelanta; nunca
 * se atrasa. Exportada para probarla.
 */
export function diferirGlobales(
  tags: string[],
  url: string,
  secret: string,
  ahora = Date.now(),
  ventana = VENTANA_MS
) {
  tags.forEach((t) => pendientes.add(t))
  const sale = Math.max(ahora, ultimoGlobal + ventana)
  if (temporizador) {
    if (sale >= salePendiente) return
    clearTimeout(temporizador)
  }
  salePendiente = sale
  temporizador = setTimeout(() => {
    temporizador = null
    ultimoGlobal = Date.now()
    const lote = [...pendientes]
    pendientes.clear()
    if (lote.length) void mandar(url, secret, lote)
  }, sale - ahora)
  ;(temporizador as any).unref?.()
}

/** Sólo para pruebas: olvida envíos y temporizadores. */
export function reiniciarDiferidas() {
  if (temporizador) clearTimeout(temporizador)
  temporizador = null
  ultimoGlobal = 0
  salePendiente = 0
  pendientes.clear()
}

export const config: SubscriberConfig = {
  event: [
    OfferWorkflowEvents.CREATED,
    OfferWorkflowEvents.UPDATED,
    OfferWorkflowEvents.DELETED,
    ProductWorkflowEvents.PUBLISHED,
    ProductWorkflowEvents.REJECTED,
    // un producto que nace publicado (p. ej. los de planos) no pasa por PUBLISHED:
    // sin esto la tienda se quedaba con el «no existe» guardado en caché
    "product.created",
    "product.updated",
  ],
  context: {
    subscriberId: "storefront-cache-revalidate-handler",
  },
}
