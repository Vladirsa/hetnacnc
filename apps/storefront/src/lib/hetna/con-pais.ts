"use client"

import { useParams } from "next/navigation"

/**
 * Rutas fijas "/mx/…" al país de la página. En /us los enlaces saltaban a la
 * versión de México (ronda 3: el botón de CAM de 3 a 5 ejes abría /mx/cam/lab).
 */
export const conPais = (pais: string | undefined, ruta: string) =>
  pais && pais.toLowerCase() !== "mx" ? ruta.replace(/^\/mx(?=\/|$|\?|#)/, `/${pais.toLowerCase()}`) : ruta

/** País de la URL actual ("mx", "us"…), para usar con conPais. */
export function usePais(): string {
  const p = useParams<{ locale?: string }>()
  return (typeof p?.locale === "string" && p.locale) || "mx"
}
