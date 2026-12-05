import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

import { T_PROPUESTA, T_SOLICITUD, asegurarTablas, trabajoPublico } from "../../../lib/licitacion"
import { asegurarPrivacidad, trabajoPublicoPrivado } from "../../../lib/licitacion-privacidad"
import { asegurarPropuestaFormal } from "../../../lib/licitacion-propuesta"

// Tablero público de trabajos abiertos: las solicitudes de licitación que
// todavía reciben propuestas, sin datos del cliente.
//
// Le sirve a los dos lados. Al cliente le enseña que hay movimiento real y que
// los talleres sí contestan; al taller le enseña trabajo esperando su precio,
// que es la mejor razón para registrarse. Y cada trabajo tiene su página, que
// Google indexa.
//
// Sólo modo "abierta": una solicitud directa es entre el cliente y un taller.
//
// Desde el 5 dic 2026 (Vlado): también se pueden ver las asignadas y las ya
// cerradas (situacion=asignadas|cerradas|todas), con búsqueda (q) y material.
// Las que están en revisión, por aprobar o canceladas nunca salen.
//
// GET /store/trabajos-abiertos?servicio=&estado_mx=&situacion=&material=&q=&limit=&offset=
export const GET = async (req: MedusaRequest, res: MedusaResponse) => {
  const knex = req.scope.resolve(ContainerRegistrationKeys.PG_CONNECTION) as any
  await asegurarTablas(knex)
  await asegurarPrivacidad(knex)
  await asegurarPropuestaFormal(knex)

  const servicio = String(req.query.servicio || "").trim().slice(0, 80)
  const estadoMx = String(req.query.estado_mx || "").trim().slice(0, 60)
  const situacion = ["abiertas", "asignadas", "cerradas", "todas"].includes(String(req.query.situacion)) ? String(req.query.situacion) : "abiertas"
  const material = String(req.query.material || "").trim().slice(0, 60)
  const texto = String(req.query.q || "").trim().slice(0, 80)
  const limit = Math.min(Math.max(Number(req.query.limit) || 24, 1), 60)
  const offset = Math.max(Number(req.query.offset) || 0, 0)

  const base = () =>
    knex(T_SOLICITUD)
      .where({ modo: "abierta" })
      // Licitaciones 3.0: las privadas no salen en el tablero público
      .whereNot({ modalidad: "privada" })
      .modify((q: any) => {
        const vigente = (w: any) => w.where({ estado: "abierta" }).where((x: any) => x.whereNull("cierra_en").orWhere("cierra_en", ">", knex.fn.now()))
        const asignada = (w: any) => w.whereIn("estado", ["elegida", "pagada"])
        const cerrada = (w: any) => w.where((x: any) => x.where({ estado: "cerrada" }).orWhere((y: any) => y.where({ estado: "abierta" }).where("cierra_en", "<=", knex.fn.now())))
        if (situacion === "abiertas") q.where(vigente)
        else if (situacion === "asignadas") q.where(asignada)
        else if (situacion === "cerradas") q.where(cerrada)
        else q.where((w: any) => w.where(vigente).orWhere(asignada).orWhere(cerrada))
        if (material) q.whereRaw("trabajo->>'material' ilike ?", [`%${material}%`])
        // Búsqueda: servicio, material, ciudad y necesidad (la descripción sólo si el cliente la hizo pública)
        if (texto)
          q.where((w: any) =>
            w
              .whereRaw("concat_ws(' ', trabajo->>'servicio', trabajo->>'material', trabajo->>'ciudad', trabajo->>'estado_mx', trabajo->>'necesidad') ilike ?", [`%${texto}%`])
              .orWhereRaw("coalesce(privacidad->>'descripcion', 'publica') = 'publica' and trabajo->>'descripcion' ilike ?", [`%${texto}%`])
              .orWhereRaw("folio::text = ?", [texto.replace(/\D/g, "").replace(/^0+/, "") || "-1"])
          )
        if (servicio) q.whereRaw("trabajo->>'servicio' = ?", [servicio])
        if (estadoMx) q.whereRaw("trabajo->>'estado_mx' = ?", [estadoMx])
      })

  const [{ n }] = (await base().count("* as n")) as { n: string }[]
  const filas = (await base()
    .orderBy("created_at", "desc")
    .limit(limit)
    .offset(offset)
    .select("id", "folio", "estado", "trabajo", "cierra_en", "created_at", "modalidad", "privacidad", "contacto", "tipo")) as any[]

  const conteos = filas.length
    ? ((await knex(T_PROPUESTA)
        .whereIn("solicitud_id", filas.map((f) => f.id))
        .groupBy("solicitud_id")
        .select("solicitud_id")
        .count("* as n")) as { solicitud_id: string; n: string }[])
    : []
  const nPorSol = Object.fromEntries(conteos.map((c) => [c.solicitud_id, Number(c.n)]))

  res.json({
    trabajos: filas.map((f) => ({ ...trabajoPublico({ ...f, propuestas: nPorSol[f.id] || 0 }), ...trabajoPublicoPrivado(f) })),
    total: Number(n) || 0,
    limit,
    offset,
  })
}
