"use client"

import { T } from "@/components/hetna/i18n/Idioma"
import { useActionState, useEffect, useState } from "react"

import { ID_FORM_DIRECCION } from "./BotonFijoCheckout"

import { usePathname, useRouter, useSearchParams } from "next/navigation"

import { Button } from "@/components/atoms/Button/Button"
import ErrorMessage from "@/components/molecules/ErrorMessage/ErrorMessage"
import ShippingAddress from "@/components/organisms/ShippingAddress/ShippingAddress"
import { datosCompraDigital, setAddresses } from "@/lib/data/cart"
import compareAddresses from "@/lib/helpers/compare-addresses"
import { HttpTypes } from "@medusajs/types"
import { useToggleState } from "@medusajs/ui"

import { PasoCheckout } from "./PasoCheckout"

export const CartAddressSection = ({
  cart,
  customer,
  soloDigital = false,
}: {
  cart: HttpTypes.StoreCart | null
  customer: HttpTypes.StoreCustomer | null
  // Sólo archivos o servicios: correo y nombre, sin dirección (tarea 4)
  soloDigital?: boolean
}) => {
  if (soloDigital) return <DatosDigital cart={cart} customer={customer} />
  return <DireccionFisica cart={cart} customer={customer} />
}

// Compra digital en un paso: correo + nombre, y de aquí directo al pago. La
// "Entrega digital" de $0 se elige sola en el servidor (datosCompraDigital).
const DatosDigital = ({
  cart,
  customer,
}: {
  cart: HttpTypes.StoreCart | null
  customer: HttpTypes.StoreCustomer | null
}) => {
  const searchParams = useSearchParams()
  const router = useRouter()
  const pathname = usePathname()
  const listo = Boolean(cart?.email && (cart?.shipping_methods?.length ?? 0) > 0)
  const paso = searchParams.get("step")
  const manual = searchParams.get("manual") === "1"
  // Ronda 20 (Sofía): «Siguiente: forma de pago» no avanzaba; replace + refresh
  // se cancelaban y la URL seguía en step=address con el formulario abierto.
  // Al guardar se cierra en el cliente, igual que la dirección (ronda 19).
  const [cerrado, setCerrado] = useState(false)
  const abierto = !cerrado && (paso === "address" || (paso === "delivery" && !manual) || (!paso && !listo))
  const [mensaje, accion, guardando] = useActionState(datosCompraDigital, "")

  useEffect(() => {
    if (!paso) router.replace(`${pathname}?step=${listo ? "payment" : "address"}`)
  }, [paso, listo, pathname, router])

  useEffect(() => {
    // Si algún vendedor pide elegir envío a mano, se sigue con el paso de siempre
    if (mensaje === "success") {
      setCerrado(true)
      // replace ya trae el carrito nuevo; el refresh aparte lo cancelaba
      router.replace(`${pathname}?step=payment`, { scroll: false })
      // llevar la vista a la forma de pago (ronda 15, Sofía: el paso cambiaba pero la pantalla no)
      setTimeout(() => document.getElementById("pago")?.scrollIntoView({ behavior: "smooth", block: "start" }), 600)
    } else if (mensaje === "manual") {
      router.replace(`${pathname}?step=delivery&manual=1`)
      router.refresh()
    }
  }, [mensaje, pathname, router])

  const nombreActual = [cart?.shipping_address?.first_name, cart?.shipping_address?.last_name].filter(Boolean).join(" ")
    || [customer?.first_name, customer?.last_name].filter(Boolean).join(" ")

  return (
    <PasoCheckout
      numero={0}
      titulo="Tus datos"
      listo={(listo || manual || cerrado) && !abierto}
      onEditar={(listo || manual || cerrado) && !abierto ? () => { setCerrado(false); router.replace(`${pathname}?step=address`) } : undefined}
      testId="checkout-step-address"
    >
      {abierto ? (
        <form action={accion} data-testid="checkout-datos-digital">
          <p className="mb-4 rounded-[8px] bg-[#EEF7F0] px-3 py-2 text-[14px] text-[#17633A]">
            <T>Tu compra es digital:</T> <strong><T>no pedimos dirección ni hay envío</T></strong><T>. Descargas al confirmar el pago y
            también te mandamos los archivos por correo.</T>
          </p>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="flex flex-col gap-1 text-[14px] font-semibold text-[#1B1B18]">
              <T>Correo</T>
              <input
                name="email"
                type="email"
                required
                autoComplete="email"
                defaultValue={cart?.email || customer?.email || ""}
                className="h-11 rounded-[8px] border border-[#D9D5C9] px-3 font-normal"
                data-testid="digital-email-input"
              />
            </label>
            <label className="flex flex-col gap-1 text-[14px] font-semibold text-[#1B1B18]">
              <T>Nombre</T>
              <input
                name="nombre"
                required
                autoComplete="name"
                defaultValue={nombreActual}
                className="h-11 rounded-[8px] border border-[#D9D5C9] px-3 font-normal"
                data-testid="digital-nombre-input"
              />
            </label>
          </div>
          <Button className="mt-5 px-6 py-2.5" disabled={guardando} data-testid="submit-digital-button">
            {guardando ? "Guardando…" : "Siguiente: forma de pago"}
          </Button>
          <ErrorMessage
            error={mensaje && mensaje !== "success" && mensaje !== "manual" ? mensaje : null}
            data-testid="address-error-message"
          />
        </form>
      ) : (listo || manual || cerrado) && cart?.email ? (
        <div className="text-[14px] leading-relaxed text-[#4A4943]">
          <p className="font-semibold text-[#1B1B18]">{nombreActual}</p>
          <p className="break-all text-[#6B6A63]">{cart?.email}</p>
          <p className="mt-1 text-[#17633A]"><T>Entrega digital: descarga inmediata tras el pago y copia por correo.</T></p>
        </div>
      ) : (
        <p className="text-[14px] text-[#6B6A63]"><T>Cargando…</T></p>
      )}
    </PasoCheckout>
  )
}

const DireccionFisica = ({
  cart,
  customer,
}: {
  cart: HttpTypes.StoreCart | null
  customer: HttpTypes.StoreCustomer | null
}) => {
  const searchParams = useSearchParams()
  const router = useRouter()
  const pathname = usePathname()

  const direccion = cart?.shipping_address
  const hayDireccion = Boolean(
    direccion?.first_name &&
      direccion?.last_name &&
      direccion?.address_1 &&
      direccion?.city &&
      direccion?.postal_code &&
      direccion?.country_code
  )

  const paso = searchParams.get("step")
  // Ronda 19 (Marisol, Ana): tras guardar, router.replace + router.refresh
  // competían y la URL se quedaba en step=address: el formulario seguía abierto
  // con «Guardar y continuar» y había que tocar dos veces. Ahora, al guardar,
  // el formulario se cierra en el cliente sin esperar a la URL.
  const [cerrado, setCerrado] = useState(false)
  const abierto = !cerrado && (paso === "address" || !hayDireccion)

  const { state: sameAsBilling, toggle: toggleSameAsBilling } = useToggleState(
    cart?.shipping_address && cart?.billing_address
      ? compareAddresses(cart.shipping_address, cart.billing_address)
      : true
  )

  const [message, formAction] = useActionState(setAddresses, sameAsBilling)

  // Al entrar sin paso, la pasarela decide dónde pararse: si la dirección ya
  // está guardada no hay nada que capturar otra vez, así que arranca en el
  // envío, que es lo que de verdad falta. Antes se entraba siempre al
  // formulario de dirección y había que volver a guardar lo mismo.
  useEffect(() => {
    if (!paso) {
      router.replace(`${pathname}?step=${hayDireccion ? "delivery" : "address"}`)
    }
  }, [paso, hayDireccion, pathname, router])

  // Ronda 18 (Mariana): «Continuar al envío» no avanzaba. Se cambiaba de paso
  // antes de que la dirección quedara guardada y la página volvía a abrir el
  // formulario. Ahora se avanza cuando el guardado responde.
  useEffect(() => {
    if (typeof message !== "string" || !message.startsWith("success")) return
    setCerrado(true)
    // replace ya trae del servidor el carrito nuevo; el refresh aparte
    // cancelaba la navegación y dejaba la URL en step=address
    router.replace(`${pathname}?step=delivery`, { scroll: false })
    // Ronda 21 (Héctor): a veces el envío aún no estaba y el paso abría a media página; se reintenta.
    const alEnvio = () => document.getElementById("envio")?.scrollIntoView({ behavior: "smooth", block: "start" })
    setTimeout(alEnvio, 600)
    setTimeout(() => { const t = document.getElementById("envio")?.getBoundingClientRect().top; if (t !== undefined && Math.abs(t) > 120) alEnvio() }, 1500)
  }, [message, pathname, router])

  return (
    <PasoCheckout
      numero={0}
      titulo="📍 Dirección de envío"
      textoEditar="Cambiar"
      listo={hayDireccion && !abierto}
      onEditar={
        hayDireccion && !abierto
          ? () => { setCerrado(false); router.replace(`${pathname}?step=address`) }
          : undefined
      }
      testId="checkout-step-address"
    >
      {abierto ? (
        <form
          id={ID_FORM_DIRECCION}
          action={formAction}
        >
          <ShippingAddress
            customer={customer}
            checked={sameAsBilling}
            onChange={toggleSameAsBilling}
            cart={cart}
          />
          <Button
            className="mt-5 px-6 py-2.5"
            data-testid="submit-address-button"
          >
            {hayDireccion ? "Guardar y continuar" : "Continuar al envío"}
          </Button>
          <ErrorMessage
            error={typeof message === "string" && !message.startsWith("success") ? message : null}
            data-testid="address-error-message"
          />
        </form>
      ) : hayDireccion ? (
        <div className="text-[14px] leading-relaxed text-[#4A4943]" translate="no">
          <p className="font-semibold text-[#1B1B18]">
            {direccion!.first_name} {direccion!.last_name}
            {direccion!.phone ? ` · ${direccion!.phone}` : ""}
          </p>
          <p>
            {direccion!.address_1}
            {direccion!.address_2 ? `, ${direccion!.address_2}` : ""}, {direccion!.postal_code}{" "}
            {direccion!.city}, {direccion!.province || ""}{" "}
            {direccion!.country_code?.toUpperCase()}
          </p>
          {cart?.email && <p className="break-all text-[#6B6A63]">{cart.email}</p>}
        </div>
      ) : (
        <p className="text-[14px] text-[#6B6A63]"><T>Cargando tu dirección…</T></p>
      )}
    </PasoCheckout>
  )
}
