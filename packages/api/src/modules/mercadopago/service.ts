// Proveedor de pago Mercado Pago (Checkout Pro) para HETNA CNC.
//
// Flujo:
// 1. initiatePayment crea una "preferencia" en Mercado Pago y guarda la liga de pago
//    (checkout_url) en los datos de la sesión.
// 2. El storefront manda al cliente a esa liga. Paga con tarjeta, saldo, OXXO o SPEI.
// 3. Mercado Pago lo regresa a /checkout/mercadopago y el storefront completa el carrito.
//    OXXO y SPEI se confirman después: la tienda enseña una página de espera y el pedido
//    lo crea la revisión de cobros (lib/conciliar-mercadopago.ts) al llegar el dinero.
// 4. authorizePayment busca el pago y lo da por autorizado sólo si está aprobado, cubre el
//    total y su external_reference es la de esta sesión.
//
// Todo el dinero cae en la cuenta de HETNA. Checkout Pro cobra al momento, por eso
// capturePayment no hace llamadas: solo registra la captura en Medusa.
import crypto from "crypto"

import {
  AbstractPaymentProvider,
  MedusaError,
  PaymentActions,
  PaymentSessionStatus,
} from "@medusajs/framework/utils"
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

import { PENDIENTES } from "../../lib/pago-pendiente"

type Opciones = {
  accessToken: string
  // Dirección pública de la tienda, p. ej. https://hetnacnc.com
  storefrontUrl: string
  // Texto que aparece en el estado de cuenta del cliente (máx. 22 caracteres)
  statementDescriptor?: string
}

type DatosSesion = Record<string, unknown> & {
  referencia?: string
  preference_id?: string
  checkout_url?: string
  payment_id?: string | number | null
  monto?: number
  session_id?: string
  cart_id?: string
  email?: string
  return_url?: string
  // La escribe solo la conciliación (lib/conciliar-mercadopago.ts) cuando el cliente
  // pagó una preferencia anterior del mismo carrito.
  referencia_conciliada?: string | null
}

// Del cliente sólo aceptamos estos datos al abrir la sesión. Medusa guarda
// {...datos del cliente, ...datos del proveedor}, así que todo lo que el proveedor
// decide (payment_id, referencia, monto...) se regresa siempre de forma explícita.
const DATOS_DEL_CLIENTE = ["cart_id", "email", "return_url", "session_id"] as const

type PagoMP = {
  id: number
  status: string
  status_detail?: string
  transaction_amount?: number
  external_reference?: string
  metadata?: Record<string, unknown>
}

const API = "https://api.mercadopago.com"

// OXXO, SPEI y tarjetas en revisión: el dinero se confirma después de salir de
// Mercado Pago. MP_PAGO_DIFERIDO=off regresa a sólo tarjeta y saldo al momento.
const pagoDiferido = () => String(process.env.MP_PAGO_DIFERIDO || "").trim().toLowerCase() !== "off"

// Medusa puede mandar el monto como número, texto o BigNumber
const aNumero = (monto: unknown): number => {
  if (monto && typeof monto === "object" && "numeric" in (monto as Record<string, unknown>)) {
    return Number((monto as { numeric: unknown }).numeric)
  }
  return Number(monto)
}
const redondear = (n: number) => Math.round(n * 100) / 100

class MercadoPagoProviderService extends AbstractPaymentProvider<Opciones> {
  static identifier = "mercadopago"

  protected opciones_: Opciones
  protected logger_: Logger

  static validateOptions(options: Record<string, unknown>): void {
    if (!options.accessToken) {
      throw new MedusaError(MedusaError.Types.INVALID_DATA, "Mercado Pago: falta accessToken (MERCADOPAGO_ACCESS_TOKEN)")
    }
    if (!options.storefrontUrl) {
      throw new MedusaError(MedusaError.Types.INVALID_DATA, "Mercado Pago: falta storefrontUrl (STOREFRONT_URL)")
    }
  }

  constructor(container: Record<string, unknown>, options: Opciones) {
    super(container, options)
    this.opciones_ = options
    this.logger_ = container.logger as Logger
  }

  // ---------- utilidades ----------

  private async mp<T>(ruta: string, init: RequestInit = {}): Promise<T> {
    const res = await fetch(`${API}${ruta}`, {
      ...init,
      headers: {
        Authorization: `Bearer ${this.opciones_.accessToken}`,
        "Content-Type": "application/json",
        ...((init.headers as Record<string, string>) || {}),
      },
    })
    const texto = await res.text()
    let json: unknown = {}
    try {
      json = texto ? JSON.parse(texto) : {}
    } catch {
      json = { message: texto.slice(0, 200) }
    }
    if (!res.ok) {
      const msg = (json as { message?: string })?.message || `HTTP ${res.status}`
      this.logger_?.error(`Mercado Pago ${ruta}: ${msg}`)
      throw new MedusaError(MedusaError.Types.UNEXPECTED_STATE, `Mercado Pago: ${msg}`)
    }
    return json as T
  }

  private estado(status?: string): PaymentSessionStatus {
    switch (status) {
      case "approved":
      case "authorized":
        return PaymentSessionStatus.AUTHORIZED
      case "rejected":
        return PaymentSessionStatus.ERROR
      case "cancelled":
      case "refunded":
      case "charged_back":
        return PaymentSessionStatus.CANCELED
      default:
        return PaymentSessionStatus.PENDING
    }
  }

  private urlRetorno(solicitada?: string): string {
    const base = this.opciones_.storefrontUrl.replace(/\/$/, "")
    // Solo aceptamos regresos a nuestra propia tienda
    if (solicitada && solicitada.startsWith(`${base}/`)) return solicitada
    return `${base}/mx/checkout/mercadopago`
  }

  private async buscarPago(datos: DatosSesion): Promise<PagoMP | null> {
    const directo = datos.payment_id ? await this.mp<PagoMP>(`/v1/payments/${datos.payment_id}`) : null
    // Una ficha sin pagar o un intento rechazado no es la última palabra: el cliente
    // pudo pagar después con otro método en la misma liga.
    if (directo && ![...PENDIENTES, "rejected", "cancelled"].includes(directo.status)) return directo
    if (!datos.referencia) return directo
    const pagos = await this.pagosDe(datos.referencia)
    return pagos.find((p) => p.status === "approved") || directo || pagos[0] || null
  }

  private async pagosDe(referencia: string, init: RequestInit = {}): Promise<PagoMP[]> {
    const r = await this.mp<{ results?: PagoMP[] }>(
      `/v1/payments/search?external_reference=${encodeURIComponent(referencia)}&sort=date_created&criteria=desc`,
      init
    )
    return r.results || []
  }

  // Cancela las fichas sin pagar de esta sesión. Se llama al cambiar el total o el
  // método y al aprobarse otro pago: si no, el cliente podría pagar la ficha vieja en
  // OXXO además de la compra nueva. No se espera (void): el checkout no debe tardar más
  // por esto, y si falla el cobro doble lo detecta la revisión de cobros.
  private async cancelarPendientes(datos: DatosSesion): Promise<void> {
    if (!datos.referencia) return
    try {
      const pagos = await this.pagosDe(datos.referencia, { signal: AbortSignal.timeout(4000) })
      await Promise.all(
        pagos
          .filter((p) => PENDIENTES.includes(p.status))
          .map((p) =>
            this.mp(`/v1/payments/${p.id}`, {
              method: "PUT",
              body: JSON.stringify({ status: "cancelled" }),
              signal: AbortSignal.timeout(4000),
            })
          )
      )
    } catch (e) {
      this.logger_?.warn(`Mercado Pago: no se pudo cancelar la ficha de ${datos.referencia}: ${(e as Error).message}`)
    }
  }

  private async crearPreferencia(
    monto: number,
    moneda: string,
    datos: DatosSesion,
    sessionId?: string
  ): Promise<DatosSesion> {
    const referencia = `hetna_${datos.cart_id || sessionId || crypto.randomUUID()}_${Date.now()}`
    const retorno = this.urlRetorno(datos.return_url)

    const preferencia = await this.mp<{ id: string; init_point: string; sandbox_init_point: string }>(
      "/checkout/preferences",
      {
        method: "POST",
        headers: { "X-Idempotency-Key": referencia },
        body: JSON.stringify({
          items: [
            {
              id: datos.cart_id || referencia,
              title: "Compra en HETNA CNC",
              quantity: 1,
              unit_price: monto,
              currency_id: moneda,
            },
          ],
          payer: datos.email ? { email: datos.email } : undefined,
          external_reference: referencia,
          metadata: { session_id: sessionId, cart_id: datos.cart_id },
          back_urls: { success: retorno, failure: retorno, pending: retorno },
          auto_return: "approved",
          // true = sólo aprobado o rechazado; OXXO y SPEI necesitan quedar pendientes
          binary_mode: !pagoDiferido(),
          statement_descriptor: (this.opciones_.statementDescriptor || "HETNA CNC").slice(0, 22),
          // OXXO es «ticket» y SPEI «bank_transfer». El depósito en cajero («atm») no se ofrece.
          payment_methods: {
            excluded_payment_types: pagoDiferido()
              ? [{ id: "atm" }]
              : [{ id: "ticket" }, { id: "atm" }, { id: "bank_transfer" }],
            // Pago a meses con tarjeta de crédito (decidido por Vlado el 30 nov 2026):
            // hasta 12, con el costo de financiamiento a cargo del comprador (no se
            // configura «sin intereses»: eso lo pagaría HETNA). MP_MESES lo cambia; 1 lo quita.
            installments: Math.max(1, Math.min(24, Number(process.env.MP_MESES || 12))),
          },
        }),
      }
    )

    const prueba = this.opciones_.accessToken.startsWith("TEST-")

    return {
      ...datos,
      session_id: sessionId,
      referencia,
      monto,
      preference_id: preferencia.id,
      checkout_url: prueba ? preferencia.sandbox_init_point : preferencia.init_point,
    }
  }

  // ---------- métodos del proveedor ----------

  async initiatePayment(input: InitiatePaymentInput): Promise<InitiatePaymentOutput> {
    const crudos = (input.data || {}) as DatosSesion
    const datos: DatosSesion = {}
    for (const k of DATOS_DEL_CLIENTE) {
      if (typeof crudos[k] === "string") datos[k] = crudos[k] as string
    }
    const contexto = (input.context || {}) as Record<string, unknown>
    const sessionId = (datos.session_id as string) || (contexto.idempotency_key as string) || undefined
    const monto = redondear(aNumero(input.amount))
    const moneda = (input.currency_code || "mxn").toUpperCase()

    const nuevos = await this.crearPreferencia(monto, moneda, datos, sessionId)

    return {
      id: nuevos.preference_id as string,
      status: PaymentSessionStatus.PENDING,
      // payment_id y referencia_conciliada en null: si el cliente los mandó, no se guardan
      data: { ...nuevos, payment_id: null, referencia_conciliada: null },
    }
  }

  async updatePayment(input: UpdatePaymentInput): Promise<UpdatePaymentOutput> {
    // Si cambió el total del carrito, generamos una preferencia nueva con el monto correcto
    const datos = (input.data || {}) as DatosSesion
    const monto = redondear(aNumero(input.amount))
    const moneda = (input.currency_code || "mxn").toUpperCase()

    if (datos.preference_id && datos.monto === monto) {
      return { data: datos, status: PaymentSessionStatus.PENDING }
    }

    const nuevos = await this.crearPreferencia(monto, moneda, datos, datos.session_id)
    void this.cancelarPendientes(datos)
    return { data: nuevos, status: PaymentSessionStatus.PENDING }
  }

  async authorizePayment(input: AuthorizePaymentInput): Promise<AuthorizePaymentOutput> {
    const datos = (input.data || {}) as DatosSesion
    const pago = await this.buscarPago(datos)

    if (!pago) {
      return { status: PaymentSessionStatus.PENDING, data: datos }
    }

    let status = this.estado(pago.status)

    // El pago tiene que ser de ESTA sesión: su external_reference es la que generó el
    // servidor al crear la preferencia (o la que fijó la conciliación para este carrito).
    // Sin esto, un payment_id aprobado de otra compra autorizaría cualquier carrito.
    const ref = String(pago.external_reference || "")
    const propia = !!ref && (ref === datos.referencia || ref === datos.referencia_conciliada)
    if (status === PaymentSessionStatus.AUTHORIZED && !propia) {
      this.logger_?.error(
        `Mercado Pago: el pago ${pago.id} (referencia ${ref || "vacía"}) no corresponde a esta sesión (${datos.referencia || "sin referencia"})`
      )
      status = PaymentSessionStatus.ERROR
    }

    // Defensa extra: el pago debe cubrir el monto del carrito
    if (
      status === PaymentSessionStatus.AUTHORIZED &&
      typeof datos.monto === "number" &&
      typeof pago.transaction_amount === "number" &&
      pago.transaction_amount + 0.01 < datos.monto
    ) {
      this.logger_?.error(
        `Mercado Pago: el pago ${pago.id} (${pago.transaction_amount}) no cubre el total (${datos.monto})`
      )
      status = PaymentSessionStatus.ERROR
    }

    // Pagó con tarjeta después de generar una ficha: la ficha ya no se debe poder pagar
    if (status === PaymentSessionStatus.AUTHORIZED) void this.cancelarPendientes(datos)

    return {
      status,
      data: { ...datos, payment_id: pago.id, mp_status: pago.status, mp_status_detail: pago.status_detail },
    }
  }

  async capturePayment(input: CapturePaymentInput): Promise<CapturePaymentOutput> {
    // Checkout Pro ya cobró al aprobarse; solo lo registramos
    return { data: { ...(input.data || {}), capturado: true } }
  }

  async cancelPayment(input: CancelPaymentInput): Promise<CancelPaymentOutput> {
    const datos = (input.data || {}) as DatosSesion
    await this.cancelarPendientes(datos)
    return { data: datos }
  }

  async refundPayment(input: RefundPaymentInput): Promise<RefundPaymentOutput> {
    const datos = (input.data || {}) as DatosSesion
    const pago = await this.buscarPago(datos)
    if (!pago) {
      throw new MedusaError(MedusaError.Types.NOT_FOUND, "No se encontró el pago en Mercado Pago para reembolsar")
    }
    const monto = redondear(aNumero(input.amount))
    await this.mp(`/v1/payments/${pago.id}/refunds`, {
      method: "POST",
      headers: { "X-Idempotency-Key": `reembolso_${pago.id}_${monto}_${Date.now()}` },
      body: JSON.stringify({ amount: monto }),
    })
    return { data: { ...datos, payment_id: pago.id } }
  }

  async retrievePayment(input: RetrievePaymentInput): Promise<RetrievePaymentOutput> {
    const datos = (input.data || {}) as DatosSesion
    const pago = await this.buscarPago(datos)
    return { data: pago ? { ...datos, payment_id: pago.id, mp_status: pago.status } : datos }
  }

  async deletePayment(input: DeletePaymentInput): Promise<DeletePaymentOutput> {
    void this.cancelarPendientes((input.data || {}) as DatosSesion)
    return { data: input.data || {} }
  }

  async getPaymentStatus(input: GetPaymentStatusInput): Promise<GetPaymentStatusOutput> {
    const datos = (input.data || {}) as DatosSesion
    const pago = await this.buscarPago(datos)
    return { status: pago ? this.estado(pago.status) : PaymentSessionStatus.PENDING, data: datos }
  }

  async getWebhookActionAndData(
    _payload: ProviderWebhookPayload["payload"]
  ): Promise<WebhookActionResult> {
    // Sin webhooks: el pedido se crea cuando el cliente regresa a la tienda o, si no
    // regresa o pagó después (OXXO, SPEI), en la revisión de cobros de cada 10 minutos.
    // No usamos el flujo automático de Medusa porque completaría el carrito sin la
    // división por vendedor de Mercur.
    return { action: PaymentActions.NOT_SUPPORTED }
  }
}

export default MercadoPagoProviderService
