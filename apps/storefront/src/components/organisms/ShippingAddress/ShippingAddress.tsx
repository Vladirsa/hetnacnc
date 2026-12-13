import { HttpTypes } from "@medusajs/types"
import { Container } from "@medusajs/ui"
import mapKeys from "lodash/mapKeys"
import React, { useEffect, useMemo, useState } from "react"
import { Input } from "@/components/atoms/Input/Input"
import AddressSelect from "@/components/cells/AddressSelect/AddressSelect"
import CountrySelect from "@/components/cells/CountrySelect/CountrySelect"
import { usePathname } from "next/navigation"
import { useFormularioGuardado } from "@/lib/hetna/useFormularioGuardado"
import { guardarContactoCarrito } from "@/lib/data/cart"

const ShippingAddress = ({
  customer,
  cart,
  checked,
  onChange,
}: {
  customer: HttpTypes.StoreCustomer | null
  cart: HttpTypes.StoreCart | null
  checked: boolean
  onChange: () => void
}) => {
  const pathname = usePathname()

  const locale = pathname.split("/")[1]
  const [formData, setFormData] = useState<Record<string, any>>({
    "shipping_address.first_name": cart?.shipping_address?.first_name || "",
    "shipping_address.last_name": cart?.shipping_address?.last_name || "",
    "shipping_address.address_1": cart?.shipping_address?.address_1 || "",
    "shipping_address.address_2": cart?.shipping_address?.address_2 || "",
    "shipping_address.company": cart?.shipping_address?.company || "",
    "shipping_address.postal_code": cart?.shipping_address?.postal_code || "",
    "shipping_address.city": cart?.shipping_address?.city || "",
    "shipping_address.country_code":
      cart?.shipping_address?.country_code || locale,
    "shipping_address.province": cart?.shipping_address?.province || "",
    "shipping_address.phone": cart?.shipping_address?.phone || "",
    email: cart?.email || "",
  })

  const addressesInRegion = useMemo(
    () =>
      customer?.addresses.filter(
        (a) => a.country_code && a.country_code === locale
      ),
    [customer?.addresses]
  )

  // Create a stable reference that only changes when address data actually changes
  const addressSnapshot = useMemo(
    () =>
      JSON.stringify({
        shipping_address: cart?.shipping_address,
        email: cart?.email || customer?.email,
      }),
    [
      cart?.shipping_address?.first_name,
      cart?.shipping_address?.last_name,
      cart?.shipping_address?.address_1,
      cart?.shipping_address?.address_2,
      cart?.shipping_address?.company,
      cart?.shipping_address?.postal_code,
      cart?.shipping_address?.city,
      cart?.shipping_address?.country_code,
      cart?.shipping_address?.province,
      cart?.shipping_address?.phone,
      cart?.email,
      customer?.email,
    ]
  )

  const setFormAddress = (
    address?: HttpTypes.StoreCartAddress,
    email?: string
  ) => {
    address &&
      // Ronda 18 (Beto): al salir del teléfono se guarda en el carrito y el
      // carrito vuelve con la dirección a medias; antes eso pisaba lo escrito
      // (el teléfono «se borraba solo»). Lo que ya se escribió gana; el carrito
      // sólo llena los campos vacíos.
      setFormData((prevState: Record<string, any>) => {
        const campo = (k: string, v?: string | null, def = "") => prevState[k] || v || def
        return {
          ...prevState,
          "shipping_address.first_name": campo("shipping_address.first_name", address?.first_name),
          "shipping_address.last_name": campo("shipping_address.last_name", address?.last_name),
          "shipping_address.address_1": campo("shipping_address.address_1", address?.address_1),
          "shipping_address.address_2": campo("shipping_address.address_2", address?.address_2),
          "shipping_address.company": campo("shipping_address.company", address?.company),
          "shipping_address.postal_code": campo("shipping_address.postal_code", address?.postal_code),
          "shipping_address.city": campo("shipping_address.city", address?.city),
          "shipping_address.country_code": campo("shipping_address.country_code", address?.country_code, locale),
          "shipping_address.province": campo("shipping_address.province", address?.province),
          "shipping_address.phone": campo("shipping_address.phone", address?.phone),
        }
      })

    email &&
      setFormData((prevState: Record<string, any>) => ({
        ...prevState,
        email: email,
      }))
  }

  useEffect(() => {
    if (cart?.shipping_address) {
      setFormAddress(cart.shipping_address, cart.email)
    }

    if (cart && !cart.email && customer?.email) {
      setFormAddress(undefined, customer.email)
    }
  }, [addressSnapshot])

  // El CP que ya escribió en la ficha o en las listas de talleres
  // (lib/ubicacion/useUbicacion, localStorage "hetna_ubicacion"): no se le pide
  // dos veces (prueba 2 con 20 celulares). Sólo si el formulario no trae uno.
  useEffect(() => {
    if (cart?.shipping_address?.postal_code) return
    try {
      const v = JSON.parse(window.localStorage.getItem("hetna_ubicacion") || "null")
      const guardado = String(v?.cp || "").replace(/\D/g, "")
      if (guardado.length !== 5 || (v?.hasta && v.hasta < Date.now())) return
      setFormData((prev) => (prev["shipping_address.postal_code"] ? prev : { ...prev, "shipping_address.postal_code": guardado }))
    } catch {
      // almacenamiento bloqueado: lo escribe a mano
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const handleChange = (
    e: React.ChangeEvent<
      HTMLInputElement | HTMLInputElement | HTMLSelectElement
    >
  ) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    })
  }

  // Código postal → estado, municipio y colonias (catálogo de Correos de México,
  // /store/envios/cp). Así el cliente sólo escribe su CP, calle y número.
  const cp = String(formData["shipping_address.postal_code"] || "").replace(/\D/g, "")
  const [colonias, setColonias] = useState<string[]>([])
  const [cpAviso, setCpAviso] = useState("")
  const [conEmpresa, setConEmpresa] = useState(Boolean(cart?.shipping_address?.company))
  const unSoloPais = (cart?.region?.countries?.length || 0) <= 1
  useEffect(() => {
    if (cp.length !== 5) { setColonias([]); setCpAviso(""); return }
    let vivo = true
    fetch(`/api/app/envios?cp=${cp}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((info) => {
        if (!vivo) return
        const regionConMx = (cart?.region?.countries || []).some((c) => c.iso_2 === "mx")
        const enUs = typeof window !== "undefined" && window.location.pathname.startsWith("/us")
        if (!info?.estado) {
          setColonias([])
          // Ronda 15: en /us un ZIP de EE. UU. no está en el catálogo de México.
          setCpAviso(enUs
            ? "US shipping is quoted manually: contact us by WhatsApp or email and we will send you the cost."
            : "No encontramos ese código postal: revisa o escribe tu ciudad y estado.")
          return
        }
        if (!regionConMx) {
          // Ronda 15: CP de México en una tienda sin México (p. ej. /us).
          setColonias([])
          setCpAviso("MX_TIENDA")
          return
        }
        setCpAviso("")
        const lista: string[] = (info.colonias || []).map((c: { nombre: string }) => c.nombre)
        setColonias(lista)
        setFormData((prev) => ({
          ...prev,
          "shipping_address.province": info.estado,
          "shipping_address.city": info.ciudad || info.municipio || prev["shipping_address.city"],
          "shipping_address.address_2": lista.length === 1 ? lista[0] : lista.includes(prev["shipping_address.address_2"]) ? prev["shipping_address.address_2"] : "",
          // Ronda 14 (Diego, /us): el país se quedaba en Estados Unidos aunque el
          // CP fuera de Monterrey ("Nuevo León US"). Un CP del catálogo de
          // Correos de México es de México: si la región tiene México, se pone.
          ...((cart?.region?.countries || []).some((c) => c.iso_2 === "mx")
            ? { "shipping_address.country_code": "mx" }
            : {}),
        }))
      })
      .catch(() => {})
    return () => { vivo = false }
  }, [cp])


  // Lo escrito sobrevive a una recarga (ronda 4: el checkout se borraba al
  // recargar, p. ej. cuando la página quedó vieja tras un despliegue). Sólo
  // datos de entrega en sessionStorage de esta pestaña; nunca datos de pago.
  useFormularioGuardado(cart?.id ? `checkout-direccion:${cart.id}` : null, formData, setFormData)

  return (
    <>
      {customer && (addressesInRegion?.length || 0) > 0 && (
        <Container className="mb-6 flex flex-col gap-y-4 p-0">
          <p className="text-small-regular">
            {`Hola ${customer.first_name}, ¿usamos una de tus direcciones guardadas?`}
          </p>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-x-4">
            <AddressSelect
              addresses={addressesInRegion || []}
              addressInput={
                mapKeys(formData, (_, key) =>
                  key.replace("shipping_address.", "")
                ) as HttpTypes.StoreCartAddress
              }
              onSelect={setFormAddress}
            />
          </div>
        </Container>
      )}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Input label="Correo electrónico" name="email" type="email" title="Escribe un correo válido." autoComplete="email" inputMode="email"
          value={formData.email} onChange={handleChange} onBlur={() => void guardarContactoCarrito({ email: formData.email })}
          required data-testid="shipping-email-input" />
        <Input label="Teléfono (WhatsApp)" name="shipping_address.phone" autoComplete="tel" inputMode="tel"
          value={formData["shipping_address.phone"]} onChange={handleChange}
          onBlur={() => void guardarContactoCarrito({ telefono: formData["shipping_address.phone"] })}
          required data-testid="shipping-phone-input" />
        {/* El correo y el teléfono se guardan al escribirlos (guardarContactoCarrito): se avisa aquí */}
        <p className="sm:col-span-2 -mt-2 text-xs text-[#6B675C]" data-testid="shipping-contact-notice">
          Si dejas tu compra pendiente, te avisaremos por correo o WhatsApp para que no la pierdas. Puedes darte de baja cuando quieras.{" "}
          <a href={`/${locale}/aviso-de-privacidad`} className="underline" target="_blank" rel="noopener noreferrer">Aviso de privacidad</a>
        </p>
        <Input label="Nombre" name="shipping_address.first_name" autoComplete="given-name"
          value={formData["shipping_address.first_name"]} onChange={handleChange} required data-testid="shipping-first-name-input" />
        <Input label="Apellidos" name="shipping_address.last_name" autoComplete="family-name"
          value={formData["shipping_address.last_name"]} onChange={handleChange} required data-testid="shipping-last-name-input" />
        <div>
          <Input label="Código postal" name="shipping_address.postal_code" autoComplete="postal-code" inputMode="numeric" maxLength={10}
            value={formData["shipping_address.postal_code"]} onChange={handleChange} required data-testid="shipping-postal-code-input" />
          <p className={`mt-1 text-[12px] ${cpAviso ? "text-[#9B3225]" : "text-[#6B6A63]"}`}>
            {cpAviso === "MX_TIENDA" ? (
              <>This is a Mexican postal code. To ship within Mexico, buy from the <a href="/mx/checkout" className="underline font-semibold">Mexico store</a> (prices in MXN).</>
            ) : (cpAviso || "Con tu código postal llenamos estado, ciudad y colonia.")}
          </p>
        </div>
        {colonias.length > 1 ? (
          <label className="flex flex-col gap-1 text-[14px]">
            <span className="label-md">Colonia</span>
            <select name="shipping_address.address_2" value={formData["shipping_address.address_2"]} onChange={handleChange} required
              className="h-12 rounded-sm border border-[#E7E4DC] bg-[#FFFFFF] px-3 text-[15px]" data-testid="shipping-colonia-select">
              <option value="">Elige tu colonia</option>
              {colonias.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </label>
        ) : (
          <Input label="Colonia" name="shipping_address.address_2" autoComplete="address-line2"
            value={formData["shipping_address.address_2"]} onChange={handleChange} data-testid="shipping-colonia-input" />
        )}
        <div className="sm:col-span-2">
          <Input label="Calle y número (exterior e interior)" name="shipping_address.address_1" autoComplete="address-line1"
            value={formData["shipping_address.address_1"]} onChange={handleChange} required data-testid="shipping-address-input" />
        </div>
        <Input label="Ciudad o municipio" name="shipping_address.city" autoComplete="address-level2"
          value={formData["shipping_address.city"]} onChange={handleChange} required data-testid="shipping-city-input" />
        <Input label="Estado" name="shipping_address.province" autoComplete="address-level1"
          value={formData["shipping_address.province"]} onChange={handleChange} required data-testid="shipping-province-input" />
        {unSoloPais ? (
          <input type="hidden" name="shipping_address.country_code" value={formData["shipping_address.country_code"] || cart?.region?.countries?.[0]?.iso_2 || "mx"} />
        ) : (
          <CountrySelect name="shipping_address.country_code" autoComplete="country" region={cart?.region}
            value={formData["shipping_address.country_code"]} onChange={handleChange} required data-testid="shipping-country-select" />
        )}
        {conEmpresa ? (
          <Input label="Empresa (opcional)" name="shipping_address.company" autoComplete="organization"
            value={formData["shipping_address.company"]} onChange={handleChange} data-testid="shipping-company-input" />
        ) : (
          <button type="button" className="min-h-[44px] self-center text-left text-[13px] font-medium text-[#C2560A] underline sm:col-span-2" onClick={() => setConEmpresa(true)}>
            + Enviar a una empresa
          </button>
        )}
      </div>
    </>
  )
}

export default ShippingAddress
