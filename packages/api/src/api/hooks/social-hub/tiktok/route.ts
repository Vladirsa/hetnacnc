// POST /hooks/social-hub/tiktok { code, state }  (con x-hetna-token)
// La tienda (hetnacnc.com/r/tiktok-callback) pasa aquí el código con que TikTok
// regresa después de que el dueño entra con la cuenta de HETNA; aquí se cambia
// por los tokens. El "state" evita que alguien más conecte otra cuenta; si empieza
// con "s" es la cuenta de prueba (Sandbox). Las de los talleres ("t") no pasan por
// aquí: se terminan en /vendor/hetna-tiktok con la sesión del taller. La única
// excepción es "m" (taller de Sandbox que acepta en su celular): con { ver: true }
// se contesta a qué taller se vincula y, ya confirmado, se termina aquí.
import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

import { conectarConCodigo, HETNA, SANDBOX, tallerDeState } from "../../../../lib/tiktok"
import { tokenValido } from "../../../../lib/social-hub-token"

export const POST = async (req: MedusaRequest, res: MedusaResponse) => {
  if (!tokenValido(req)) return res.status(401).json({ message: "No autorizado." })
  const b: any = req.body || {}
  const code = String(b.code || "").slice(0, 600)
  const state = String(b.state || "")
  if (!code || !/^[sm]?[a-f0-9]{32}$/.test(state)) return res.status(400).json({ ok: false, message: "Faltan datos de TikTok." })
  try {
    const knex = req.scope.resolve(ContainerRegistrationKeys.PG_CONNECTION)
    if (state[0] === "m") {
      const t = await tallerDeState(knex, state)
      if (!t) return res.status(400).json({ ok: false, message: "La liga para conectar ya venció. Pide otra en el panel del taller." })
      if (b.ver === true) return res.json({ ok: true, taller: t.nombre })
      return res.json({ ...(await conectarConCodigo(knex, code, state, t.dueno)), taller: t.nombre })
    }
    res.json(await conectarConCodigo(knex, code, state, state[0] === "s" ? SANDBOX : HETNA))
  } catch (e) {
    res.status(400).json({ ok: false, message: (e as Error).message })
  }
}
