"use client"

// Página de espera de un pago que se confirma después: ficha de OXXO,
// transferencia SPEI o tarjeta en revisión. El pedido se crea al confirmarse:
// aquí mismo si el cliente vuelve a esta página, o solo (revisión de cobros del
// API, cada 10 minutos).
import { useCallback, useEffect, useRef, useState } from "react"
import { useParams } from "next/navigation"

import { T, useIdioma } from "@/components/hetna/i18n/Idioma"
import { trackPagoPendiente } from "@/lib/analytics/events"
import { consultarPagoPendiente, type EstadoPago } from "@/lib/data/pago-pendiente"
import { EMPRESA } from "@/lib/hetna/empresa"

const PRINCIPAL =
  "inline-flex items-center justify-center bg-[#C2560A] hover:bg-[#A84A08] text-white font-semibold px-5 h-11 rounded-full disabled:opacity-60"
const SECUNDARIO =
  "inline-flex items-center justify-center border border-[#C9C5BA] text-[#142033] font-semibold px-5 h-11 rounded-full disabled:opacity-60"

const TEXTOS = {
  efectivo: {
    titulo: "Tu ficha de pago está lista",
    detalle: "Paga en OXXO con tu ficha. La confirmación puede tardar unas horas después de pagar.",
    liga: "Ver mi ficha de pago",
  },
  transferencia: {
    titulo: "Falta hacer tu transferencia",
    detalle: "Haz la transferencia SPEI desde la app de tu banco con los datos que te dio Mercado Pago. Casi siempre se confirma en minutos.",
    liga: "Ver los datos para transferir",
  },
  revision: {
    titulo: "Mercado Pago está revisando tu pago",
    detalle: "No vuelvas a pagar. Mercado Pago te avisa por correo cuando termine la revisión.",
    liga: "Ver mi pago",
  },
} as const

export function PagoPendiente({ referencia, alAprobarse }: { referencia: string | null; alAprobarse: (carrito: string) => void }) {
  const { locale } = useParams<{ locale: string }>()
  const idioma = useIdioma()
  const [pago, setPago] = useState<EstadoPago | null>(null)
  const [revisando, setRevisando] = useState(false)
  const ultima = useRef(0)
  const medido = useRef(false)

  const revisar = useCallback(async () => {
    ultima.current = Date.now()
    setRevisando(true)
    const consultar = () => consultarPagoPendiente(referencia).catch(() => ({ estado: "sin-respuesta" }) as const)
    let r: EstadoPago = await consultar()
    // Mercado Pago tarda unos segundos en encontrar una ficha recién creada
    for (let i = 0; i < 2 && r.estado === "ninguno"; i++) {
      await new Promise((ok) => setTimeout(ok, 3000))
      r = await consultar()
    }
    setRevisando(false)
    if (r.estado === "aprobado") return alAprobarse(r.carrito)
    if (r.estado === "pedido") return window.location.replace(`/${locale}/user/orders/${r.pedido}`)
    if (r.estado === "pendiente" && !medido.current) {
      medido.current = true
      trackPagoPendiente(r.tipo, r.monto ?? 0)
    }
    // Un tropiezo de red no borra los datos de la ficha que ya se ven
    setPago((antes) => (r.estado === "sin-respuesta" && antes?.estado === "pendiente" ? antes : r))
  }, [referencia, locale, alAprobarse])

  useEffect(() => {
    if (!ultima.current) revisar()
    // Al volver de la app del banco se revisa solo
    const alVolver = () => {
      if (document.visibilityState === "visible" && Date.now() - ultima.current > 15_000) revisar()
    }
    document.addEventListener("visibilitychange", alVolver)
    return () => document.removeEventListener("visibilitychange", alVolver)
  }, [revisar])

  if (!pago) return <p className="text-secondary"><T>Revisando tu pago…</T></p>

  const otraForma = (carrito: string, clase: string, texto: string) => (
    // <a> y no Link: esta ruta cambia el carrito del navegador y Link la abriría por adelantado
    <a href={`/${locale}/cart/recuperar?id=${carrito}`} className={clase}>
      <T>{texto}</T>
    </a>
  )
  const botonRevisar = (clase: string, texto: string) => (
    <button type="button" onClick={revisar} disabled={revisando} className={clase} data-testid="revisar-pago">
      <T>{revisando ? "Revisando tu pago…" : texto}</T>
    </button>
  )

  if (pago.estado === "ninguno") {
    return (
      <>
        <h1 className="heading-md text-primary"><T>No hay un pago pendiente</T></h1>
        <p className="text-secondary"><T>La ficha venció o se canceló, y no se te cobró nada. Tu carrito sigue guardado.</T></p>
        {pago.carrito && otraForma(pago.carrito, PRINCIPAL, "Volver a mi carrito")}
      </>
    )
  }

  if (pago.estado !== "pendiente") {
    return (
      <>
        <h1 className="heading-md text-primary"><T>Tu pago está en proceso</T></h1>
        <p className="text-secondary"><T>No pudimos consultar a Mercado Pago. No vuelvas a pagar: revisa otra vez en un momento.</T></p>
        {botonRevisar(PRINCIPAL, "Revisar otra vez")}
      </>
    )
  }

  const textos = TEXTOS[pago.tipo]
  const formato = idioma === "en" ? "en-US" : "es-MX"
  return (
    <div className="flex flex-col items-center gap-4" data-testid="pago-pendiente">
      <h1 className="heading-md text-primary"><T>{textos.titulo}</T></h1>
      {(pago.monto || pago.vence) && (
        <dl className="m-0 w-full max-w-sm rounded-[14px] border border-[#E7E4DC] bg-white p-4 text-left">
          {!!pago.monto && (
            <div className="flex justify-between gap-4">
              <dt className="text-secondary"><T>Total</T></dt>
              <dd className="m-0 font-semibold text-primary">
                {pago.monto.toLocaleString("es-MX", { style: "currency", currency: "MXN" })}
              </dd>
            </div>
          )}
          {pago.vence && pago.tipo !== "revision" && (
            <div className="mt-2 flex justify-between gap-4">
              <dt className="text-secondary"><T>Paga antes del</T></dt>
              <dd className="m-0 text-right font-semibold text-primary">
                {new Date(pago.vence).toLocaleString(formato, {
                  timeZone: "America/Mexico_City", weekday: "long", day: "numeric", month: "long", hour: "numeric", minute: "2-digit",
                })}
              </dd>
            </div>
          )}
        </dl>
      )}
      <p className="text-secondary"><T>{textos.detalle}</T></p>
      <p className="text-secondary"><T>Tu pedido se crea solo en cuanto se confirme el pago y te avisamos por correo. No tienes que dejar esta página abierta.</T></p>
      {pago.liga && (
        <a href={pago.liga} target="_blank" rel="noopener noreferrer" className={PRINCIPAL}>
          <T>{textos.liga}</T>
        </a>
      )}
      {botonRevisar(SECUNDARIO, pago.tipo === "revision" ? "Revisar otra vez" : "Ya pagué, revisar")}
      {pago.tipo !== "revision" && (
        <p className="m-0 text-sm text-secondary">
          <T>¿Prefieres pagar de otra forma? Hazlo sólo si no has pagado: la ficha se cancela.</T>{" "}
          {otraForma(pago.carrito, "underline", "Cambiar forma de pago")}
        </p>
      )}
      <a
        href={`https://wa.me/${EMPRESA.whatsapp}?text=${encodeURIComponent("Hola HETNA CNC, tengo una duda con el pago pendiente de mi compra.")}`}
        target="_blank"
        rel="noopener noreferrer"
        className="text-sm underline text-[#17803F]"
      >
        <T>Escribir por WhatsApp</T>
      </a>
    </div>
  )
}
