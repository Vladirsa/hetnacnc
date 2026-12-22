// Proveedor de pago "Tarjeta" (Stripe Checkout) para la tienda de HETNA CNC.
// Pedido del 29 nov 2026: cobrar con tarjeta a clientes de Estados Unidos, donde
// casi todos pagan con tarjeta, Apple Pay o Google Pay; también sirve en México.
//
// Flujo (igual que Mercado Pago y PayPal):
// 1. initiatePayment crea una sesión de Stripe Checkout (la página de pago segura
//    de Stripe) por el total del carrito y guarda su liga (checkout_url).
// 2. El storefront manda al cliente a esa liga: paga con tarjeta, Apple Pay o
//    Google Pay. Stripe pide la confirmación del banco (3D Secure) cuando hace falta.
// 3. Stripe lo regresa a /checkout/tarjeta?sid=<sesión> y el storefront completa el carrito.
// 4. authorizePayment consulta la sesión en Stripe y la da por autorizada sólo si
//    está pagada, es de este carrito y cubre el monto.
//
// Sólo tarjeta (y sus monederos Apple Pay / Google Pay): nada de pagos que se
// confirman días después (OXXO), porque el pedido se crea al regresar a la tienda.
// Usa la misma cuenta y llave de Stripe que el Cotizador (lib/stripe-api.ts, STRIPE_SECRET_KEY).
// El dinero cae en la cuenta de Stripe de HETNA; capturePayment no llama a Stripe.
import crypto from "crypto"

import { AbstractPaymentProvider, MedusaError, PaymentActions, PaymentSessionStatus } from "@medusajs/framework/utils"
import type {
  AuthorizePaymentInput,
  AuthorizePaymentOutput,
  CancelPaymentInput,
  CancelPaymentOutput,
  CapturePaymentInput,
  CapturePaymentOutput,
  DeletePaymentInput,
  DeletePaymentOutput,
  GetPaymentStatusInput,
  GetPaymentStatusOutput,
  InitiatePaymentInput,
  InitiatePaymentOutput,
  Logger,
  ProviderWebhookPayload,
  RefundPaymentInput,
  RefundPaymentOutput,
  RetrievePaymentInput,
  RetrievePaymentOutput,
  UpdatePaymentInput,
  UpdatePaymentOutput,
  WebhookActionResult,
} from "@medusajs/framework/types"

import { stripe, stripeListo } from "../../lib/stripe-api"

type Opciones = {
  // Dirección pública de la tienda, p. ej. https://hetnacnc.com
  storefrontUrl: string
}

type DatosSesion = Record<string, unknown> & {
  referencia?: string
  stripe_session_id?: string
  checkout_url?: string
  payment_intent?: string
  stripe_status?: string
  monto?: number
  moneda?: string
  session_id?: string
  cart_id?: string
  email?: string
  return_url?: string
}

type SesionStripe = {
  id: string
  url?: string | null
  status?: string // open | complete | expired
  payment_status?: string // paid | unpaid | no_payment_required
  client_reference_id?: string | null
  amount_total?: number | null
  currency?: string | null
  payment_intent?: string | { id: string } | null
}

// Medusa puede mandar el monto como número, texto o BigNumber
const aNumero = (monto: unknown): number => {
  if (monto && typeof monto === "object" && "numeric" in (monto as Record<string, unknown>)) {
    return Number((monto as { numeric: unknown }).numeric)
  }
  return Number(monto)
}
const redondear = (n: number) => Math.round(n * 100) / 100
/** Stripe cobra en centavos (MXN y USD tienen 2 decimales). */
export const aCentavos = (monto: number) => Math.round(monto * 100)

class TarjetaProviderService extends AbstractPaymentProvider<Opciones> {
  static identifier = "tarjeta"

  protected opciones_: Opciones
  protected logger_: Logger

  static validateOptions(options: Record<string, unknown>): void {
    if (!options.storefrontUrl) {
      throw new MedusaError(MedusaError.Types.INVALID_DATA, "Tarjeta (Stripe): falta storefrontUrl (STOREFRONT_URL)")
    }
  }

  constructor(container: Record<string, unknown>, options: Opciones) {
    super(container, options)
    this.opciones_ = options
    this.logger_ = container.logger as Logger
  }

  // ---------- utilidades ----------

  private async api<T>(ruta: string, opciones: Parameters<typeof stripe>[1] = {}): Promise<T> {
    if (!stripeListo()) throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "El pago con tarjeta todavía no está activo.")
    try {
      return await stripe<T>(ruta, opciones)
    } catch (e) {
      this.logger_?.error(`Stripe (tienda) ${ruta}: ${(e as Error).message}`)
      throw new MedusaError(MedusaError.Types.UNEXPECTED_STATE, `Stripe: ${(e as Error).message}`)
    }
  }

  private urlRetorno(solicitada?: string): string {
    const base = this.opciones_.storefrontUrl.replace(/\/$/, "")
    // Sólo aceptamos regresos a nuestra propia tienda
    if (solicitada && solicitada.startsWith(`${base}/`)) return solicitada.split("?")[0]
    return `${base}/mx/checkout/tarjeta`
  }

  private obtenerSesion(id: string): Promise<SesionStripe> {
    return this.api<SesionStripe>(`/checkout/sessions/${encodeURIComponent(id)}`)
  }

  // Medusa borra la sesión anterior al cambiar de método o de total, pero la liga
  // de Stripe seguía viva hasta 24 h: alguien con esa pestaña abierta podía pagarla
  // y luego pagar también la nueva. Si ya se pagó o venció, Stripe lo rechaza y no
  // pasa nada (la revisión de cobros, lib/conciliar-tarjeta.ts, se encarga).
  private async vencer(datos?: DatosSesion): Promise<void> {
    if (!datos?.stripe_session_id || !stripeListo()) return
    try {
      await stripe(`/checkout/sessions/${encodeURIComponent(datos.stripe_session_id)}/expire`, { metodo: "POST" })
    } catch (e) {
      this.logger_?.info?.(`Stripe (tienda): no se venció ${datos.stripe_session_id}: ${(e as Error).message}`)
    }
  }

  private intentDe(s: SesionStripe): string | undefined {
    return typeof s.payment_intent === "string" ? s.payment_intent : s.payment_intent?.id
  }

  private estadoSesion(s: SesionStripe): PaymentSessionStatus {
    if (s.status === "complete" && s.payment_status === "paid") return PaymentSessionStatus.AUTHORIZED
    if (s.status === "expired") return PaymentSessionStatus.CANCELED
    return PaymentSessionStatus.PENDING
  }

  private async crearSesion(monto: number, moneda: string, datos: DatosSesion, sessionId?: string): Promise<DatosSesion> {
    const referencia = `hetna_${datos.cart_id || sessionId || crypto.randomUUID()}_${Date.now()}`
    const retorno = this.urlRetorno(datos.return_url)
    const esIngles = /\/us\//.test(retorno)
    const s = await this.api<SesionStripe>("/checkout/sessions", {
      idempotencia: referencia,
      datos: {
        mode: "payment",
        // Con este dato comprobamos después que el pago es de este carrito
        client_reference_id: referencia,
        customer_email: datos.email || undefined,
        locale: esIngles ? "en" : "es-419",
        payment_method_types: ["card"],
        line_items: [
          {
            quantity: 1,
            price_data: {
              currency: moneda.toLowerCase(),
              unit_amount: aCentavos(monto),
              product_data: { name: esIngles ? "HETNA CNC order" : "Compra en HETNA CNC" },
            },
          },
        ],
        payment_intent_data: {
          description: `HETNA CNC ${datos.cart_id || ""}`.trim(),
          statement_descriptor_suffix: "HETNA CNC",
          metadata: { referencia, cart_id: datos.cart_id || "" },
        },
        metadata: { referencia, cart_id: datos.cart_id || "" },
        success_url: `${retorno}?sid={CHECKOUT_SESSION_ID}`,
        cancel_url: `${retorno}?cancelado=1`,
      },
    })
    if (!s.url) throw new MedusaError(MedusaError.Types.UNEXPECTED_STATE, "Stripe no devolvió la liga de pago")
    return {
      ...datos,
      session_id: sessionId,
      referencia,
      monto,
      moneda: moneda.toUpperCase(),
      stripe_session_id: s.id,
      stripe_status: s.status,
      checkout_url: s.url,
    }
  }

  // ---------- métodos del proveedor ----------

  async initiatePayment(input: InitiatePaymentInput): Promise<InitiatePaymentOutput> {
    // Sólo confiamos en lo que crea el servidor: del navegador nada más carrito, correo y regreso
    const recibidos = (input.data || {}) as DatosSesion
    const datos: DatosSesion = { cart_id: recibidos.cart_id, email: recibidos.email, return_url: recibidos.return_url }
    const contexto = (input.context || {}) as Record<string, unknown>
    const sessionId = (contexto.idempotency_key as string) || undefined
    const nuevos = await this.crearSesion(redondear(aNumero(input.amount)), input.currency_code || "mxn", datos, sessionId)
    return { id: nuevos.stripe_session_id as string, status: PaymentSessionStatus.PENDING, data: nuevos }
  }

  async updatePayment(input: UpdatePaymentInput): Promise<UpdatePaymentOutput> {
    // Si cambió el total del carrito, sesión nueva con el monto correcto
    const datos = (input.data || {}) as DatosSesion
    const monto = redondear(aNumero(input.amount))
    if (datos.stripe_session_id && datos.monto === monto) return { data: datos, status: PaymentSessionStatus.PENDING }
    const nuevos = await this.crearSesion(monto, input.currency_code || "mxn", datos, datos.session_id)
    return { data: nuevos, status: PaymentSessionStatus.PENDING }
  }

  async authorizePayment(input: AuthorizePaymentInput): Promise<AuthorizePaymentOutput> {
    const datos = (input.data || {}) as DatosSesion
    if (!datos.stripe_session_id) return { status: PaymentSessionStatus.PENDING, data: datos }
    const s = await this.obtenerSesion(datos.stripe_session_id)
    let status = this.estadoSesion(s)
    if (status === PaymentSessionStatus.AUTHORIZED) {
      const pagado = (s.amount_total ?? 0) / 100
      const mismaSesion = !datos.referencia || s.client_reference_id === datos.referencia
      const mismaMoneda = !datos.moneda || String(s.currency || "").toUpperCase() === datos.moneda
      const cubreMonto = typeof datos.monto !== "number" || pagado + 0.01 >= datos.monto
      // Defensa extra: el pago debe ser de este carrito y cubrir el monto
      if (!mismaSesion || !mismaMoneda || !cubreMonto) {
        this.logger_?.error(`Stripe (tienda): la sesión ${s.id} no coincide con el carrito (pagado ${pagado}, esperado ${datos.monto})`)
        status = PaymentSessionStatus.ERROR
      }
    }
    return { status, data: { ...datos, payment_intent: this.intentDe(s) || datos.payment_intent, stripe_status: s.status } }
  }

  async capturePayment(input: CapturePaymentInput): Promise<CapturePaymentOutput> {
    // Stripe Checkout cobra al momento; sólo lo registramos
    return { data: { ...(input.data || {}), capturado: true } }
  }

  async cancelPayment(input: CancelPaymentInput): Promise<CancelPaymentOutput> {
    await this.vencer(input.data as DatosSesion | undefined)
    return { data: input.data || {} }
  }

  async refundPayment(input: RefundPaymentInput): Promise<RefundPaymentOutput> {
    const datos = (input.data || {}) as DatosSesion
    let intent = datos.payment_intent
    if (!intent && datos.stripe_session_id) intent = this.intentDe(await this.obtenerSesion(datos.stripe_session_id))
    if (!intent) throw new MedusaError(MedusaError.Types.NOT_FOUND, "No se encontró el cobro en Stripe para reembolsar")
    const monto = redondear(aNumero(input.amount))
    await this.api("/refunds", {
      idempotencia: `reembolso_${intent}_${monto}_${Date.now()}`,
      datos: { payment_intent: intent, amount: aCentavos(monto), metadata: { referencia: datos.referencia || "" } },
    })
    return { data: { ...datos, payment_intent: intent } }
  }

  async retrievePayment(input: RetrievePaymentInput): Promise<RetrievePaymentOutput> {
    const datos = (input.data || {}) as DatosSesion
    if (!datos.stripe_session_id) return { data: datos }
    const s = await this.obtenerSesion(datos.stripe_session_id)
    return { data: { ...datos, stripe_status: s.status } }
  }

  async deletePayment(input: DeletePaymentInput): Promise<DeletePaymentOutput> {
    await this.vencer(input.data as DatosSesion | undefined)
    return { data: input.data || {} }
  }

  async getPaymentStatus(input: GetPaymentStatusInput): Promise<GetPaymentStatusOutput> {
    const datos = (input.data || {}) as DatosSesion
    if (!datos.stripe_session_id) return { status: PaymentSessionStatus.PENDING, data: datos }
    return { status: this.estadoSesion(await this.obtenerSesion(datos.stripe_session_id)), data: datos }
  }

  async getWebhookActionAndData(_payload: ProviderWebhookPayload["payload"]): Promise<WebhookActionResult> {
    // Igual que Mercado Pago y PayPal: el pedido se crea cuando el cliente regresa a la tienda
    return { action: PaymentActions.NOT_SUPPORTED }
  }
}

export default TarjetaProviderService
