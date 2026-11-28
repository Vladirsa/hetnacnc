// Al darse de alta un taller, su comisión de bienvenida (1 %) queda activa de una vez,
// sin esperar a la vuelta del job (lib/comision-promo.ts).
import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"

import { sincronizarComisionPromo } from "../lib/comision-promo"

export default async function tallerComisionPromo({ container }: SubscriberArgs<{ id: string }>) {
  try {
    await sincronizarComisionPromo(container)
  } catch (e) {
    container.resolve("logger").warn(`[comision-promo] alta de taller: ${(e as Error).message}`)
  }
}

export const config: SubscriberConfig = {
  event: ["seller.created", "seller.approved"],
}
