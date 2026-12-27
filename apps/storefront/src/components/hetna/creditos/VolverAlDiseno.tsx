"use client"

// Quien salió de su diseño a comprar créditos vuelve a él con un toque: en «Mis créditos» y en la
// página a la que regresa el pago. A dónde volver lo dejó guardado la herramienta al salir
// (lib/muebles/regreso.ts); si no hay nada guardado o ya es viejo, aquí no sale nada.
import { useEffect, useState } from "react"

import { T } from "@/components/hetna/i18n/Idioma"
import { leerRegreso, olvidarRegreso } from "@/lib/muebles/regreso"

/** La ruta del diseño que se dejó a medias (null mientras se lee o si no hay). */
export function useRegreso(): string | null {
  const [ruta, setRuta] = useState<string | null>(null)
  useEffect(() => setRuta(leerRegreso()?.ruta ?? null), [])
  return ruta
}

/** El botón solo, para ponerlo junto a otros (al volver de pagar). */
export function BotonVolverAlDiseno({ ruta, className, pagado }: { ruta: string; className?: string; /** ya pagó: al volver se olvida el atajo */ pagado?: boolean }) {
  return (
    <a href={ruta} className={className} onClick={pagado ? olvidarRegreso : undefined} data-testid="volver-al-diseno">
      <T>{pagado ? "Volver a mi diseño y bajar los archivos" : "← Volver a mi diseño"}</T>
    </a>
  )
}

/** El aviso de «Mis créditos»: sólo sale si se llegó desde una herramienta de diseño. */
export function VolverAlDiseno() {
  const ruta = useRegreso()
  if (!ruta) return null
  return (
    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-[12px] border border-[#F3C9A8] bg-[#FFF4EA] px-4 py-3 text-[14px] text-[#1B1B18]" data-testid="aviso-volver-al-diseno">
      <span><T>Venías de tu diseño. Con tus créditos listos, regresa a bajar los archivos.</T></span>
      <BotonVolverAlDiseno ruta={ruta} className="inline-flex min-h-[44px] items-center rounded-full bg-[#C2560A] px-5 font-semibold text-white hover:bg-[#A84A08]" />
    </div>
  )
}
