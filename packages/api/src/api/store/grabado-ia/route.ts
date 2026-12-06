// GET  /store/grabado-ia — cuántos dibujos con IA le quedan hoy al cliente
// POST /store/grabado-ia — { imagen: "data:image/jpeg;base64,..." } → { imagen: dibujo PNG, quedan }
// Sólo clientes con sesión (middlewares.ts). Lógica en lib/grabado-ia.ts.
import { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

import { FalError, LIMITE_DIARIO, LIMITE_GLOBAL, T_GRABADO_IA, asegurarGrabadoIA, dibujarConIA, falListo, fotoValida, usadosHoy } from "../../../lib/grabado-ia"

const knexDe = (req: AuthenticatedMedusaRequest) => req.scope.resolve(ContainerRegistrationKeys.PG_CONNECTION) as any

export const GET = async (req: AuthenticatedMedusaRequest, res: MedusaResponse) => {
  const knex = knexDe(req)
  await asegurarGrabadoIA(knex)
  const usados = await usadosHoy(knex, req.auth_context.actor_id)
  res.json({ limite: LIMITE_DIARIO, quedan: Math.max(0, LIMITE_DIARIO - usados), disponible: falListo() })
}

export const POST = async (req: AuthenticatedMedusaRequest, res: MedusaResponse) => {
  if (!falListo()) return res.status(503).json({ message: "El dibujo con IA no está disponible por ahora." })
  const imagen = fotoValida((req.body as { imagen?: unknown })?.imagen)
  if (!imagen) return res.status(400).json({ message: "Sube una foto JPG, PNG o WebP." })
  const knex = knexDe(req)
  await asegurarGrabadoIA(knex)
  const cliente = req.auth_context.actor_id
  // se aparta el lugar antes de llamar a la IA, con un solo candado para toda la tienda (dos clics a la
  // vez no pasan del tope del cliente ni del techo global)
  const apartado = await knex.transaction(async (trx: any) => {
    await trx.raw("select pg_advisory_xact_lock(hashtext('grabado-ia'))")
    if ((await usadosHoy(trx)) >= LIMITE_GLOBAL) return { tope: "global" as const }
    const usados = await usadosHoy(trx, cliente)
    if (usados >= LIMITE_DIARIO) return { tope: "cliente" as const }
    const [fila] = await trx(T_GRABADO_IA).insert({ customer_id: cliente }).returning("id")
    return { id: typeof fila === "object" ? fila.id : fila, quedan: Math.max(0, LIMITE_DIARIO - usados - 1) }
  })
  if ("tope" in apartado) {
    return res.status(429).json({
      message:
        apartado.tope === "global"
          ? "El dibujo con IA llegó a su límite de hoy. Prueba mañana o usa el estilo Boceto, que es gratis y sin límite."
          : `Ya usaste tus ${LIMITE_DIARIO} dibujos con IA de hoy. Vuelve mañana o usa el estilo Boceto, que es gratis y sin límite.`,
    })
  }
  try {
    const dibujo = await dibujarConIA(imagen)
    res.json({ imagen: dibujo, quedan: apartado.quedan })
  } catch (e) {
    req.scope.resolve(ContainerRegistrationKeys.LOGGER).warn(`grabado-ia: ${(e as Error).message}`)
    // sólo se devuelve el intento si fal no aceptó el trabajo o dijo que falló (no lo cobró)
    if (e instanceof FalError && e.devolver) {
      await knex(T_GRABADO_IA).where({ id: apartado.id }).delete()
      return res.status(502).json({ message: "La IA no pudo dibujar tu foto esta vez. No se te descontó el intento; prueba de nuevo." })
    }
    res.status(502).json({ message: "La IA tardó demasiado o el dibujo no llegó. Prueba de nuevo en un rato." })
  }
}
