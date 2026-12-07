"use client"

import { toast as sonnerToast } from "sonner"

import { CLAVE_RECARGA, debeRecargar, esAccionVieja } from "./accion-vieja"

function leerUltima(): number | null {
  try {
    const v = window.sessionStorage.getItem(CLAVE_RECARGA)
    return v === null ? null : Number(v)
  } catch {
    return null
  }
}

/**
 * Si el error es de una página vieja tras un despliegue, avisa y recarga una
 * sola vez (los formularios se restauran con useFormularioGuardado).
 * Devuelve true si va a recargar: quien llama no debe mostrar otro error.
 */
export function recargarSiEsVersionVieja(err: unknown, mensaje?: string): boolean {
  if (typeof window === "undefined" || !esAccionVieja(err)) return false
  const ahora = Date.now()
  if (!debeRecargar(leerUltima(), ahora)) return false
  try {
    window.sessionStorage.setItem(CLAVE_RECARGA, String(ahora))
  } catch {
    // sin sessionStorage (modo privado estricto): igual recargamos una vez
  }
  const ingles = (document.documentElement.lang || "").toLowerCase().startsWith("en")
  sonnerToast.info(mensaje || (ingles ? "We updated the site. Reloading…" : "Actualizamos el sitio. Recargando…"), {
    duration: 4000,
  })
  window.setTimeout(() => window.location.reload(), 900)
  return true
}
