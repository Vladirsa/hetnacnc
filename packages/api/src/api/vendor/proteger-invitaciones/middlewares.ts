// Aceptar una invitación de miembro de taller (Mercur) sólo con la cuenta del correo
// invitado (auditoría run-1, toma de cuenta entre talleres).
//
// El flujo de Mercur hace upsert del miembro por invite.email y escribe ese member_id
// en la identidad de quien llama, sin comparar correos. Con el token de una invitación
// que él mismo creó, un taller podía quedarse con la cuenta de miembro de otra persona.
// Aquí exigimos que:
//   - la identidad de quien llama tenga el correo invitado, y
//   - si ya existe un miembro con ese correo, que quien llama YA sea ese miembro.
import type {
  MedusaNextFunction,
  MedusaRequest,
  MedusaResponse,
  MiddlewareRoute,
} from "@medusajs/framework/http"
import { authenticate } from "@medusajs/framework/http"
import { Modules } from "@medusajs/framework/utils"
import { MercurModules } from "@mercurjs/types"

type Identidad = {
  provider_identities?: { entity_id?: string | null; user_metadata?: Record<string, unknown> | null }[]
}

const norm = (s: unknown) => String(s || "").trim().toLowerCase()

// Correos que respaldan la identidad: emailpass usa el correo como entity_id;
// los proveedores sociales lo traen en user_metadata.email.
export function correosDeIdentidad(ident: Identidad | null | undefined): string[] {
  const out = new Set<string>()
  for (const p of ident?.provider_identities || []) {
    if (String(p.entity_id || "").includes("@")) out.add(norm(p.entity_id))
    const m = p.user_metadata?.email
    if (typeof m === "string" && m.includes("@")) out.add(norm(m))
  }
  return [...out]
}

export function motivoRechazoInvitacion(a: {
  correoInvitado: string
  correosQuienLlama: string[]
  actorId?: string | null
  miembroExistenteId?: string | null
}): string | null {
  const invitado = norm(a.correoInvitado)
  if (!invitado || !a.correosQuienLlama.includes(invitado)) {
    return "Esta invitación es para otro correo. Entra con la cuenta del correo invitado."
  }
  if (a.miembroExistenteId && a.actorId !== a.miembroExistenteId) {
    return "Ese correo ya tiene cuenta de taller. Inicia sesión con ella para aceptar la invitación."
  }
  return null
}

async function exigirCorreoInvitado(req: MedusaRequest, res: MedusaResponse, next: MedusaNextFunction) {
  const ctx = (req as unknown as { auth_context?: { auth_identity_id?: string; actor_id?: string } }).auth_context
  const token = (req.body as { invite_token?: unknown } | undefined)?.invite_token
  if (!ctx?.auth_identity_id || typeof token !== "string") return next() // la ruta original responde el error
  const sellers = req.scope.resolve(MercurModules.SELLER) as any
  let invite: { email?: string }
  try {
    invite = await sellers.validateMemberInviteToken(token)
  } catch {
    return next() // token inválido o vencido: la ruta original responde el error
  }
  const auth = req.scope.resolve(Modules.AUTH) as any
  const ident = await auth.retrieveAuthIdentity(ctx.auth_identity_id, { relations: ["provider_identities"] })
  const [existente] = await sellers.listMembers({ email: invite.email }, { take: 1 })
  const motivo = motivoRechazoInvitacion({
    correoInvitado: String(invite.email || ""),
    correosQuienLlama: correosDeIdentidad(ident),
    actorId: ctx.actor_id || null,
    miembroExistenteId: existente?.id || null,
  })
  if (motivo) return res.status(403).json({ type: "not_allowed", message: motivo })
  next()
}

export const vendorProtegerInvitacionesMiddlewares: MiddlewareRoute[] = [
  {
    method: ["POST"],
    matcher: "/vendor/members/invites/accept",
    middlewares: [authenticate("member", ["session", "bearer"], { allowUnregistered: true }), exigirCorreoInvitado],
  },
]
