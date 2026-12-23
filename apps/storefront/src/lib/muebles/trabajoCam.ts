// Una hoja de un mueble como trabajo completo del CAM 2D (sin pantalla ni red): el dibujo desde la
// esquina de la hoja, su grosor y sus operaciones. Lo manda hojaAlCam.ts.
import { type OpDeCapa, anchoDeRanura, operacionesDeCapas, perforados } from "@/lib/cam/operaciones-de-capas"
import { dibujo } from "@/lib/generador/geo2d"
import { dibujoDXF } from "@/lib/generador/vectores"

import { type HojaCam, hojaParada } from "./hojasCam"

/** El CAM 2D acepta hasta 12 operaciones por trabajo. */
export const MAX_OPS = 12

/** La fresa de corte que sale de la separación entre piezas (fresa + 2 mm, la regla del taller). */
export const fresaDeSeparacion = (separacion: number) => Math.round(Math.max(3, Math.min(12, separacion - 2)) * 100) / 100

export type TrabajoCam = { version: 1; archivo: string; dxf: string; material: string; espesor: string; maquinaId?: string; origen: false; ops: OpDeCapa[]; anidar: false; extras: []; /** herrajes que no caben en el grosor */ avisos?: string[] }

export function trabajoDeHoja(h: HojaCam, o: { nombre: string; fresa: number; parada: boolean; maquinaId?: string }): TrabajoCam {
  const h1 = { ...h, trazos: perforados(h.trazos) }
  const v = o.parada && h.largo > h.ancho ? hojaParada(h1) : h1
  const { ops, avisos } = operacionesDeCapas(v.trazos.map((t) => t.capa || ""), h.grosor, { fresa: o.fresa, ranura: anchoDeRanura(v.trazos), deMueble: true })
  return {
    version: 1,
    archivo: `${o.nombre}-${h.clave}`.slice(0, 74) + ".dxf",
    // [0, 0]: la esquina de la hoja es el cero, con su margen; no la primera pieza
    dxf: dibujoDXF(dibujo(v.trazos), undefined, [0, 0], [0, 0]),
    material: "mdf",
    espesor: String(h.grosor),
    ...(o.maquinaId ? { maquinaId: o.maquinaId } : {}),
    origen: false,
    ops,
    anidar: false,
    extras: [],
    ...(avisos.length ? { avisos } : {}),
  }
}

/** Revisión de herrajes de una hoja antes de mandarla: lo que no cabe en el grosor del tablero. */
export function avisosDeHerrajes(h: HojaCam): string[] {
  return operacionesDeCapas(h.trazos.map((t) => t.capa || ""), h.grosor, { deMueble: true }).avisos
}
