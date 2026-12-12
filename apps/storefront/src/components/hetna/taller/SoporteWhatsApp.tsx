"use client"

import { useEffect, useState } from "react"
import { enlaceWhatsApp } from "../ServicioPagina"

// Botón flotante "Soporte humano por WhatsApp" de la página de planes del Cotizador.
// Ronda 18 (jorge): tapaba la columna derecha de la tabla comparadora; se
// esconde mientras una tabla está en pantalla.
export const SoporteWhatsApp = ({ en = false }: { en?: boolean }) => {
  const [oculto, setOculto] = useState(false)
  useEffect(() => {
    const tablas = Array.from(document.querySelectorAll("table, [data-tabla-planes]"))
    if (!tablas.length || typeof IntersectionObserver === "undefined") return
    const vistas = new Set<Element>()
    const obs = new IntersectionObserver((es) => {
      es.forEach((e) => (e.isIntersecting ? vistas.add(e.target) : vistas.delete(e.target)))
      setOculto(vistas.size > 0)
    })
    tablas.forEach((t) => obs.observe(t))
    return () => obs.disconnect()
  }, [])
  return (
  <a
    href={enlaceWhatsApp(en ? "Hi HETNA, I have a question about the CNC Quoting app." : "Hola HETNA, tengo una duda sobre el Cotizador CNC.")}
    target="_blank"
    rel="noopener noreferrer"
    aria-label={en ? "Human support on WhatsApp" : "Soporte humano por WhatsApp"}
    data-burbuja-whatsapp
    className={`${oculto ? "pointer-events-none opacity-0" : "opacity-100"} transition-opacity fixed z-50 right-4 bottom-[calc(76px+env(safe-area-inset-bottom))] md:bottom-4 lg:right-6 lg:bottom-6 inline-flex items-center gap-2 rounded-full bg-[#25D366] hover:bg-[#1FB457] text-[#0F1826] font-semibold shadow-lg px-4 py-3 text-[14px]`}
  >
    <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.2-.4.2-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.1-1.2l-.4-.2Z" />
    </svg>
    <span className="hidden sm:inline">{en ? "Human support" : "Soporte humano"}</span>
  </a>
)
}
