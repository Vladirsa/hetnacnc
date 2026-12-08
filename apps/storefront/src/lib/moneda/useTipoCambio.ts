"use client"
import { useEffect, useState } from "react"
import { esLocaleUsd, type TipoCambio } from "./formato"

let cache: Promise<TipoCambio | null> | null = null

/** Tipo de cambio para /us (null en otros locales o si falla). */
export function useTipoCambio(locale?: string | null): TipoCambio | null {
  const [tc, setTc] = useState<TipoCambio | null>(null)
  useEffect(() => {
    if (!esLocaleUsd(locale)) return
    cache ??= fetch("/api/pub/tipo-cambio").then((r) => (r.ok ? r.json() : null)).catch(() => null)
    let vivo = true
    cache.then((v) => vivo && setTc(v))
    return () => { vivo = false }
  }, [locale])
  return tc
}
