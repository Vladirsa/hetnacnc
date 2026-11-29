// Reclamar un perfil del directorio = 14 días del plan Pro (plan "primeros 100
// talleres pagando", 28 nov 2026: "reclamar su perfil del directorio activa la
// prueba de 14 días").
//
// El taller llega a /talleres/unete?perfil=<slug> desde el directorio o desde el
// correo «un cliente te busca», y el registro guarda ese slug en
// hetna_taller_prospecto.datos.perfil. Cuando su tienda queda aprobada
// (lib/aprobar-taller.ts) se le pone seller.metadata.plan = "pro" con plan_vence
// a 14 días: lib/licitacion-plan.ts ya respeta ese plan (sin límite de
// propuestas) y al vencer regresa solo al plan que le toque.
// Una sola vez por taller (metadata.prueba_reclamo_en), y no a los que ya tienen
// un plan puesto a mano.
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

export const DIAS_PRUEBA_RECLAMO = 14

type Scope = { resolve: (k: string) => any }
type Seller = { id: string; email?: string | null; metadata?: Record<string, any> | null }

/** Si el taller reclamó un perfil del directorio, le activa los 14 días de Pro. Devuelve hasta cuándo, o null. */
export async function activarPruebaPorReclamo(scope: Scope, t: Seller): Promise<string | null> {
  const correo = String(t.email || "").trim().toLowerCase()
  const m = (t.metadata || {}) as Record<string, any>
  if (!correo || m.prueba_reclamo_en || m.plan) return null
  const knex = scope.resolve(ContainerRegistrationKeys.PG_CONNECTION)
  if (!(await knex.schema.hasTable("hetna_taller_prospecto"))) return null
  const fila = await knex("hetna_taller_prospecto")
    .whereRaw("lower(email) = ?", [correo])
    .whereRaw("coalesce(datos->>'perfil', '') <> ''")
    .orderBy("created_at", "desc")
    .first("datos")
  const perfil = fila?.datos?.perfil
  if (!perfil) return null
  const ahora = new Date()
  const hasta = new Date(ahora.getTime() + DIAS_PRUEBA_RECLAMO * 86_400_000).toISOString()
  // Atómico y una sola vez: si otro proceso ya la puso, no se repite
  const r = await knex.raw(
    `update seller set metadata = coalesce(metadata, '{}'::jsonb) || ?::jsonb where id = ? and (metadata->>'prueba_reclamo_en') is null and coalesce(metadata->>'plan', '') = ''`,
    [JSON.stringify({ plan: "pro", plan_vence: hasta, prueba_reclamo_en: ahora.toISOString(), perfil_reclamado: perfil }), t.id]
  )
  if ((r?.rowCount ?? 0) === 0) return null
  scope.resolve("logger").info(`[prueba-reclamo] ${correo} reclamó el perfil ${perfil}: plan Pro hasta ${hasta}`)
  return hasta
}
