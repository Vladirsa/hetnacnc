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
    const r = document.getElementById("registro")
    if (!r || typeof IntersectionObserver === "undefined") return
    const obs = new IntersectionObserver(([e]) => setVisible(!e.isIntersecting))
    obs.observe(r)
    return () => obs.disconnect()
  }, [])
  if (!visible) return null
  return (
    <AnclaSinHistorial
      href="#registro"
      className="fixed inset-x-4 bottom-[calc(76px+env(safe-area-inset-bottom))] z-40 flex min-h-[48px] items-center justify-center rounded-xl bg-[#C2560A] font-bold text-white shadow-lg lg:hidden"
    >
      <T>Registrar mi taller</T>
    </AnclaSinHistorial>
  )
}
