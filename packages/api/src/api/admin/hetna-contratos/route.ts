// Contratos aceptados, para el dueño (sirven de prueba en una demanda).
//   GET /admin/hetna-contratos?q=correo, folio o nombre&tipo=&desde=   lista
//   GET /admin/hetna-contratos?folio=CT-000123[&formato=txt]            el PDF o el texto de la huella
import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

import { asegurarTablasContrato, folioContrato, listarAceptaciones, numeroDeFolio, pasarDeMetadata, T_ACEPTACION } from "../../../lib/contratos/aceptaciones"
import { conPedido, responderAceptacion } from "../../../lib/contratos/avisos"
import { CONTRATOS, huellaVigente } from "../../../lib/contratos/texto"

const POR_PAGINA = 50

export const GET = async (req: MedusaRequest, res: MedusaResponse) => {
  const knex = req.scope.resolve(ContainerRegistrationKeys.PG_CONNECTION) as any
  const q = req.query as { q?: string; tipo?: string; desde?: string; folio?: string; formato?: string }
  if (q.folio) {
    const [a] = await listarAceptaciones(knex, { folio: String(q.folio), limite: 1 })
    return responderAceptacion(knex, res, a, q.formato)
  }
  await asegurarTablasContrato(knex)
  // Talleres que aceptaron antes de que existiera la tabla: se pasan aquí, con su fecha original
  const faltan = await knex("seller as s")
    .whereNull("s.deleted_at")
    .whereRaw("s.metadata->>'terminos_version' is not null")
    .whereNotExists(knex(T_ACEPTACION).select(knex.raw("1")).whereRaw("clave = 'taller:' || s.id || ':' || (s.metadata->>'terminos_version')"))
    .select("s.id", "s.name", "s.email", "s.metadata")
    .limit(300)
  for (const s of faltan) await pasarDeMetadata(knex, s).catch(() => undefined)

  const busca = String(q.q || "").trim().slice(0, 120)
  const desde = Math.max(0, Number(q.desde) || 0)
  const base = () => {
    const c = knex(T_ACEPTACION)
    if (q.tipo === "taller" || q.tipo === "cliente") c.where("tipo", q.tipo)
    if (busca) {
      const n = numeroDeFolio(busca)
      const como = `%${busca.replace(/[\\%_]/g, "\\$&")}%`
      if (n) c.where("numero", n)
      else c.where((w: any) => w.whereILike("correo", como).orWhereILike("nombre", como).orWhereILike("representado", como).orWhereILike("referencia", como))
    }
    return c
  }
  const [filas, [{ count }]] = await Promise.all([base().orderBy("aceptado", "desc").limit(POR_PAGINA).offset(desde), base().count("* as count")])
  res.setHeader("Cache-Control", "no-store")
  return res.json({
    vigentes: (["taller", "cliente"] as const).map((t) => ({ tipo: t, version: CONTRATOS[t].version, publicado: CONTRATOS[t].publicado, exigible: CONTRATOS[t].exigible, sha256: huellaVigente(t) })),
    total: Number(count),
    por_pagina: POR_PAGINA,
    contratos: (await conPedido(knex, filas)).map((a: any) => ({
      folio: folioContrato(a),
      tipo: a.tipo,
      version: a.version,
      nombre: a.nombre,
      representado: a.representado,
      correo: a.correo,
      origen: a.origen,
      referencia: a.referencia,
      ip: a.ip,
      aceptado: a.aceptado,
      reconstruida: a.reconstruida,
    })),
  })
}
