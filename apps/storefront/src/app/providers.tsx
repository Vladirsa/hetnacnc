"use client"

import { GuardiaVersion } from "@/components/hetna/GuardiaVersion"
import { CartProvider } from "@/components/providers"
import { Cart } from "@/types/cart"
import type React from "react"

import { PropsWithChildren } from "react"

interface ProvidersProps extends PropsWithChildren {
  cart: Cart | null
}

export function Providers({ children, cart }: ProvidersProps) {
  return (
    <CartProvider cart={cart}>
      <GuardiaVersion />
      {children}
    </CartProvider>
  )
}
