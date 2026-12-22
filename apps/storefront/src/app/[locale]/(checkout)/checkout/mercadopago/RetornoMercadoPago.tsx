"use client"

// Mercado Pago regresa aquí después del pago (?status=approved|pending|in_process|rejected|null).
// Si se aprobó, completamos el carrito: placeOrder valida el pago con Mercado Pago,
// crea los pedidos por vendedor y redirige al detalle del pedido. Con OXXO, SPEI o una
// tarjeta en revisión se enseña la página de espera (PagoPendiente).
import { T } from "@/components/hetna/i18n/Idioma"
import { useCallback, useEffect, useRef, useState } from "react"
import { useSearchParams } from "next/navigation"

import { EMPRESA } from "@/lib/hetna/empresa"
import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"
import { placeOrder } from "@/lib/data/cart"
import { regresoDeMercadoPago } from "@/lib/hetna/pago-diferido"

import { PagoPendiente } from "./PagoPendiente"

type Estado = "procesando" | "pendiente" | "error" | "no-pagado"

const esRedireccion = (e: unknown) => {
  const err = e as { message?: string; digest?: string } | undefined
  return err?.message === "NEXT_REDIRECT" || String(err?.digest || "").startsWith("NEXT_REDIRECT")
}

export function RetornoMercadoPago() {
  const params = useSearchParams()
  const estadoMP = params.get("status") || params.get("collection_status") || ""
  const regreso = regresoDeMercadoPago(estadoMP)

  const [estado, setEstado] = useState<Estado>(regreso === "aprobado" ? "procesando" : regreso)
  const [detalle, setDetalle] = useState("")
  const iniciado = useRef(false)

  // Sin carrito se usa el del navegador; la página de espera manda el de la ficha
  const crearPedido = useCallback((carrito?: string) => {
    if (iniciado.current) return
    iniciado.current = true
    setEstado("procesando")

    placeOrder(carrito)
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
  }, [])

  useEffect(() => {
    if (regreso === "aprobado") crearPedido()
  }, [regreso, crearPedido])

  return (
    <main className="container max-w-xl mx-auto py-16 px-4 text-center flex flex-col items-center gap-4">
      {estado === "procesando" && (
        <>
          <h1 className="heading-md text-primary"><T>¡Pago aprobado!</T></h1>
          <p className="text-secondary"><T>Estamos creando tu pedido. No cierres esta página.</T></p>
        </>
      )}

      {estado === "pendiente" && <PagoPendiente referencia={params.get("external_reference")} alAprobarse={crearPedido} />}

      {estado === "no-pagado" && (
        <>
          <h1 className="heading-md text-primary"><T>El pago no se completó</T></h1>
          <p className="text-secondary">
            <T>{estadoMP === "rejected"
              ? "Mercado Pago rechazó el pago. Puedes intentar con otra tarjeta o método."
              : "No recibimos la confirmación del pago. Tu carrito sigue guardado."}</T>
          </p>
          <LocalizedClientLink
            href="/checkout?step=payment"
            className="inline-flex items-center justify-center bg-[#C2560A] hover:bg-[#A84A08] text-white font-semibold px-5 h-11 rounded-full"
          >
            <T>Volver al pago</T>
          </LocalizedClientLink>
          <a
            href={`https://wa.me/${EMPRESA.whatsapp}?text=${encodeURIComponent("Hola HETNA CNC, tuve un problema con el pago de mi compra. ¿Me ayudan?")}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center border border-[#1F9D55] text-[#17803F] font-semibold px-5 h-11 rounded-full"
          >
            <T>Escribir por WhatsApp</T>
          </a>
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
          <a
            href={`https://wa.me/${EMPRESA.whatsapp}?text=${encodeURIComponent("Hola HETNA CNC, tuve un problema con el pago de mi compra. ¿Me ayudan?")}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center border border-[#1F9D55] text-[#17803F] font-semibold px-5 h-11 rounded-full"
          >
            <T>Escribir por WhatsApp</T>
          </a>
        </>
      )}
    </main>
  )
}
