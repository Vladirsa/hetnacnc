"use client"
// Agrega al carrito todos los productos de «Compra el juego completo».
import { useState } from "react"

import { T } from "@/components/hetna/i18n/Idioma"
import { useCartContext } from "@/components/providers"
import { toast } from "@/lib/helpers/toast"

export function BotonCompraJunto({ ofertas, total, locale }: { ofertas: string[]; total: number; locale: string }) {
  const { addToCart } = useCartContext()
  const [estado, setEstado] = useState<"" | "trabajando" | "listo">("")
  const agregar = async () => {
    if (estado === "trabajando") return
    setEstado("trabajando")
    try {
      for (const offerId of ofertas) await addToCart({ offerId, quantity: 1, countryCode: locale })
      setEstado("listo")
    } catch {
      setEstado("")
      toast.error({ title: "No se pudieron agregar todos. Intenta de nuevo." })
    }
  }
  return (
    <button
      type="button"
      onClick={agregar}
      disabled={estado === "trabajando"}
      className="rounded-[12px] bg-[#C2560A] px-5 py-2.5 text-[14.5px] font-bold text-white hover:bg-[#A9480A] disabled:opacity-60"
    >
      {estado === "listo" ? <T>✓ Agregados al carrito</T> : estado === "trabajando" ? <T>Agregando…</T> : <>Agregar los {total} al carrito</>}
    </button>
  )
}
