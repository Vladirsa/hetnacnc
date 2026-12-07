import { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

import { resumirRecuperacion, textoRecuperacion, type CarritoMedido } from "../lib/recuperacion-carritos"
import { mandarPrivado } from "../lib/social-telegram"

// Cada lunes, por Telegram: cuántos carritos abandonados se recuperaron con
// los recordatorios la semana pasada y cuánto se vendió, contra la anterior.
// CARRITOS_REPORTE=off lo apaga.
const DIA = 86_400_000

export default async function carritosRecuperados(container: MedusaContainer) {
  if ((process.env.CARRITOS_REPORTE || "").toLowerCase() === "off") return
  const logger = container.resolve("logger")
  try {
    const query = container.resolve(ContainerRegistrationKeys.QUERY)
    const ahora = Date.now()
    // 14 días de recordatorios + margen: un carrito recordado sigue cambiando
    const { data } = await query.graph({
      entity: "cart",
      fields: ["id", "total", "completed_at", "metadata"],
      filters: { updated_at: { $gte: new Date(ahora - 21 * DIA) } },
    })
    const carritos = (data || []) as CarritoMedido[]
    const semana = resumirRecuperacion(carritos, ahora - 7 * DIA, ahora)
    const previa = resumirRecuperacion(carritos, ahora - 14 * DIA, ahora - 7 * DIA)
    const knex = container.resolve(ContainerRegistrationKeys.PG_CONNECTION)
    const r = await mandarPrivado(knex, { texto: textoRecuperacion(semana, previa) })
    logger.info(`[carritos-recuperados] ${semana.recuperados}/${semana.recordados} recuperados${r?.ok === false ? ` (Telegram: ${r.error})` : ""}`)
  } catch (e) {
    logger.error(`[carritos-recuperados] ${(e as Error)?.message || e}`)
  }
}

export const config = {
  name: "carritos-recuperados",
  // Lunes 15:17 UTC = 9:17 de CDMX
  schedule: "17 15 * * 1",
}
