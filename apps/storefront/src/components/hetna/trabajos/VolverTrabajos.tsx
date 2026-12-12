"use client"

import { useEffect, useState } from "react"
import { usePathname, useSearchParams } from "next/navigation"
import { T } from "@/components/hetna/i18n/Idioma"

const CLAVE = "hetna:trabajos-url"

// Ronda 17: al volver del detalle de un trabajo se perdían los filtros del
// tablero. El tablero guarda su URL (con filtros) y el detalle vuelve a ella.
export function RecordarTrabajos() {
  const ruta = usePathname()
  const sp = useSearchParams()
  useEffect(() => {
    try {
      const q = sp?.toString()
      sessionStorage.setItem(CLAVE, `${ruta}${q ? `?${q}` : ""}`)
    } catch {}
  }, [ruta, sp])
  return null
}

export function VolverTrabajos({ pais }: { pais: string }) {
  const [href, setHref] = useState(`/${pais}/trabajos`)
  useEffect(() => {
    try {
      const u = sessionStorage.getItem(CLAVE)
      if (u && /\/trabajos(\?|$)/.test(u)) setHref(u)
    } catch {}
  }, [])
  return (
    <a href={href} className="inline-flex min-h-[44px] items-center text-sm font-semibold text-[#C2560A]">
      <T>← Todos los trabajos abiertos</T>
    </a>
  )
}
