// @ts-nocheck
// Solicitud capturada por HETNA desde el dashboard (dic 2026, Vlado): el
// cliente escribió por WhatsApp, llamó o llegó en persona y HETNA le levanta
// el pedido. Sigue el mismo camino que una del formulario, sin revisión (la
// capturó HETNA): sale a los talleres, que le cotizan dentro de la
// plataforma, y el cliente recibe su folio y su liga privada por correo y/o
// WhatsApp para ver las propuestas, elegir y pagar.
import { T_SOLICITUD, boton, esc, folioTexto, ligaPropuestas, marco, nuevoId, nuevoToken, tablaTrabajo } from "./licitacion"
import { difundirSolicitud } from "./difusion"
import { asegurarPrivacidad, leerPrivacidad } from "./licitacion-privacidad"
import { asegurarPropuestaFormal } from "./licitacion-propuesta"
import { asegurarSeguimiento, cambiarEtapa } from "./seguimiento"
import { sendEmail } from "./resend"

const DIAS_ABIERTA = 7
const corto = (v: unknown, n: number) => String(v ?? "").trim().slice(0, n)
const SITIO = "HETNA CNC"

export type DatosSolicitudAdmin = {
  nombre: string
  email?: string
  whatsapp?: string
  ciudad?: string
  estado_mx?: string
  servicio?: string
  material?: string
  medidas?: string
  cantidad?: string
  fecha?: string
  descripcion: string
  tipo?: "fabricacion" | "suministro"
  /** Mandarle al cliente su folio y liga por WhatsApp (sólo si dio su número) */
  avisar_whatsapp?: boolean
  /** Correo de confirmación con la liga (sólo si dio su correo) */
  avisar_correo?: boolean
}

const correoValido = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)
export const soloDigitos = (t?: string) => String(t || "").replace(/\D/g, "")

/** Lo que falta para poder registrarla (vacío = lista) */
export function faltantes(d: Partial<DatosSolicitudAdmin>): string[] {
  const f: string[] = []
  if (!corto(d.nombre, 120)) f.push("el nombre del cliente")
  const email = corto(d.email, 200)
  const wa = soloDigitos(d.whatsapp)
  if (!email && wa.length < 10) f.push("su correo o su WhatsApp (10 dígitos)")
  if (email && !correoValido(email)) f.push("un correo válido")
  if (corto(d.descripcion, 3000).length < 10) f.push("qué necesita (al menos una frase)")
  return f
}

/** Número para WhatsApp: 10 dígitos de México se completan con 52 */
export function numeroWa(t?: string) {
  const d = soloDigitos(t)
  if (d.length === 10) return `52${d}`
  if (d.length === 13 && d.startsWith("521")) return `52${d.slice(3)}`
  return d.length >= 11 ? d : ""
}

export async function crearSolicitudAdmin(knex: any, logger: any, d: DatosSolicitudAdmin, actor = "HETNA") {
  const falta = faltantes(d)
  if (falta.length) return { ok: false as const, mensaje: `Falta ${falta.join(", ")}.` }
  await asegurarSeguimiento(knex)
  await asegurarPrivacidad(knex)
  await asegurarPropuestaFormal(knex)
  for (const col of ["wa_confirmada_en"])
    if (!(await knex.schema.hasColumn(T_SOLICITUD, col))) await knex.schema.alterTable(T_SOLICITUD, (t: any) => t.timestamp(col, { useTz: true }).nullable())

  const tipo = d.tipo === "suministro" ? "suministro" : "fabricacion"
  const trabajo: any = {
    descripcion: corto(d.descripcion, 3000),
    servicio: tipo === "suministro" ? "" : corto(d.servicio, 80),
    material: corto(d.material, 160),
    medidas: corto(d.medidas, 200),
    cantidad: corto(d.cantidad, 60),
    ciudad: corto(d.ciudad, 120),
    estado_mx: corto(d.estado_mx, 60),
    fecha: corto(d.fecha, 40),
    origen: { medio: "dashboard", fuente: "hetna", campana: "", contenido: "" },
  }
  const email = corto(d.email, 200).toLowerCase()
  const wa = numeroWa(d.whatsapp)
  const contacto = { nombre: corto(d.nombre, 120), email, telefono: "", whatsapp: wa, empresa: "" }
  const [s] = await knex(T_SOLICITUD)
    .insert({
      id: nuevoId("sol"),
      token: nuevoToken(),
      modo: "abierta",
      taller_id: null,
      estado: "abierta",
      trabajo,
      contacto,
      modalidad: "publica",
      privacidad: leerPrivacidad({}),
      difundir_redes: true,
      tipo,
      solo_verificados: false,
      cierra_en: new Date(Date.now() + DIAS_ABIERTA * 864e5),
      // Sin palomita de WhatsApp, el job de confirmaciones no le escribe
      wa_confirmada_en: wa && d.avisar_whatsapp ? null : new Date(),
    })
    .returning("*")
  await cambiarEtapa(knex, s, "nueva", { actor: "hetna", correo: false, nota: `Capturada en el dashboard por ${actor}.` })
  await cambiarEtapa(knex, s, "enviada_talleres", { actor: "sistema", correo: false, whatsapp: false })
  const folio = folioTexto(s.folio)
  const liga = ligaPropuestas(s.token)

  const avisados = await difundirSolicitud(knex, logger, s).catch((e: Error) => {
    logger?.warn?.(`[solicitud-admin] ${folio}: no se difundió: ${e.message}`)
    return 0
  })

  let correo = false
  if (email && d.avisar_correo !== false) {
    const r = await sendEmail({
      to: email,
      subject: `[${folio}] Tu solicitud ya está con los talleres — ${SITIO}`,
      html: marco(
        "Registramos tu solicitud",
        `<p style="margin:0 0 12px;color:#40403A">Hola ${esc(contacto.nombre)}, registramos tu pedido con el folio <strong>${esc(folio)}</strong>. ` +
          `Los talleres de la red te mandan sus propuestas durante los próximos ${DIAS_ABIERTA} días; si tienen dudas te preguntan ahí mismo.</p>` +
          `<p style="margin:0 0 12px;color:#40403A">En esta liga ves las propuestas, contestas preguntas, eliges y pagas protegido:</p>` +
          boton("Ver mi solicitud", liga) +
          `<hr style="border:0;border-top:1px solid #E7E4DC;margin:20px 0"/>` +
          tablaTrabajo(trabajo)
      ),
    }).catch((e: Error) => ({ sent: false, reason: e.message }))
    correo = Boolean(r?.sent)
    if (!correo) logger?.info?.(`[solicitud-admin] ${folio}: correo no enviado: ${r?.reason}`)
  }

  let whatsapp = false
  if (wa && d.avisar_whatsapp) {
    const { confirmarSolicitudWhatsapp } = require("./solicitud-whatsapp")
    whatsapp = await confirmarSolicitudWhatsapp(knex, s, logger).catch(() => false)
  }

  logger?.info?.(`[solicitud-admin] ${folio} capturada por ${actor}; talleres avisados: ${avisados}`)
  return { ok: true as const, id: s.id, folio, liga, avisados, correo, whatsapp, whatsapp_numero: wa }
}
