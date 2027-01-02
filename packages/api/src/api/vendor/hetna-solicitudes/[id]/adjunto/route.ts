// POST /vendor/hetna-solicitudes/:id/adjunto  (multipart, campo "archivo")
// Licitaciones 3.0 (Fase 2): el taller adjunta archivos a su propuesta. Se
// guardan en el bucket PRIVADO de B2 y el cliente los ve desde su liga.
// Fase 12: la cotización ya se arma en el formulario, así que sólo se aceptan
// fotos (trabajos parecidos o muestras). Los PDF que ya se subieron antes se
// siguen viendo y se pueden quitar.
//
// DELETE /vendor/hetna-solicitudes/:id/adjunto  { clave }  quita uno.
import { randomBytes } from "crypto"
import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

import { uploadFile } from "../../../../../lib/backblaze"
import { revisarArchivo } from "../../../../../lib/archivo-seguro"
import { contactoEnPdf, nombrarContacto } from "../../../../../lib/pdf-contacto"
import { T_PROPUESTA, T_SOLICITUD, asegurarTablas, boton, esc, fila, folioTexto, ligaPropuestas, marco } from "../../../../../lib/licitacion"
import { pushACliente } from "../../../../../lib/push"
import { sendEmail } from "../../../../../lib/resend"
import { type AdjuntoPropuesta, MAX_ADJUNTOS_PROPUESTA, asegurarPropuestaFormal } from "../../../../../lib/licitacion-propuesta"
import type { ArchivoSubido } from "../../../../cam-multipart"

const EXT_OK = /\.(png|jpe?g|webp)$/i

const miPropuesta = async (knex: any, solicitudId: string, sellerId: string) =>
  knex(T_PROPUESTA).where({ solicitud_id: solicitudId, seller_id: sellerId }).first("id", "adjuntos", "estado")

export const POST = async (req: AuthenticatedMedusaRequest, res: MedusaResponse) => {
  const knex = req.scope.resolve(ContainerRegistrationKeys.PG_CONNECTION) as any
  const sellerId = (req as any).seller_context?.seller_id as string | undefined
  if (!sellerId) return res.status(401).json({ message: "Vuelve a iniciar sesión." })
  await asegurarTablas(knex)
  await asegurarPropuestaFormal(knex)

  const p = await miPropuesta(knex, String(req.params.id), sellerId)
  if (!p) return res.status(409).json({ message: "Primero manda tu propuesta; después adjunta archivos." })
  if (p.estado === "descartada") return res.status(409).json({ message: "Esta propuesta ya no está activa." })
  const actuales: AdjuntoPropuesta[] = Array.isArray(p.adjuntos) ? p.adjuntos : []
  if (actuales.length >= MAX_ADJUNTOS_PROPUESTA) return res.status(400).json({ message: `Máximo ${MAX_ADJUNTOS_PROPUESTA} archivos por propuesta.` })

  const archivo = ((req as unknown as { files?: Record<string, ArchivoSubido[]> }).files?.archivo || [])[0]
  if (!archivo?.buffer?.length) return res.status(400).json({ message: "Elige un archivo." })
  const nombre = String((archivo as any).originalname || (archivo as any).nombre || "archivo").replace(/[^\w.\- ()áéíóúñÁÉÍÓÚÑ]/g, "_").slice(0, 120)
  if (!EXT_OK.test(nombre)) return res.status(400).json({ message: "Sólo se suben fotos (JPG, PNG o WebP) de trabajos parecidos o muestras. Tu cotización se arma en el formulario de la propuesta." })

  // Misma revisión que los archivos de los clientes (lib/archivo-seguro).
  const revision = await revisarArchivo(archivo.buffer, nombre)
  if (!revision.ok) return res.status(400).json({ message: `No aceptamos "${nombre}": ${revision.motivo}.` })

  const clave = `propuestas/${String(req.params.id)}/${sellerId}/${randomBytes(8).toString("hex")}-${nombre.replace(/\s+/g, "_")}`
  const subida = await uploadFile(archivo.buffer, clave)
  if (!subida.ok) {
    req.scope.resolve("logger").error(`[propuesta-adjunto] B2 ${sellerId}: ${subida.reason}`)
    return res.status(502).json({ message: "No se pudo guardar el archivo. Intenta de nuevo." })
  }
  // El PDF no puede llevar teléfono, correo ni redes del taller. Por ahora sólo
  // se avisa al taller y queda marcado para HETNA (lib/pdf-contacto.ts).
  const contacto = /\.pdf$/i.test(nombre) ? await contactoEnPdf(archivo.buffer).catch(() => null) : null
  const nuevo: AdjuntoPropuesta = {
    clave: subida.storageKey,
    nombre,
    tamano: archivo.buffer.length,
    ...(contacto && contacto.length ? { contacto } : {}),
  }
  const lista = [...actuales, nuevo]
  // Fase 15: sin tocar updated_at. La vigencia de la propuesta cuenta desde
  // updated_at (venceEn); agregar o quitar una foto no es volver a cotizar, y
  // antes dejaba elegir y pagar un precio vencido que el taller no confirmó.
  await knex(T_PROPUESTA).where({ id: p.id }).update({ adjuntos: JSON.stringify(lista) })
  res.json({
    ok: true,
    adjuntos: lista.map((a) => ({ clave: a.clave, nombre: a.nombre, tamano: a.tamano })),
    ...(contacto && contacto.length
      ? {
          aviso: `Tu PDF «${nombre}» parece traer ${nombrarContacto(contacto)}. Quítalo y vuelve a subirlo: el cliente te contacta y te paga dentro de HETNA. Lo marcamos para revisión.`,
        }
      : {}),
  })

  // Fase 4: el aviso de propuesta nueva sale antes de que el taller suba sus
  // archivos, así que el cliente no se enteraba del PDF. Se le avisa con el
  // primer archivo de cada propuesta (uno solo, para no llenarle el correo).
  if (actuales.length === 0) {
    try {
      const s = await knex(T_SOLICITUD).where({ id: String(req.params.id) }).first()
      const taller = await knex("seller").where({ id: sellerId }).first("name").catch(() => null)
      if (s && s.estado === "abierta") {
        const folio = folioTexto(s.folio)
        const quien = taller?.name || "Un taller"
        await pushACliente(
          knex,
          { customerId: s.cliente_id, email: s.contacto?.email },
          { titulo: `${quien} agregó fotos a su propuesta`, cuerpo: `${folio}: ${nombre}`, url: ligaPropuestas(s.token), etiqueta: `adj-${p.id}` },
          req.scope.resolve("logger")
        )
        if (s.contacto?.email) {
          await sendEmail({
            to: s.contacto.email,
            subject: `[${folio}] ${quien} agregó fotos a su propuesta`,
            html: marco(
              "Hay fotos nuevas en una propuesta",
              `<p style="margin:0 0 12px;color:#40403A"><strong>${esc(quien)}</strong> agregó a su propuesta fotos de trabajos parecidos o muestras.</p>` +
                `<table style="border-collapse:collapse;font-size:14px">` + fila("Folio", folio) + fila("Foto", nombre) + `</table>` +
                boton("Ver la propuesta y sus fotos", ligaPropuestas(s.token))
            ),
          })
        }
      }
    } catch (e) {
      req.scope.resolve("logger").warn(`[propuesta-adjunto] aviso al cliente: ${(e as Error).message}`)
    }
  }
}

export const DELETE = async (req: AuthenticatedMedusaRequest, res: MedusaResponse) => {
  const knex = req.scope.resolve(ContainerRegistrationKeys.PG_CONNECTION) as any
  const sellerId = (req as any).seller_context?.seller_id as string | undefined
  if (!sellerId) return res.status(401).json({ message: "Vuelve a iniciar sesión." })
  await asegurarPropuestaFormal(knex)
  const p = await miPropuesta(knex, String(req.params.id), sellerId)
  if (!p) return res.status(404).json({ message: "No tienes propuesta en esta solicitud." })
  const clave = String(((req.body || {}) as { clave?: string }).clave || "")
  const lista = (Array.isArray(p.adjuntos) ? p.adjuntos : []).filter((a: AdjuntoPropuesta) => a.clave !== clave)
  // Fase 15: sin tocar updated_at. La vigencia de la propuesta cuenta desde
  // updated_at (venceEn); agregar o quitar una foto no es volver a cotizar, y
  // antes dejaba elegir y pagar un precio vencido que el taller no confirmó.
  await knex(T_PROPUESTA).where({ id: p.id }).update({ adjuntos: JSON.stringify(lista) })
  res.json({ ok: true, adjuntos: lista })
}
