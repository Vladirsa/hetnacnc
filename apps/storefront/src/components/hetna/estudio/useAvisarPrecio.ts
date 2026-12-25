"use client"

import { useEffect, useRef } from "react"

import { avisarUso } from "@/lib/generador/uso"

/**
 * Embudo de las herramientas: avisa «vio el precio» cuando la cifra de verdad
 * está en pantalla (en el celular suele quedar más abajo). La referencia va en
 * la línea del precio. ContarUsoHerramienta la cuenta una vez por sesión.
 */
export function useAvisarPrecio<E extends HTMLElement = HTMLDivElement>(hayPrecio: boolean) {
  const caja = useRef<E>(null)
  useEffect(() => {
    const el = caja.current
    if (!hayPrecio || !el) return
    if (typeof IntersectionObserver === "undefined") return avisarUso("precio")
    const io = new IntersectionObserver((es) => {
      if (es.some((e) => e.isIntersecting)) {
        avisarUso("precio")
        io.disconnect()
      }
    }, { threshold: 0.6 })
    io.observe(el)
    return () => io.disconnect()
  }, [hayPrecio])
  return caja
}
