// Terreno para el laboratorio CAM de 3, 4 y 5 ejes.
//
// ESTE ARCHIVO TODAVÍA NO SE USA EN NINGUNA PANTALLA ni cambia ningún resultado de la
// calculadora, del simulador o de los precios. Sólo reúne las cuentas que el laboratorio CAM va a
// necesitar cuando se agregue, para que salgan del mismo motor y no de una copia aparte:
//
//  1. Descripción de los ejes de una máquina (cuántos son lineales y cuántos rotativos, con su
//     velocidad y aceleración) y a qué clase pertenece (3, 3+1, 4 o 5 ejes).
//  2. Tiempo de un movimiento simultáneo: lo manda el eje más lento (usa el mismo modelo
//     trapezoidal de movimiento.ts).
//  3. Cuentas de fresa de punta esférica: altura de cresta ("scallop") por paso lateral, paso
//     lateral para una cresta pedida y diámetro efectivo de corte cuando la herramienta se inclina.
//  4. Conversión de avance lineal a angular (°/min) y a "tiempo inverso" (G93) para ejes rotativos.
//
// Unidades: mm, grados, mm/min o °/min para velocidades, mm/s² o °/s² para aceleraciones.

import { tiempoTramo } from "./movimiento"

export type EjeMaquina = {
  /** X, Y, Z, A, B, C */
  nombre: string
  tipo: "lineal" | "rotativo"
  /** Velocidad máxima: mm/min (lineal) o °/min (rotativo). */
  vMax: number
  /** Aceleración: mm/s² (lineal) o °/s² (rotativo). */
  acel: number
}
export type PerfilEjes = { ejes: EjeMaquina[] }

export type ClaseEjes = "2 ejes" | "3 ejes" | "3+1 ejes (indexado o continuo)" | "4 ejes" | "5 ejes" | "otra"

/** Clase de la máquina según sus ejes. Un solo rotativo con tres lineales es "3+1": se vuelve
 *  4 ejes de verdad sólo si el controlador mueve el rotativo junto con los lineales (interpolación). */
export function clasificarEjes(p: PerfilEjes): ClaseEjes {
  const lin = p.ejes.filter((x) => x.tipo === "lineal").length
  const rot = p.ejes.filter((x) => x.tipo === "rotativo").length
  if (lin === 2 && rot === 0) return "2 ejes"
  if (lin === 3 && rot === 0) return "3 ejes"
  if (lin === 3 && rot === 1) return "3+1 ejes (indexado o continuo)"
  if (lin === 3 && rot === 2) return "5 ejes"
  if (lin === 2 && rot === 2) return "4 ejes"
  return "otra"
}

/** Tiempo (s) de un movimiento en el que se mueven varios ejes a la vez, parando al final.
 *  `recorrido` trae cuánto avanza cada eje (mm o °). Manda el eje que tarda más. */
export function tiempoMovimientoSimultaneo(p: PerfilEjes, recorrido: Record<string, number>): { segundos: number; ejeLimitante: string | null } {
  let segundos = 0
  let ejeLimitante: string | null = null
  for (const eje of p.ejes) {
    const largo = Math.abs(recorrido[eje.nombre] ?? 0)
    if (!(largo > 0)) continue
    const t = tiempoTramo(largo, eje.vMax / 60, eje.acel)
    if (t > segundos) {
      segundos = t
      ejeLimitante = eje.nombre
    }
  }
  return { segundos, ejeLimitante }
}

/** Altura de cresta (mm) que deja una fresa de punta esférica de radio R con paso lateral `paso`
 *  sobre una superficie plana: h = R − √(R² − (paso/2)²). */
export function alturaCresta(radio: number, paso: number): number {
  if (!(radio > 0) || !(paso > 0)) return 0
  const m = paso / 2
  return m >= radio ? radio : radio - Math.sqrt(radio * radio - m * m)
}

/** Paso lateral (mm) que deja justo la altura de cresta pedida: paso = 2·√(2·R·h − h²). */
export function pasoPorCresta(radio: number, cresta: number): number {
  if (!(radio > 0) || !(cresta > 0)) return 0
  if (cresta >= radio) return 2 * radio
  return 2 * Math.sqrt(2 * radio * cresta - cresta * cresta)
}

/** Diámetro efectivo de corte de una fresa esférica de diámetro D que corta a profundidad `ap`,
 *  con la herramienta inclinada `inclinacion` grados respecto a la normal de la superficie:
 *  De = D · sin(inclinación + arccos(1 − 2·ap/D)). Sin inclinación equivale a 2·√(ap·(D − ap)).
 *  Es el diámetro con el que se debe calcular la velocidad de corte, no el nominal. */
export function diametroEfectivoEsferica(D: number, ap: number, inclinacion = 0): number {
  if (!(D > 0) || !(ap > 0)) return 0
  const base = Math.acos(Math.max(-1, Math.min(1, 1 - (2 * ap) / D)))
  const ang = Math.min(Math.PI / 2, base + (inclinacion * Math.PI) / 180)
  return D * Math.sin(ang)
}

/** RPM para mantener una velocidad de corte `vc` (m/min) en un diámetro efectivo `De` (mm). */
export const rpmParaVelocidad = (vc: number, De: number) => (De > 0 ? (1000 * vc) / (Math.PI * De) : 0)

/** Avance angular (°/min) de un eje rotativo para que la superficie a `radio` mm del eje vaya a
 *  `avance` mm/min. */
export const avanceAngular = (avance: number, radio: number) => (radio > 0 ? (avance * 180) / (Math.PI * radio) : 0)

/** Avance en tiempo inverso (G93, 1/min): el movimiento de `largo` mm a `avance` mm/min se hace
 *  en 1/F minutos. Es lo que piden los controladores para movimientos con ejes rotativos. */
export const avanceTiempoInverso = (avance: number, largo: number) => (largo > 0 ? avance / largo : 0)
