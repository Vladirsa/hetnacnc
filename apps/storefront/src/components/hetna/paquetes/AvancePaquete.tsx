"use client"

// En el carrito: cómo va «Arma tu paquete» y cuánto falta para el siguiente
// descuento (lo cuenta el servidor, /store/paquetes). No sale si está apagado
// o si el carrito no lleva ningún producto que cuente.
import { useEffect, useState } from "react"

import { T } from "@/components/hetna/i18n/Idioma"
import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"
import { type ReglasPaquete, reglasPaquete } from "@/lib/paquetes/acciones"

export function AvancePaquete({ llave }: { llave: string }) {
  const [r, setR] = useState<ReglasPaquete | null>(null)
  useEffect(() => {
    let vivo = true
    reglasPaquete(true).then((x) => vivo && setR(x))
    return () => {
      vivo = false
    }
  }, [llave])

  const e = r?.estado
  if (!r?.activo || !e || e.contados === 0) return null
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-[12px] border border-[#F0D9C4] bg-[#FFF7EF] px-4 py-3 text-[14px] text-[#142033]">
      <p className="m-0">
        <b><T>Paquete HETNA:</T></b> {e.contados} <T>productos</T>
        {e.pct > 0 && (
          <>
            {" · "}
            <b>−{e.pct}%</b> <T>aplicado</T>
          </>
        )}
        {e.siguiente && (
          <>
            {" · "}
            <T>Agrega</T> {e.siguiente.faltan} <T>más para</T> −{e.siguiente.pct}%
          </>
        )}
      </p>
      <LocalizedClientLink href="/paquetes" className="text-[13.5px] font-semibold text-[#B34D07] hover:underline">
        <T>Arma tu paquete →</T>
      </LocalizedClientLink>
    </div>
  )
}
