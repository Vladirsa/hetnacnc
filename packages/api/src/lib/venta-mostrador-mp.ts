// @ts-nocheck
// Punto de venta del Cotizador: cobrar una venta de mostrador con Mercado Pago
// por QR o liga. El cliente escanea el QR con su celular (o abre la liga que
// le mandan por WhatsApp) y paga con tarjeta, saldo o transferencia; el dinero
// entra a la cuenta de Mercado Pago del TALLER (la que conectó en el Cotizador)
// y la comisión de HETNA por plan se descuenta sola (marketplace_fee), igual
// que los anticipos de cotización (lib/cotizacion-liga.ts).
//
// Flujo:
//   1. La app registra la venta con método "mercadopago": queda "por_cobrar"
//      (registrar_venta_mostrador, supabase/punto_venta_mp.sql del Cotizador).
//   2. POST /api/cotizador-venta-mp { venta_id } (sesión de Supabase) crea la
//      preferencia en la cuenta del taller y regresa { url } para el QR.
//   3. Mercado Pago avisa a /api/mp-cotizacion (el mismo aviso de los anticipos):
//      registrarPago() ve la referencia "venta:<id>" y llama a
//      registrarPagoVenta(), que consulta el pago con el token del taller y, si
//      está aprobado, por el total y cobrado por el taller, marca la venta
//      "pagada". La app ve el cambio y cierra el cobro.
import { comisionHetna, configDe, mpCon, negocioDe, tokenDelTaller } from "./cotizacion-liga"
import { tallerDeSesion } from "./cotizador-cfdi"
import { ErrorSuscripcion, supa } from "./cotizador-suscripciones"

const SITIO = (process.env.STOREFRONT_URL || "https://hetnacnc.com").replace(/\/$/, "")
const API = (process.env.COTIZADOR_API_URL || `${SITIO}/api`).replace(/\/$/, "")

export const referenciaVenta = (ventaId: string) => `venta:${ventaId}`
export function leerReferenciaVenta(ref: string | undefined): string | null {
  const m = String(ref || "").match(/^venta:([0-9a-f-]{36})$/i)
  return m ? m[1] : null
}

/** ¿El pago cubre la venta? Aprobado, en pesos y por el total (con tolerancia de un centavo). Pura. */
export function pagoCubreVenta(pago: any, venta: any): boolean {
  if (!pago || !venta) return false
  if (String(pago.status) !== "approved") return false
  if (String(pago.currency_id || "MXN") !== "MXN") return false
  return Number(pago.transaction_amount || 0) + 0.01 >= Number(venta.total || 0)
}

/** Crea la preferencia de Checkout Pro de una venta "por cobrar" en la cuenta del taller. */
export async function cobrarVentaMp(token: string | undefined, b: Record<string, any>) {
  const n = await tallerDeSesion(token)
  const ventaId = String(b?.venta_id || "")
  if (!/^[0-9a-f-]{36}$/i.test(ventaId)) throw new ErrorSuscripcion("Elige la venta a cobrar.")
  const venta = (await supa<any[]>(`/rest/v1/ventas_mostrador?id=eq.${ventaId}&negocio_id=eq.${n.id}&select=id,folio,total,estado,metodo&limit=1`))[0]
  if (!venta) throw new ErrorSuscripcion("No encontramos esa venta.", 404)
  if (venta.metodo !== "mercadopago") throw new ErrorSuscripcion("Esa venta no se cobra con Mercado Pago.")
  if (venta.estado === "pagada") throw new ErrorSuscripcion("Esa venta ya está pagada.", 409)
  if (venta.estado !== "por_cobrar") throw new ErrorSuscripcion("Esa venta está cancelada.", 409)
  const total = Math.round(Number(venta.total || 0) * 100) / 100
  if (!(total > 0)) throw new ErrorSuscripcion("La venta no tiene total que cobrar.")

  const [negocio, config, mp] = await Promise.all([negocioDe(n.id), configDe(n.id), tokenDelTaller(n.id)])
  if (String(config?.moneda || "MXN").toUpperCase() !== "MXN") throw new ErrorSuscripcion("Mercado Pago cobra sólo en pesos mexicanos.")
  const com = comisionHetna(total, negocio?.plan, negocio?.trial_hasta)
  const nombreTaller = config?.nombre_comercial || negocio?.nombre || "Taller"

  const pref = await mpCon(mp.token, "/checkout/preferences", {
    method: "POST",
    body: JSON.stringify({
      items: [{ id: venta.id, title: `Compra ${venta.folio} · ${nombreTaller}`.slice(0, 250), quantity: 1, currency_id: "MXN", unit_price: total }],
      marketplace_fee: com.monto,
      external_reference: referenciaVenta(venta.id),
      notification_url: `${API}/mp-cotizacion`,
      statement_descriptor: nombreTaller.replace(/[^A-Za-z0-9 ]/g, "").slice(0, 22) || "HETNA",
      // la liga vence en 2 horas: un QR viejo no debe poder cobrarse después
      expires: true,
      expiration_date_to: new Date(Date.now() + 2 * 3600_000).toISOString(),
      metadata: { venta_id: venta.id, negocio_id: n.id, folio: venta.folio, comision_hetna: com.monto, comision_pct: com.pct },
    }),
  })
  const url = pref.init_point || pref.sandbox_init_point
  if (!url) throw new Error("Mercado Pago no devolvió la liga de pago")
  await supa(`/rest/v1/ventas_mostrador?id=eq.${venta.id}&negocio_id=eq.${n.id}`, {
    method: "PATCH",
    headers: { Prefer: "return=minimal" },
    body: JSON.stringify({ mp_preference_id: String(pref.id || "") }),
  }).catch(() => {})
  return { url, total, comision_hetna: com.monto, comision_pct: com.pct }
}

/** Aviso de Mercado Pago de una venta de mostrador (lo llama registrarPago). */
export async function registrarPagoVenta(paymentId: string, ventaId: string, logger?: any) {
  const venta = (await supa<any[]>(`/rest/v1/ventas_mostrador?id=eq.${ventaId}&select=id,folio,negocio_id,total,estado,metodo&limit=1`))[0]
  if (!venta || venta.metodo !== "mercadopago") return null
  // Confirmación con el token del taller (dueño del cobro): no se confía en el aviso
  const mp = await tokenDelTaller(venta.negocio_id)
  const p = await mpCon(mp.token, `/v1/payments/${encodeURIComponent(paymentId)}`)
  if (String(p.collector_id || "") !== String(mp.mpUserId)) {
    logger?.warn?.(`[venta-mp] pago ${paymentId}: el collector no es el taller de la venta ${venta.folio}`)
    return null
  }
  if (leerReferenciaVenta(p.external_reference) !== venta.id) return null
  if (!pagoCubreVenta(p, venta)) {
    logger?.info?.(`[venta-mp] pago ${paymentId} de ${venta.folio}: ${p.status} (no se marca pagada)`)
    return { venta: venta.folio, estado: p.status }
  }
  if (venta.estado === "pagada") return { venta: venta.folio, estado: "approved", repetido: true }
  const comision = Number(p.marketplace_fee ?? p.fee_details?.find?.((f) => f.type === "application_fee")?.amount ?? 0)
  // Sólo pasa de "por_cobrar" a "pagada" (si el cajero la canceló antes, no se revive)
  const filas = await supa<any[]>(`/rest/v1/ventas_mostrador?id=eq.${venta.id}&estado=eq.por_cobrar`, {
    method: "PATCH",
    headers: { Prefer: "return=representation" },
    body: JSON.stringify({ estado: "pagada", mp_payment_id: String(p.id), pagada_en: new Date().toISOString(), comision_hetna: comision, referencia: `MP ${p.id}`.slice(0, 60) }),
  })
  if (!filas?.length) {
    logger?.warn?.(`[venta-mp] pago ${paymentId} aprobado pero la venta ${venta.folio} ya no estaba por cobrar (${venta.estado}): revisar devolución`)
    return { venta: venta.folio, estado: "approved", sin_cambio: true }
  }
  logger?.info?.(`[venta-mp] ${venta.folio} pagada con Mercado Pago $${p.transaction_amount} (comisión HETNA $${comision})`)
  return { venta: venta.folio, estado: "approved", monto: Number(p.transaction_amount || 0) }
}
