"use client"

// "Taller X te lo fabrica en $Y": las ofertas de los talleres en un producto de
// la Biblioteca de planos (lib/planos-ofertas.ts en el API). Sale en la ficha
// del producto y en la página del plano. El cliente elige el acabado y ve a
// todos los talleres que lo hacen, con su precio, sus días de entrega y si dan
// envío gratis, comparados con el precio recomendado por HETNA. Los talleres
// destacados (pagan $199 por 7 días) salen primero con su insignia.
//
// A la medida (página del plano con ?ancho=…): el precio de cada taller se
// ajusta en la misma proporción que cambia el costo de fabricarlo; es una
// referencia y el pedido va como solicitud al taller.
import { T, useIdioma } from "@/components/hetna/i18n/Idioma"
import { useMemo, useState } from "react"

import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"
import { useCartContext } from "@/components/providers"
import { getOfferAmount, isPurchasable, type StoreOffer } from "@/lib/helpers/buybox"
import { avisoAgregado, toast } from "@/lib/helpers/toast"
import { TuUbicacion } from "@/components/hetna/ubicacion/TuUbicacion"
import { ETIQUETA_NIVEL, conNivel, textoUbicacion, ubicacionDePerfil } from "@/lib/ubicacion/cercania"
import { useUbicacion } from "@/lib/ubicacion/useUbicacion"

export type VariantePlano = { id: string; titulo: string; recomendado: number | null }

const enPesos = (n: number) => n.toLocaleString("es-MX", { style: "currency", currency: "MXN", maximumFractionDigits: 0 })
const red = (n: number) => Math.round(n / 5) * 5

/** Ciudad y estado del perfil público del taller que hace la oferta. */
const ubicacionDe = (o: StoreOffer) => ubicacionDePerfil((o.seller as { metadata?: unknown } | undefined)?.metadata)

/** Taller destacado en planos (lo paga el taller: packages/api/src/lib/planos-destacado.ts). */
export function esDestacado(o: StoreOffer, ahora = Date.now()): boolean {
  const hasta = ((o.seller as { metadata?: Record<string, any> | null } | undefined)?.metadata?.destacado_planos as { hasta?: string } | undefined)?.hasta
  const t = hasta ? Date.parse(hasta) : NaN
  return Number.isFinite(t) && t > ahora
}

export default function TalleresPlano({
  offers,
  variantes,
  locale,
  slug,
  factorMedida = 1,
  medidaTexto,
  hrefCotizar = "/cotizar",
}: {
  offers: StoreOffer[]
  variantes: VariantePlano[]
  locale: string
  slug?: string
  /** costo a la medida ÷ costo original (1 = medida original) */
  factorMedida?: number
  medidaTexto?: string
  /** /cotizar con el plano ya cargado (lib/planos/cotizar.ts) */
  hrefCotizar?: string
}) {
  const { addToCart } = useCartContext()
  // En inglés el «$» solo se lee como dólares
  const ingles = useIdioma() === "en"
  const pesos = (n: number) => `${enPesos(n)}${ingles ? " MXN" : ""}`
  const conOferta = variantes.filter((v) => offers.some((o) => o.variant_id === v.id && getOfferAmount(o) !== null))
  const [elegida, setElegida] = useState<string>(conOferta[0]?.id || variantes[0]?.id || "")
  const [agregando, setAgregando] = useState<string | null>(null)
  const aMedida = Math.abs(factorMedida - 1) > 0.005
  const variante = variantes.find((v) => v.id === elegida)

  const { ubicacion, ponerCp, aviso } = useUbicacion()
  const lista = useMemo(
    () =>
      conNivel(
        offers.filter((o) => o.variant_id === elegida && getOfferAmount(o) !== null),
        ubicacionDe,
        ubicacion
      )
        // destacados primero; luego el más cercano al cliente, el precio más bajo y menos días
        .sort(
          (a, b) =>
            Number(esDestacado(b.item)) - Number(esDestacado(a.item)) ||
            a.nivel - b.nivel ||
            getOfferAmount(a.item)! - getOfferAmount(b.item)! ||
            (a.item.leadtime_to_ship ?? 99) - (b.item.leadtime_to_ship ?? 99)
        ),
    [offers, elegida, ubicacion]
  )
  const hayUbicaciones = offers.some((o) => ubicacionDe(o).estado)

  async function agregar(o: StoreOffer) {
    setAgregando(o.id)
    try {
      await addToCart({ offerId: o.id, quantity: 1, countryCode: locale })
      avisoAgregado({ irAlCarrito: () => window.location.assign(`/${locale}/cart`) })
    } catch (e) {
      toast.error({ title: (e as Error)?.message || "No se pudo agregar al carrito" })
    } finally {
      setAgregando(null)
    }
  }

  return (
    <section className="rounded-2xl border border-[#E7E4DC] bg-white p-4 sm:p-5" aria-labelledby="talleres-plano">
      <h2 id="talleres-plano" className="m-0 text-[17px] font-bold text-[#142033]">
        <T>Cómpralo hecho: talleres que te lo fabrican</T>
      </h2>
      <p className="m-0 mt-1 text-[13px] text-[#6B6A63]">
        <T>Kit de piezas cortadas en CNC, listo para armar.</T>{aMedida && medidaTexto ? <> <T>Precios aproximados a tu medida:</T> {medidaTexto}.</> : null}
      </p>

      {conOferta.length > 0 ? (
        <>
          <div className="mt-3 flex flex-wrap gap-2" role="radiogroup" aria-label="Acabado">
            {conOferta.map((v) => (
              <button
                key={v.id}
                type="button"
                role="radio"
                aria-checked={v.id === elegida}
                onClick={() => setElegida(v.id)}
                className={`min-h-[40px] rounded-full border px-3 text-[13px] font-semibold ${v.id === elegida ? "border-[#142033] bg-[#142033] text-white" : "border-[#D9D5C9] bg-white text-[#40403A]"}`}
              >
                <T>{v.titulo}</T>
              </button>
            ))}
          </div>
          {variante?.recomendado ? (
            <p className="m-0 mt-2 text-[12.5px] text-[#6B6A63]">
              <T>Precio recomendado por HETNA:</T> {pesos(red(variante.recomendado * factorMedida))}
            </p>
          ) : null}
          {hayUbicaciones && (
            <div className="mt-2">
              <TuUbicacion ubicacion={ubicacion} ponerCp={ponerCp} aviso={aviso} />
            </div>
          )}
          <ul className="m-0 mt-3 flex list-none flex-col gap-2 p-0">
            {lista.map(({ item: o, nivel }, i) => {
              const lugar = ubicacionDe(o)
              const cerca = ETIQUETA_NIVEL[nivel]
              const precio = red(getOfferAmount(o)! * factorMedida)
              const gratis = (o.metadata as Record<string, unknown> | null)?.envio_gratis === true
              const dias = o.leadtime_to_ship
              const destacado = esDestacado(o)
              const masBarato = getOfferAmount(o) === Math.min(...lista.map((x) => getOfferAmount(x.item)!))
              return (
                <li key={o.id} className={`flex flex-wrap items-center gap-3 rounded-xl border p-3 ${destacado || i === 0 ? "border-[#FF9F57] bg-[#FFF8F1]" : "border-[#EEECE6]"}`}>
                  <div className="min-w-[180px] flex-1">
                    <p className="m-0 text-[14.5px] text-[#142033]">
                      <b>{o.seller?.name || "Taller HETNA"}</b> <T>te lo fabrica en</T> <b>{pesos(precio)}</b>
                      {aMedida ? <span className="text-[12px] text-[#6B6A63]"> <T>aprox.</T></span> : null}
                    </p>
                    <div className="mt-1 flex flex-wrap gap-1.5 text-[12px]">
                      {destacado ? <span className="rounded-full bg-[#FF6A1A] px-2 py-0.5 font-semibold text-white"><T>★ Destacado</T></span> : null}
                      {lugar.estado ? (
                        <span className="rounded-full bg-[#FFFFFF] px-2 py-0.5 font-semibold text-[#40403A]">
                          📍 {textoUbicacion(lugar)}
                          {cerca ? ` · ${cerca}` : ""}
                        </span>
                      ) : null}
                      {gratis ? <span className="rounded-full bg-[#E6F4EA] px-2 py-0.5 font-semibold text-[#1E7B3A]"><T>Envío gratis</T></span> : null}
                      {dias ? <span className="rounded-full bg-[#EEF1F6] px-2 py-0.5 font-semibold text-[#142033]"><T>Lo tiene en</T> {dias} <T>{dias === 1 ? "día hábil" : "días hábiles"}</T> <T>+ envío</T></span> : null}
                      {masBarato && lista.length > 1 ? <span className="rounded-full bg-[#FFE9D6] px-2 py-0.5 font-semibold text-[#B34D07]"><T>Mejor precio</T></span> : null}
                    </div>
                  </div>
                  {aMedida ? (
                    <LocalizedClientLink rel="nofollow" href={hrefCotizar} className="inline-flex min-h-[44px] items-center rounded-[12px] border border-[#142033] px-4 text-[14px] font-bold text-[#142033]">
                      <T>Pedir a tu medida</T>
                    </LocalizedClientLink>
                  ) : (
                    <button
                      type="button"
                      disabled={!isPurchasable(o) || agregando === o.id}
                      onClick={() => agregar(o)}
                      className="inline-flex min-h-[44px] items-center rounded-[12px] bg-[#FF6A1A] px-4 text-[14px] font-bold text-white disabled:opacity-60"
                    >
                      <T>{agregando === o.id ? "Agregando…" : "Agregar al carrito"}</T>
                    </button>
                  )}
                </li>
              )
            })}
          </ul>
        </>
      ) : (
        <p className="m-0 mt-3 text-[14px] text-[#40403A]">
          <T>Todavía ningún taller lo ofrece. Pide que te lo fabriquen y los talleres te mandan propuestas.</T>{" "}
          <LocalizedClientLink rel="nofollow" href={hrefCotizar} className="font-semibold text-[#B34D07]"><T>Pedir propuestas →</T></LocalizedClientLink>
        </p>
      )}
      <p className="m-0 mt-3 text-[12px] text-[#6B6A63]">
        <T>¿Tienes taller con router CNC? Ofrece este mueble desde tu panel en «Ofertar en planos».</T>
        {slug ? (
          <>
            {" "}
            <LocalizedClientLink href={`/planos/${slug}`} className="text-[#B34D07]"><T>Ver el plano gratis</T></LocalizedClientLink>
          </>
        ) : null}
      </p>
    </section>
  )
}
