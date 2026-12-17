import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

import { contarPasoAsistente, origenValido, pasoValido } from "../../../lib/asistente-embudo"
import { ipDeFirma } from "../../../lib/ip-firmada"

// Topes en memoria, como /store/herramienta-uso: es una estadística. Por IP
// firmada por la tienda: 60 pasos por hora; sin IP, un tope por paso y hora.
const HORA = 3600_000
const POR_IP = 60
const SIN_IP = 3000
const cubos = new Map<string, { n: number; desde: number }>()
function pasaTope(llave: string, tope: number, ahora = Date.now()) {
  if (cubos.size > 50_000) cubos.clear()
  const c = cubos.get(llave)
  if (!c || ahora - c.desde > HORA) {
    cubos.set(llave, { n: 1, desde: ahora })
    return true
  }
  return ++c.n <= tope
}

// POST /store/asistente-paso { paso, origen }: embudo del asistente de /cotizar
// (lib/asistente-embudo.ts). Nunca falla hacia afuera.
export const POST = async (req: MedusaRequest, res: MedusaResponse) => {
  const b = (req.body || {}) as Record<string, unknown>
  if (!pasoValido(b.paso)) return res.json({ ok: false })
  const origen = origenValido(b.origen)
  const ip = ipDeFirma(req.headers["x-hetna-ip"])
  if (ip ? !pasaTope(`ip:${ip}`, POR_IP) : !pasaTope(`p:${b.paso}`, SIN_IP)) return res.json({ ok: true })
  try {
    await contarPasoAsistente(req.scope.resolve(ContainerRegistrationKeys.PG_CONNECTION), b.paso, origen)
  } catch (e) {
    req.scope.resolve("logger").warn(`[asistente-paso] ${(e as Error).message}`)
  }
  res.json({ ok: true })
}
