// Corre ahora mismo la sincronización de licitaciones de gobierno (ComprasMX)
// sin esperar al job de las 7am, e imprime cuántas quedaron. También manda
// los avisos de licitaciones nuevas a los talleres (SIN_AVISOS=1 para no mandarlos).
//
// Uso en el servidor:
//   cd /root/hetnacnc/packages/api && NODE_ENV=production ./node_modules/.bin/medusa exec ./src/scripts/sincronizar-gobierno.ts
import { ExecArgs } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { sincronizarLicitacionesGobierno } from "../lib/licitaciones-gobierno"
import { avisarNuevasGobierno, recordatoriosGobierno } from "../lib/licitaciones-gobierno-avisos"

export default async function sincronizarGobierno({ container }: ExecArgs) {
  const knex = container.resolve(ContainerRegistrationKeys.PG_CONNECTION) as any
  const consola = { info: (s: string) => console.log(s), warn: (s: string) => console.log(s), error: (s: string) => console.log(s) }
  const r = await sincronizarLicitacionesGobierno(knex, consola)
  if (r.ok && process.env.SIN_AVISOS !== "1") {
    const a = await avisarNuevasGobierno(knex, consola)
    console.log(`Avisos a talleres: ${a.avisadas} licitaciones nuevas avisadas.`)
  }
  await recordatoriosGobierno(knex, consola)
  console.log(r.ok ? `Listo: ${r.guardadas} del giro CNC (${r.abiertas} abiertas) de ${r.revisadas} revisadas.` : `No se pudo: ${r.error}`)
}
