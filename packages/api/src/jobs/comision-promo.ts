// Cada hora: comisión de bienvenida de los talleres (lib/comision-promo.ts).
// 1 % sus primeros 3 meses (6 si es fundador) y después la general de 5 %.
import { MedusaContainer } from "@medusajs/framework/types"

import { sincronizarComisionPromo } from "../lib/comision-promo"

export default async function comisionPromo(container: MedusaContainer) {
  const logger = container.resolve("logger")
  try {
    const r = await sincronizarComisionPromo(container)
    if (r.creadas || r.actualizadas || r.apagadas || r.general || r.maquinas) {
      logger.warn(`[comision-promo] creadas ${r.creadas}, actualizadas ${r.actualizadas}, apagadas ${r.apagadas}${r.general ? ", general ajustada" : ""}${r.maquinas ? ", máquinas apagada" : ""}`)
    }
  } catch (e) {
    logger.warn(`[comision-promo] falló: ${(e as Error).message}`)
  }
}

export const config = {
  name: "comision-promo",
  schedule: "7 * * * *",
}
