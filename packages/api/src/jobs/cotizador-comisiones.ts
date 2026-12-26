import { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

import { completarCobrosSinLiga, corteComisiones } from "../lib/cotizador-comisiones"

// Día 1 de cada mes: cobro de la comisión HETNA de los anticipos que los
// talleres cobraron con PayPal el mes anterior (lib/cotizador-comisiones.ts).
// COTIZADOR_COMISIONES=off lo apaga.
//
// Del 1 al 5 se corre el corte (repetirlo no cobra doble: si el día 1 falló algo,
// el 2 lo termina), y todos los días se completan los cobros que quedaron sin
// liga de pago (falla 26 de la auditoría del 25 dic 2026).
//
// OJO: el job corre TODOS los días. No lo regreses a
// "23 17 1 * *". El planificador en memoria de Medusa 2.21 calcula la próxima
// corrida con setTimeout, y un mes (28-31 días) no cabe en su límite de 24.8
// días: Node lo reduce a 1 ms, el job se dispara, avanza otro mes, vuelve a
// desbordar... y se queda corriendo sin parar (TimeoutOverflowWarning en
// pm2 logs hetna-api y CPU alto). Un día sí cabe.
export default async function cotizadorComisiones(container: MedusaContainer) {
  if ((process.env.COTIZADOR_COMISIONES || "").toLowerCase() === "off") return
  if (!process.env.COTIZADOR_SUPABASE_SERVICE_KEY) return
  const logger = container.resolve("logger")
  try {
    const knex = container.resolve(ContainerRegistrationKeys.PG_CONNECTION)
    const listos = await completarCobrosSinLiga(logger, knex)
    if (listos) logger.info(`[comisiones] ${listos} cobro(s) atorados ya tienen su liga`)
    // 17:23 UTC = 11:23 en Ciudad de México, el mismo día en ambos husos.
    if (new Date().getUTCDate() > 5) return
    const n = await corteComisiones(logger, knex)
    if (n) logger.info(`[comisiones] ${n} cobro(s) de comisión PayPal creados`)
  } catch (e) {
    logger.error(`[comisiones] falló el corte: ${(e as Error).message}`)
  }
}

export const config = {
  name: "cotizador-comisiones",
  // Diario a las 11:23 en Ciudad de México; los días se filtran arriba.
  schedule: "23 17 * * *",
}
