// Pagos de Mercado Pago que no se confirman al momento: ficha de OXXO,
// transferencia SPEI y tarjetas que Mercado Pago deja en revisión.
//
// El pedido NO existe hasta que el dinero se confirma: lo crea la revisión de
// cobros (lib/conciliar-mercadopago.ts) o el cliente al volver a la página de
// espera de la tienda (/checkout/mercadopago).
//
// Mientras tanto el carrito lleva metadata.mp_pago_pendiente_hasta y mp_pago_ref:
//   - no le llega «dejaste algo en tu carrito» a quien ya tiene su ficha;
//   - la tienda lo aparta (lib/data/cart.ts): lo que agregue va a un carrito nuevo,
//     porque cambiar el total de éste cancelaría su ficha.
/** "hetna_cart_01ABC_1712345678901" → "cart_01ABC" (null si no es de un carrito). */
export function carritoDeReferencia(ref: string | null | undefined): string | null {
  const m = /^hetna_(cart_[A-Za-z0-9]+)_\d+$/.exec(String(ref || ""))
  return m ? m[1] : null
}

/** Tope de la marca cuando Mercado Pago no dice cuándo vence la ficha. */
const DIAS_MARCA = 4

export type PagoMP = {
  id: number | string
  status?: string
  status_detail?: string
  external_reference?: string | null
  payment_type_id?: string | null
  transaction_amount?: number
  date_created?: string | null
  date_approved?: string | null
  date_of_expiration?: string | null
  transaction_details?: { external_resource_url?: string | null } | null
}

export type TipoPendiente = "efectivo" | "transferencia" | "revision"

export type EstadoPago =
  | { estado: "aprobado" }
  | { estado: "confirmando" }
  | { estado: "pendiente"; tipo: TipoPendiente; liga: string | null; vence: string | null; monto: number | null }
  | { estado: "ninguno" }

export const PENDIENTES = ["pending", "in_process"]
export const estaPendiente = (p: PagoMP) => PENDIENTES.includes(String(p.status))

/** OXXO es «ticket»; SPEI es «bank_transfer»; lo demás es una tarjeta en revisión. */
export function tipoDePago(p: PagoMP): TipoPendiente {
  if (p.payment_type_id === "ticket" || p.payment_type_id === "atm") return "efectivo"
  if (p.payment_type_id === "bank_transfer") return "transferencia"
  return "revision"
}

const fecha = (v: unknown): number | null => {
  const t = v ? new Date(String(v)).getTime() : NaN
  return Number.isFinite(t) ? t : null
}

/**
 * Qué se le enseña al cliente con los pagos de su carrito (del más nuevo al más viejo).
 * «aprobado»: el pago es de la sesión actual y la tienda puede crear el pedido.
 * «confirmando»: pagó una liga anterior; eso lo resuelve la revisión de cobros.
 */
export function resumirPagos(pagos: PagoMP[], referenciaActual?: string | null): EstadoPago {
  const aprobados = pagos.filter((p) => p.status === "approved")
  if (aprobados.length) {
    return { estado: !!referenciaActual && aprobados.some((p) => p.external_reference === referenciaActual) ? "aprobado" : "confirmando" }
  }
  const p = pagos.find(estaPendiente)
  if (!p) return { estado: "ninguno" }
  const liga = String(p.transaction_details?.external_resource_url || "")
  const vence = fecha(p.date_of_expiration)
  return {
    estado: "pendiente",
    tipo: tipoDePago(p),
    liga: liga.startsWith("https://") ? liga : null,
    vence: vence === null ? null : new Date(vence).toISOString(),
    monto: typeof p.transaction_amount === "number" ? p.transaction_amount : null,
  }
}

export function pendienteHasta(p: PagoMP, ahora = Date.now()): string {
  const tope = (fecha(p.date_created) ?? ahora) + DIAS_MARCA * 86_400_000
  return new Date(fecha(p.date_of_expiration) ?? tope).toISOString()
}

/** ¿El carrito tiene una ficha viva? (recordatorios de carrito abandonado) */
export function tienePagoPendiente(metadata: Record<string, unknown> | null | undefined, ahora = Date.now()): boolean {
  const hasta = fecha(metadata?.mp_pago_pendiente_hasta)
  return hasta !== null && hasta > ahora
}

/** Marca el carrito. No cambia updated_at ni escribe si ya estaba igual. */
export async function marcarPendiente(knex: any, cartId: string, pago: PagoMP): Promise<void> {
  const marca = { mp_pago_pendiente_hasta: pendienteHasta(pago), mp_pago_ref: String(pago.external_reference || "") }
  await knex.raw(
    `update cart set metadata = coalesce(metadata, '{}'::jsonb) || ?::jsonb
     where id = ? and completed_at is null and not coalesce(metadata, '{}'::jsonb) @> ?::jsonb`,
    [JSON.stringify(marca), cartId, JSON.stringify(marca)]
  )
}

/** La ficha venció o se canceló: el carrito vuelve a ser uno normal. Conserva mp_pago_ref. */
export async function quitarMarca(knex: any, cartId: string): Promise<void> {
  await knex.raw(
    `update cart set metadata = metadata - 'mp_pago_pendiente_hasta'
     where id = ? and metadata->>'mp_pago_pendiente_hasta' is not null`,
    [cartId]
  )
}

const API = "https://api.mercadopago.com/v1/payments"

export async function buscarPagosMP(token: string, filtros: Record<string, string>, ms = 20_000): Promise<PagoMP[]> {
  const r = await fetch(`${API}/search?${new URLSearchParams({ sort: "date_created", criteria: "desc", ...filtros })}`, {
    headers: { Authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(ms),
  })
  if (!r.ok) throw new Error(`Mercado Pago respondió ${r.status}`)
  return ((await r.json()) as { results?: PagoMP[] }).results || []
}

export async function cancelarPagoMP(token: string, id: PagoMP["id"]): Promise<void> {
  const r = await fetch(`${API}/${encodeURIComponent(String(id))}`, {
    method: "PUT",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ status: "cancelled" }),
    signal: AbortSignal.timeout(15_000),
  })
  if (!r.ok) throw new Error(`Mercado Pago respondió ${r.status}`)
}
