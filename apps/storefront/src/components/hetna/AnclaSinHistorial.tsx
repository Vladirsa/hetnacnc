"use client"
import type { AnchorHTMLAttributes, MouseEvent } from "react"

// Enlace a una sección de la misma página (#registro, #comisiones…) que no
// agrega una entrada al historial. Con <a href="#x"> normal, «Atrás» cambiaba
// la URL pero dejaba la pantalla en otra sección y había que tocar Atrás dos
// veces para salir (ronda 3, Jorge en /talleres/unete).
export function AnclaSinHistorial({ href, onClick, ...resto }: AnchorHTMLAttributes<HTMLAnchorElement> & { href: `#${string}` }) {
  const ir = (e: MouseEvent<HTMLAnchorElement>) => {
    onClick?.(e)
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return
    const destino = document.getElementById(decodeURIComponent(href.slice(1)))
    if (!destino) return
    e.preventDefault()
    const suave = !window.matchMedia("(prefers-reduced-motion: reduce)").matches
    destino.scrollIntoView({ behavior: suave ? "smooth" : "auto", block: "start" })
    // La URL muestra la sección (para compartirla) sin sumar un paso al historial
    history.replaceState(history.state, "", href)
  }
  return <a href={href} onClick={ir} {...resto} />
}
