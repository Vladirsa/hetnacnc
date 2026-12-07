"use client"

import { useState } from "react"

import { T, useT } from "@/components/hetna/i18n/Idioma"
import { pedirLigaCafe } from "@/lib/cafe/acciones"

// "Invítanos un café": donativo voluntario después de una descarga.
//   tarjeta  va dentro de la página (Mis descargas, /cafe, ficha gratis).
//   banner   fijo abajo, se cierra con "Ahora no" (estudios 2D/3D).
// Cada botón pide al API la liga de Mercado Pago y manda ahí al visitante.
const MONTOS = [20, 50, 100, 200] as const

export function InvitaCafe({ variante = "tarjeta", onCerrar, children }: { variante?: "tarjeta" | "banner"; onCerrar?: () => void; children?: React.ReactNode }) {
  const t = useT()
  const [cargando, setCargando] = useState<number | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [cerrado, setCerrado] = useState(false)

  if (cerrado) return null

  const cerrar = () => {
    setCerrado(true)
    onCerrar?.()
  }

  const donar = async (monto: number) => {
    setCargando(monto)
    setError(null)
    const r = await pedirLigaCafe(monto)
    if (r.ok) {
      window.location.href = r.url
      return
    }
    setCargando(null)
    setError(r.mensaje)
  }

  const contenido = (
    <>
      <div className="flex items-start gap-3">
        <span className="text-[28px] leading-none" aria-hidden="true">☕</span>
        <div className="min-w-0 flex-1">
          <p className="m-0 text-[16px] font-bold text-white"><T>¿Te sirvió? Invítanos un café</T></p>
          <p className="m-0 mt-1 text-[13.5px] leading-relaxed text-[#C9D2E0]">
            <T>HETNA es gratis para ti. Con tu donativo seguimos creciendo y sumando más herramientas y diseños gratis para la comunidad CNC.</T>
          </p>
        </div>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {MONTOS.map((m) => (
          <button
            key={m}
            type="button"
            onClick={() => void donar(m)}
            disabled={cargando !== null}
            className="rounded-[10px] bg-gradient-to-r from-[#F07A1A] to-[#E0480F] px-4 py-2 text-[14px] font-bold text-white hover:brightness-110 disabled:opacity-60"
          >
            {cargando === m ? t("Abriendo…") : `$${m} MXN`}
          </button>
        ))}
        <button
          type="button"
          onClick={cerrar}
          className="ml-auto px-2 py-2 text-[13px] font-medium text-[#8A97AB] underline hover:text-white"
        >
          <T>Ahora no</T>
        </button>
      </div>
      {error && <p className="m-0 mt-2 text-[13px] font-semibold text-[#FF9C8A]">{error}</p>}
      <p className="m-0 mt-2 text-[11.5px] text-[#8A97AB]"><T>Pago seguro con Mercado Pago. Es voluntario y no es una compra.</T></p>
    </>
  )

  if (variante === "banner") {
    return (
      <div
        role="dialog"
        aria-label={t("Invítanos un café")}
        className="fixed inset-x-3 bottom-[calc(76px+env(safe-area-inset-bottom))] z-[60] mx-auto max-h-[55vh] md:bottom-3 md:max-h-[85vh] max-w-[560px] overflow-y-auto rounded-[16px] border border-[#C2560A]/60 bg-[#12161D] p-4 shadow-[0_12px_40px_rgba(0,0,0,0.55)]"
      >
        <button
          type="button"
          onClick={cerrar}
          aria-label={t("Cerrar")}
          className="absolute right-2 top-2 grid h-7 w-7 place-items-center rounded-full text-[#8A97AB] hover:bg-white/10 hover:text-white"
        >
          ×
        </button>
        {contenido}
        {children}
      </div>
    )
  }

  return (
    <section aria-label={t("Invítanos un café")} className="rounded-[16px] border border-[#C2560A]/50 bg-[#12161D] p-4">
      {contenido}
      {children}
    </section>
  )
}
