// Lo que se le enseña a quien topa con un candado del CAM: qué plan lo abre, cuánto cuesta y qué trae.
// El precio sale de la misma lista que la página de planes, para que nunca digan cosas distintas.
import { PLANES_APP } from "@/lib/hetna/app-taller"

export type OfertaPlan = { clave: string; nombre: string; precio: string; nota: string; anual?: string; incluye: string }

// Lo que cada plan abre EN EL CAM (la regla vive en packages/api/src/lib/cam-cupo.ts)
const INCLUYE_CAM: Record<string, string> = {
  taller: "CAM 2D y 3D sin límite, corte por plasma y 30 programas de torno al mes.",
  pro: "Todo lo del plan Taller, torno sin límite y grabado en torno.",
  industrial: "Todo lo del plan Pro y los programas de 4 y 5 ejes.",
}

/** La oferta del plan que hace falta. null si no se sabe cuál es o si es el gratis. */
export function ofertaDePlan(planNecesario: unknown): OfertaPlan | null {
  const clave = String(planNecesario || "").toLowerCase()
  const plan = PLANES_APP.find((p) => p.clave === clave)
  if (!plan || !INCLUYE_CAM[clave]) return null
  return { clave, nombre: plan.nombre, precio: plan.precio, nota: plan.nota, anual: plan.anual, incluye: INCLUYE_CAM[clave] }
}
