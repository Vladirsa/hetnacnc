"use client"

import { useEffect } from "react"

import { recargarSiEsVersionVieja } from "@/lib/hetna/recarga-version"

// Red de seguridad para la página vieja tras un despliegue (ronda 4: 9 de 20).
// Cualquier llamada a una Server Action que ya no existe en el servidor y que
// nadie atrapó termina aquí: avisamos y recargamos una sola vez.
export function GuardiaVersion() {
  useEffect(() => {
    const alRechazo = (e: PromiseRejectionEvent) => {
      if (recargarSiEsVersionVieja(e.reason)) e.preventDefault()
    }
    const alError = (e: ErrorEvent) => {
      if (recargarSiEsVersionVieja(e.error ?? e.message)) e.preventDefault()
    }
    window.addEventListener("unhandledrejection", alRechazo)
    window.addEventListener("error", alError)
    return () => {
      window.removeEventListener("unhandledrejection", alRechazo)
      window.removeEventListener("error", alError)
    }
  }, [])
  return null
}
