"use client"

import { useEffect, useState } from "react"
import { AnclaSinHistorial } from "@/components/hetna/AnclaSinHistorial"
import { T } from "@/components/hetna/i18n/Idioma"

// Ronda 18 (fernando): en /talleres/unete el formulario queda al ~80% de una
// página muy larga. Botón fijo en el celular que lleva al registro y se
// esconde cuando el formulario ya está en pantalla.
export function BotonFijoRegistro() {
  const [visible, setVisible] = useState(true)
  useEffect(() => {
    // Ronda 19 (fernando): también se esconde cuando otro botón de registro
    // está en pantalla (arriba se veían dos a la vez).
    const r = document.getElementById("registro")
    if (!r || typeof IntersectionObserver === "undefined") return
    const otros = Array.from(document.querySelectorAll<HTMLElement>('a[href$="#registro"]:not([data-fijo-registro])'))
    const vistos = new Set<Element>()
    const obs = new IntersectionObserver((es) => {
      es.forEach((e) => (e.isIntersecting ? vistos.add(e.target) : vistos.delete(e.target)))
      setVisible(vistos.size === 0)
    })
    ;[r, ...otros].forEach((el) => obs.observe(el))
    return () => obs.disconnect()
  }, [])
  if (!visible) return null
  return (
    <AnclaSinHistorial
      href="#registro"
      data-fijo-registro=""
      className="fixed inset-x-4 bottom-[calc(76px+env(safe-area-inset-bottom))] z-40 flex min-h-[48px] items-center justify-center rounded-xl bg-[#C2560A] font-bold text-white shadow-lg lg:hidden"
    >
      <T>Registrar mi taller</T>
    </AnclaSinHistorial>
  )
}
