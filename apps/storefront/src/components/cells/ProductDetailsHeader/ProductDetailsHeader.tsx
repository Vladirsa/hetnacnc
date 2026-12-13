"use client"

import { T, useT } from "@/components/hetna/i18n/Idioma"
import { precioCreditosTexto, precioPaqueteCreditos, textoPrecioPorCreditoPaquete } from "@/lib/hetna/precio-credito"
import { LICENCIA_PERSONAL } from "@/lib/hetna/respuestas-confianza"
import { licenciaDe, nombreLicencia } from "@/lib/hetna/licencias"
import { origenDe } from "@/lib/hetna/origen"
import { ligaWhatsApp } from "@/lib/hetna/empresa"
import { useEffect, useRef, useState } from "react"

import { useRouter } from "next/navigation"

import { Button } from "@/components/atoms/Button/Button"
import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"
import BotonPreguntarTaller from "@/components/hetna/chat/BotonPreguntarTaller"
import AvisoExistencia from "@/components/hetna/AvisoExistencia"
import { BotonFavorito } from "@/components/hetna/Favoritos"
import { DescargarGratis } from "@/components/hetna/descargas/DescargarGratis"
import { ProductVariants } from "@/components/molecules/ProductVariants/ProductVariants"
import { CompareOffersModal } from "@/components/organisms/CompareOffersModal/CompareOffersModal"
import { VentanaPersonalizar } from "@/components/hetna/personalizar/VentanaPersonalizar"
import { anchoAdornoDeVariante } from "@/lib/impresion/adorno-calado-datos"
import { type Respuestas, campoDeLista, configDeOferta, faltaEn, faltaEnLista, paraCarrito, respuestasDeLista, resumenDeLista } from "@/lib/personalizacion"
import { agregarEnSerie, avisoDeSerie, avisoInventario } from "@/lib/agregar-en-serie"
import { useCartContext } from "@/components/providers"
import useGetAllSearchParams from "@/hooks/useGetAllSearchParams"
import { trackAddToCart } from "@/lib/analytics/events"
import {
  getBuyboxWinner,
  getOfferAmount,
  getOfferStock,
  getVariantOffers,
  StoreOffer,
} from "@/lib/helpers/buybox"
import { getProductPrice } from "@/lib/helpers/get-product-price"
import { convertToLocale } from "@/lib/helpers/money"
import { toast } from "@/lib/helpers/toast"
import { toast as sonnerToast } from "sonner"
import { HttpTypes } from "@medusajs/types"
import type { TipoFicha } from "@/lib/hetna/tipo-ficha"
import type { Fila, TipoProducto } from "@/lib/hetna/tipo-producto"
import type { Cart } from "@/types/cart"
import { SellerDTO } from "@mercurjs/types"
import { BarraCompraFija } from "@/components/hetna/fichas/BarraCompraFija"

// A partir de cuántas piezas deja de ser urgente decirlo. Arriba de esto el
// número no cambia la decisión de nadie; abajo, sí.
const EXISTENCIAS_BAJAS = 10

const optionsAsKeymap = (
  variantOptions: HttpTypes.StoreProductVariant["options"]
) => {
  return variantOptions?.reduce(
    (
      acc: Record<string, string>,
      varopt: HttpTypes.StoreProductOptionValue
    ) => {
      acc[varopt.option?.title.toLowerCase() || ""] = varopt.value

      return acc
    },
    {}
  )
}

export const ProductDetailsHeader = ({
  product,
  locale,
  offers = [],
  seller,
  tipo = "fisico",
  antesDeComprar,
  compraPropia,
  descarga = false,
  universal,
}: {
  product: HttpTypes.StoreProduct
  locale: string
  offers?: StoreOffer[]
  seller?: SellerDTO
  // Plantilla de ficha (lib/hetna/tipo-ficha): un archivo o un servicio no
  // tienen existencias, cantidad ni envío.
  tipo?: TipoFicha
  // Lo que hay que saber antes de pagar (p. ej. qué incluye un servicio)
  antesDeComprar?: React.ReactNode
  /** La compra la resuelve otro bloque (Impresión 3D bajo pedido: lista de talleres
   *  con su material y color). Reemplaza precio, presentaciones y botones. */
  compraPropia?: React.ReactNode
  // Ficha de diseño para descargar: precio con "MXN", "Sin envío: es
  // descarga", botón "Comprar y descargar ahora" y nada de existencias.
  descarga?: boolean
  // Ficha universal (lib/hetna/tipo-producto): tipo, SKU, 4 datos clave y la
  // nota del precio. Lo que venga vacío no se dibuja.
  universal?: {
    tipo: TipoProducto
    etiqueta: string
    icono: string
    sku?: string
    datosClave?: Fila[]
    notaPrecio?: string
  }
}) => {
  const fisico = tipo === "fisico"
  const { addToCart, onAddToCart, cart, isAddingItem } = useCartContext()
  const t = useT()
  const { allSearchParams } = useGetAllSearchParams()
  const [isCompareOpen, setIsCompareOpen] = useState(false)
  const [cantidad, setCantidad] = useState(1)
  const [comprando, setComprando] = useState(false)
  // Barra fija de compra en el celular: aparece cuando los botones de compra
  // salen de la pantalla (la persona bajó a leer la ficha), para que comprar
  // quede siempre a un toque.
  const botonesRef = useRef<HTMLDivElement>(null)
  const [botonesFuera, setBotonesFuera] = useState(false)
  useEffect(() => {
    const el = botonesRef.current
    if (!el || typeof IntersectionObserver === "undefined") return
    // En la ficha de descarga la barra está siempre que los botones no se ven
    // (también antes de llegar a ellos, mientras se ve la galería)
    const o = new IntersectionObserver(([e]) => setBotonesFuera(!e.isIntersecting && (descarga || e.boundingClientRect.top < 0)), { threshold: 0 })
    o.observe(el)
    return () => o.disconnect()
  }, [descarga])
  const router = useRouter()

  const { cheapestVariant, cheapestPrice } = getProductPrice({ product })

  // Archivo gratis: no hay precio ni carrito, se baja con cuenta dentro del
  // cupo semanal. Lo decide el producto, no la oferta.
  const esGratis = (product.metadata as Record<string, unknown> | null)?.archivo_gratis === true
  // Los paquetes de créditos 3D no se venden por carrito (no tienen oferta de
  // taller): se pagan directo en /user/creditos (lib/creditos/acciones.ts).
  // Sin esto la ficha decía "No disponible" a quien llegaba desde Google.
  const metaProducto = (product.metadata as Record<string, unknown> | null) ?? {}
  const esCreditos = metaProducto.producto_creditos_3d === true
  const creditosDelPaquete = Number(metaProducto.creditos_otorgados) || null

  const hasAnyPrice = cheapestPrice !== null && cheapestVariant !== null

  const selectedVariant = hasAnyPrice
    ? {
        ...optionsAsKeymap(cheapestVariant.options ?? null),
        ...allSearchParams,
      }
    : allSearchParams

  const variantId =
    product.variants?.find(({ options }: { options: any }) =>
      options?.every((option: any) =>
        selectedVariant[option.option?.title.toLowerCase() || ""]?.includes(
          option.value
        )
      )
    )?.id || ""

  const { variantPrice } = getProductPrice({ product, variantId })
  // Adorno con nombre de corte láser: la ventana de personalizar dibuja la pieza real del tamaño elegido
  const anchoAdorno = anchoAdornoDeVariante(metaProducto, (product.variants || []).find((x) => x.id === variantId) || product.variants?.[0])
  const adornoLaser = anchoAdorno ? { ancho: anchoAdorno } : undefined

  // Buybox: la oferta ganadora de la variante elegida manda el precio y es la
  // que se agrega al carrito. Los productos se venden por oferta, no por el
  // precio base de la variante.
  const variantOffers = getVariantOffers(offers, variantId)
  const winnerOffer = getBuyboxWinner(variantOffers)
  // Personalización que pide el taller de esta oferta (lib/personalizacion.ts)
  const configPer = configDeOferta(winnerOffer)
  const [respuestas, setRespuestas] = useState<Respuestas>({})
  const [personalizando, setPersonalizando] = useState<null | "agregar" | "comprar" | "editar">(null)
  // "Varios nombres": una pieza por nombre de la lista, con lo demás igual (lib/personalizacion)
  const [varios, setVarios] = useState(false)
  // (faltaEnLista ya revisa como un solo nombre si la personalización no admite lista)
  const faltaPersonalizar = (c: NonNullable<typeof configPer>, r: Respuestas, variosNombres: boolean) => (variosNombres ? faltaEnLista(c, r) : faltaEn(c, r))
  const personalizado = !!configPer && !faltaPersonalizar(configPer, respuestas, varios)
  // Con cargo por personalizar el taller publica "Sin personalizar" y "Personalizado":
  // en la primera se le avisa al cliente que existe la otra
  const otraSePersonaliza = !configPer && offers.some((o) => configDeOferta(o))
  const otherOffersCount = Math.max(variantOffers.length - 1, 0)

  const offerAmount = winnerOffer ? getOfferAmount(winnerOffer) : null
  const offerCurrency =
    winnerOffer?.calculated_price?.currency_code ||
    variantPrice?.currency_code ||
    "mxn"
  const offerStock = winnerOffer ? getOfferStock(winnerOffer) : 0
  const hayOferta = !!winnerOffer && offerAmount !== null

  // `original_amount` es lo que costaría sin la promoción vigente. Medusa lo
  // manda junto al precio calculado; cuando no hay promoción vale lo mismo que
  // el calculado, y entonces no hay nada que tachar.
  const precios = winnerOffer?.calculated_price as
    | {
        calculated_amount?: number
        original_amount?: number
        calculated_amount_without_tax?: number
      }
    | undefined
  const precioLista = precios?.original_amount ?? null
  const hayDescuento =
    hayOferta && precioLista !== null && precioLista > (offerAmount as number)
  const porcentaje = hayDescuento
    ? Math.round(((precioLista! - (offerAmount as number)) / precioLista!) * 100)
    : 0

  // Si el precio con impuesto es mayor que el precio sin impuesto, el IVA ya va
  // incluido en lo que se enseña. Decirlo quita la duda de "¿y arriba me cobran
  // más?", que es de las que frenan una compra.
  const ivaIncluido =
    hayOferta &&
    typeof precios?.calculated_amount_without_tax === "number" &&
    (offerAmount as number) > precios.calculated_amount_without_tax

  const precioTexto = (amount: number) =>
    convertToLocale({ amount, currency_code: offerCurrency })

  // (con varios nombres la misma oferta va en varios renglones: se suman todos)
  const enCarrito = (cart?.items || [])
    .filter((item) => item.metadata?.offer_id === winnerOffer?.id)
    .reduce((s, item) => s + Number(item.quantity || 0), 0)
  const disponibles = Math.max(offerStock - enCarrito, 0)
  const cantidadValida = Math.min(Math.max(cantidad, 1), Math.max(disponibles, 1))

  const noSePuedeComprar = !hayOferta || disponibles === 0

  // Devuelve el carrito ya actualizado (null si no se pudo agregar)
  // Las piezas a agregar: una, o una por nombre con "Varios nombres" (lo demás igual para todas)
  const piezasDe = (r: Respuestas, variosNombres: boolean): Respuestas[] =>
    configPer && variosNombres && campoDeLista(configPer) ? respuestasDeLista(configPer, r) : [r]

  // Un archivo digital es una licencia: si ya está en el carrito no se suma
  // otro (ronda 3: quedaba con cantidad 2 y cobraba el doble).
  const digitalYaEnCarrito =
    tipo === "digital" && (cart?.items || []).some((item) => item.product_id === product.id)

  const agregar = async (r: Respuestas = respuestas, variosNombres = varios): Promise<Cart | null | false> => {
    if (!winnerOffer || noSePuedeComprar) return false
    if (digitalYaEnCarrito) {
      sonnerToast.info(t("Ya está en tu carrito"), {
        description: t("Los archivos digitales se compran una vez: una licencia por archivo."),
        duration: 6000,
        action: { label: t("Ver carrito"), onClick: () => router.push(`/${locale}/cart`) },
      })
      return false
    }
    // Producto personalizable: primero la ventana "Personalizar"
    if (configPer && faltaPersonalizar(configPer, r, variosNombres)) {
      setPersonalizando("agregar")
      return false
    }
    const piezas = piezasDe(r, variosNombres)
    // con varios nombres, una pieza por nombre (el selector de cantidad no multiplica la lista)
    const porPieza = piezas.length > 1 ? 1 : cantidadValida
    if (piezas.length * porPieza > disponibles) {
      toast.error({ title: t("No hay tantas piezas"), description: t(avisoInventario(disponibles, piezas.length * porPieza)) })
      return false
    }
    const res = await agregarEnSerie(piezas, (p) => agregarUna(p, porPieza))
    if (piezas.length === 1) {
      if (res.fallaron.length)
        toast.error({ title: t("No se pudo agregar al carrito"), description: res.error || t("Esta oferta no tiene inventario suficiente.") })
      return res.ultimo ?? (res.fallaron.length ? false : null)
    }
    const campo = campoDeLista(configPer!)!
    const nombre = (p: Respuestas) => String(p[campo.id] ?? "")
    const aviso = avisoDeSerie(piezas.map(nombre), res.fallaron.map(nombre), res.error)
    ;(aviso.ok ? toast.success : toast.error)({ title: t(aviso.titulo), description: t(aviso.detalle) })
    // en la lista se quedan sólo los que no entraron: al volver a agregar no se repiten los demás
    if (res.fallaron.length && res.bien.length) setRespuestas({ ...r, [campo.id]: res.fallaron.map(nombre).join("\n") })
    // (si faltó alguno, "Comprar ahora" no se va de la ficha: aquí quedan los que hay que revisar)
    return res.fallaron.length ? false : res.ultimo
  }

  // Botón "Agregar al carrito": confirma con un aviso que lleva al carrito
  // (prueba 2 con 20 celulares, dic 2026: no se notaba que sí se agregó).
  // Varias piezas ya tienen su propio aviso en agregar().
  const agregarAlCarrito = async (r: Respuestas = respuestas, variosNombres = varios) => {
    const nuevo = await agregar(r, variosNombres)
    if (nuevo === false || piezasDe(r, variosNombres).length > 1) return
    sonnerToast.success(t("Agregado al carrito"), {
      description: product.title || undefined,
      // Ronda 16 (Lupita, Beto): se cerraba antes del toque y «Ver carrito»
      // no respondía; ahora dura más y navega con una carga completa.
      duration: 10000,
      action: { label: t("Ver carrito"), onClick: () => window.location.assign(`/${locale}/cart`) },
    })
  }

  // Una pieza (con su personalización, si la lleva); si el servidor la rechaza, lanza el error
  const agregarUna = async (r: Respuestas, cantidadPieza: number): Promise<Cart | null> => {
    const oferta = winnerOffer!
    const metaPer = configPer ? { personalizacion: paraCarrito(configPer, r) } : undefined

    const total = (offerAmount as number) * cantidadPieza
    const sinImpuesto =
      (precios?.calculated_amount_without_tax ?? (offerAmount as number)) * cantidadPieza

    onAddToCart(
      {
        thumbnail: product.thumbnail || "",
        product_title: product.title,
        quantity: cantidadPieza,
        subtotal: sinImpuesto,
        total,
        tax_total: total - sinImpuesto,
        variant_id: variantId,
        product_id: product.id,
        variant: product.variants?.find(({ id }) => id === variantId),
        metadata: { offer_id: oferta.id, ...(metaPer || {}) },
      },
      offerCurrency
    )

    const nuevo = await addToCart({
      offerId: oferta.id,
      quantity: cantidadPieza,
      countryCode: locale,
      ...(metaPer ? { metadata: metaPer } : {}),
    })
    trackAddToCart(
      {
        item_id: product.id,
        item_name: product.title,
        price: offerAmount as number,
        quantity: cantidadPieza,
      },
      offerCurrency
    )
    return nuevo
  }

  // "Comprar ahora": agrega y va directo a pagar, pero sólo si el carrito que
  // queda DESPUÉS de agregar es exactamente esto (un renglón, esta oferta, esta
  // cantidad). Si trae algo más (otra pestaña, otra oferta, piezas de antes) o
  // no se pudo leer, pasa por el carrito para que el cliente elija qué paga
  // (revisión Thermos). Antes siempre iba al carrito: un clic de más.
  const comprarAhora = () => comprarCon(respuestas)
  const comprarCon = async (r: Respuestas, variosNombres = varios) => {
    if (configPer && faltaPersonalizar(configPer, r, variosNombres)) {
      setPersonalizando("comprar")
      return
    }
    // Archivo que ya está en el carrito: directo a pagar lo que hay
    if (digitalYaEnCarrito) return router.push(`/${locale}/cart`)
    // Ronda 16 (Diego): «Comprar ahora» con esta misma pieza ya en el carrito
    // sumaba otra (2 piezas sin pedirlas). Sin personalización, no se agrega
    // de nuevo: se va al carrito con lo que ya está.
    const yaEsta = !configPer && (cart?.items || []).some(
      (i) => ((i as { offer?: { id?: string } }).offer?.id || (i.metadata as { offer_id?: string } | null)?.offer_id) === winnerOffer?.id
    )
    if (yaEsta) return router.push(`/${locale}/cart`)
    setComprando(true)
    const nuevo = await agregar(r, variosNombres)
    setComprando(false)
    if (nuevo === false) return
    // (varias piezas: al carrito, para ver que estén todas)
    if (piezasDe(r, variosNombres).length > 1) return router.push(`/${locale}/cart`)
    const renglones = nuevo?.items || []
    const unico = renglones.length === 1 ? renglones[0] : null
    const ofertaDe = (r: NonNullable<typeof unico>) =>
      (r as { offer?: { id?: string } }).offer?.id || (r.metadata as { offer_id?: string } | null)?.offer_id
    const esEste =
      !!unico &&
      ofertaDe(unico) === winnerOffer?.id &&
      Number(unico.quantity) === cantidadValida
    // Ronda 18 (Diego): con un archivo, el checkout sin sesión salía en blanco
    // y saltaba a «Entrar» sin decir por qué. El carrito lo explica antes.
    router.push(`/${locale}/${esEste && !descarga ? "checkout" : "cart"}`)
  }

  return (
    <div
      className="rounded-[14px] border border-[#E7E4DC] bg-white p-5"
      data-testid="product-details-header"
    >
      {seller?.name && (
        <p className="mb-2 text-[13px] text-[#6B6A63]">
          <T>Vendido por</T><T>{" "}</T>
          <a
            href={`/${locale}/sellers/${seller.handle}`}
            className="font-semibold text-[#B34D07] hover:underline"
          >
            <T>{seller.name}</T>
          </a>
          {/* Tienda propia o taller de la plataforma (auditoría 19 nov, punto 4) */}
          {origenDe(seller) === "hetna" ? (
            <span className="ml-2 rounded bg-[#C2560A] px-1.5 py-0.5 text-[11px] font-bold text-white"><T>HETNA oficial</T></span>
          ) : (
            <span className="ml-2 rounded px-1.5 py-0.5 text-[11px] font-bold text-[#1F4E8C] ring-1 ring-[#C3D6F0]"><T>Taller de la plataforma</T></span>
          )}
        </p>
      )}

      {universal && (
        <div className="mb-2 flex flex-wrap items-center gap-2" data-testid="product-tipo">
          <span className="rounded-full bg-[#EEF1F6] px-2.5 py-1 text-[12px] font-bold text-[#142033]">
            {universal.icono} <T>{universal.etiqueta}</T>
          </span>
          {(() => {
            // Disponibilidad real: la de la oferta que gana, nunca inventada
            const d =
              esCreditos
                ? { t: "Se acreditan al pagar", ok: true }
                : universal.tipo === "digital"
                ? { t: esGratis ? "Descarga gratis con tu cuenta gratis" : "Descarga al pagar, con tu cuenta gratis", ok: true }
                : universal.tipo === "servicio"
                  ? { t: "Se entrega en línea", ok: true }
                  : !hayOferta
                    ? null
                    : disponibles === 0
                      ? { t: "Agotado", ok: false }
                      : universal.tipo === "a_medida"
                        ? { t: "Se fabrica bajo pedido", ok: true }
                        : { t: "En existencia", ok: true }
            return d ? (
              <span className={`rounded-full px-2.5 py-1 text-[12px] font-bold ${d.ok ? "bg-[#E8F5EC] text-[#17633A]" : "bg-[#FDECEA] text-[#9B3225]"}`}>
                <T>{d.ok ? "● " : ""}</T><T>{d.t}</T>
              </span>
            ) : null
          })()}
        </div>
      )}

      <h1 className="text-[22px] font-bold leading-snug text-[#1B1B18] lg:text-[26px]" data-testid="product-title">
        <T>{product.title}</T>
      </h1>
      {/* El SKU ya no va bajo el título (distrae del precio): sigue en Especificaciones */}

      {/* Ancla del bloque de compra: la barra fija del celular lleva aquí */}
      <div id="compra-principal" className="scroll-mt-24" />
      {/* Una sola barra fija: en la compra normal ya está la de "Comprar ahora"
          (más abajo, compra directo). Antes salían las dos encimadas y la de
          abajo tapaba el menú inferior y cortaba "Comprar" (prueba con 20
          celulares, dic 2026). Ésta queda sólo para taller propio y créditos. */}
      {!esGratis && hayOferta && (compraPropia || esCreditos) && (
        <BarraCompraFija
          titulo={product.title || ""}
          precio={precioTexto(offerAmount as number)}
          accion={compraPropia ? "Elegir taller" : "Comprar créditos"}
          destino={compraPropia ? "talleres-impresion" : "compra-principal"}
        />
      )}

      {esGratis ? (
        <>
          {/* La licencia también en los gratis (ronda 15: no se veía) */}
          <p className="mt-3 text-[13px] text-[#40403A]" data-testid="licencia-gratis">
            <T>{`Licencia ${nombreLicencia(metaProducto)}`}</T>{" · "}
            <LocalizedClientLink href="/licencias-disenos" className="font-semibold text-[#B34D07] underline">
              <T>Qué permite</T>
            </LocalizedClientLink>
          </p>
          <DescargarGratis productId={product.id} />
        </>
      ) : compraPropia ? (
        <div className="mt-4" data-testid="product-compra-propia">
          <T>{compraPropia}</T>
        </div>
      ) : esCreditos ? (
        <div className="mt-4 rounded-[12px] bg-[#FFFFFF] px-4 py-4" data-testid="product-creditos-cta">
          <p className="m-0 text-[14px] text-[#4A4943]">
            <T>{creditosDelPaquete
              ? `${creditosDelPaquete} créditos para el escaneo 3D y el cotizador. `
              : "Créditos para el escaneo 3D y el cotizador. "}</T>
            <T>Se pagan con Mercado Pago y se acreditan en tu cuenta.</T>
          </p>
          <p className="mt-2 text-[15px] font-bold text-[#142033]" data-testid="product-precio-credito">
            <T>{precioPaqueteCreditos(product as never)
              ? `${precioPaqueteCreditos(product as never)} · ${textoPrecioPorCreditoPaquete(product as never, creditosDelPaquete)}`
              : `1 crédito = ${precioCreditosTexto(1)}`}</T>
          </p>
          <p className="mt-1 text-[12.5px] text-[#6B6A63]"><T>Es digital: no se envía nada. Necesitas una cuenta gratis para comprarlos.</T></p>
          <LocalizedClientLink
            href="/user/creditos"
            className="mt-3 flex w-full items-center justify-center rounded-sm bg-[#C2560A] py-3.5 text-[16px] font-bold text-white hover:bg-[#A9480A]"
            data-testid="product-comprar-creditos"
          >
            <T>Comprar créditos</T>
          </LocalizedClientLink>
        </div>
      ) : (
      <>
      <div
        className={`mt-4 rounded-[12px] border px-4 py-3 ${
          hayDescuento ? "border-[#F5C9A8] bg-[#FFF3EC]" : "border-[#F2DCC8] bg-gradient-to-br from-[#FFF8F1] to-[#FFF1E4]"
        }`}
        data-testid="product-price-container"
      >
        {hayOferta ? (
          <>
            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <span
                className="text-[34px] font-extrabold leading-none text-[#B34D07]"
                data-testid="product-price-current"
              >
                {precioTexto(offerAmount as number)}
              </span>
              {descarga && <span className="text-[15px] font-bold text-[#B34D07]">{offerCurrency.toUpperCase()}</span>}
              {hayDescuento && (
                <>
                  <span className="text-[15px] text-[#8A8780] line-through">
                    {precioTexto(precioLista as number)}
                  </span>
                  <span className="rounded bg-[#9B3225] px-1.5 py-0.5 text-[12px] font-bold text-white">
                    −<T>{porcentaje}</T>%
                  </span>
                </>
              )}
            </div>
            {descarga ? (
              <p className="mt-1 text-[12.5px] text-[#6B6A63]" data-testid="product-precio-nota">
                {universal?.notaPrecio ? <><T>{universal.notaPrecio}</T>{" · "}</> : ivaIncluido ? <><T>IVA incluido</T>{" · "}</> : null}<T>Sin envío: es descarga</T>
                {/* Aviso antes del muro de cuenta del pago (prueba 2, dic 2026) */}
                <span className="block" data-testid="aviso-cuenta-descarga"><T>Necesitas una cuenta gratis para comprar; tu descarga queda en Mi cuenta.</T></span>
                {/* La licencia junto al precio: sólo estaba en Especificaciones (ronda 4) */}
                {/* Un paquete de créditos no es un archivo: sin licencia (ronda 5) */}
                {!precioPaqueteCreditos(product as never) && (
                <span className="mt-1 block text-[#40403A]" data-testid="licencia-junto-precio">
                  <T>{licenciaDe(metaProducto).licencia.clave === "personal"
                    ? LICENCIA_PERSONAL
                    : `Licencia ${nombreLicencia(metaProducto)}`}</T>{" · "}
                  <LocalizedClientLink href="/licencias-disenos" className="font-semibold text-[#B34D07] underline">
                    <T>Qué permite</T>
                  </LocalizedClientLink>
                </span>
                )}
              </p>
            ) : universal?.notaPrecio ? (
              <p className="mt-1 text-[12px] text-[#6B6A63]" data-testid="product-precio-nota">
                <T>{universal.notaPrecio}</T>
                <T>{fisico ? " · El envío se calcula antes de pagar" : ""}</T>
              </p>
            ) : (
              ivaIncluido && <p className="mt-1 text-[12px] text-[#6B6A63]"><T>IVA incluido</T></p>
            )}
          </>
        ) : hayAnyPrecio(hasAnyPrice, variantPrice) ? (
          <span className="text-[30px] font-bold leading-none text-[#1B1B18]" data-testid="product-price-current">
            <T>{variantPrice!.calculated_price}</T>
          </span>
        ) : (
          // Sin precio en esta región (p. ej. planos digitales que aún no se venden en México):
          // antes decía "No disponible en tu región" junto a $0 y parecía error o regalo
          <span className="flex flex-wrap items-center gap-2 text-[14px] text-[#6B6A63]" data-testid="product-price-unavailable">
            <b className="text-[#1B1B18]"><T>Próximamente</T></b>
            <a href={ligaWhatsApp(`Hola, me interesa «${product.title}». ¿Me avisan cuando esté disponible?`)} target="_blank" rel="noopener" className="font-semibold text-[#E8590C] underline">
              <T>Avísame por WhatsApp</T>
            </a>
          </span>
        )}

        {fisico && hayOferta && disponibles > 0 && disponibles <= EXISTENCIAS_BAJAS && (
          <p className="mt-2 text-[13px] font-bold text-[#9B3225]">
            <T>{disponibles === 1 ? "Queda 1 pieza" : `Solo quedan ${disponibles} piezas`}</T>
          </p>
        )}
        {/* Un archivo no se agota: nunca se habla de existencias */}
        {fisico && hayOferta && disponibles === 0 && (
          <p className="mt-2 text-[13px] font-bold text-[#9B3225]">
            <T>{enCarrito > 0
              ? "Ya tienes en el carrito todo lo que hay"
              : "Agotado por ahora"}</T>
          </p>
        )}
        {fisico && hayOferta && disponibles === 0 && enCarrito === 0 && (
          <AvisoExistencia productId={product.id} variantId={variantId || null} />
        )}
      </div>

      {universal?.datosClave && universal.datosClave.length > 0 && (
        <dl className="mt-4 grid grid-cols-2 gap-2" data-testid="product-datos-clave">
          {universal.datosClave.map(([k, v]) => (
            <div key={k} className="rounded-[10px] border border-[#E7E4DC] bg-[#FFFFFF] px-3 py-2">
              <dt className="text-[11.5px] font-semibold uppercase tracking-wide text-[#6B6A63]"><T>{k}</T></dt>
              <dd className="m-0 text-[14px] font-semibold leading-snug text-[#142033]"><T>{v}</T></dd>
            </div>
          ))}
        </dl>
      )}

      {/* Sólo si hay algo que elegir: "Presentación: Única" no ayuda a nadie */}
      {hasAnyPrice && (product.options || []).some((o) => (o.values?.length || 0) > 1) && (
        <ProductVariants product={product} selectedVariant={selectedVariant} />
      )}

      {!fisico && !descarga && hayOferta && (
        // Archivo o servicio: cantidad fija en 1, sin existencias ni envío
        <p className="mt-4 rounded-[8px] bg-[#EEF7F0] px-3 py-2 text-[14px] font-semibold text-[#17633A]" data-testid="product-entrega-digital">
          <T>{tipo === "digital" ? "⬇️ Descarga inmediata tras el pago" : "🧑‍💻 Servicio en línea: no se envía nada por paquetería"}</T>
          {tipo === "digital" && (
            // Aviso ANTES del muro: el pago de un archivo pide entrar (checkout/page.tsx)
            // y la gente se enteraba hasta el final (prueba 2 con 20 celulares, dic 2026)
            <span className="mt-0.5 block text-[12.5px] font-normal text-[#40403A]" data-testid="aviso-cuenta-digital">
              <T>Necesitas una cuenta gratis para comprarlo: lo que compras queda en tu cuenta.</T>
            </span>
          )}
        </p>
      )}

      <T>{antesDeComprar}</T>

      {fisico && hayOferta && disponibles > 0 && piezasDe(respuestas, varios).length > 1 && (
        // con varios nombres no hay cantidad: va una pieza por nombre
        <p className="mt-4 text-[14px] font-semibold text-[#4A4943]" data-testid="cantidad-por-nombre">
          {t(`Cantidad: ${piezasDe(respuestas, varios).length} piezas, una por nombre`)}
        </p>
      )}
      {fisico && hayOferta && disponibles > 0 && piezasDe(respuestas, varios).length <= 1 && (
        <div className="mt-4 flex items-center gap-3">
          <span className="text-[14px] font-semibold text-[#4A4943]"><T>Cantidad</T></span>
          <div className="flex items-center overflow-hidden rounded-[8px] border border-[#E7E4DC]">
            <button
              type="button"
              aria-label="Quitar uno"
              className="flex h-11 w-11 items-center justify-center text-[18px] lg:h-9 lg:w-9 leading-none text-[#4A4943] hover:bg-[#F4F2EC] disabled:text-[#C7C4BC]"
              disabled={cantidadValida <= 1}
              onClick={() => setCantidad(cantidadValida - 1)}
            >
              −
            </button>
            <span className="w-10 text-center text-[15px] font-semibold text-[#1B1B18]">
              <T>{cantidadValida}</T>
            </span>
            <button
              type="button"
              aria-label="Agregar uno"
              className="flex h-11 w-11 items-center justify-center text-[18px] lg:h-9 lg:w-9 leading-none text-[#4A4943] hover:bg-[#F4F2EC] disabled:text-[#C7C4BC]"
              disabled={cantidadValida >= disponibles}
              onClick={() => setCantidad(cantidadValida + 1)}
            >
              +
            </button>
          </div>
          <span className="text-[12px] text-[#6B6A63]">
            <T>{disponibles}</T> <T>{disponibles === 1 ? "disponible" : "disponibles"}</T>
          </span>
        </div>
      )}

      {otraSePersonaliza && (
        <p className="mt-3 rounded-[8px] bg-[#FFF7EC] px-3 py-2 text-[13px] text-[#7A4A12]" data-testid="aviso-personalizado">
          <T>¿Lo quieres con tu nombre o tu logo? Elige la presentación «Personalizado».</T>
        </p>
      )}
      {configPer && hayOferta && !noSePuedeComprar && (
        <div className="mt-4 rounded-[10px] border border-[#F2C98F] bg-[#FFF7EC] p-3" data-testid="product-personalizar">
          <div className="flex items-center justify-between gap-3">
            <p className="m-0 text-[14px] font-bold text-[#7A4A12]">
              <T>{personalizado ? "Tu personalización" : "Este producto se personaliza"}</T>
            </p>
            <button
              type="button"
              onClick={() => setPersonalizando("editar")}
              className="shrink-0 rounded-[8px] bg-[#C2560A] px-4 py-2 text-[14px] font-bold text-white hover:bg-[#A84A08]"
            >
              <T>{personalizado ? "Editar" : "Personalizar"}</T>
            </button>
          </div>
          {personalizado ? (
            <ul className="m-0 mt-2 list-none p-0 text-[13px] text-[#4A4943]">
              {resumenDeLista(configPer, respuestas, varios).map((x) => (
                <li key={x} className="truncate">· {x}</li>
              ))}
            </ul>
          ) : (
            <p className="m-0 mt-1 text-[13px] text-[#6B6A63]">
              <T>Escribe el texto, elige el tipo de letra o sube tu logo antes de agregarlo.</T>
              {configPer.dias ? <> <T>Se elabora en</T> {configPer.dias} <T>{configPer.dias === 1 ? "día" : "días"}</T>.</> : null}
            </p>
          )}
        </div>
      )}
      {personalizando && configPer && (
        <VentanaPersonalizar
          config={configPer}
          inicial={respuestas}
          foto={product.thumbnail || undefined}
          adorno={adornoLaser}
          varios={varios}
          cerrar={() => setPersonalizando(null)}
          guardar={(r, v) => {
            const modo = personalizando
            setRespuestas(r)
            setVarios(v)
            setPersonalizando(null)
            if (modo === "agregar") void agregarAlCarrito(r, v)
            else if (modo === "comprar") void comprarCon(r, v)
          }}
        />
      )}

      <div ref={botonesRef} className="mt-4 flex flex-col gap-2.5">
        <Button
          onClick={comprarAhora}
          disabled={noSePuedeComprar || isAddingItem}
          loading={comprando}
          className="w-full py-3.5 text-[16px] font-bold"
          data-testid="product-buy-now-button"
        >
          <T>{noSePuedeComprar ? "No disponible" : descarga ? "Comprar y descargar ahora" : "Comprar ahora"}</T>
        </Button>

        <button
          type="button"
          onClick={() => void agregarAlCarrito()}
          disabled={noSePuedeComprar || isAddingItem}
          className="w-full rounded-sm border-2 border-[#C2560A] py-3 text-[15px] font-bold text-[#C2560A] hover:bg-[#FFF3EC] disabled:border-[#D9D5CC] disabled:text-[#B6B3AB] disabled:hover:bg-transparent"
          data-testid="product-add-to-cart-button"
        >
          <T>Agregar al carrito</T>
        </button>
      </div>
      {botonesFuera && !noSePuedeComprar && (
        <div
          className="fixed inset-x-0 z-30 flex items-center gap-3 border-t border-[#E7E4DC] bg-white/95 px-4 py-2.5 shadow-[0_-8px_24px_-12px_rgba(20,32,51,0.35)] backdrop-blur md:hidden"
          // Encima del menú inferior del celular (58 px), no sobre él
          style={{ bottom: "calc(58px + env(safe-area-inset-bottom))" }}
        >
          <div className="min-w-0 flex-1">
            <p className="m-0 truncate text-[12.5px] text-[#6B6A63]"><T>{product.title}</T></p>
            {typeof offerAmount === "number" && (
              <p className="m-0 text-[18px] font-bold leading-tight text-[#1B1B18]">
                {precioTexto(offerAmount)}
                {descarga && <span className="ml-1 text-[12px] font-semibold text-[#6B6A63]">{offerCurrency.toUpperCase()} <T>· descarga</T></span>}
              </p>
            )}
          </div>
          <Button onClick={comprarAhora} disabled={isAddingItem} loading={comprando} className="shrink-0 px-5 py-3 text-[15px] font-bold">
            <T>{descarga ? "Comprar y descargar" : "Comprar ahora"}</T>
          </Button>
        </div>
      )}
      </>
      )}

      {/* Mensaje al taller, dentro de HETNA.
          Aquí había un botón de WhatsApp y se quitó, y no es sólo gusto: el
          propio chat de la plataforma bloquea los mensajes que traen teléfono
          o correo, con el aviso de que "los tratos se hacen dentro de HETNA,
          donde estás protegido". Poner al lado un botón que manda justo fuera
          de HETNA contradecía esa regla, dejaba la conversación sin registro
          para una aclaración o una devolución, y se llevaba la venta -- y su
          comisión -- fuera de la plataforma. */}
      {seller?.handle && (
        <BotonPreguntarTaller
          tallerHandle={seller.handle}
          tallerNombre={seller.name || "el taller"}
          productoHandle={product?.handle}
          productoTitulo={product?.title}
          etiqueta="Preguntar al taller"
          className="mt-2.5 flex h-12 w-full items-center justify-center gap-2 rounded-sm border border-[#E7E4DC] text-[15px] font-semibold text-[#1B1B18] hover:border-[#C2560A] hover:text-[#B34D07]"
        />
      )}

      <div className="mt-1">
        <BotonFavorito
          producto={{
            id: product.id,
            handle: product.handle || "",
            title: product.title,
            thumbnail: product.thumbnail || "",
          }}
        />
      </div>

      {otherOffersCount > 0 && !compraPropia && (
        <button
          type="button"
          onClick={() => setIsCompareOpen(true)}
          className="mt-1 w-full rounded-sm border border-[#E7E4DC] py-2.5 text-[14px] font-semibold text-[#1B1B18] hover:border-[#C2560A]"
          data-testid="compare-offers-button"
        >
          <T>Comparar otras</T> <T>{otherOffersCount}</T><T>{" "}</T>
          <T>{otherOffersCount === 1 ? "oferta" : "ofertas"}</T>
        </button>
      )}

      {isCompareOpen && (
        <CompareOffersModal
          offers={variantOffers}
          locale={locale}
          variantLabel={
            product.variants?.find(({ id }) => id === variantId)?.title || undefined
          }
          onClose={() => setIsCompareOpen(false)}
        />
      )}

    </div>
  )
}

// Sólo para que el JSX de arriba se lea: hay precio base cuando el producto
// trae precio y la variante elegida también.
function hayAnyPrecio(
  hasAnyPrice: boolean,
  variantPrice: { calculated_price?: string } | null | undefined
): boolean {
  return Boolean(hasAnyPrice && variantPrice)
}
