// POST /store/hetna-social/taller  (Bearer: el token de la red social, actor «member»)
// Entrada al panel de taller (/seller) con Google, Facebook o LinkedIn.
//
// Sólo ENTRA o UNE a un taller que ya existe; no crea talleres (el registro de un
// taller sigue en /seller con su correo, términos y datos):
//   - si la identidad ya está ligada a un miembro del taller → entra;
//   - si no, se busca el miembro con el MISMO correo que dio la red, y se une sólo
//     si la red verificó ese correo (Google siempre; LinkedIn si lo dice). Facebook
//     no verifica correos: con Facebook sólo entra quien ya la había unido.
// El correo sale de la identidad, nunca de lo que mande el navegador.
import { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"

import { PROVEEDORES_SOCIALES } from "../../../../lib/auth-social"

export const POST = async (req: AuthenticatedMedusaRequest, res: MedusaResponse) => {
  const idIdentidad = req.auth_context?.auth_identity_id
  if (!idIdentidad) return res.status(401).json({ message: "Sin sesión de la red social." })
  const auth: any = req.scope.resolve(Modules.AUTH)
  const knex = req.scope.resolve(ContainerRegistrationKeys.PG_CONNECTION) as any
  const logger = req.scope.resolve("logger") as any

  const identidad = await auth.retrieveAuthIdentity(idIdentidad, { relations: ["provider_identities"] })
  const pi = (identidad.provider_identities || []).find((p: any) => (PROVEEDORES_SOCIALES as readonly string[]).includes(p.provider))
  if (!pi) return res.status(400).json({ message: "Esta sesión no viene de una red social." })
  const meta = (pi.user_metadata || {}) as Record<string, any>
  const email = String(meta.email || "").trim().toLowerCase()
  const verificado = pi.provider === "google" ? true : meta.email_verified === true

  // Ya estaba unida a un miembro que sigue activo
  const idMiembro = identidad.app_metadata?.member_id as string | undefined
  if (idMiembro && (await knex("member").where({ id: idMiembro }).whereNull("deleted_at").first("id"))) return res.json({ accion: "entrar" })

  if (!email) return res.status(409).json({ message: "La red social no nos compartió tu correo. Entra con tu correo y contraseña." })
  const miembro = await knex("member").whereRaw("lower(email) = ?", [email]).whereNull("deleted_at").first("id")
  if (!miembro) return res.status(404).json({ message: `No hay un taller registrado con ${email}. Regístrate primero con tu correo y después podrás entrar con ${pi.provider}.` })
  if (!verificado)
    return res.status(409).json({ message: "Esa red no verificó tu correo, así que no podemos unirla a tu taller. Entra con tu correo y contraseña, o con Google." })

  await auth.updateAuthIdentities([{ id: identidad.id, app_metadata: { ...(identidad.app_metadata || {}), member_id: miembro.id } }])
  logger.info(`[social-taller] ${pi.provider} unida al miembro ${miembro.id}`)
  return res.json({ accion: "vincular" })
}
