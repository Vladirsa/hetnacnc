"use client"

import { useEffect, useLayoutEffect, useRef, useState } from "react"

import { usarAltoLibre } from "../usarAltoLibre"

import { cargarEnCotizador } from "@/lib/generador/aCotizador"
import { registroConPlan } from "@/lib/hetna/app-taller"

// Abre el Cotizador CNC rápido (public/hetna-cotizador/app.html) a todo lo
// ancho, debajo del encabezado de la tienda. Sólo en modo demostración: calcula
// en el navegador y no guarda nada. El modo "cuenta" (guardaba en el esquema
// viejo taller.*) se retiró: las cotizaciones de los talleres viven en la app
// del Cotizador (Supabase). Si alguien quiere guardar, el modal de la app lo
// manda a registrarse.

type Modo = "demo"

/** Marca en sessionStorage: la demo estaba abierta cuando el taller se fue a registrarse. */
export const DEMO_ABIERTA = "hetna-demo-abierta"

declare global {
  interface Window {
    HETNA_PUENTE?: Record<string, unknown>
  }
}

export const CotizadorEmbebido = ({
  modo,
  locale,
  onCerrar,
  servicio,
}: {
  modo: Modo
  locale: string
  onCerrar?: () => void
  /** Servicio con que arranca la demo (ronda 7: los talleres de router abrían en láser) */
  servicio?: "router" | "plasma" | "laser"
}) => {
  const [listo, setListo] = useState(false)
  // Con la demo abierta en celular se ocultan el encabezado y la barra inferior
  // de la tienda: quedaban dos barras y dos botones "Cotizar" (ronda 5). La app
  // trae su propio botón "Cerrar". Va antes de medir el alto libre.
  useLayoutEffect(() => {
    const html = document.documentElement
    html.classList.add("hetna-app-abierta")
    return () => html.classList.remove("hetna-app-abierta")
  }, [])
  const cajaRef = usarAltoLibre<HTMLDivElement>()
  const marcoRef = useRef<HTMLIFrameElement>(null)

  useEffect(() => {
    const aqui = `/${locale}/servicios/cotizador-cnc`
    window.HETNA_PUENTE = {
      modo,
      servicio: servicio || "router",
      whatsappHetna: "522217076014",
      irA: (destino: string) => {
        if (destino === "cerrar" && onCerrar) return onCerrar()
        const rutas: Record<string, string> = {
          tienda: `/${locale}`,
          // Para guardar cotizaciones: la app del Cotizador (la demo no guarda).
          // Con el plan, el registro explica los 14 días (ronda 4, dic 2026).
          registro: registroConPlan("prueba"),
          entrar: `/${locale}/login?volver=${encodeURIComponent(aqui)}`,
          cuenta: `/${locale}/user`,
        }
        if (destino === "registro" || destino === "entrar") {
          // Al regresar con "atrás" se vuelve a abrir la demo con lo que probó
          try {
            sessionStorage.setItem(DEMO_ABIERTA, String(Date.now()))
            window.history.replaceState(window.history.state, "", `${aqui}#demo`)
          } catch {
            /* sin almacenamiento */
          }
        }
        window.location.href = rutas[destino] || `/${locale}`
      },
    }
    setListo(true)
    return () => {
      delete window.HETNA_PUENTE
    }
  }, [modo, locale, onCerrar, servicio])

  return (
    <div ref={cajaRef} className="w-full bg-[#EEF0F3]" aria-label="Cotizador CNC">
      <style>{`@media (max-width:1023px){html.hetna-app-abierta header[data-testid="header"],html.hetna-app-abierta nav.fixed.bottom-0,html.hetna-app-abierta [data-boton-menu-fijo],html.hetna-app-abierta [data-burbuja-whatsapp]{display:none!important}}`}</style>
      {listo && (
        <iframe
          ref={marcoRef}
          src="/hetna-cotizador/app.html?v=10"
          title="Cotizador CNC de HetNa"
          className="w-full h-full border-0 block"
          allow="clipboard-write; web-share"
          // si llega un archivo desde el Generador 2D y 3D, se carga solo
          onLoad={() => marcoRef.current && cargarEnCotizador(marcoRef.current)}
        />
      )}
    </div>
  )
}
