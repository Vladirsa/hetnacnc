// Pagos de Mercado Pago que no se confirman al momento: ficha de OXXO,
// transferencia SPEI y tarjetas que Mercado Pago deja en revisión.
//
// El pedido NO existe hasta que el dinero se confirma: lo crea la revisión de
// cobros (lib/conciliar-mercadopago.ts) o el cliente al volver a la página de
// espera de la tienda (/checkout/mercadopago).
//
// Mientras tanto el carrito lleva metadata.mp_pago_pendiente_hasta, para no
// mandarle «dejaste algo en tu carrito» a quien ya tiene su ficha.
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
  | { estado: "pendiente"; tipo: TipoPendiente; liga: string | null; vence: string | null; monto: number | null }
  | { estado: "ninguno" }

const PENDIENTES = ["pending", "in_process"]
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

/** Qué se le enseña al cliente con los pagos de su carrito (del más nuevo al más viejo). */
export function resumirPagos(pagos: PagoMP[]): EstadoPago {
  if (pagos.some((p) => p.status === "approved")) return { estado: "aprobado" }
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
  const hasta = pendienteHasta(pago)
  await knex.raw(
    `update cart set metadata = coalesce(metadata, '{}'::jsonb) || ?::jsonb
     where id = ? and completed_at is null and coalesce(metadata->>'mp_pago_pendiente_hasta', '') <> ?`,
    [JSON.stringify({ mp_pago_pendiente_hasta: hasta }), cartId, hasta]
  )
}
