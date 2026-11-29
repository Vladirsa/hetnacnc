"use client"

import { T } from "@/components/hetna/i18n/Idioma"
import { useEffect, useState } from "react"

import { InvitaCafe } from "@/components/hetna/cafe/InvitaCafe"
import { OfertasHetna } from "@/components/hetna/cafe/OfertasHetna"
import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"
import {
  descargarArchivoGratis,
  miCupoDeDescargas,
  type EstadoDescargas,
} from "@/lib/descargas/acciones"
import { fechaSegura } from "@/lib/helpers/fecha-segura"

// Va en lugar del precio y los botones de compra cuando el archivo es gratis.
//
// Dice siempre cuántos le quedan: un cupo que sólo aparece cuando se acaba se
// siente como trampa. Y cuando se acaba, dice cuándo se libera el siguiente y
// que con un plan del Cotizador no hay límite -- es el único lugar donde ese
// beneficio se explica solo.
const fecha = (iso: string) =>
  fechaSegura(new Intl.DateTimeFormat("es-MX", {
    weekday: "long",
    day: "numeric",
    month: "long",
    hour: "numeric",
    minute: "2-digit",
    timeZone: "America/Mexico_City",
  }), iso)

export function DescargarGratis({ productId }: { productId: string }) {
  // undefined = todavía no se sabe; null = sin sesión.
  const [estado, setEstado] = useState<EstadoDescargas | null | undefined>(undefined)
  const [bajando, setBajando] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [sinSesion, setSinSesion] = useState(false)
  const [descargado, setDescargado] = useState(false)
  // A dónde regresar después de entrar o crear la cuenta: esta misma ficha
  const [volver, setVolver] = useState("")

  useEffect(() => {
    let vivo = true
    setVolver(encodeURIComponent(window.location.pathname))
    miCupoDeDescargas().then((e) => {
      if (vivo) setEstado(e)
    })
    return () => {
      vivo = false
    }
  }, [])

  const descargar = async () => {
    setBajando(true)
    setError(null)
    const r = await descargarArchivoGratis(productId)
    setBajando(false)
    if (r.ok) {
      setEstado(r.estado)
      setDescargado(true)
      // La liga es de B2 y trae el nombre del archivo: el navegador la baja
      // sin salir de la ficha.
      window.location.href = r.url
      return
    }
    if (r.noAutenticado) setSinSesion(true)
    if (r.estado) setEstado(r.estado)
    setError(r.mensaje)
  }

  const sinCupo = !!estado && !estado.ilimitado && (estado.restantes ?? 0) <= 0
  const pedirCuenta = estado === null || sinSesion

  return (
    <div data-testid="descarga-gratis">
      <div className="mt-4 rounded-[12px] bg-[#EEF6EE] px-4 py-3">
        <span className="text-[30px] font-bold leading-none text-[#1F5A2B]"><T>Gratis</T></span>
        <p className="mt-1 text-[13px] text-[#44433D]">
          <T>{estado?.ilimitado
            ? "Con tu plan del Cotizador bajas todos los archivos gratis que quieras."
            : estado
              ? `Te ${estado.restantes === 1 ? "queda 1 descarga" : `quedan ${estado.restantes} descargas`} gratis de ${estado.limite} esta semana.`
              : "Con tu cuenta gratis bajas hasta 20 archivos gratis por semana."}</T>
        </p>
      </div>

      <div className="mt-4 flex flex-col gap-2.5">
        {pedirCuenta ? (
          <>
            <LocalizedClientLink
              href={volver ? `/login?volver=${volver}` : "/login"}
              className="w-full rounded-sm bg-[#C2560A] py-3.5 text-center text-[16px] font-bold text-white hover:bg-[#A84A08]"
            >
              <T>Entrar para descargar</T>
            </LocalizedClientLink>
            <p className="text-center text-[13px] text-[#6B6A63]">
              <T>¿No tienes cuenta? Es gratis y es la misma de la tienda.</T>{" "}
              <LocalizedClientLink href={volver ? `/register?volver=${volver}` : "/register"} className="font-semibold text-[#B34D07] hover:underline">
                <T>Crear cuenta gratis</T>
              </LocalizedClientLink>
            </p>
          </>
        ) : (
          <button
            type="button"
            onClick={() => void descargar()}
            disabled={bajando || sinCupo || estado === undefined}
            className="w-full rounded-sm bg-[#C2560A] py-3.5 text-[16px] font-bold text-white hover:bg-[#A84A08] disabled:bg-[#D9D5CC]"
            data-testid="descarga-gratis-boton"
          >
            <T>{bajando ? "Preparando tu archivo…" : sinCupo ? "Ya usaste tus descargas de la semana" : "Descargar gratis"}</T>
          </button>
        )}

        {sinCupo && estado?.proxima_liberacion && (
          <p className="text-[13px] text-[#44433D]">
            <T>La siguiente se libera el</T> {fecha(estado.proxima_liberacion)}<T>. Con un</T><T>{" "}</T>
            <LocalizedClientLink href="/servicios/cotizador-cnc" className="font-semibold text-[#B34D07] hover:underline">
              <T>plan del Cotizador</T>
            </LocalizedClientLink><T>{" "}</T>
            <T>no hay límite.</T>
          </p>
        )}

        {error && !sinCupo && <p className="text-[13px] font-semibold text-[#9B3225]">{error}</p>}

        {/* Después de bajar el archivo: el café, por si quiere apoyar */}
        {descargado && <OfertasHetna origen="diseno" />}
        {descargado && <InvitaCafe variante="tarjeta" />}
      </div>
    </div>
  )
}
