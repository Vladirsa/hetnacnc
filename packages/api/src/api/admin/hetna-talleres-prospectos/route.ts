// GET /admin/hetna-talleres-prospectos?estado=nuevo
// Talleres que llenaron el formulario "quiere unirse a la red" en
// /talleres/unete (ver api/store/talleres-registro/route.ts). Hasta ahora
// esos registros sólo llegaban por correo (HETNA_LEADS_EMAIL) y no había
// dónde verlos en el dashboard — esta pantalla es esa pantalla que faltaba.
import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { getSignedDownloadUrls } from "../../../lib/backblaze"

export const T_PROSPECTO = "hetna_taller_prospecto"
const ESTADOS = ["nuevo", "contactado", "registrado", "descartado"] as const

export const GET = async (req: AuthenticatedMedusaRequest, res: MedusaResponse) => {
  const knex = req.scope.resolve(ContainerRegistrationKeys.PG_CONNECTION) as any
  if (!(await knex.schema.hasTable(T_PROSPECTO))) {
    return res.json({ prospectos: [], totales: {} })
  }
  const estado = String(req.query.estado || "")

  const filas = (await knex(T_PROSPECTO)
    .modify((q: any) => {
      if ((ESTADOS as readonly string[]).includes(estado)) q.where({ estado })
    })
    .orderBy("created_at", "desc")
    .limit(300)
    .select("*")) as any[]

  const porEstado = (await knex(T_PROSPECTO).groupBy("estado").select("estado").count("* as n")) as { estado: string; n: string }[]

  // Para cada uno, si ya existe una cuenta de taller con ese correo (así sabes
  // de un vistazo a cuáles sólo les falta que tú los contactes).
  const correos = [...new Set(filas.map((f) => String(f.email || "").toLowerCase()).filter(Boolean))]
  const yaRegistrados = new Set<string>()
  if (correos.length) {
    const vendedores = (await knex("seller").whereNull("deleted_at").whereIn(knex.raw("lower(email)"), correos).select("email")) as { email: string }[]
    for (const v of vendedores) yaRegistrados.add(String(v.email || "").toLowerCase())
  }

  const todasLasClaves = filas.flatMap((f) => (f.datos?.fotos || []).map((x: any) => x.clave).filter(Boolean))
  const firmadas = await getSignedDownloadUrls(todasLasClaves, 3600, undefined, "attachment").catch(() => new Map<string, string>())

  res.json({
    totales: Object.fromEntries(porEstado.map((e) => [e.estado, Number(e.n)])),
    prospectos: filas.map((f) => ({
      id: f.id,
      email: f.email,
      estado: f.estado,
      creado: f.created_at,
      ya_tiene_cuenta: yaRegistrados.has(String(f.email || "").toLowerCase()),
      ...f.datos,
      fotos: (f.datos?.fotos || []).map((x: any) => ({ nombre: x.nombre, url: firmadas.get(x.clave) || null })),
    })),
  })
}
