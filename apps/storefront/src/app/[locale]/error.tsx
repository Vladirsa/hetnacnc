"use client"

import { T } from "@/components/hetna/i18n/Idioma"
import { useEffect } from "react"

import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"
import { EMPRESA, ligaWhatsApp } from "@/lib/hetna/empresa"
import { recargarSiEsVersionVieja } from "@/lib/hetna/recarga-version"

// Red de seguridad para cualquier página de la tienda.
//
// Sin este archivo, un error de dibujado en el carrito o en la pasarela sube
// hasta `global-error.tsx`, que reemplaza la página ENTERA por un "¡Algo salió
// mal!" pelón: sin encabezado, sin salida y sin decir qué pasó. En la pantalla
// donde alguien iba a pagar, eso es la venta perdida y además un reporte
// imposible de atender ("me salió un error").
//
// Esto acota el daño a la sección que falló, deja un camino de regreso y manda
// el error a la consola del servidor, donde `pm2 logs hetna-web` sí lo enseña.
export default function ErrorDeSeccion({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  useEffect(() => {
    console.error("[storefront] error de dibujado:", error)
    // Página vieja tras un despliegue: se arregla sola recargando una vez
    recargarSiEsVersionVieja(error)
    // Ronda 14 (Gaby): un borrador guardado de un formulario volvía a tirar la
    // misma pantalla al recargar. Si algo falló, se descartan los borradores de
    // formularios (sessionStorage) para que «Volver a intentar» arranque limpio.
    try {
      const s = window.sessionStorage
      for (let i = s.length - 1; i >= 0; i--) {
        const k = s.key(i)
        if (k?.startsWith("hetna_form:")) s.removeItem(k)
      }
    } catch {}
  }, [error])

  return (
    <main className="container flex min-h-[60vh] items-center justify-center">
      <div className="w-full max-w-[520px] rounded-[14px] border border-[#E7E4DC] bg-white p-6 text-center">
        <h1 className="text-[22px] font-bold text-[#1B1B18]">
          <T>Esta parte no se pudo cargar</T>
        </h1>
        <p className="mt-2 text-[15px] leading-relaxed text-[#4A4943]">
          <T>Tu carrito y tu cuenta están bien. Fue esta pantalla, y ya quedamos
          enterados.</T>
        </p>

        <div className="mt-5 flex flex-col gap-2 sm:flex-row sm:justify-center">
          <button
            type="button"
            onClick={reset}
            className="rounded-[10px] bg-[#C2560A] px-6 py-3 text-[15px] font-semibold text-white hover:bg-[#A84A08]"
          >
            <T>Volver a intentar</T>
          </button>
          <LocalizedClientLink
            href="/cart"
            className="rounded-[10px] border border-[#E7E4DC] px-6 py-3 text-[15px] font-semibold text-[#1B1B18] hover:border-[#C2560A]"
          >
            <T>Ir a mi carrito</T>
          </LocalizedClientLink>
        </div>

        <p className="mt-5 text-[13px] leading-relaxed text-[#6B6A63]">
          <T>¿Ibas a pagar y no te deja?</T><T>{" "}</T>
          <a
            href={ligaWhatsApp("Hola, me salió un error en la página al intentar comprar.")}
            target="_blank"
            rel="noopener noreferrer"
            className="font-semibold text-[#B34D07] underline"
          >
            <T>Escríbenos por WhatsApp</T>
          </a><T>{" "}</T>
          <T>y lo cerramos contigo.</T> <T>{EMPRESA.horario}</T>.
        </p>

        {/* El digest es el identificador que Next deja también en el log del
            servidor: con él se encuentra el error exacto de este visitante. */}
        {error.digest && (
          <p className="mt-3 text-[11px] text-[#A5A29A]"><T>Referencia:</T> <T>{error.digest}</T></p>
        )}
      </div>
    </main>
  )
}
