// GET  /vendor/hetna-solicitudes/:id/plano  → versiones del plano y la respuesta del cliente
// POST /vendor/hetna-solicitudes/:id/plano  (multipart: archivo, nota)
//
// El taller ganador (pedido ya pagado) sube su plano con medidas, PDF o imagen.
// Va al bucket PRIVADO de B2 y se le avisa al cliente para que lo apruebe o pida
// cambios. Ver lib/licitacion-plano.ts.
import { randomBytes } from "crypto"
import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

import { uploadFile } from "../../../../../lib/backblaze"
import { revisarArchivo } from "../../../../../lib/archivo-seguro"
import { boton, esc, folioTexto, ligaPropuestas, marco } from "../../../../../lib/licitacion"
import { hitosDe } from "../../../../../lib/licitacion-hitos"
import { pedidoDelTaller } from "../../../../../lib/licitacion-hitos-pedido"
import { ErrorPlano, planosConLigas, subirPlano } from "../../../../../lib/licitacion-plano"
import { pushACliente } from "../../../../../lib/push"
import { sendEmail } from "../../../../../lib/resend"
import { anotar } from "../../../../../lib/seguimiento"
import type { ArchivoSubido } from "../../../../cam-multipart"

const PERMITIDO = /\.(pdf|png|jpe?g|webp)$/i

export const GET = async (req: AuthenticatedMedusaRequest, res: MedusaResponse) => {
  const knex = req.scope.resolve(ContainerRegistrationKeys.PG_CONNECTION) as any
  const sellerId = (req as any).seller_context?.seller_id as string | undefined
  if (!sellerId) return res.status(401).json({ message: "Sin taller." })
  const r = await pedidoDelTaller(knex, String(req.params.id), sellerId)
  if (!r.ok) return res.status(r.error[0]).json({ message: r.error[1] })
  res.json({ planos: await planosConLigas(knex, r.s.id) })
}

export const POST = async (req: AuthenticatedMedusaRequest, res: MedusaResponse) => {
  const logger = req.scope.resolve("logger") as any
  const knex = req.scope.resolve(ContainerRegistrationKeys.PG_CONNECTION) as any
  const sellerId = (req as any).seller_context?.seller_id as string | undefined
  if (!sellerId) return res.status(401).json({ message: "Vuelve a iniciar sesión." })
  const r = await pedidoDelTaller(knex, String(req.params.id), sellerId)
  if (!r.ok) return res.status(r.error[0]).json({ message: r.error[1] })
  const s = r.s
  if (["entregada", "cerrada", "cancelada"].includes(String(s.etapa || ""))) {
    return res.status(409).json({ message: "Este pedido ya se entregó: el plano se aprueba antes de fabricar." })
  }

  const cuerpo = req as unknown as { files?: Record<string, ArchivoSubido[]>; body?: Record<string, unknown> }
  const archivo = (cuerpo.files?.archivo || [])[0]
  if (!archivo?.buffer?.length) return res.status(400).json({ message: "Elige el archivo del plano." })
  const nombre = String((archivo as any).originalname || (archivo as any).nombre || "plano.pdf").replace(/[^\w.\- ()áéíóúñÁÉÍÓÚÑ]/g, "_").slice(0, 120)
  if (!PERMITIDO.test(nombre)) return res.status(400).json({ message: "Sube el plano en PDF, JPG, PNG o WEBP." })
  const revision = await revisarArchivo(archivo.buffer, nombre)
  if (!revision.ok) return res.status(400).json({ message: `No aceptamos "${nombre}": ${revision.motivo}.` })

  await hitosDe(knex, s, r.inicio)
  const llave = `planos/${s.id}/${randomBytes(8).toString("hex")}-${nombre.replace(/\s+/g, "_")}`
  const subida = await uploadFile(archivo.buffer, llave)
  if (!subida.ok) {
    logger.error(`[plano] B2 ${sellerId}: ${subida.reason}`)
    return res.status(502).json({ message: "No se pudo guardar el plano. Intenta de nuevo." })
  }
  let plano
  try {
    plano = await subirPlano(knex, s, { clave: subida.storageKey, nombre, sha256: revision.sha256, nota: cuerpo.body?.nota })
  } catch (e) {
    if (e instanceof ErrorPlano) return res.status(e.status).json({ message: e.message })
    throw e
  }
  res.json({ ok: true, planos: await planosConLigas(knex, s.id) })

  // Aviso al cliente: tiene un plano por revisar. Se anota como "sistema": subir el
  // plano no cuenta como que el taller ya empezó a fabricar (lib/disputa.ts, tallerEmpezo)
  const folio = folioTexto(s.folio)
  await anotar(knex, s.id, "sistema", `El taller subió el plano (versión ${plano.version}) para que lo apruebes antes de fabricar.${plano.nota ? ` ${plano.nota}` : ""}`).catch(() => null)
  await pushACliente(knex, { customerId: s.cliente_id, email: s.contacto?.email }, {
    titulo: "Revisa el plano de tu pedido",
    cuerpo: `${folio}: el taller subió el plano con medidas. Apruébalo o pide cambios antes de que fabrique.`,
    url: ligaPropuestas(s.token),
    etiqueta: `plano-${s.id}`,
  }, logger)
  if (s.contacto?.email) {
    const m = await sendEmail({
      to: s.contacto.email,
      subject: `[${folio}] Revisa el plano antes de que el taller fabrique`,
      html: marco(
        "Tu plano está listo para revisar",
        `<p style="margin:0 0 12px;color:#40403A">El taller subió el plano con medidas de tu pedido (versión ${plano.version}). Revisa que las medidas, el material y los detalles sean los que necesitas.</p>` +
          (plano.nota ? `<p style="margin:0 0 12px;color:#40403A;background:#F3F1EA;padding:10px 12px;border-radius:8px">${esc(plano.nota)}</p>` : "") +
          `<p style="margin:0 0 12px;color:#40403A">Si está bien, apruébalo; si algo no coincide, pide el cambio ahí mismo.</p>` +
          boton("Revisar el plano", ligaPropuestas(s.token))
      ),
    })
    if (!m.sent) logger.info(`[plano] aviso no enviado (${folio}): ${m.reason}`)
  }
}
