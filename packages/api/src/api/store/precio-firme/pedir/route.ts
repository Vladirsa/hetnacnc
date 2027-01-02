// El cliente elige un precio firme (lib/precio-firme.ts, parte 2).
// POST /store/precio-firme/pedir { oferta, nombre, email, whatsapp, descripcion, archivos }
//
// Crea la solicitud directa al taller con su propuesta al precio firmado (nunca
// el que mande el navegador) y devuelve { token, propuesta_id }. El navegador
// sigue con el paso normal de elegir y pagar (/store/solicitudes-taller/:token/elegir),
// así el cobro, la comisión y los avisos son los mismos de la licitación.
import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

import { T_SUBIDA, asegurarSubidas } from "../../../../lib/archivo-seguro"
import { aceptoAlEnviar } from "../../../../lib/contratos/cliente"
import { T_PROPUESTA, T_SOLICITUD, asegurarTablas, esClaveDeSolicitud, folioTexto, nuevoId, nuevoToken } from "../../../../lib/licitacion"
import { asegurarPrivacidad } from "../../../../lib/licitacion-privacidad"
import { asegurarPropuestaFormal } from "../../../../lib/licitacion-propuesta"
import { ligarCliente } from "../../../../lib/licitacion-extra"
import { asegurarSeguimiento, cambiarEtapa } from "../../../../lib/seguimiento"
import { HORAS_CONFIRMAR, SERVICIOS_PF, asegurarPrecioFirme, leerOferta, marcarPrecioFirme, opciones3D } from "../../../../lib/precio-firme"

const corto = (v: unknown, n: number) => String(v ?? "").trim().slice(0, n)

export const POST = async (req: MedusaRequest, res: MedusaResponse) => {
  const logger = req.scope.resolve("logger") as any
  const knex = req.scope.resolve(ContainerRegistrationKeys.PG_CONNECTION) as any
  const b = (req.body || {}) as Record<string, any>

  const o = leerOferta(String(b.oferta || ""))
  if (!o) return res.status(410).json({ message: "Este precio ya venció. Vuelve a calcularlo; tarda un segundo." })
  const email = corto(b.email, 160)
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(400).json({ message: "Escribe un correo válido." })
  const whatsapp = corto(b.whatsapp, 40)
  if (whatsapp.replace(/\D/g, "").length < 10) return res.status(400).json({ message: "Escribe tu WhatsApp a 10 dígitos: por ahí te avisamos." })

  const taller = await knex("seller").where({ id: o.s, status: "open" }).whereNull("deleted_at").first("id", "name")
  if (!taller) return res.status(410).json({ message: "Ese taller ya no está disponible. Vuelve a calcular el precio." })

  // Archivos: sólo los que pasaron la revisión de /store/solicitud-archivos y no usa otra solicitud
  const archivos = (Array.isArray(b.archivos) ? b.archivos : [])
    .filter((a: any) => a && esClaveDeSolicitud(a.clave))
    .slice(0, 5)
    .map((a: any) => ({ clave: String(a.clave), nombre: corto(a.nombre, 120) || "archivo", tamano: Math.max(0, Number(a.tamano) || 0) }))
  if (archivos.length) {
    await asegurarSubidas(knex)
    const filas = (await knex(T_SUBIDA).whereIn("clave", archivos.map((a: any) => a.clave)).whereNull("usado_en").whereNull("borrado_en").select("clave")) as any[]
    const validas = new Set(filas.map((f) => f.clave))
    const falta = archivos.find((a: any) => !validas.has(a.clave))
    if (falta) return res.status(400).json({ message: `Vuelve a subir "${falta.nombre}": no lo encontramos o ya se usó.` })
  }

  const srv = SERVICIOS_PF[o.v]
  const medidas = o.m.alto ? `${o.m.largo} × ${o.m.ancho} × ${o.m.alto} mm` : `${o.m.largo} × ${o.m.ancho} mm`
  // Fase 21: material, color y relleno que eligió el cliente (van firmados en la oferta)
  const elegido = opciones3D(o.m)
  const descripcion =
    corto(b.descripcion, 2000) ||
    `${o.c} ${o.c === 1 ? "pieza" : "piezas"} de ${srv.nombre.toLowerCase()} (${o.n || "precio firme"}), ${medidas}${elegido ? `, en ${elegido}` : ""}.`
  const trabajo: any = {
    descripcion,
    servicio: srv.nombre,
    material: (elegido || String(o.n || "")).slice(0, 80),
    cantidad: String(o.c),
    medidas,
    tiene_archivo: archivos.length ? "Sí, va adjunto" : "",
    archivos,
    precio_firme: { total: o.total, subtotal: o.sub, iva: o.iva, dias: o.dias, tipo_id: o.t, medidas_mm: o.m },
  }
  const contacto = { nombre: corto(b.nombre, 120), email, telefono: whatsapp, whatsapp, empresa: corto(b.empresa, 120) }

  try {
    await asegurarTablas(knex)
    await asegurarSeguimiento(knex)
    await asegurarPrivacidad(knex)
    await asegurarPropuestaFormal(knex)
    await asegurarPrecioFirme(knex)
    const token = nuevoToken()
    const r = await knex.transaction(async (trx: any) => {
      const [s] = await trx(T_SOLICITUD)
        .insert({ id: nuevoId("sol"), token, modo: "directa", taller_id: taller.id, estado: "abierta", trabajo, contacto, modalidad: "privada", difundir_redes: false, tipo: "fabricacion", cierra_en: new Date(Date.now() + 2 * 864e5) })
        .returning(["id", "folio", "token", "modo", "taller_id", "trabajo", "contacto"])
      const pid = nuevoId("prop")
      await trx(T_PROPUESTA).insert({
        id: pid,
        solicitud_id: s.id,
        seller_id: taller.id,
        precio: o.total,
        dias: o.dias,
        vigencia_dias: 2,
        incluye_envio: "no",
        condiciones: `Precio firme HETNA: calculado al instante con las tarifas del taller (IVA incluido). El taller confirma el trabajo en las ${HORAS_CONFIRMAR} horas siguientes al pago; si no confirma, te ofrecemos otro taller o te devolvemos tu dinero.`,
        estado: "enviada",
      })
      if (archivos.length) await trx(T_SUBIDA).whereIn("clave", archivos.map((a: any) => a.clave)).update({ usado_en: s.id })
      return { s, pid }
    })
    await marcarPrecioFirme(knex, r.s.id).catch(() => null)
    const clienteId = (req as any).auth_context?.actor_id
    if (clienteId) await ligarCliente(knex, r.s.id, clienteId).catch(() => {})
    await cambiarEtapa(knex, r.s, "nueva", { actor: "cliente", nota: `Precio firme de ${taller.name}.`, correo: false }).catch(() => {})
    await aceptoAlEnviar(knex, req, { solicitud: r.s.id, folio: folioTexto(r.s.folio), contacto })
    logger.info(`[precio-firme] ${folioTexto(r.s.folio)}: ${taller.name} $${o.total}`)
    res.json({ token: r.s.token, propuesta_id: r.pid, folio: folioTexto(r.s.folio) })
  } catch (e) {
    logger.error(`[precio-firme] no se pudo crear el pedido: ${(e as Error).message}`)
    res.status(500).json({ message: "No se pudo registrar tu pedido. Intenta de nuevo en unos minutos." })
  }
}
