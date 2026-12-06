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

// `destino`: id del bloque al que lleva y que, mientras se ve en pantalla, la
// esconde. Con taller propio es la LISTA de talleres (prueba 2 con 20
// celulares, dic 2026: "Elegir taller" llevaba a otro botón y la barra tapaba
// la lista). Sin destino, el ancla #compra-principal.
export function BarraCompraFija({
  titulo,
  precio,
  accion = "Comprar",
  destino = "compra-principal",
}: {
  titulo: string
  precio: string | null
  accion?: string
  destino?: string
}) {
  const [visible, setVisible] = useState(false)

  // Se esconde mientras se ve el bloque de compra o el destino (una lista alta:
  // basta con que asome)
  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return
    const ids = Array.from(new Set(["compra-principal", destino]))
    const els = ids.map((id) => document.getElementById(id)).filter((e): e is HTMLElement => !!e)
    if (!els.length) return
    const viendo = new Map<Element, boolean>()
    const obs = new IntersectionObserver(
      (entradas) => {
        entradas.forEach((e) => viendo.set(e.target, e.isIntersecting))
        setVisible(![...viendo.values()].some(Boolean))
      },
      { rootMargin: "0px 0px -80px 0px" }
    )
    els.forEach((e) => obs.observe(e))
    return () => obs.disconnect()
  }, [destino])

  const ir = () => {
    const ancla = document.getElementById(destino)
    if (!ancla) return
    const reducir = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
    ancla.scrollIntoView({ behavior: reducir ? "auto" : "smooth", block: destino === "compra-principal" ? "center" : "start" })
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
