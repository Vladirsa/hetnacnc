// Pone al corriente lo que ya existía antes de los arreglos de privacidad y de
// pedidos digitales:
//   1. Pedidos 100% digitales ya entregados que siguen "No cumplido" → cumplidos y entregados.
//   2. Teléfonos de compradores que se copiaron al directorio de clientes de un taller
//      (lib/cloud.ts importaba shipping_address.phone) → se borran.
//
//   cd /root/hetnacnc/packages/api
//   NODE_ENV=production bunx medusa exec ./src/scripts/arreglar-pedidos-digitales.ts
//
// Sin APLICAR=1 sólo cuenta lo que haría. Se puede correr las veces que haga falta.
import type { ExecArgs } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

import { T_CLIENTE } from "../lib/cloud"
import { cerrarCumplimientoDigital } from "../lib/cumplimiento-digital"

export default async function arreglar({ container }: ExecArgs) {
  const aplicar = process.env.APLICAR === "1"
  const knex = container.resolve(ContainerRegistrationKeys.PG_CONNECTION)
  const query = container.resolve(ContainerRegistrationKeys.QUERY)

  // 1. Pedidos digitales entregados pero sin cumplir
  const { data } = await query.graph({
    entity: "order",
    fields: ["id", "display_id", "status", "fulfillment_status", "metadata"],
    filters: { status: "pending" } as any,
  })
  const pendientes = (data as any[]).filter(
    (o) => o.metadata?.digital_delivery_sent_at && ["not_fulfilled", "partially_fulfilled"].includes(String(o.fulfillment_status))
  )
  console.log(`Pedidos digitales entregados y sin cumplir: ${pendientes.length}`)
  let cerrados = 0
  for (const o of pendientes) {
    if (!aplicar) { console.log(`  · #${o.display_id} se cerraría`); continue }
    const ok = await cerrarCumplimientoDigital(container as any, o.id)
    console.log(`  · #${o.display_id} ${ok ? "cerrado ✔" : "no se pudo (ver log) o no era 100% digital"}`)
    if (ok) cerrados++
  }

  // 2. Teléfonos de compradores en el directorio de clientes de los talleres
  const conTel = await knex(T_CLIENTE).where("notas", "Cliente de la tienda HETNA").whereNotNull("telefono").count<{ n: string }[]>("* as n")
  const n = Number(conTel[0]?.n || 0)
  console.log(`\nClientes de la tienda con teléfono copiado: ${n}`)
  if (aplicar && n) {
    const borrados = await knex(T_CLIENTE).where("notas", "Cliente de la tienda HETNA").whereNotNull("telefono").update({ telefono: null })
    console.log(`  teléfonos borrados: ${borrados}`)
  }

  console.log(aplicar ? `\nListo. Pedidos cerrados: ${cerrados}.` : "\nSólo conteo. Para aplicar agrega APLICAR=1")
}
