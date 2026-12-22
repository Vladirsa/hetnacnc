"use client"

// Campo «Grosor real» (Un mueble): el tablero «de 18» casi nunca mide 18.0. Aquí se
// escribe lo que marca el vernier y el mueble se recalcula con esa medida.
import { useEffect, useState } from "react"

import { T, useT } from "@/components/hetna/i18n/Idioma"
import { GROSOR_REAL, grosorRealValido } from "@/lib/muebles/estudio"

type Props = {
  nominal: number
  /** grosor medido vigente (undefined = se usa el nominal) */
  real: number | undefined
  /** undefined quita el grosor medido y vuelve al nominal */
  alCambiar: (real: number | undefined) => void
}

export function GrosorReal({ nominal, real, alCambiar }: Props) {
  const t = useT()
  const [texto, setTexto] = useState(real !== undefined ? String(real) : "")
  const [fuera, setFuera] = useState(false)
  useEffect(() => {
    setTexto(real !== undefined ? String(real) : "")
    setFuera(false)
  }, [real, nominal])

  const min = Math.round((nominal - GROSOR_REAL.tolerancia) * 10) / 10
  const max = Math.round((nominal + GROSOR_REAL.tolerancia) * 10) / 10
  const aplicar = () => {
    const limpio = texto.trim().replace(",", ".")
    if (!limpio) {
      setFuera(false)
      if (real !== undefined) alCambiar(undefined)
      return
    }
    const v = Number.parseFloat(limpio)
    if (Number.isFinite(v) && Math.round(v * 10) / 10 === nominal) {
      setFuera(false)
      setTexto("")
      if (real !== undefined) alCambiar(undefined)
      return
    }
    const ok = grosorRealValido(nominal, v)
    if (ok === undefined) {
      setFuera(true)
      return
    }
    setFuera(false)
    setTexto(String(ok))
    if (ok !== real) alCambiar(ok)
  }

  return (
    <div className="flex flex-col gap-1">
      <label className="flex items-center justify-between gap-2 text-[12.5px] text-white/70">
        <span>
          <T>Grosor real (medido)</T>
        </span>
        <span className="flex items-baseline gap-1 font-mono text-white">
          <input
            type="text"
            inputMode="decimal"
            value={texto}
            placeholder={nominal.toFixed(1)}
            onChange={(e) => setTexto(e.target.value)}
            onBlur={aplicar}
            onKeyDown={(e) => {
              if (e.key === "Enter") (e.target as HTMLInputElement).blur()
            }}
            aria-label={t("Grosor real del tablero en milímetros")}
            aria-invalid={fuera}
            className={`h-[34px] w-[64px] rounded-[7px] border bg-transparent px-2 text-right text-[13px] outline-none focus:border-[#F07A1A] ${fuera ? "border-[#F25C54]" : real !== undefined ? "border-[#F07A1A]/60" : "border-white/15"}`}
          />
          <span className="text-[11px] text-white/40">mm</span>
        </span>
      </label>
      {fuera ? (
        <p className="m-0 text-[11px] leading-snug text-[#F25C54]" role="alert">
          {t("Debe estar entre")} {min} {t("y")} {max} mm. <T>Si tu tablero es otro, elige su grosor arriba.</T>
        </p>
      ) : (
        <p className="m-0 text-[11px] leading-snug text-white/40">
          {real !== undefined ? <T>Las piezas, ranuras y barrenos ya salen para este grosor.</T> : <T>Mide tu tablero con vernier: casi nunca mide el número exacto.</T>}
        </p>
      )}
    </div>
  )
}
