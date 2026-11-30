// Cada día a las 7:41 (Ciudad de México): si todavía no están los 2 banners del
// inicio de este mes, los genera con las fotos de Drive (lib/publicidad-banners).
// Normalmente salen el día 1; si un día falla, se reintenta al siguiente.
// PUBLICIDAD_BANNERS=off lo apaga.
import { MedusaContainer } from "@medusajs/framework/types"

import { generadorListo, generarBannersMes } from "../lib/publicidad-banners"

export default async function publicidadBanners(container: MedusaContainer) {
  if (!generadorListo()) return
  const logger = container.resolve("logger")
  try {
    const r = await generarBannersMes(container, logger)
    if (!r.hecho && !/ya están/.test(String(r.motivo))) logger.warn(`[publicidad-banners] ${r.motivo}`)
  } catch (e) {
    logger.error(`[publicidad-banners] ${(e as Error).message}`)
  }
}

// UTC: 13:41 = 7:41 en Ciudad de México
export const config = { name: "publicidad-banners", schedule: "41 13 * * *" }
