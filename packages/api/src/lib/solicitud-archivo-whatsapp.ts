// @ts-nocheck
// Archivos que el cliente manda por WhatsApp (pedido de Vlado, 28 nov 2026): el
// diseño (DXF, PDF, SVG, STL…) o la foto de referencia se guardan en su solicitud
// igual que si los subiera en la página: revisión de seguridad y antivirus
// (lib/archivo-seguro), bucket privado de B2 y en trabajo.archivos. Los talleres
// los piden desde su panel con liga firmada, como siempre.
//
// - Con solicitud abierta de ese número (últimos 30 días): se agrega a la más
//   reciente y se le confirma al cliente.
// - Sin solicitud todavía: se guarda como pendiente (hetna_wa_archivo) y se pega
//   sola a la solicitud que el Agente le registre en las siguientes 48 h.
import { randomBytes } from "crypto"

import { T_SUBIDA, asegurarSubidas, revisarArchivo } from "./archivo-seguro"
import { uploadFile } from "./backblaze"
import { EXT_ARCHIVO_SOLICITUD, MAX_MB_ARCHIVO_SOLICITUD, T_SOLICITUD, folioTexto } from "./licitacion"
import { anotar } from "./seguimiento"
import { bajarMediaWhatsapp, enviarTexto, normalizarNumero, whatsappListo } from "./whatsapp"
import { asegurar as asegurarChat, guardarMsg } from "./whatsapp-bot"

export const T_WA_ARCHIVO = "hetna_wa_archivo"
const MIME_EXT: Record<string, string> = {
  "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/heic": "heic",
  "application/pdf": "pdf", "image/svg+xml": "svg", "application/zip": "zip",
  "application/dxf": "dxf", "image/vnd.dxf": "dxf", "image/vnd.dwg": "dwg", "model/stl": "stl",
}

const nombreSeguro = (n: string) =>
  String(n || "").normalize("NFKD").replace(/[^\w.\- ]+/g, "").replace(/\s+/g, "-").replace(/^[-.]+/, "").slice(-100) || "archivo"

/** Nombre del archivo con su extensión (WhatsApp manda las fotos sin nombre). */
export function nombreArchivoWa(m: { nombre_archivo?: string | null; mimetype?: string | null; tipo?: string }) {
  const crudo = String(m.nombre_archivo || "").trim()
  if (crudo && crudo.includes(".")) return nombreSeguro(crudo)
  const ext = MIME_EXT[String(m.mimetype || "").toLowerCase()] || (m.tipo === "imagen" ? "jpg" : "")
  return nombreSeguro(`${crudo || (m.tipo === "imagen" ? "foto-whatsapp" : "archivo-whatsapp")}${ext ? `.${ext}` : ""}`)
}

let tablaLista = false
async function asegurarPendientes(knex: any) {
  if (tablaLista) return
  if (!(await knex.schema.hasTable(T_WA_ARCHIVO))) {
    await knex.schema.createTable(T_WA_ARCHIVO, (t: any) => {
      t.text("clave").primary()
      t.text("numero").notNullable().index()
      t.text("nombre").notNullable()
      t.bigInteger("tamano").notNullable()
      t.text("solicitud_id").nullable()
      t.timestamp("created_at", { useTz: true }).notNullable().defaultTo(knex.fn.now())
    })
  }
  tablaLista = true
}

export async function solicitudAbierta(knex: any, numero: string) {
  const filas = (await knex(T_SOLICITUD)
    .whereNotIn("estado", ["cerrada", "cancelada"])
    .where("created_at", ">=", knex.raw("now() - interval '30 days'"))
    .orderBy("created_at", "desc")
    .limit(100)
    .select("id", "folio", "trabajo", "contacto", "estado", "propuesta_elegida", "token", "compartir_contacto", "contactos_liberados", "cliente_id")) as any[]
  return filas.find((s) => normalizarNumero(s.contacto?.whatsapp || s.contacto?.telefono || "") === numero) || null
}

async function pegarArchivo(knex: any, s: any, a: { clave: string; nombre: string; tamano: number }) {
  const t = s.trabajo || {}
  const archivos = Array.isArray(t.archivos) ? t.archivos : []
  if (archivos.some((x: any) => x.clave === a.clave)) return
  const trabajo = { ...t, archivos: [...archivos, { clave: a.clave, nombre: a.nombre, tamano: a.tamano }], tiene_archivo: t.tiene_archivo || "Envió archivo o foto por WhatsApp" }
  await knex(T_SOLICITUD).where({ id: s.id }).update({ trabajo: JSON.stringify(trabajo), updated_at: knex.fn.now() })
  await knex(T_SUBIDA).where({ clave: a.clave }).update({ usado_en: s.id }).catch(() => null)
  await anotar(knex, s.id, "cliente", `Mandó por WhatsApp el archivo «${a.nombre}».`, false).catch(() => null)
}

/** Pega a la solicitud los archivos que ese número mandó antes de tenerla (48 h). */
export async function pegarPendientes(knex: any, numero: string, solicitud: any) {
  if (!(await knex.schema.hasTable(T_WA_ARCHIVO))) return 0
  const pend = (await knex(T_WA_ARCHIVO).where({ numero }).whereNull("solicitud_id").where("created_at", ">=", knex.raw("now() - interval '48 hours'")).select("*")) as any[]
  let s = solicitud
  for (const a of pend) {
    await pegarArchivo(knex, s, { clave: a.clave, nombre: a.nombre, tamano: Number(a.tamano) })
    s = await knex(T_SOLICITUD).where({ id: s.id }).first("id", "folio", "trabajo", "contacto")
    await knex(T_WA_ARCHIVO).where({ clave: a.clave }).update({ solicitud_id: s.id })
  }
  return pend.length
}

/**
 * Imagen o documento que llega por WhatsApp: se revisa, se guarda y se pega a la
 * solicitud. Regresa { manejado, texto } (el texto ya se le mandó al cliente) o
 * { manejado: false } para que el mensaje siga su camino normal.
 */
export async function guardarArchivoWhatsapp(
  knex: any,
  m: { numero: string; tipo?: string; mensaje_id?: string; base64?: string | null; nombre_archivo?: string | null; mimetype?: string | null; texto?: string },
  logger?: any
): Promise<{ manejado: boolean; folio?: string }> {
  if (m.tipo !== "imagen" && m.tipo !== "documento") return { manejado: false }
  const numero = normalizarNumero(m.numero)
  if (!numero || !whatsappListo()) return { manejado: false }
  const nombre = nombreArchivoWa(m)
  const ext = (nombre.split(".").pop() || "").toLowerCase()
  const responder = async (texto: string) => {
    await enviarTexto(numero, texto).catch(() => null)
    await asegurarChat(knex).then(() => guardarMsg(knex, numero, "agente", texto)).catch(() => null)
  }
  if (!EXT_ARCHIVO_SOLICITUD.includes(ext)) {
    await responder(`Recibimos «${nombre}», pero ese tipo de archivo no lo podemos pasar a los talleres. Envíelo como DXF, DWG, SVG, PDF, STL, imagen o ZIP, por favor.`)
    return { manejado: true }
  }
  try {
    const b64 = m.base64 || (m.mensaje_id ? await bajarMediaWhatsapp(m.mensaje_id) : null)
    if (!b64) throw new Error("no se pudo bajar el archivo de WhatsApp")
    const b = Buffer.from(String(b64).replace(/^data:[^,]+,/, ""), "base64")
    if (b.length > MAX_MB_ARCHIVO_SOLICITUD * 1024 * 1024) {
      await responder(`«${nombre}» pesa más de ${MAX_MB_ARCHIVO_SOLICITUD} MB. Mándelo comprimido en ZIP o súbalo en la liga de su solicitud.`)
      return { manejado: true }
    }
    const rev = await revisarArchivo(b, nombre)
    if (!rev.ok) {
      logger?.warn?.(`[wa-archivo] rechazado ${nombre}: ${rev.motivo}`)
      await responder(`No pudimos aceptar «${nombre}»: ${rev.motivo}. ¿Nos lo puede mandar de nuevo o en otro formato?`)
      return { manejado: true }
    }
    const clave = `solicitudes/${new Date().toISOString().slice(0, 7)}/${randomBytes(12).toString("hex")}/${nombre}`
    const up = await uploadFile(b, clave, "b2/x-auto")
    if (!up.ok) throw new Error(up.reason)
    await asegurarSubidas(knex)
    await knex(T_SUBIDA).insert({ clave, carpeta: "solicitudes", nombre, tamano: b.length, sha256: rev.sha256, tipo: rev.tipo, antivirus: rev.antivirus, ip: `whatsapp:${numero.slice(-4)}` }).catch(() => null)

    const s = await solicitudAbierta(knex, numero)
    if (s) {
      await pegarArchivo(knex, s, { clave, nombre, tamano: b.length })
      // Con taller elegido: se le avisa en la conversación del proyecto (lib/conversacion-whatsapp)
      const alTaller = await require("./conversacion-whatsapp").avisarArchivoAlTaller(knex, s, nombre, logger).catch(() => false)
      await responder(
        alTaller
          ? `Recibimos «${nombre}» y ya quedó en su solicitud *${folioTexto(s.folio)}*. Ya le avisamos al taller.`
          : `Recibimos «${nombre}» y ya quedó en su solicitud *${folioTexto(s.folio)}*. Los talleres lo verán para cotizarle con precisión.`
      )
      logger?.info?.(`[wa-archivo] ${folioTexto(s.folio)}: ${nombre}`)
      return { manejado: true, folio: folioTexto(s.folio) }
    }
    // Todavía sin solicitud: queda pendiente y el mensaje sigue al Agente (que la registra)
    await asegurarPendientes(knex)
    await knex(T_WA_ARCHIVO).insert({ clave, numero, nombre, tamano: b.length }).onConflict("clave").ignore()
    logger?.info?.(`[wa-archivo] pendiente de solicitud: ${nombre}`)
    return { manejado: false }
  } catch (e) {
    logger?.warn?.(`[wa-archivo] ${nombre}: ${(e as Error).message}`)
    await responder(`No pudimos guardar «${nombre}». ¿Nos lo puede reenviar en un momento?`)
    return { manejado: true }
  }
}
