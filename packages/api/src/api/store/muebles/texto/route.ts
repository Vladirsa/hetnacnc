// POST /store/muebles/texto — HETNA Studio · Muebles: "describe tu mueble" →
// plantilla del catálogo y sus medidas (lib/muebles-ia.ts: muebleDesdeTexto).
// Gratis con cuenta, con tope diario por cliente (cada llamada a la IA cuesta).
import { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { z } from "@medusajs/framework/zod"

import { ErrorLectura, hayIaMuebles, muebleDesdeTexto } from "../../../../lib/muebles-ia"

export const TOPE_DIARIO_TEXTO = 25
const usos = new Map<string, { dia: string; n: number }>()

const Cuerpo = z.object({
  texto: z.string().trim().min(3).max(600),
  catalogo: z
    .array(
      z.object({
        id: z.string().regex(/^[a-z0-9-]{2,40}$/),
        nombre: z.string().max(60),
        nota: z.string().max(120),
        params: z.string().max(300),
        frentes: z.array(z.string().max(20)).max(8),
      })
    )
    .min(1)
    .max(80),
})

export const POST = async (req: AuthenticatedMedusaRequest, res: MedusaResponse) => {
  if (!hayIaMuebles()) return res.status(503).json({ ok: false, mensaje: "El diseño con IA todavía no está disponible. Intenta más tarde." })
  const datos = Cuerpo.safeParse(req.body)
  if (!datos.success) return res.status(400).json({ ok: false, mensaje: "Describe tu mueble en unas palabras (hasta 600 letras)." })
  const cliente = req.auth_context.actor_id
  const dia = new Date().toISOString().slice(0, 10)
  const u = usos.get(cliente)
  const n = u && u.dia === dia ? u.n : 0
  if (n >= TOPE_DIARIO_TEXTO) return res.status(429).json({ ok: false, mensaje: `Llegaste a ${TOPE_DIARIO_TEXTO} diseños con IA por hoy. Mañana puedes seguir; mientras, usa el catálogo y los parámetros.` })
  usos.set(cliente, { dia, n: n + 1 })
  try {
    const mueble = await muebleDesdeTexto(datos.data.texto, datos.data.catalogo)
    return res.json({ ok: true, mueble })
  } catch (e) {
    usos.set(cliente, { dia, n }) // la que falla no cuenta
    const mensaje = e instanceof ErrorLectura ? e.message : "No se pudo diseñar. Intenta de nuevo."
    return res.status(502).json({ ok: false, mensaje })
  }
}
