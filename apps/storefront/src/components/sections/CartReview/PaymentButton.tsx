"use client"

import { T } from "@/components/hetna/i18n/Idioma"
import MensajeError from "@/components/molecules/ErrorMessage/ErrorMessage"
import { EMPRESA } from "@/lib/hetna/empresa"

// Si el pago falla, además del motivo, un botón a WhatsApp para resolverlo sin
// perder la compra (auditoría de mejoras, tarea 4). El carrito no se borra.
const ErrorMessage = ({ error, "data-testid": testId }: { error?: string | null; "data-testid"?: string }) =>
  error ? (
    <div>
      <MensajeError error={error} data-testid={testId} />
      <p className="mt-1 text-[13px] text-[#4A4943]">
        <T>Tu carrito sigue guardado.</T><T>{" "}</T>
        <a
          href={`https://wa.me/${EMPRESA.whatsapp}?text=${encodeURIComponent("Hola HETNA CNC, no pude completar el pago de mi compra. ¿Me ayudan?")}`}
          target="_blank"
          rel="noopener noreferrer"
          className="font-semibold text-[#17803F] underline"
        >
          <T>Escríbenos por WhatsApp</T>
        </a><T>{" "}</T>
        <T>y lo resolvemos contigo.</T>
      </p>
    </div>
  ) : null
import { isManual, isMercadoPago, isPaypal, isStripe, isTarjeta } from "../../../lib/constants"
import { placeOrder } from "@/lib/data/cart"
import { HttpTypes } from "@medusajs/types"
import { useElements, useStripe } from "@stripe/react-stripe-js"
import React, { useEffect, useState } from "react"
import { Button } from "@/components/atoms/Button/Button"
import { orderErrorFormatter } from "@/lib/helpers/order-error-formatter"
import { toast } from "@/lib/helpers/toast"
import { trackIrAPagar } from "@/lib/analytics/events"
import { ligaVencida } from "@/lib/hetna/sesion-pago"

// Junto al botón dice «Al pagar confirmas que leíste y aceptas…»: al tocarlo queda
// la evidencia. No detiene el pago si falla (keepalive: sigue aunque cambie de página).
const aceptarTerminos = () => void fetch("/api/contrato/aceptar", { method: "POST", keepalive: true }).catch(() => undefined)

type PaymentButtonProps = {
  cart: HttpTypes.StoreCart
  "data-testid": string
}

const PaymentButton: React.FC<PaymentButtonProps> = ({
  cart,
  "data-testid": dataTestId,
}) => {
  const notReady =
    !cart ||
    !cart.shipping_address ||
    !cart.billing_address ||
    !cart.email ||
    (cart.shipping_methods?.length ?? 0) < 1

  // La que está viva: la misma que miran la forma de pago y el resumen
  const sesiones = cart.payment_collection?.payment_sessions
  const paymentSession = sesiones?.find((s) => s.status === "pending") ?? sesiones?.[0]

  switch (true) {
    case isMercadoPago(paymentSession?.provider_id):
      return (
        <BotonPagoExterno
          esDelProveedor={isMercadoPago}
          etiqueta="Pagar con Mercado Pago"
          proveedor="mercadopago"
          notReady={notReady}
          cart={cart}
          data-testid={dataTestId}
        />
      )
    case isPaypal(paymentSession?.provider_id):
      return (
        <BotonPagoExterno
          esDelProveedor={isPaypal}
          etiqueta="Pagar con PayPal"
          proveedor="paypal"
          notReady={notReady}
          cart={cart}
          data-testid={dataTestId}
        />
      )
    case isTarjeta(paymentSession?.provider_id):
      return (
        <BotonPagoExterno
          esDelProveedor={isTarjeta}
          etiqueta="Pagar con tarjeta"
          proveedor="tarjeta"
          notReady={notReady}
          cart={cart}
          data-testid={dataTestId}
        />
      )
    case isStripe(paymentSession?.provider_id):
      return (
        <StripePaymentButton
          notReady={notReady}
          cart={cart}
          data-testid={dataTestId}
        />
      )
    case isManual(paymentSession?.provider_id):
      return (
        <ManualTestPaymentButton notReady={notReady} data-testid={dataTestId} />
      )
    default:
      return (
        <Button disabled className="w-full rounded-full py-3.5 text-[16px] font-bold shadow-sm">
          <T>Selecciona un método de pago</T>
        </Button>
      )
  }
}

// Manda al cliente a la página segura del proveedor. Al terminar, lo regresa a
// /checkout/mercadopago, /checkout/paypal o /checkout/tarjeta, donde se crea el pedido.
const BotonPagoExterno = ({
  cart,
  notReady,
  esDelProveedor,
  etiqueta,
  proveedor,
  "data-testid": dataTestId,
}: {
  cart: HttpTypes.StoreCart
  notReady: boolean
  esDelProveedor: (providerId?: string) => boolean | undefined
  etiqueta: string
  proveedor: string
  "data-testid"?: string
}) => {
  const [submitting, setSubmitting] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  const session = cart.payment_collection?.payment_sessions?.find(
    (s) => esDelProveedor(s.provider_id) && s.status === "pending"
  )
  const checkoutUrl = (session?.data as Record<string, unknown> | undefined)
    ?.checkout_url as string | undefined

  // Llegó una liga nueva: el aviso anterior ya no aplica
  useEffect(() => setErrorMessage(null), [checkoutUrl])

  // Si el cliente regresa con «atrás» desde la página de pago, el celular
  // muestra esta página tal como quedó y el botón seguía cargando para siempre.
  useEffect(() => {
    const alVolver = (e: PageTransitionEvent) => {
      if (e.persisted) setSubmitting(false)
    }
    window.addEventListener("pageshow", alVolver)
    return () => window.removeEventListener("pageshow", alVolver)
  }, [])

  const handlePayment = () => {
    // La página pudo quedarse abierta hasta que la liga venció
    if (!checkoutUrl || ligaVencida(session)) {
      window.dispatchEvent(new CustomEvent("hetna:reintentar-pago"))
      setErrorMessage("Estamos preparando de nuevo tu pago. Espera unos segundos y vuelve a tocar el botón.")
      return
    }
    setSubmitting(true)
    aceptarTerminos()
    trackIrAPagar(proveedor, cart.total ?? 0, cart.currency_code)
    window.location.href = checkoutUrl
  }

  return (
    <>
      <Button
        disabled={notReady}
        onClick={handlePayment}
        loading={submitting}
        className="w-full rounded-full !bg-[#E5322D] py-3.5 text-[16px] font-bold !text-white shadow-sm hover:!bg-[#C9221D]"
        data-testid={dataTestId}
      >
        <T>{etiqueta}</T>
      </Button>
      <ErrorMessage
        error={errorMessage}
        data-testid={`${proveedor}-payment-error-message`}
      />
    </>
  )
}

const StripePaymentButton = ({
  cart,
  notReady,
  "data-testid": dataTestId,
}: {
  cart: HttpTypes.StoreCart
  notReady: boolean
  "data-testid"?: string
}) => {
  const [submitting, setSubmitting] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [disabled, setDisabled] = useState(true)

  const onPaymentCompleted = async () => {
    try {
      const res = await placeOrder()
      if (!res.ok) {
        setErrorMessage(res.error?.message)
      }
    } catch (error: any) {
      if (error?.message !== "NEXT_REDIRECT") {
        setErrorMessage(
          error?.message?.replace("Error setting up the request: ", "")
        )
      }
    } finally {
      setSubmitting(false)
    }
  }

  const stripe = useStripe()
  const elements = useElements()
  const card = elements?.getElement("card")

  const session = cart.payment_collection?.payment_sessions?.find(
    (s) => s.status === "pending"
  )

  useEffect(() => {
    //@ts-ignore
    setDisabled(!card?._complete)
  }, [card, stripe, elements, cart])

  const handlePayment = async () => {
    setSubmitting(true)

    if (!stripe || !elements || !card || !cart) {
      setSubmitting(false)
      return
    }
    aceptarTerminos()

    await stripe
      .confirmCardPayment(session?.data.client_secret as string, {
        payment_method: {
          card: card,
          billing_details: {
            name:
              cart.billing_address?.first_name +
              " " +
              cart.billing_address?.last_name,
            address: {
              city: cart.billing_address?.city ?? undefined,
              country: cart.billing_address?.country_code ?? undefined,
              line1: cart.billing_address?.address_1 ?? undefined,
              line2: cart.billing_address?.address_2 ?? undefined,
              postal_code: cart.billing_address?.postal_code ?? undefined,
              state: cart.billing_address?.province ?? undefined,
            },
            email: cart.email,
            phone: cart.billing_address?.phone ?? undefined,
          },
        },
      })
      .then(({ error, paymentIntent }) => {
        if (error) {
          const pi = error.payment_intent

          if (
            (pi && pi.status === "requires_capture") ||
            (pi && pi.status === "succeeded")
          ) {
            onPaymentCompleted()
          }

          setErrorMessage(error.message || null)
          return
        }

        if (
          (paymentIntent && paymentIntent.status === "requires_capture") ||
          paymentIntent.status === "succeeded"
        ) {
          return onPaymentCompleted()
        }

        return
      })
  }

  return (
    <>
      <Button
        disabled={disabled || notReady}
        onClick={handlePayment}
        loading={submitting}
        className="w-full rounded-full !bg-[#E5322D] py-3.5 text-[16px] font-bold !text-white shadow-sm hover:!bg-[#C9221D]"
      >
        <T>Realizar pedido</T>
      </Button>
      <ErrorMessage
        error={errorMessage}
        data-testid="stripe-payment-error-message"
      />
    </>
  )
}

const ManualTestPaymentButton = ({ notReady }: { notReady: boolean }) => {
  const [submitting, setSubmitting] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  const onPaymentCompleted = async () => {
    try {
      const res = await placeOrder()
      if (!res.ok) {
        setErrorMessage(res.error?.message)
      }
    } catch (error: any) {
      if (error?.message !== "NEXT_REDIRECT") {
        setErrorMessage(
          error?.message?.replace("Error setting up the request: ", "")
        )
      }
    } finally {
      setSubmitting(false)
    }
  }

  const handlePayment = () => {
    aceptarTerminos()
    onPaymentCompleted()
  }

  return (
    <>
      <Button
        disabled={notReady}
        onClick={handlePayment}
        className="w-full rounded-full !bg-[#E5322D] py-3.5 text-[16px] font-bold !text-white shadow-sm hover:!bg-[#C9221D]"
        loading={submitting}
      >
        <T>Realizar pedido</T>
      </Button>
      <ErrorMessage
        error={errorMessage}
        data-testid="manual-payment-error-message"
      />
    </>
  )
}

export default PaymentButton
