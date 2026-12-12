"use client"

// Campanita del encabezado: lleva a /mensajes y muestra cuántos mensajes
// de talleres no ha leído el cliente. Se actualiza sola cada 30 segundos
// (solo si la pestaña está a la vista, para no gastar el servidor).

import { T } from "@/components/hetna/i18n/Idioma"
import { useEffect, useState } from "react"

import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"
import { contarSinLeer } from "@/lib/chat/campanita"

export const CampanitaChat = ({
  isLoggedIn,
  compacto = false,
}: {
  isLoggedIn: boolean
  compacto?: boolean // true = versión de celular (solo el icono)
}) => {
  const [total, setTotal] = useState(0)

  useEffect(() => {
    if (!isLoggedIn) return
    let vivo = true
    const cargar = async () => {
      if (document.hidden) return
      const r = await contarSinLeer().catch(() => null)
      if (vivo && r && r.ok) setTotal(r.total)
    }
    cargar()
    const t = setInterval(cargar, 30000)
    document.addEventListener("visibilitychange", cargar)
    return () => {
      vivo = false
      clearInterval(t)
      document.removeEventListener("visibilitychange", cargar)
    }
  }, [isLoggedIn])

  const etiqueta = total > 0 ? `Mensajes (${total} sin leer)` : "Mensajes"

  return (
    <LocalizedClientLink
      // Sin sesión: página que explica y ofrece opciones de invitado (ronda 4)
      href={isLoggedIn ? "/mensajes" : "/sin-cuenta?para=mensajes"}
      aria-label={etiqueta}
      title={etiqueta}
      className={
        compacto
          ? "relative p-2 text-[#142033]"
          : "relative flex items-center gap-1.5 p-2 -m-2 text-[#1B1B18] hover:text-[#B34D07]"
      }
    >
      <svg width={compacto ? 22 : 20} height={compacto ? 22 : 20} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        {/* Ronda 17: era una campana; es el chat, va con globo como en el foro */}
        <path d="M4 5h16v11H8l-4 4V5z" />
      </svg>
      {!compacto && <span className="hidden xl:inline whitespace-nowrap text-[13px] font-medium"><T>Mensajes</T></span>}
      {total > 0 && (
        <span className={`absolute ${compacto ? "top-0.5 right-0.5" : "top-0 left-4"} min-w-4 h-4 px-1 rounded-full bg-[#C2560A] text-white text-[10px] font-bold flex items-center justify-center`}>
          {total > 9 ? "9+" : total}
        </span>
      )}
    </LocalizedClientLink>
  )
}
