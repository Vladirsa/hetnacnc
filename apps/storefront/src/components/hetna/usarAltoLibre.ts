"use client"

import { useEffect, useRef } from "react"

// Para herramientas tipo app (Cotizador, Copiloto) que van DEBAJO del encabezado
// de la tienda: ocupan todo el alto que queda libre de la pantalla, sin tapar el encabezado.
export const usarAltoLibre = <T extends HTMLElement>() => {
  const ref = useRef<T>(null)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const html = document.documentElement
    const antes = html.style.overflow
    const ajustar = () => {
      const arriba = el.getBoundingClientRect().top + window.scrollY
      // La barra inferior del celular (MobileBottomNav) es fija: si no se resta,
      // tapa las pestañas y los botones del aviso de la app (ronda 4, dic 2026)
      // (es position:fixed, así que offsetParent no sirve: en escritorio va
      // con display:none y mide 0)
      const barra = document.querySelector<HTMLElement>("nav.fixed.bottom-0")
      const abajo = barra ? barra.getBoundingClientRect().height : 0
      el.style.height = `${Math.max(420, window.innerHeight - arriba - abajo)}px`
    }
    window.scrollTo(0, 0)
    html.style.overflow = "hidden"
    ajustar()
    window.addEventListener("resize", ajustar)
    const t = window.setTimeout(ajustar, 300) // por si el encabezado termina de cargar despues
    return () => {
      html.style.overflow = antes
      window.removeEventListener("resize", ajustar)
      window.clearTimeout(t)
    }
  }, [])
  return ref
}
