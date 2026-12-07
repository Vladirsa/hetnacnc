"use client"
// Botón ☰ de respaldo en la fila del buscador (celular). Al bajar, la barra
// principal con el menú se oculta (OcultarAlBajar) y sólo regresaba casi hasta
// arriba: el menú desaparecía (ronda 4 con 20 celulares, Lupita). Este botón
// aparece cuando la barra ya se ocultó y abre el MISMO menú (label del
// checkbox #mm-menu de MenuMovil), así que no hay un segundo menú.
import { T } from "@/components/hetna/i18n/Idioma"
import { useEffect, useState } from "react"

export function BotonMenuFijo() {
  const [visible, setVisible] = useState(false)
  useEffect(() => {
    let cuadro = 0
    const revisar = () => {
      cancelAnimationFrame(cuadro)
      cuadro = requestAnimationFrame(() => setVisible(window.scrollY > 140))
    }
    revisar()
    window.addEventListener("scroll", revisar, { passive: true })
    return () => {
      cancelAnimationFrame(cuadro)
      window.removeEventListener("scroll", revisar)
    }
  }, [])
  if (!visible) return null
  return (
    <label
      htmlFor="mm-menu"
      className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-[10px] text-[#142033] active:bg-[#F4F1EA] lg:hidden"
    >
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
        <path d="M4 6h16M4 12h16M4 18h16" />
      </svg>
      <span className="sr-only"><T>Abrir menú</T></span>
    </label>
  )
}
