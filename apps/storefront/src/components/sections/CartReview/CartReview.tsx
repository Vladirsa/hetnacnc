"use client"

import { useEffect, useState } from "react"

import { T } from "@/components/hetna/i18n/Idioma"
import Image from "next/image"

import { ConfianzaCompra } from "@/components/hetna/ConfianzaCompra"
import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"
import { PromoCode } from "@/components/organisms/PromoCode/PromoCode"
import { filterValidCartItems } from "@/lib/helpers/filter-valid-cart-items"
import { convertToLocale } from "@/lib/helpers/money"

import { direccionCompleta, ligaVencida } from "@/lib/hetna/sesion-pago"
import PaymentButton from "./PaymentButton"
import { ahorroPaquete } from "@/lib/paquetes/ahorro"

// Columna derecha de la pasarela, de arriba abajo:
//   Resumen  miniaturas de lo que compras y el desglose (precio normal,
//            descuento de artículos, subtotal, envío, descuentos extra, IVA)
//   Cupón
//   (la página mete aquí Tus datos, Envío y Forma de pago)
//   Pagar    el total otra vez y el botón
//
// Los números salen de `cart` tal como lo manda el backend: lo que está en el
// carrito es lo que se cobra. El "precio normal" tachado sólo aparece si el
// producto trae de verdad un precio de comparación más alto; nunca se inventa
// un descuento.

const datosDe = (cart: any, soloDigital: boolean, talleres = 0) => {
  const moneda = cart?.currency_code || "mxn"
  const precio = (amount: number) => convertToLocale({ amount, currency_code: moneda })
  const items: any[] = filterValidCartItems(cart?.items || [])

  const paidByGiftcard = cart?.gift_cards && cart?.gift_cards?.length > 0 && cart?.total === 0
  // Cada taller del carrito necesita su método de envío
  // El carrito no siempre trae la oferta de cada renglón: la página manda también
  // cuántos talleres tienen opciones de envío y se usa el mayor
  const cartSellerCount = Math.max(talleres, new Set(items.map((item: any) => item.offer?.seller_id).filter(Boolean)).size)
  const allSellersHaveShipping = cart.shipping_methods.length > 0 && cart.shipping_methods.length >= cartSellerCount
  // El pago sólo está listo si hay una sesión pendiente por el total de hoy (si
  // cambia el envío o el cupón, la forma de pago la renueva sola)
  const sesion = cart.payment_collection?.payment_sessions?.find((s: any) => s.status === "pending")
  const montoSesion = Number(sesion?.amount ?? cart.payment_collection?.amount ?? NaN)
  const pagoAlDia = paidByGiftcard || (!!sesion && !ligaVencida(sesion) && Math.abs(montoSesion - Number(cart.total ?? 0)) < 0.01)
  // Medusa crea la dirección con sólo el país: antes nunca se avisaba que faltaba
  const hayDireccion = soloDigital ? !!cart.shipping_address : direccionCompleta(cart.shipping_address)
  const previousStepsCompleted = hayDireccion && allSellersHaveShipping && pagoAlDia

  const falta: { paso: string; texto: string }[] = []
  if (soloDigital && (!cart.email || !allSellersHaveShipping)) falta.push({ paso: "address", texto: "Escribe tu correo y tu nombre" })
  else if (!hayDireccion) falta.push({ paso: "address", texto: "Captura tu dirección de entrega" })
  if (!soloDigital && !allSellersHaveShipping)
    falta.push({ paso: "delivery", texto: cartSellerCount > 1 ? "Elige cómo te envía cada taller" : "Elige cómo te lo enviamos" })
  if (!pagoAlDia) falta.push({ paso: "payment", texto: sesion ? "Actualizando tu pago al total nuevo…" : "Elige tu forma de pago" })

  const subtotalArticulos = cart?.item_subtotal || 0
  // Precio normal: el de comparación si es más alto que lo que se cobra
  const precioNormal = items.reduce((s, i) => {
    const cobrado = i.subtotal ?? 0
    const comparar = (i.compare_at_unit_price || 0) * i.quantity
    return s + (comparar > cobrado ? comparar : cobrado)
  }, 0)
  // «Arma tu paquete»: el renglón ya viene rebajado; el precio sin paquete
  // entra al precio normal y el ahorro se enseña en su propia línea
  const paq = ahorroPaquete(items as never)
  const descuentoArticulos = Math.max(0, precioNormal - subtotalArticulos)

  return {
    precio,
    items,
    allSellersHaveShipping,
    previousStepsCompleted,
    falta,
    subtotalArticulos,
    precioNormal: precioNormal + paq.monto,
    descuentoArticulos,
    descuentoPaquete: paq.monto,
    pctPaquete: paq.pct,
    envio: cart?.shipping_subtotal || 0,
    descuentoExtra: cart?.discount_total || 0,
    impuestos: cart?.tax_total || 0,
    ivaIncluido: items.length > 0 && items.every((i) => i?.is_tax_inclusive === true),
    piezas: items.reduce((s, i) => s + (i.quantity || 0), 0),
  }
}

/** Resumen: miniaturas y desglose. */
export const ResumenCompra = ({ cart, soloDigital = false, sinMiniaturas = false }: { cart: any; soloDigital?: boolean; sinMiniaturas?: boolean }) => {
  const d = datosDe(cart, soloDigital)
  const visibles = sinMiniaturas ? [] : d.items.slice(0, 5)
  const resto = d.items.length - visibles.length

  return (
    <section className="rounded-[16px] border border-[#E7E4DC] bg-white p-4 sm:p-5" data-testid="cart-summary" aria-labelledby="titulo-resumen">
      <h2 id="titulo-resumen" className={sinMiniaturas ? "text-[18px] font-extrabold text-[#111]" : "text-[24px] font-extrabold text-[#111]"}>
        <T>Resumen</T>
      </h2>

      {/* Lo que ahorra en esta compra (paquete, rebajas y cupones), a la vista */}
      {d.descuentoPaquete + d.descuentoArticulos + d.descuentoExtra > 0.009 && (
        <p className="mt-3 flex items-center gap-2 rounded-[12px] border border-[#BFE3CD] bg-[#EAF7EF] px-3 py-2.5 text-[14px] font-semibold text-[#17603A]">
          <span aria-hidden="true">🎉</span>
          <span>
            <T>Ahorras</T> {d.precio(d.descuentoPaquete + d.descuentoArticulos + d.descuentoExtra)} <T>en esta compra</T>
            {d.descuentoPaquete > 0 && <span className="font-normal"> · <T>paquete</T> −{d.pctPaquete}%</span>}
          </span>
        </p>
      )}

      {/* Miniaturas de lo que compras */}
      {visibles.length > 0 && (
        <ul className="mt-3 flex gap-2 overflow-x-auto pb-1 no-scrollbar" aria-label="Productos">
          {visibles.map((i) => (
            <li key={i.id} className="relative h-[60px] w-[60px] shrink-0 overflow-hidden rounded-[8px] border border-[#EDEAE2] bg-[#FFFFFF]">
              {i.thumbnail ? (
                <Image src={decodeURIComponent(i.thumbnail)} alt={i.product_title || "Producto"} fill sizes="60px" className="object-cover" />
              ) : (
                <span className="flex h-full w-full items-center justify-center text-[10px] text-[#8A8780]"><T>Sin foto</T></span>
              )}
              {i.quantity > 1 && (
                <span className="absolute bottom-0.5 right-0.5 rounded bg-black/70 px-1 text-[10px] font-bold text-white">×{i.quantity}</span>
              )}
            </li>
          ))}
          {resto > 0 && (
            <li className="flex h-[60px] w-[60px] shrink-0 items-center justify-center rounded-[8px] border border-[#EDEAE2] bg-[#FFFFFF] text-[13px] font-bold text-[#44433D]">
              +{resto}
            </li>
          )}
        </ul>
      )}

      <dl className="mt-4 flex flex-col gap-2.5 text-[14.5px]">
        <Fila termino={`Total de artículos (${d.piezas})`}>
          {d.descuentoArticulos > 0 || d.descuentoPaquete > 0 ? (
            <span className="text-[#8A8780] line-through">{d.precio(d.precioNormal)}</span>
          ) : (
            <span className="font-medium text-[#111]">{d.precio(d.subtotalArticulos)}</span>
          )}
        </Fila>

        {d.descuentoArticulos > 0 && (
          <Fila termino="Descuento de artículos">
            <span className="font-semibold text-[#E5322D]">− {d.precio(d.descuentoArticulos)}</span>
          </Fila>
        )}

        {d.descuentoPaquete > 0 && (
          <Fila termino={`Descuento por paquete (−${d.pctPaquete} %)`}>
            <span className="font-semibold text-[#17803F]">− {d.precio(d.descuentoPaquete)}</span>
          </Fila>
        )}

        <Fila termino={<span className="font-bold text-[#111]"><T>Subtotal</T></span>}>
          <span className="font-bold text-[#111]">{d.precio(d.subtotalArticulos)}</span>
        </Fila>

        <Fila termino={<span className="font-bold text-[#111]"><T>Envío</T></span>}>
          {soloDigital && d.envio === 0 ? (
            <span className="text-[13px] text-[#4A4943]"><T>No aplica: es descarga</T></span>
          ) : d.allSellersHaveShipping ? (
            <span className="font-bold text-[#111]">{d.envio === 0 ? <span className="text-[#17803F]"><T>Gratis</T></span> : d.precio(d.envio)}</span>
          ) : (
            // El envío se cotiza en vivo con el código postal (packages/api/src/lib/envio-hetna.ts)
            // Ronda 16 (Diego, /us): con dirección fuera de México salía «Estándar
            // $199» aunque no hay envío automático ahí; se cotiza aparte.
            (cart?.shipping_address?.country_code || 'mx').toLowerCase() !== 'mx' ? (
              <span className="text-[13px] text-[#6B6A63]"><T>Se cotiza aparte</T></span>
            ) : (
              <span className="text-[13px] text-[#6B6A63]"><T>Se calcula con tu código postal</T></span>
            )
          )}
        </Fila>

        {d.descuentoExtra > 0 && (
          <Fila termino={<span className="font-bold text-[#111]"><T>Descuentos extra</T></span>}>
            <span className="font-bold text-[#E5322D]">− {d.precio(d.descuentoExtra)}</span>
          </Fila>
        )}

        <Fila termino="IVA">
          {d.ivaIncluido ? (
            <span className="text-[13px] text-[#4A4943]"><T>Incluido</T>{d.impuestos > 0 ? ` (${d.precio(d.impuestos)})` : ""}</span>
          ) : d.impuestos > 0 ? (
            <span className="font-medium text-[#111]">{d.precio(d.impuestos)}</span>
          ) : (
            <span className="text-[13px] text-[#4A4943]"><T>No se agrega nada</T></span>
          )}
        </Fila>
      </dl>

      {d.descuentoArticulos + d.descuentoExtra > 0 && (
        <p className="mt-3 rounded-[8px] bg-[#FDECEA] px-3 py-2 text-[13px] font-semibold text-[#C9221D]">
          <T>¡Te ahorras</T> {d.precio(d.descuentoArticulos + d.descuentoExtra)} <T>en esta compra!</T>
        </p>
      )}

      <div className="mt-4 flex items-baseline justify-between border-t border-[#EDEAE2] pt-3">
        {/* Sin envío elegido el total todavía no es el final: se dice (prueba 2 con 20 celulares) */}
        <span className="text-[18px] font-extrabold text-[#111]">{d.allSellersHaveShipping || soloDigital ? <T>Total</T> : <T>Subtotal (falta envío)</T>}</span>
        <span className="text-[26px] font-extrabold text-[#111]" data-testid="checkout-total">
          {d.precio(cart?.total || 0)}
        </span>
      </div>
    </section>
  )
}

/** Pagar: total y botón (o lo que falta para poder pagar). */
export const PagarCompra = ({ cart, conPaypal = false, soloDigital = false, talleres = 0 }: { cart: any; conPaypal?: boolean; soloDigital?: boolean; talleres?: number }) => {
  const d = datosDe(cart, soloDigital, talleres)
  // Ronda 18 (Sofía): con Mercado Pago ya marcado seguía «Elige tu forma de
  // pago» hasta que el servidor respondía. La forma de pago avisa al elegir.
  const [metodo, setMetodo] = useState("")
  useEffect(() => {
    const oir = (e: Event) => setMetodo(String((e as CustomEvent).detail || ""))
    window.addEventListener("hetna:metodo-elegido", oir)
    return () => window.removeEventListener("hetna:metodo-elegido", oir)
  }, [])
  // Ronda 21 (Diego): en /us sin opción de envío a EUA, «Preparando tu pago…»
  // no puede avanzar; primero se dice que falta el envío.
  const faltaEnvio = d.falta.some((f) => f.paso === "delivery")
  const envioEua = faltaEnvio && cart?.shipping_address?.country_code?.toLowerCase() === "us"
  const falta = d.falta.map((f) => (f.paso === "payment" && metodo && !faltaEnvio && f.texto === "Elige tu forma de pago" ? { ...f, texto: "Preparando tu pago…" } : f))
  // Ronda 19 (Sofía): «Preparando tu pago…» se quedaba sin avanzar. Si en 8 s
  // no hay pago listo, se dice y se ofrece reintentar.
  const esperandoPago = !!metodo && !d.previousStepsCompleted && d.falta.length === 1 && d.falta[0].paso === "payment"
  const [atorado, setAtorado] = useState(false)
  useEffect(() => {
    setAtorado(false)
    if (!esperandoPago) return
    const t = setTimeout(() => setAtorado(true), 8000)
    return () => clearTimeout(t)
  }, [esperandoPago, metodo])
  const reintentar = () => {
    setAtorado(false)
    window.dispatchEvent(new CustomEvent("hetna:reintentar-pago"))
  }
  return (
    <div className="flex flex-col gap-4">
      <section id="revisar-pedido" className="scroll-mt-4 rounded-[16px] border border-[#E7E4DC] bg-white p-4 sm:p-5" aria-label="Pagar">
        <div className="flex items-baseline justify-between">
          <span className="text-[16px] font-bold text-[#111]">{d.allSellersHaveShipping || soloDigital ? <T>Total a pagar</T> : <T>Subtotal (falta envío)</T>}</span>
          <span className="text-[24px] font-extrabold text-[#111]">{d.precio(cart?.total || 0)}</span>
        </div>
        <div className="mt-3">
          {d.previousStepsCompleted ? (
            <PaymentButton cart={cart} data-testid="submit-order-button" />
          ) : envioEua ? (
            <div className="rounded-[10px] border border-[#F2C9A8] bg-[#FFF6EC] px-3 py-2.5" role="status">
              <p className="text-[13px] font-semibold text-[#44433D]"><T>El envío a Estados Unidos se cotiza por pedido y todavía no se puede pagar aquí. Escríbenos y te mandamos el costo de envío.</T></p>
              <LocalizedClientLink href="/contacto" className="mt-2 inline-flex min-h-[44px] items-center rounded-[10px] bg-[#C2560A] px-4 text-[14px] font-bold text-white"><T>Pedir el costo de envío</T></LocalizedClientLink>
            </div>
          ) : atorado ? (
            <div className="rounded-[10px] border border-[#F2C9A8] bg-[#FFF6EC] px-3 py-2.5" role="alert">
              <p className="text-[13px] font-semibold text-[#44433D]"><T>No pudimos preparar tu pago. Revisa tu conexión e inténtalo de nuevo.</T></p>
              <button type="button" onClick={reintentar} className="mt-2 min-h-[44px] rounded-[10px] bg-[#C2560A] px-4 text-[14px] font-bold text-white"><T>Reintentar</T></button>
            </div>
          ) : (
            // Se nombra lo que falta, no "completa los pasos"
            <div className="rounded-[10px] border border-[#E7E4DC] bg-[#FFFFFF] px-3 py-2.5">
              <p className="text-[13px] font-semibold text-[#44433D]"><T>{falta.length === 1 ? "Para pagar, solo falta:" : "Para pagar, falta:"}</T></p>
              <ul className="mt-1 flex flex-col gap-1">
                {falta.map((f) => (
                  <li key={f.paso}>
                    {/* Ancla en la misma página: el enlace a ?step= recargaba y subía hasta la dirección (ronda 15, Beto, Héctor, Lupita) */}
                    <a href={f.paso === "payment" ? "#pago" : f.paso === "delivery" ? "#envio" : "#checkout-steps"} className="inline-block min-h-[32px] py-1 text-[13px] font-medium text-[#C2560A] underline">
                      <T>{f.texto}</T>
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <p className="mt-2 text-[12px] leading-relaxed text-[#6B6A63]">
            <T>Al pagar confirmas que leíste y aceptas los</T>{" "}
            <LocalizedClientLink href="/terminos-y-condiciones" className="underline">
              <T>términos y condiciones</T>
            </LocalizedClientLink>{" "}
            <T>y la</T>{" "}
            <LocalizedClientLink href="/devoluciones" className="underline">
              <T>política de devoluciones</T>
            </LocalizedClientLink>
            {/* Ronda 18 (Sofía): en compras sin envío (archivos o servicios) hablaba de paquetes dañados */}
            {soloDigital
              ? <T>. El vendedor recibe tu pago cuando confirmas que recibiste lo que compraste; si no es lo publicado, repórtalo en 48 horas.</T>
              : <T>. El vendedor recibe tu pago cuando confirmas que te llegó bien; si algo llega dañado, incompleto o distinto, repórtalo en 48 horas con fotos.</T>}
          </p>
        </div>
      </section>
      <ConfianzaCompra conPaypal={conPaypal} soloDigital={soloDigital} />
    </div>
  )
}

export const CuponCompra = ({ cart }: { cart: any }) => <PromoCode cart={cart} />

const Fila = ({ termino, children }: { termino: React.ReactNode; children: React.ReactNode }) => (
  <div className="flex items-baseline justify-between gap-3">
    <dt className="text-[#44433D]">{typeof termino === "string" ? <T>{termino}</T> : termino}</dt>
    <dd className="text-right">{children}</dd>
  </div>
)

// Todo junto (por si otra página lo usa así)
const Review = ({ cart, conPaypal = false, soloDigital = false }: { cart: any; conPaypal?: boolean; soloDigital?: boolean }) => (
  <div className="flex flex-col gap-4">
    <ResumenCompra cart={cart} soloDigital={soloDigital} />
    <CuponCompra cart={cart} />
    <PagarCompra cart={cart} conPaypal={conPaypal} soloDigital={soloDigital} />
  </div>
)

export default Review
