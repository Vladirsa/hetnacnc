"use client"

// Stripe regresa aquí después de que el cliente paga con tarjeta, Apple Pay o
// Google Pay (?sid=<sesión de Checkout>) o si lo cancela (?cancelado=1).
// Si pagó, completamos el carrito: placeOrder revisa con Stripe que la sesión esté
// pagada y sea de este carrito (modules/tarjeta), crea los pedidos por vendedor y
// redirige al detalle del pedido. Escribir esta dirección a mano no crea nada:
// el servidor siempre lo confirma con Stripe.
import { T } from "@/components/hetna/i18n/Idioma"
import { useEffect, useRef, useState } from "react"
import { useSearchParams } from "next/navigation"

import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"
import { placeOrder } from "@/lib/data/cart"

type Estado = "procesando" | "error" | "no-pagado"

const esRedireccion = (e: unknown) => {
  const err = e as { message?: string; digest?: string } | undefined
  return err?.message === "NEXT_REDIRECT" || String(err?.digest || "").startsWith("NEXT_REDIRECT")
}

export function RetornoTarjeta() {
  const params = useSearchParams()
  const cancelado = params.get("cancelado") === "1"
  const aprobado = !cancelado && /^cs_[A-Za-z0-9_]+$/.test(params.get("sid") || "")

  const [estado, setEstado] = useState<Estado>(aprobado ? "procesando" : "no-pagado")
  const [detalle, setDetalle] = useState("")
  const iniciado = useRef(false)

  useEffect(() => {
    if (!aprobado || iniciado.current) return
    iniciado.current = true

    placeOrder()
      .then((res) => {
        if (res && !res.ok) {
          setEstado("error")
          setDetalle((res.error as { message?: string } | null)?.message || "")
        }
      })
      .catch((e) => {
        if (esRedireccion(e)) return
        setEstado("error")
        setDetalle((e as Error)?.message || "")
      })
  }, [aprobado])

  return (
    <main className="container max-w-xl mx-auto py-16 px-4 text-center flex flex-col items-center gap-4">
      {estado === "procesando" && (
        <>
          <h1 className="heading-md text-primary"><T>¡Pago aprobado!</T></h1>
          <p className="text-secondary"><T>Estamos creando tu pedido. No cierres esta página.</T></p>
        </>
      )}

      {estado === "no-pagado" && (
        <>
          <h1 className="heading-md text-primary"><T>El pago no se completó</T></h1>
          <p className="text-secondary">
            {cancelado
              ? "Cancelaste el pago con tarjeta. No se hizo ningún cargo y tu carrito sigue guardado."
              : "No recibimos la confirmación del pago. Tu carrito sigue guardado."}
          </p>
          <LocalizedClientLink
            href="/checkout?step=payment"
            className="inline-flex items-center justify-center bg-[#C2560A] hover:bg-[#A84A08] text-white font-semibold px-5 h-11 rounded-full"
          >
            <T>Volver al pago</T>
          </LocalizedClientLink>
        </>
      )}

      {estado === "error" && (
        <>
          <h1 className="heading-md text-primary"><T>Tu pago se recibió, pero no pudimos crear el pedido</T></h1>
          <p className="text-secondary">
            <T>No vuelvas a pagar. Revisa «Mis pedidos»; si no aparece, escríbenos por WhatsApp con tu correo y
            lo resolvemos.</T>
          </p>
          {detalle && <p className="text-xs text-secondary"><T>Detalle:</T> <T>{detalle}</T></p>}
          <LocalizedClientLink
            href="/user/orders"
            className="inline-flex items-center justify-center bg-[#C2560A] hover:bg-[#A84A08] text-white font-semibold px-5 h-11 rounded-full"
          >
            <T>Ver mis pedidos</T>
          </LocalizedClientLink>
        </>
      )}
    </main>
  )
}
