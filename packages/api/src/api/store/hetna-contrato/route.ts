// Contrato para clientes (Términos y condiciones): evidencia de aceptación.
//   POST /store/hetna-contrato { origen: "registro" }                 con sesión
//   POST /store/hetna-contrato { origen: "compra", carrito: "cart_…" } al tocar Pagar
//   GET  /store/hetna-contrato                                         mis constancias
// El nombre y el correo salen de la cuenta o del carrito, nunca del cuerpo.
import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

import { listarAceptaciones, registrarAceptacion, resumenAceptacion } from "../../../lib/contratos/aceptaciones"
import { conPedido } from "../../../lib/contratos/avisos"
import { CONTRATOS } from "../../../lib/contratos/texto"
import { agenteCliente, ipCliente } from "../../../lib/ip-cliente"
import { filtroDelCliente } from "../../../lib/contratos/cliente"

const nombreDe = (x: any) => [x?.first_name, x?.last_name].filter(Boolean).join(" ")

export const POST = async (req: AuthenticatedMedusaRequest, res: MedusaResponse) => {
  const knex = req.scope.resolve(ContainerRegistrationKeys.PG_CONNECTION) as any
  const b = (req.body || {}) as { origen?: unknown; carrito?: unknown }
  const cliente = req.auth_context?.actor_id
  const comun = { tipo: "cliente" as const, ip: ipCliente(req as any), agente: agenteCliente(req as any) }
  const v = CONTRATOS.cliente.version
  try {
    if (b.origen === "compra") {
      const id = String(b.carrito || "")
      if (!/^cart_[A-Za-z0-9]{10,60}$/.test(id)) return res.status(400).json({ message: "Falta el carrito." })
      const c = await knex("cart as c")
        .leftJoin("cart_address as d", "d.id", "c.shipping_address_id")
        .where("c.id", id)
        .whereNull("c.deleted_at")
        .first("c.email", "c.customer_id", "c.completed_at", "d.first_name", "d.last_name", "d.company")
      if (!c?.email || c.completed_at) return res.status(404).json({ message: "No encontramos ese carrito." })
      await registrarAceptacion(knex, {
        ...comun,
        clave: `cliente:${id}:${v}`,
        // Medusa liga el carrito a la cuenta que tenga ese correo aunque nadie haya
        // entrado: sólo cuenta si quien paga tiene la sesión (si no, se busca por correo)
        sujeto_id: cliente && cliente === c.customer_id ? cliente : null,
        nombre: nombreDe(c),
        correo: c.email,
        representado: c.company,
        origen: "compra",
        referencia: id,
      })
      return res.json({ ok: true })
    }
    if (!cliente) return res.status(401).json({ message: "Inicia sesión." })
    const c = await knex("customer").where({ id: cliente }).first("email", "first_name", "last_name", "company_name")
    if (!c) return res.status(404).json({ message: "No encontramos tu cuenta." })
    await registrarAceptacion(knex, {
      ...comun,
      clave: `cliente:${cliente}:${v}`,
      sujeto_id: cliente,
      nombre: nombreDe(c),
      correo: c.email,
      representado: c.company_name,
      origen: "registro",
    })
    return res.json({ ok: true })
  } catch (e) {
    req.scope.resolve("logger").warn(`[contratos] no se guardó la aceptación: ${(e as Error).message}`)
    return res.status(500).json({ message: "No se pudo guardar." })
  }
}

export const GET = async (req: AuthenticatedMedusaRequest, res: MedusaResponse) => {
  const knex = req.scope.resolve(ContainerRegistrationKeys.PG_CONNECTION) as any
  const f = await filtroDelCliente(knex, req.auth_context?.actor_id)
  if (!f) return res.status(401).json({ message: "Inicia sesión." })
  res.setHeader("Cache-Control", "no-store")
  const filas = await conPedido(knex, await listarAceptaciones(knex, { ...f, tipo: "cliente", limite: 50 }))
  return res.json({ contratos: filas.map(resumenAceptacion) })
}
