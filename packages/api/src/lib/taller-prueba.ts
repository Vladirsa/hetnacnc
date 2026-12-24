// Talleres de prueba o demostración (p. ej. el que se usa para grabar el video de
// la revisión de TikTok). Entran a su panel como cualquiera, pero HETNA no los
// anuncia, no los cuenta, no salen en el directorio y no reciben trabajos ni
// campañas.
//
// La marca es metadata.prueba = true (ya la respetaban el directorio de la tienda
// y varios avisos). Sólo la escribe HETNA: el panel no la puede cambiar
// (api/vendor/hetna-verificacion/middlewares.ts) y los formularios no la reciben.
// Para que valga desde el primer momento, los correos de TALLERES_PRUEBA_EMAILS
// (separados por coma) quedan marcados solos al registrarse y, por si acaso, otra
// vez antes de aprobarse.
export function esCorreoDePrueba(correo: unknown): boolean {
  const c = String(correo || "").trim().toLowerCase()
  return !!c && String(process.env.TALLERES_PRUEBA_EMAILS || "").split(",").some((x) => x.trim().toLowerCase() === c)
}

export const esTallerDePrueba = (t: { email?: string | null; metadata?: any } | null | undefined) =>
  !!t && (t.metadata?.prueba === true || esCorreoDePrueba(t.email))

/** Condición SQL para dejar fuera a los talleres de prueba. `a` = alias de la tabla seller. */
export const sinPrueba = (a = "seller") => `coalesce(${a}.metadata->>'prueba', 'false') <> 'true'`

/** Marca el taller si su correo está en la lista (en una operación, sin pisar lo demás de metadata). */
export async function marcarTallerDePrueba(knex: any, t: { id: string; email?: string | null }): Promise<boolean> {
  if (!esCorreoDePrueba(t.email)) return false
  await knex.raw(`update seller set metadata = coalesce(metadata, '{}'::jsonb) || '{"prueba": true}'::jsonb where id = ?`, [t.id])
  return true
}
