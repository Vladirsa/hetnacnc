"use client"

import { useEffect } from "react"
import { usePathname } from "next/navigation"

// Cierra los menus del celular y quita el foco al navegar a otra pagina.
export const CerrarMenus = () => {
  const ruta = usePathname()
  useEffect(() => {
    document
      .querySelectorAll<HTMLInputElement>("input[data-menu-movil]")
      .forEach((i) => {
        i.checked = false
      })
    // Ronda 18 (tomas): el acordeón del menú quedaba abierto al reabrirlo
    document.querySelectorAll<HTMLDetailsElement>("[data-menu-panel] details[open]").forEach((d) => {
      d.open = false
    })
    // Ronda 18 (lupita): la página de resultados a veces no se desplazaba;
    // quedaba el bloqueo de scroll de un panel cerrado al navegar.
    document.body.style.overflow = ""
    document.documentElement.style.overflow = ""
    ;(document.activeElement as HTMLElement | null)?.blur?.()
  }, [ruta])
  return null
}
