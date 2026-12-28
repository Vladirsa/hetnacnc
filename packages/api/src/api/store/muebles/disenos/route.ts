// GET  /store/muebles/disenos?herramienta=mueble — los diseños guardados del cliente (sin los datos)
// POST /store/muebles/disenos — guarda uno nuevo o actualiza (con id)
import { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { z } from "@medusajs/framework/zod"

import { ErrorDiseno, HERRAMIENTAS, guardarDiseno, listarDisenos } from "../../../../lib/disenos-guardados"
import { MAX_DISENOS_GUARDADOS } from "../../../../lib/precios-diseno"
import { avisarN8n } from "../../../../lib/disenos-correos"
import { senaCuenta } from "../../../../lib/taller-muebles"

export const GET = async (req: AuthenticatedMedusaRequest, res: MedusaResponse) => {
  const h = typeof req.query.herramienta === "string" && (HERRAMIENTAS as readonly string[]).includes(req.query.herramienta) ? req.query.herramienta : undefined
  const disenos = await listarDisenos(req.scope, req.auth_context.actor_id, h)
  res.json({ ok: true, cuenta: senaCuenta(req.auth_context.actor_id), disenos, maximo: MAX_DISENOS_GUARDADOS })
}

const Cuerpo = z.object({
  id: z.string().regex(/^dis_[a-f0-9]{20}$/).optional(),
  clave: z.string().regex(/^p[a-z0-9]{1,39}$/).optional(),
  version: z.string().datetime().optional(),
  cuenta: z.string().max(40).optional(),
  // proyectos que ya estaban en el navegador y suben al entrar: no son clientes nuevos para el CRM
  sin_aviso: z.boolean().optional(),
  herramienta: z.enum(HERRAMIENTAS),
  nombre: z.string().trim().min(1).max(120),
  resumen: z.string().max(300).optional(),
  datos: z.record(z.string(), z.unknown()),
})

// el aviso a n8n lleva quién es el cliente (correo y nombre) para darle seguimiento
async function avisarDisenoNuevo(req: AuthenticatedMedusaRequest, d: { herramienta: string; nombre: string; resumen?: string }) {
  let email: string | null = null, nombre: string | null = null
  try {
    const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
    const { data: [c] } = await query.graph({ entity: "customer", fields: ["email", "first_name", "last_name"], filters: { id: req.auth_context.actor_id } })
    email = (c as { email?: string } | undefined)?.email || null
    nombre = [(c as { first_name?: string })?.first_name, (c as { last_name?: string })?.last_name].filter(Boolean).join(" ") || null
  } catch {
    // sin datos del cliente el aviso sale igual
  }
  await avisarN8n("diseno_guardado", { customer_id: req.auth_context.actor_id, email, nombre, herramienta: d.herramienta, nombre_diseno: d.nombre, resumen: d.resumen || null })
}

export const POST = async (req: AuthenticatedMedusaRequest, res: MedusaResponse) => {
  const d = Cuerpo.safeParse(req.body)
  if (!d.success) return res.status(400).json({ ok: false, mensaje: "Datos del diseño inválidos." })
  if (JSON.stringify(d.data.datos).length > 1_500_000) return res.status(413).json({ ok: false, mensaje: "El diseño es muy grande para guardarlo." })
  const { cuenta, sin_aviso, ...diseno } = d.data
  // entraron con otra cuenta en otra pestaña: lo de una no se guarda en la otra
  if (cuenta && cuenta !== senaCuenta(req.auth_context.actor_id)) return res.status(409).json({ ok: false, motivo: "otra_cuenta", mensaje: "La sesión es de otra cuenta." })
  try {
    const g = await guardarDiseno(req.scope, req.auth_context.actor_id, diseno)
    // un diseño nuevo es un cliente interesado: al CRM (n8n), sin esperar respuesta
    if (g.nuevo && !sin_aviso) void avisarDisenoNuevo(req, d.data)
    res.json({ ok: true, id: g.id, actualizado: g.actualizado })
  } catch (e) {
    if (e instanceof ErrorDiseno) return res.status(e.status).json({ ok: false, mensaje: e.message, motivo: e.motivo })
    throw e
  }
}
