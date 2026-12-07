"use client"

// "¿Lo terminas después?": el cliente deja su correo o WhatsApp y el carrito
// queda a su nombre. No se manda nada al momento (así nadie puede usar esto
// para mandarle correos a otro): los recordatorios de carrito abandonado
// (correo a las 3 horas y al día siguiente, y WhatsApp) usan este dato.
import { useState } from "react"

import { T } from "@/components/hetna/i18n/Idioma"
import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"
import { guardarContactoCarrito } from "@/lib/data/cart"

export function GuardarCarrito() {
  const [abierto, setAbierto] = useState(false)
  const [valor, setValor] = useState("")
  const [estado, setEstado] = useState<"listo" | "guardando" | "hecho" | "error">("listo")

  if (estado === "hecho") {
    return (
      <p className="mt-4 rounded-[12px] border border-[#CFE3C8] bg-[#F3FAF0] px-4 py-3 text-[14px] text-[#2F5A23]" data-testid="cart-guardado">
        <T>Listo. Tu carrito queda guardado y te lo recordamos para que no lo pierdas.</T>
      </p>
    )
  }

  if (!abierto) {
    return (
      <button
        type="button"
        onClick={() => setAbierto(true)}
        className="mt-4 block text-[14px] font-semibold text-[#4A4943] underline hover:text-[#B34D07]"
        data-testid="cart-guardar-abrir"
      >
        <T>¿Lo terminas después? Te guardamos el carrito</T>
      </button>
    )
  }

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault()
    const v = valor.trim()
    setEstado("guardando")
    const ok = await guardarContactoCarrito(v.includes("@") ? { email: v } : { telefono: v })
    setEstado(ok ? "hecho" : "error")
  }

  return (
    <form onSubmit={enviar} className="mt-4 rounded-[12px] border border-[#E7E4DC] bg-white px-4 py-3" data-testid="cart-guardar">
      <label htmlFor="guardar-carrito" className="block text-[14px] font-bold text-[#1B1B18]">
        <T>Déjanos tu correo o WhatsApp y te recordamos tu carrito</T>
      </label>
      <div className="mt-2 flex flex-wrap gap-2">
        <input
          id="guardar-carrito"
          type="text"
          inputMode="email"
          autoComplete="email"
          maxLength={200}
          value={valor}
          onChange={(e) => {
            setValor(e.target.value)
            if (estado === "error") setEstado("listo")
          }}
          placeholder="correo@ejemplo.com o 10 dígitos"
          className="min-w-0 flex-1 rounded-[10px] border border-[#D6D3CA] px-3 py-2 text-[14px]"
        />
        <button
          type="submit"
          disabled={estado === "guardando" || !valor.trim()}
          className="rounded-[10px] bg-[#C2560A] px-4 py-2 text-[14px] font-bold text-white hover:bg-[#A84A08] disabled:opacity-60"
        >
          {estado === "guardando" ? <T>Guardando…</T> : <T>Guardar</T>}
        </button>
      </div>
      {estado === "error" && (
        <p className="mt-1.5 text-[13px] text-[#9B3225]" role="alert">
          <T>Revisa el dato: escribe un correo válido o un teléfono de 10 dígitos.</T>
        </p>
      )}
      <p className="mt-1.5 text-[12.5px] text-[#6B6A63]">
        <T>Puedes darte de baja cuando quieras.</T>{" "}
        <LocalizedClientLink href="/aviso-de-privacidad" className="underline">
          <T>Aviso de privacidad</T>
        </LocalizedClientLink>
      </p>
    </form>
  )
}
