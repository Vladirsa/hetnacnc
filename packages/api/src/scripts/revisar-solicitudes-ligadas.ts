// Revisa qué solicitudes quedaron ligadas a una cuenta que no es la del cliente.
//
// Para qué: hasta la fase 1 (enero 2027), abrir la liga de un cliente con
// sesión iniciada ligaba la solicitud a esa cuenta si el cliente no tenía
// cuenta. Así se quedaban en la cuenta del dueño de HETNA las solicitudes que
// abría desde sus copias de aviso, y le llegaban los avisos del cliente.
//
// Qué hace:
//   - Lista las solicitudes cuya cuenta ligada tiene otro correo que el que
//     dio el cliente en la solicitud.
//   - Con APLICAR=1, SÓLO las que quedaron en una cuenta de la casa
//     (CUENTAS_DE_LA_CASA): les quita esa cuenta y, si el cliente ya tiene
//     una sola cuenta con su correo confirmado, se la pasa a esa cuenta.
//     Las demás (por ejemplo, un miembro de una empresa que la mandó con su
//     sesión y otro correo de contacto) sólo se listan, para revisarlas a mano.
//
// Uso (en packages/api). Primero sin cambiar nada, para ver qué haría:
//   NODE_ENV=production bunx medusa exec ./src/scripts/revisar-solicitudes-ligadas.ts
// Si se ve bien, lo mismo con APLICAR=1:
//   APLICAR=1 NODE_ENV=production bunx medusa exec ./src/scripts/revisar-solicitudes-ligadas.ts
import { ExecArgs } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

import { correosDeLaCasa } from "../lib/cuentas-casa"
import { T_SOLICITUD, folioTexto } from "../lib/licitacion"
import { clientesConCorreoConfiable } from "../lib/verificar-correo"

export default async function revisarSolicitudesLigadas({ container }: ExecArgs) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const knex = container.resolve(ContainerRegistrationKeys.PG_CONNECTION) as any
  const aplicar = process.env.APLICAR === "1"
  const casa = new Set(correosDeLaCasa())

  if (!(await knex.schema.hasColumn(T_SOLICITUD, "cliente_id"))) {
    logger.info("[revisar-ligadas] La tabla de solicitudes no tiene cuenta ligada todavía. Nada que revisar.")
    return
  }

  const filas = (await knex(`${T_SOLICITUD} as s`)
    .join("customer as c", "c.id", "s.cliente_id")
    .whereNotNull("s.cliente_id")
    .whereRaw("lower(coalesce(c.email, '')) <> lower(coalesce(s.contacto->>'email', ''))")
    .orderBy("s.created_at", "desc")
    .select("s.id", "s.folio", "s.cliente_id", "s.estado", "s.created_at", "c.email as cuenta_email", knex.raw("s.contacto->>'email' as cliente_email"))) as any[]

  if (!filas.length) {
    logger.info("[revisar-ligadas] Todas las solicitudes ligadas están en la cuenta del correo del cliente.")
    return
  }

  let soltadas = 0
  let pasadas = 0
  for (const f of filas) {
    const enCasa = casa.has(String(f.cuenta_email || "").toLowerCase())
    const linea = `${folioTexto(f.folio)} (${f.estado}) · cuenta ligada: ${f.cuenta_email} · correo del cliente: ${f.cliente_email || "(sin correo)"}`
    if (!enCasa) {
      logger.info(`[revisar-ligadas] REVISAR A MANO  ${linea}`)
      continue
    }
    if (!aplicar) {
      logger.info(`[revisar-ligadas] SE SOLTARÍA     ${linea}`)
      continue
    }
    const cuentas = f.cliente_email ? await clientesConCorreoConfiable(knex, f.cliente_email) : []
    const nueva = cuentas.length === 1 ? cuentas[0] : null
    // Sólo si sigue en la misma cuenta de la casa (nadie la cambió mientras tanto)
    const n = await knex(T_SOLICITUD).where({ id: f.id, cliente_id: f.cliente_id }).update({ cliente_id: nueva })
    if (!n) continue
    soltadas++
    if (nueva) pasadas++
    logger.info(`[revisar-ligadas] SOLTADA         ${linea}${nueva ? " · pasó a la cuenta del cliente" : " · queda sin cuenta hasta que el cliente confirme la suya"}`)
  }

  logger.info(
    aplicar
      ? `[revisar-ligadas] Listo: ${soltadas} soltadas de cuentas de la casa (${pasadas} ya en la cuenta del cliente).`
      : `[revisar-ligadas] Sólo revisión: no cambié nada. Corre otra vez con APLICAR=1 para soltar las marcadas "SE SOLTARÍA".`
  )
}
