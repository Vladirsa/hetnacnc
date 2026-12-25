// Publicar directo en el TikTok de HETNA desde el Social Hub: la misma pantalla
// y las mismas reglas que usan los talleres (lib/tiktok-directo.ts).
//   GET  -> { disponible, conectado, usuario, auditada, publicaciones, videos, sandbox }
//   POST { accion: "preparar", url } | "creador" | "subir" | "subida_lista" | "subida_cancelar" | "publicar" | "borrador"
//   PUT  ?id=…&desde=N  parte del video
//
// Con ?sandbox=1 todo es sobre la cuenta de prueba (TIKTOK_SANDBOX_CLIENT_KEY y
// _SECRET), que se guarda aparte de la conexión buena y sólo publica en «Sólo yo».
// Ahí también valen { accion: "conectar" } y { accion: "desconectar" }.
import { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

import { T_POST } from "../../../../../lib/social-hub"
import { desconectarTikTok, HETNA, ligaConectar, SANDBOX, tiktokConfigurado } from "../../../../../lib/tiktok"
import { visitasPorTaller } from "../../../../../lib/tiktok-perfil"
import { accionTikTok, estadoPanel, prepararDelHub, recibirParte, respuestaError, tiktokAuditada, videosDelHub } from "../../../../../lib/tiktok-directo"
import { ErrorTikTok } from "../../../../../lib/tiktok-errores"

const atender = (f: (knex: any, dueno: string, req: AuthenticatedMedusaRequest) => Promise<unknown>) => async (req: AuthenticatedMedusaRequest, res: MedusaResponse) => {
  try {
    const dueno = req.query?.sandbox === "1" ? SANDBOX : HETNA
    if (dueno === SANDBOX && !tiktokConfigurado(SANDBOX))
      throw new ErrorTikTok("sin_sandbox", { es: "Faltan TIKTOK_SANDBOX_CLIENT_KEY y TIKTOK_SANDBOX_CLIENT_SECRET en el .env del backend.", en: "The Sandbox keys are not configured on the server." })
    res.json(await f(req.scope.resolve(ContainerRegistrationKeys.PG_CONNECTION), dueno, req))
  } catch (e) {
    const r = respuestaError(e)
    if (r.estado === 500) (req.scope.resolve(ContainerRegistrationKeys.LOGGER) as any).error(`[tiktok] publicar directo: ${(e as Error).message}`)
    res.status(r.estado).json(r.cuerpo)
  }
}

export const GET = atender(async (knex, dueno) => ({ ...(await estadoPanel(knex, dueno)), videos: await videosDelHub(knex, T_POST), visitas_talleres: tiktokAuditada(dueno) ? await visitasPorTaller(knex, dueno) : [] }))

export const POST = atender(async (knex, dueno, req) => {
  const b = (req.body || {}) as Record<string, any>
  if (b.accion === "preparar") return prepararDelHub(knex, String(b.url || ""), String(b.titulo || ""), dueno)
  // La conexión buena se maneja donde siempre (/admin/hetna-social/tiktok)
  if (dueno === SANDBOX && b.accion === "conectar") return { url: await ligaConectar(knex, dueno) }
  if (dueno === SANDBOX && b.accion === "desconectar") {
    await desconectarTikTok(knex, dueno)
    return { ok: true }
  }
  return accionTikTok(knex, dueno, b)
})

export const PUT = atender((knex, dueno, req) => recibirParte(knex, dueno, req))
