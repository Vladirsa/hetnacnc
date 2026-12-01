"use client"

// Barra fija de compra en la ficha, sólo en celular (reglas de Apple, 1 dic
// 2026: la acción principal siempre a la mano). En el celular el precio y el
// botón quedaban debajo de la foto, fuera de la primera pantalla.
//
// No compra por su cuenta: lleva al bloque de compra de la ficha (#compra-principal),
// donde se escoge cantidad, taller o color. Así no hay dos caminos de compra que
// puedan contradecirse. Sale cuando ese bloque no está en pantalla y se quita
// cuando el cliente ya lo está viendo.
import { useEffect, useState } from "react"

import { T } from "@/components/hetna/i18n/Idioma"

export function BarraCompraFija({ titulo, precio, accion = "Comprar" }: { titulo: string; precio: string | null; accion?: string }) {
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    const ancla = document.getElementById("compra-principal")
    if (!ancla || typeof IntersectionObserver === "undefined") return
    const obs = new IntersectionObserver(([e]) => setVisible(!e.isIntersecting), { rootMargin: "0px 0px -80px 0px" })
    obs.observe(ancla)
    return () => obs.disconnect()
  }, [])

  const ir = () => {
    const ancla = document.getElementById("compra-principal")
    if (!ancla) return
    const reducir = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
    ancla.scrollIntoView({ behavior: reducir ? "auto" : "smooth", block: "center" })
  }

  if (!precio) return null
  return (
    <div
      aria-hidden={!visible}
      className={`fixed inset-x-0 z-30 border-t border-[#E7E4DC] bg-white/90 backdrop-blur-md transition-[opacity,transform] duration-200 md:hidden ${
        visible ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-2 opacity-0"
      }`}
      style={{ bottom: "calc(58px + env(safe-area-inset-bottom))" }}
    >
      <div className="flex items-center gap-3 px-4 py-2.5">
        <div className="min-w-0 flex-1">
          <p className="m-0 truncate text-[12.5px] text-[#4A4A44]">
            <T>{titulo}</T>
          </p>
          <p className="m-0 text-[18px] font-extrabold leading-tight tracking-[-0.01em] text-[#B34D07]">{precio}</p>
        </div>
        <button
          type="button"
          tabIndex={visible ? 0 : -1}
          onClick={ir}
          className="shrink-0 rounded-[12px] bg-[#C2560A] px-5 py-3 text-[15px] font-bold text-white transition-colors active:bg-[#A9480A]"
        >
          <T>{accion}</T>
        </button>
      </div>
    </div>
  )
}
