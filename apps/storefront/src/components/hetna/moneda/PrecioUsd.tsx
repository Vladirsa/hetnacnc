"use client"
import { useParams } from "next/navigation"
import { LEYENDA_COBRO_MXN, esLocaleUsd, soloUsd } from "@/lib/moneda/formato"
import { useTipoCambio } from "@/lib/moneda/useTipoCambio"

/**
 * En /us muestra el equivalente en USD de un precio (o rango) en MXN, con el
 * tipo de cambio del día. Fuera de /us no muestra nada.
 */
export function PrecioUsd({ mxn, hasta, className = "", nota = true, enLinea = false }: { mxn: number; hasta?: number; className?: string; nota?: boolean; /** Dentro de una línea de texto: sin salto ni leyenda */ enLinea?: boolean }) {
  const params = useParams() as { locale?: string } | null
  const locale = params?.locale
  const tc = useTipoCambio(locale)
  if (!esLocaleUsd(locale) || !tc) return null
  const a = soloUsd(mxn, locale, tc)
  const b = hasta != null ? soloUsd(hasta, locale, tc) : null
  if (!a) return null
  return (
    <span className={`${enLinea ? "ml-1 inline" : "block"} text-[13px] font-semibold text-[#1F4E8C] ${className}`}>
      {enLinea ? "(" : ""}≈ {a}{b ? ` – ${b}` : ""} USD{enLinea ? ")" : ""}
      {nota && !enLinea && <span className="block text-[11.5px] font-normal text-[#6B6A63]">{LEYENDA_COBRO_MXN} (1 USD = {tc.mxnPorUsd.toFixed(2)} MXN)</span>}
    </span>
  )
}
