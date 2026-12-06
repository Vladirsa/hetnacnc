// Rastreo de pedido SIN cuenta (ronda 4 de pruebas, dic 2026): con el número de
// pedido y el correo de la compra. Antes "Rastrear pedido" mandaba al inicio de
// sesión y los invitados no tenían cómo saber de su compra.
//
// Sólo se devuelve lo mínimo: estado, fechas, artículos (título y cantidad),
// taller, guía y paquetería. Nada de direcciones, teléfonos ni datos de pago.
// Pedido inexistente y correo que no coincide dan la MISMA respuesta, para no
// revelar qué números de pedido existen.
import { pedidoPagado, type ConCobro } from "./pago-pedido"

export const NO_ENCONTRADO = "No encontramos un pedido con esos datos. Revisa el número y el correo con el que compraste."

/** "#1024", "1024", " 0001024 " → 1024. Cualquier otra cosa → null. */
export function numeroPedido(v: unknown): number | null {
  const t = String(v ?? "").trim().replace(/^#/, "")
  if (!/^\d{1,9}$/.test(t)) return null
  const n = Number(t)
  return n > 0 ? n : null
}

export const correoNormal = (v: unknown) => String(v ?? "").trim().toLowerCase()

/** Mismo correo sin importar mayúsculas ni espacios; vacío nunca coincide. */
export function mismoCorreo(a: unknown, b: unknown): boolean {
  const x = correoNormal(a)
  const y = correoNormal(b)
  return Boolean(x) && x.length <= 254 && x === y
}

type Etiqueta = { tracking_number?: string | null; tracking_url?: string | null }
type Cumplimiento = {
  created_at?: string | null
  canceled_at?: string | null
  shipped_at?: string | null
  delivered_at?: string | null
  labels?: (Etiqueta | null)[] | null
}
export type PedidoRastreo = ConCobro & {
  id: string
  display_id: number
  email?: string | null
  status?: string | null
  created_at?: string | null
  canceled_at?: string | null
  items?: ({ title?: string | null; product_title?: string | null; quantity?: number | null } | null)[] | null
  fulfillments?: (Cumplimiento | null)[] | null
}

export type Estado = "cancelado" | "entregado" | "enviado" | "preparacion" | "pagado" | "recibido"

export const TEXTO_ESTADO: Record<Estado, string> = {
  cancelado: "Pedido cancelado",
  entregado: "Entregado",
  enviado: "Enviado",
  preparacion: "En preparación",
  pagado: "Pagado: el taller lo va a preparar",
  recibido: "Pedido recibido, pendiente de pago",
}

export function estadoPedido(p: PedidoRastreo): Estado {
  if (p.status === "canceled" || p.canceled_at) return "cancelado"
  const vivos = (p.fulfillments || []).filter((f): f is Cumplimiento => Boolean(f) && !f!.canceled_at)
  if (vivos.some((f) => f.delivered_at)) return "entregado"
  if (vivos.some((f) => f.shipped_at || (f.labels || []).some((l) => l?.tracking_number))) return "enviado"
  if (vivos.length) return "preparacion"
  return pedidoPagado(p) ? "pagado" : "recibido"
}

export type Envio = { guia: string; url: string | null; paqueteria: string | null; entregado: boolean }

/** La respuesta pública: sólo lo que el cliente necesita para saber de su compra. */
export function resumenRastreo(
  p: PedidoRastreo,
  extra: { taller?: string | null; guia?: { guia?: string | null; paqueteria?: string | null } | null } = {}
) {
  const estado = estadoPedido(p)
  const vivos = (p.fulfillments || []).filter((f): f is Cumplimiento => Boolean(f) && !f!.canceled_at)
  const envios: Envio[] = vivos.flatMap((f) =>
    (f.labels || [])
      .filter((l): l is Etiqueta => Boolean(l?.tracking_number))
      .map((l) => ({
        guia: String(l.tracking_number),
        url: /^https?:\/\//.test(l.tracking_url || "") ? (l.tracking_url as string) : null,
        paqueteria: extra.guia && extra.guia.guia === l.tracking_number ? extra.guia.paqueteria || null : null,
        entregado: Boolean(f.delivered_at),
      }))
  )
  const fechas = (k: keyof Cumplimiento) =>
    vivos.map((f) => f[k] as string | null | undefined).filter(Boolean).sort()[0] || null
  return {
    numero: p.display_id,
    estado,
    estado_texto: TEXTO_ESTADO[estado],
    creado: p.created_at || null,
    enviado: fechas("shipped_at"),
    entregado: fechas("delivered_at"),
    taller: extra.taller || null,
    articulos: (p.items || [])
      .filter(Boolean)
      .map((i) => ({ titulo: String(i!.product_title || i!.title || "Artículo").slice(0, 120), cantidad: Number(i!.quantity) || 1 })),
    envios,
  }
}

// Tope sencillo de intentos por IP, en memoria del proceso (no hay un limitador
// común en el proyecto). Alcanza para frenar a quien prueba números al azar;
// si el API corre en varios procesos, cada uno lleva su cuenta.
const VENTANA_MS = 15 * 60 * 1000
export const MAX_INTENTOS = 10
const intentos = new Map<string, number[]>()

/** true si esta IP todavía puede intentar; anota el intento. */
export function permitirIntento(ip: string, ahora = Date.now()): boolean {
  const clave = ip || "?"
  const recientes = (intentos.get(clave) || []).filter((t) => ahora - t < VENTANA_MS)
  if (recientes.length >= MAX_INTENTOS) {
    intentos.set(clave, recientes)
    return false
  }
  recientes.push(ahora)
  intentos.set(clave, recientes)
  if (intentos.size > 5000) {
    for (const [k, v] of intentos) if (!v.some((t) => ahora - t < VENTANA_MS)) intentos.delete(k)
  }
  return true
}

export const _reiniciarIntentos = () => intentos.clear()
