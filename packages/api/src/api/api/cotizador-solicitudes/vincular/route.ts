// Liga del correo "Usa tu taller de HETNA desde la app" (lib/cotizador-activar.ts).
//   GET  ?s&u&e&t  -> página con el botón (no cambia nada: los antivirus del correo abren las ligas solos)
//   POST (s,u,e,t) -> liga el usuario de la app a la tienda
import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

import { LIGA_VINCULAR, ligarUsuario, pagina, vinculoValido } from "../../../../lib/cotizador-activar"
import { esc } from "../../../../lib/licitacion"

const p = (t: string) => `<p style="line-height:1.5;color:#40403A">${esc(t)}</p>`

function enviar(res: MedusaResponse, html: string, status = 200) {
  res.setHeader("Content-Type", "text/html; charset=utf-8")
  res.setHeader("Cache-Control", "no-store")
  res.status(status).send(html)
}

async function leer(req: MedusaRequest, d: Record<string, unknown>) {
  const knex = req.scope.resolve(ContainerRegistrationKeys.PG_CONNECTION) as any
  const id = String(d.s || "").slice(0, 80)
  if (!id) return null
  const t = await knex("seller").whereNull("deleted_at").where({ id }).first("id", "email", "name", "status").catch(() => null)
  if (!t || t.status === "suspended" || t.status === "terminated") return null
  return vinculoValido(d, t.email) ? { knex, t, u: String(d.u) } : null
}

const vencida = () => pagina("Esta liga ya no sirve", p("Venció o no es válida. Pídela otra vez desde la app del Cotizador: Solicitudes de clientes HETNA → Activar mi taller."))

export const GET = async (req: MedusaRequest, res: MedusaResponse) => {
  const q = (req.query || {}) as Record<string, unknown>
  const r = await leer(req, q)
  if (!r) return enviar(res, vencida(), 400)
  const campos = ["s", "u", "e", "t"].map((k) => `<input type="hidden" name="${k}" value="${esc(String(q[k] || ""))}">`).join("")
  enviar(
    res,
    pagina(
      "Usa tu taller desde la app",
      p(`Con esto la app del Cotizador podrá ver las solicitudes de los clientes y mandar tu precio como ${r.t.name || "tu taller"}.`) +
        `<form method="post" action="${esc(LIGA_VINCULAR)}">${campos}<button type="submit" style="background:#1F1F1B;color:#fff;border:0;border-radius:10px;padding:14px 22px;font-size:16px;cursor:pointer">Usar mi taller desde la app</button></form>`
    )
  )
}

export const POST = async (req: MedusaRequest, res: MedusaResponse) => {
  const r = await leer(req, (req.body || {}) as Record<string, unknown>)
  if (!r) return enviar(res, vencida(), 400)
  await ligarUsuario(r.knex, r.t.id, r.u)
  req.scope.resolve("logger").info(`[cotizador-activar] ${r.t.email} usa su taller desde la app`)
  enviar(res, pagina("Listo", p("Regresa a la app del Cotizador y abre otra vez Solicitudes de clientes HETNA.")))
}
