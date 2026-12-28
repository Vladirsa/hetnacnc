import { agenteCliente, ipCliente } from "../ip-cliente"
import { requiereVerificacion } from "../verificar-correo"
import { registrarAceptacion } from "./aceptaciones"

/** Qué constancias ve un cliente: las de su cuenta y, si ya confirmó su correo, también
 *  las de sus compras sin sesión. Sin confirmarlo no: podría haber puesto uno ajeno. */
export async function filtroDelCliente(knex: any, id: string | undefined | null): Promise<{ sujeto: string; correo?: string } | null> {
  if (!id) return null
  const c = await knex("customer").where({ id }).whereNull("deleted_at").first("id", "email", "has_account", "metadata", "created_at")
  if (!c) return null
  const metadata = typeof c.metadata === "string" ? JSON.parse(c.metadata) : c.metadata
  return { sujeto: id, ...(requiereVerificacion({ ...c, metadata }) ? {} : { correo: c.email }) }
}

/**
 * Al mandar una solicitud desde la página se aceptan los Términos y condiciones (el
 * texto está junto al botón): queda la evidencia. Sólo si la página manda
 * acepta_terminos; otros caminos no los muestran. Nunca truena: la solicitud sigue.
 */
export async function aceptoAlEnviar(knex: any, req: any, d: { solicitud: string; folio: string; contacto: { nombre?: string; email: string; empresa?: string } }) {
  if (req.body?.acepta_terminos !== true) return
  try {
    await registrarAceptacion(knex, {
      clave: `cliente:${d.solicitud}`,
      tipo: "cliente",
      sujeto_id: req.auth_context?.actor_id,
      nombre: d.contacto.nombre,
      correo: d.contacto.email,
      representado: d.contacto.empresa,
      ip: ipCliente(req),
      agente: agenteCliente(req),
      origen: "solicitud",
      referencia: d.folio,
    })
  } catch (e) {
    console.warn(`[contratos] sin evidencia de ${d.folio}: ${(e as Error).message}`)
  }
}
