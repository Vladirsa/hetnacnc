import "server-only"
import type { TipoCambio } from "./formato"

// USD→MXN automático. Orden: Banxico SIE (si hay BANXICO_TOKEN, serie
// SF43718 = FIX) → open.er-api.com (gratis, sin llave) → env
// TIPO_CAMBIO_USD_MXN → último valor obtenido en este proceso.
// Cache de 12 h con el fetch de Next (revalidate 43200).

const REVALIDAR = 43200
let ultimo: TipoCambio | null = null

async function deBanxico(token: string): Promise<TipoCambio | null> {
  const r = await fetch("https://www.banxico.org.mx/SieAPIRest/service/v1/series/SF43718/datos/oportuno", {
    headers: { "Bmx-Token": token, Accept: "application/json" },
    next: { revalidate: REVALIDAR },
  })
  if (!r.ok) return null
  const j: any = await r.json()
  const d = j?.bmx?.series?.[0]?.datos?.[0]
  const v = Number(String(d?.dato ?? "").replace(/,/g, ""))
  return v > 0 ? { mxnPorUsd: v, fecha: String(d?.fecha ?? ""), fuente: "Banxico FIX" } : null
}

async function deErApi(): Promise<TipoCambio | null> {
  const r = await fetch("https://open.er-api.com/v6/latest/USD", { next: { revalidate: REVALIDAR } })
  if (!r.ok) return null
  const j: any = await r.json()
  const v = Number(j?.rates?.MXN)
  if (!(v > 0) || j?.result !== "success") return null
  const fecha = j?.time_last_update_unix ? new Date(j.time_last_update_unix * 1000).toISOString().slice(0, 10) : ""
  return { mxnPorUsd: v, fecha, fuente: "ExchangeRate-API" }
}

export async function obtenerTipoCambio(): Promise<TipoCambio | null> {
  const token = process.env.BANXICO_TOKEN
  try {
    if (token) {
      const b = await deBanxico(token)
      if (b) return (ultimo = b)
    }
  } catch {}
  try {
    const e = await deErApi()
    if (e) return (ultimo = e)
  } catch {}
  const env = Number(process.env.TIPO_CAMBIO_USD_MXN)
  if (env > 0) return { mxnPorUsd: env, fecha: "", fuente: "configurado" }
  return ultimo
}
