"use client"

import { loadStripe } from "@stripe/stripe-js"
import React from "react"
import { HttpTypes } from "@medusajs/types"
import { isStripe } from "@/lib/constants"
import { ajustarReloj } from "@/lib/hetna/sesion-pago"
import StripeWrapper from "./StripeWrapper"

type PaymentWrapperProps = {
  cart: HttpTypes.StoreCart
  /** Hora del servidor al dibujar la página (ver ajustarReloj) */
  horaServidor: number
  children: React.ReactNode
}

const stripeKey = process.env.NEXT_PUBLIC_STRIPE_KEY
const stripePromise = stripeKey ? loadStripe(stripeKey) : null

const PaymentWrapper: React.FC<PaymentWrapperProps> = ({ cart, horaServidor, children }) => {
  // Antes que los hijos, que preguntan si la liga de pago venció. En el servidor no hace falta.
  if (typeof window !== "undefined") ajustarReloj(horaServidor)

  const paymentSession = cart.payment_collection?.payment_sessions?.find(
    (s) => s.status === "pending"
  )

  if (
    isStripe(paymentSession?.provider_id) &&
    paymentSession &&
    stripePromise
  ) {
    return (
      <StripeWrapper
        paymentSession={paymentSession}
        stripeKey={stripeKey}
        stripePromise={stripePromise}
      >
        {children}
      </StripeWrapper>
    )
  }

  return <div>{children}</div>
}

export default PaymentWrapper
