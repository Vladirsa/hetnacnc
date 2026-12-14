// GET /store/hetna-gobierno?q=&categoria=&pais=MX|US|CO|CL|BR|DO&entidad=&orden=cierre|nuevas|monto&cierra=7&limit=  -> licitaciones de gobierno del giro CNC
// Pública, gratis, sin sesión (igual que /store/envio-gratis).
import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { CATEGORIAS_GOB, PAISES_GOB, conteosPorPais, entidadesDePais, listarLicitacionesGobierno } from "../../../lib/licitaciones-gobierno"

export const GET = async (req: MedusaRequest, res: MedusaResponse) => {
  const knex = req.scope.resolve(ContainerRegistrationKeys.PG_CONNECTION) as any
  const { q, limit, categoria, pais, entidad, orden, cierra } = req.query as Record<string, string | undefined>
  const licitaciones = await listarLicitacionesGobierno(knex, {
    q,
    limit: limit ? Number(limit) : undefined,
    categoria,
    pais,
    entidad,
    orden,
    cierraEnDias: cierra ? Number(cierra) : undefined,
  })
  const [conteos, entidades] = await Promise.all([conteosPorPais(knex), entidadesDePais(knex, String(pais || "MX").toUpperCase())])
  res.json({
    licitaciones,
    categorias: CATEGORIAS_GOB.map(({ clave, nombre, icono }) => ({ clave, nombre, icono })),
    paises: PAISES_GOB.map((p) => ({ ...p, abiertas: conteos[p.clave] || 0 })),
    entidades,
  })
}
