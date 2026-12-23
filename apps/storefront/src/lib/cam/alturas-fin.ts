// Alturas de traslado y fin de programa de la ficha de la máquina (fase 23).
// - Altura de seguridad: a la que arranca, cambia de herramienta y termina.
// - Altura de transición: a la que pasa de una figura a otra (igual o más baja que la de seguridad).
// - Al terminar: volver al origen, quedarse donde acabó o estacionarse en un punto.
import type { MaquinaCam } from "@/lib/data/cam-maquinas"

export type AlTerminar = "origen" | "quedarse" | "estacion"
export const AL_TERMINAR: { id: AlTerminar; nombre: string; nota: string }[] = [
  { id: "origen", nombre: "Volver al origen (X0 Y0)", nota: "La fresa sube y regresa al cero de la pieza. Es lo de fábrica." },
  { id: "quedarse", nombre: "Quedarse donde terminó", nota: "La fresa sólo sube. Útil si en el origen hay una prensa o un tope." },
  { id: "estacion", nombre: "Ir a un punto para descargar", nota: "La fresa sube y el puente se va al punto que captures (por ejemplo al fondo de la mesa) para dejar libre la pieza." },
]

const SEGURIDAD_FABRICA = { router: 5, laser: 5, plasma: 20 } as const

/** Altura de seguridad que se usa de verdad: la de la ficha (sólo router) o la de fábrica. */
export function alturaSeguridad(m: Pick<MaquinaCam, "tipo" | "zSeguro">): number {
  if (m.tipo !== "router") return SEGURIDAD_FABRICA[m.tipo]
  const z = Number(m.zSeguro)
  return Number.isFinite(z) && z >= 1 && z <= 100 ? z : SEGURIDAD_FABRICA.router
}

/** Altura de transición válida, o undefined si no aplica (entonces todo va a la de seguridad). */
export function alturaTransicion(m: Pick<MaquinaCam, "tipo" | "zSeguro" | "zTransicion">): number | undefined {
  if (m.tipo !== "router") return undefined
  const z = Number(m.zTransicion)
  const seg = alturaSeguridad(m)
  return Number.isFinite(z) && z >= 1 && z < seg ? z : undefined
}

/** Lo que se le manda al motor dentro de `maquina`. */
export function alturasYFinParaMotor(m: MaquinaCam): { seguridad: number; transicion?: number; al_terminar: AlTerminar; estacion_x?: number; estacion_y?: number } {
  const seguridad = alturaSeguridad(m)
  const transicion = alturaTransicion(m)
  const fin: AlTerminar = m.alTerminar === "quedarse" || m.alTerminar === "estacion" ? m.alTerminar : "origen"
  return {
    seguridad,
    ...(transicion !== undefined ? { transicion } : {}),
    al_terminar: fin,
    ...(fin === "estacion" ? { estacion_x: Number(m.estacionX) || 0, estacion_y: Number(m.estacionY) || 0 } : {}),
  }
}

/** Avisos para la ficha: lo que conviene revisar antes de guardar. */
export function avisosAlturasFin(m: MaquinaCam): string[] {
  const a: string[] = []
  if (m.tipo !== "router") return a
  const seg = alturaSeguridad(m)
  if (m.zTransicion && m.zTransicion >= seg) a.push("La altura de transición debe ser menor que la de seguridad: se usará la de seguridad en todo el programa.")
  if (m.zTransicion && m.zTransicion < 2) a.push("Una transición de menos de 2 mm puede rozar material alabeado o virutas: revisa que tu tablero esté plano.")
  if (m.mesaZ && seg > m.mesaZ) a.push("La altura de seguridad es mayor que el recorrido en Z de la máquina.")
  if (m.alTerminar === "estacion") {
    const x = Number(m.estacionX) || 0, y = Number(m.estacionY) || 0
    if ((m.mesaX && (x < 0 || x > m.mesaX)) || (m.mesaY && (y < 0 || y > m.mesaY)))
      a.push("El punto para descargar queda fuera de la mesa (medido desde el origen de la pieza): revisa que la máquina sí pueda llegar.")
  }
  return a
}
