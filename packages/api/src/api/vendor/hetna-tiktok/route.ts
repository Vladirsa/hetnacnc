// Panel del taller > TikTok (lib/tiktok.ts y lib/tiktok-directo.ts). El taller
// siempre sale de la sesión (seller_context), nunca del cuerpo de la petición.
//   GET  /vendor/hetna-tiktok                    -> { disponible, conectado, usuario, auditada, publicaciones }
//   POST /vendor/hetna-tiktok { accion: "conectar" }                 -> { url }
//                             { accion: "conectar_celular" }         -> { url } para otro aparato (sólo talleres de Sandbox)
//                             { accion: "terminar", code, state }    -> termina la conexión con ESTA sesión
//                             { accion: "desconectar" }
//                             { accion: "creador" }                  -> lo que TikTok permite hoy a la cuenta
//                             { accion: "subir", nombre, bytes, derechos } | "subida_lista" | "subida_cancelar"
//                             { accion: "publicar", id, ... } | { accion: "borrador", id }
//   PUT  /vendor/hetna-tiktok?id=…&desde=N       cuerpo = parte del video (octet-stream, hasta 8 MB)
import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

import { cifradoListo } from "../../../lib/cifrado-llaves"
import { conectarConCodigo, desconectarTikTok, duenoDeTaller, ligaConectar } from "../../../lib/tiktok"
import { exigirPerfil, perfilTikTok } from "../../../lib/tiktok-perfil"
import { accionTikTok, estadoPanel, recibirParte, respuestaError, tiktokAuditada } from "../../../lib/tiktok-directo"
import { ErrorTikTok } from "../../../lib/tiktok-errores"

const atender = (f: (knex: any, dueno: string, req: AuthenticatedMedusaRequest, sellerId: string) => Promise<unknown>) => async (req: AuthenticatedMedusaRequest, res: MedusaResponse) => {
  const sellerId = (req as any).seller_context?.seller_id as string | undefined
  if (!sellerId) return res.status(401).json({ message: "Vuelve a iniciar sesión.", message_en: "Please sign in again." })
  try {
    const knex = req.scope.resolve(ContainerRegistrationKeys.PG_CONNECTION)
    // Los talleres de prueba van con Sandbox; todos los demás, con producción
    res.json(await f(knex, await duenoDeTaller(knex, sellerId), req, sellerId))
  } catch (e) {
    const r = respuestaError(e)
    if (r.estado === 500) (req.scope.resolve(ContainerRegistrationKeys.LOGGER) as any).error(`[tiktok] panel del taller: ${(e as Error).message}`)
    res.status(r.estado).json(r.cuerpo)
  }
}

export const GET = atender(async (knex, dueno, _req, sellerId) => {
  const e = await estadoPanel(knex, dueno)
  // Con la auditoría aprobada: perfil completo, liga opcional y visitas (lib/tiktok-perfil.ts)
  const perfil = tiktokAuditada(dueno) ? await perfilTikTok(knex, sellerId) : null
  return { ...e, perfil, disponible: e.disponible && cifradoListo() }
})

export const POST = atender(async (knex, dueno, req, sellerId) => {
  const b = (req.body || {}) as Record<string, any>
  if (["conectar", "subir"].includes(b.accion) && tiktokAuditada(dueno)) exigirPerfil((await perfilTikTok(knex, sellerId))?.faltan || [])
  if (b.accion === "conectar") return { url: await ligaConectar(knex, dueno) }
  if (b.accion === "conectar_celular") return { url: await ligaConectar(knex, dueno, true) }
  if (b.accion === "terminar") {
    const code = String(b.code || "").slice(0, 600)
    const state = String(b.state || "")
    if (!code || !/^t[a-f0-9]{32}$/.test(state)) throw new ErrorTikTok("faltan_datos", { es: "Faltan datos de TikTok. Vuelve a conectar.", en: "TikTok’s response is incomplete. Connect again." })
    return conectarConCodigo(knex, code, state, dueno)
  }
  if (b.accion === "desconectar") {
    await desconectarTikTok(knex, dueno)
    return { ok: true }
  }
  return accionTikTok(knex, dueno, b)
})

export const PUT = atender((knex, dueno, req) => recibirParte(knex, dueno, req))
