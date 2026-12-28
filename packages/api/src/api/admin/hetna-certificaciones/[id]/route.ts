// POST /admin/hetna-certificaciones/:id  { accion: "aprobar" | "rechazar", motivo?, vigencia? }
// HETNA aprueba o rechaza una certificación. Al aprobar se publica en el
// perfil del taller y sube su posicionamiento (no su calificación).
// "rechazar" en una ya aprobada la retira del perfil. "vigencia" (AAAA-MM-DD)
// corrige la fecha que escribió el taller con la que dice el documento.
import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

import { CERT_CON_VIGENCIA, T_CERT, asegurarCertificaciones, nombreCert, sincronizarCertificacionesPerfil } from "../../../../lib/confianza"
import { VENDOR_URL, boton, esc, marco } from "../../../../lib/licitacion"
import { pushATalleres } from "../../../../lib/push"
import { sendEmail } from "../../../../lib/resend"

export const POST = async (req: AuthenticatedMedusaRequest, res: MedusaResponse) => {
  const knex = req.scope.resolve(ContainerRegistrationKeys.PG_CONNECTION) as any
  const logger = req.scope.resolve("logger") as any
  await asegurarCertificaciones(knex)
  const c = await knex(T_CERT).where({ id: String(req.params.id) }).first()
  if (!c) return res.status(404).json({ message: "No encontrada." })
  const b = (req.body || {}) as { accion?: string; motivo?: string; vigencia?: string }
  const motivo = String(b.motivo || "").trim().slice(0, 500)
  if (b.accion !== "aprobar" && b.accion !== "rechazar") return res.status(400).json({ message: "Acción no válida." })
  if (b.accion === "rechazar" && !motivo) return res.status(400).json({ message: "Escribe el motivo para que el taller sepa qué corregir." })
  const estado = b.accion === "aprobar" ? "aprobada" : "rechazada"
  const vigencia = /^\d{4}-\d{2}-\d{2}$/.test(String(b.vigencia || "")) && !Number.isNaN(Date.parse(String(b.vigencia))) ? String(b.vigencia) : null
  if (estado === "aprobada") {
    const hasta = vigencia || c.vigencia
    if (!hasta && CERT_CON_VIGENCIA.includes(c.tipo)) return res.status(400).json({ message: "Escribe hasta cuándo es válido: esta norma siempre trae fecha de vencimiento." })
    if (hasta && new Date(hasta).getTime() < Date.now() - 86_400_000) return res.status(400).json({ message: "Ese certificado ya venció. Recházalo y pídele al taller el vigente." })
  }
  const retirada = estado === "rechazada" && c.estado === "aprobada"
  await knex(T_CERT)
    .where({ id: c.id })
    .update({ estado, motivo: estado === "rechazada" ? motivo : null, revisado_por: req.auth_context?.actor_id || null, revisado_en: knex.fn.now(), ...(vigencia ? { vigencia, aviso_por_vencer_en: null, aviso_vencida_en: null } : {}) })
  await sincronizarCertificacionesPerfil(knex, c.seller_id)
  res.json({ ok: true, estado })

  const nombre = nombreCert(c)
  const ok = estado === "aprobada"
  const fallo = retirada ? "Quitamos una certificación de tu perfil" : "Certificación no aprobada"
  await pushATalleres(
    knex,
    [c.seller_id],
    { titulo: ok ? "Certificación aprobada ✓" : fallo, cuerpo: ok ? `${nombre} ya aparece en tu perfil.` : `${nombre}: ${motivo}`, url: "/seller/verificacion", etiqueta: `cert-${c.id}` },
    logger
  )
  const t = await knex("seller").where({ id: c.seller_id }).first("email").catch(() => null)
  if (t?.email) {
    await sendEmail({
      to: t.email,
      subject: ok ? `${nombre}: ya está en tu perfil` : `${nombre}: ${retirada ? "la quitamos de tu perfil" : "revisa tu documento"}`,
      html: marco(
        ok ? "Certificación aprobada" : fallo,
        `<p style="color:#40403A">${ok ? `HETNA revisó <b>${esc(nombre)}</b> y ya aparece en tu perfil público. Los talleres con certificados revisados salen mejor posicionados ante los clientes.` : `${retirada ? "Quitamos de tu perfil" : "No pudimos aprobar"} <b>${esc(nombre)}</b>: ${esc(motivo)}. Corrígelo y súbelo de nuevo.`}</p>` +
          boton("Ver mis certificaciones", `${VENDOR_URL}/verificacion`)
      ),
    }).catch(() => undefined)
  }
}
