// Fase B2: talleres rankeados en la ciudad del cliente (/cotizar). Dentro de
// la misma cercanía (lib/ubicacion/cercania.ts) se ordena por lo que el taller
// HIZO: calificación (promedio bayesiano, como en /talleres/ranking), tiempo de
// respuesta medido y trabajos terminados en HETNA. En un proyecto de muebles
// van primero los que hacen muebles, y cada uno dice su corte "desde" por hoja.

import type { Taller } from "./talleres"

// Con pocas reseñas la calificación se acerca a 4.0: una sola de 5 no gana a 30 de 4.8
const PRIOR = 4
const PESO = 3
export const calificacionBayes = (valor: number | undefined, n: number | undefined) =>
  valor == null || !n ? null : (PRIOR * PESO + valor * n) / (PESO + n)

/** 0–1: responde en ≤ 2 h → 1; en 24 h → 0.5; en ≥ 72 h → 0. Sin dato → 0.3. */
export const puntoRespuesta = (h: number | null | undefined) => {
  if (h == null || !Number.isFinite(h) || h < 0) return 0.3
  if (h <= 2) return 1
  if (h <= 24) return 1 - (0.5 * (h - 2)) / 22
  return Math.max(0, 0.5 - (0.5 * (h - 24)) / 48)
}

/** 0 a 1: calificación 50 %, respuesta 25 %, terminados 15 %, verificado 10 %. */
export function puntajeTaller(t: Taller): number {
  const p = t.perfil
  const cal = calificacionBayes(p.calificacion, p.resenas)
  const terminados = p.medido?.terminados ?? 0
  return (
    0.5 * ((cal ?? 3.5) / 5) +
    0.25 * puntoRespuesta(p.medido?.respuesta_horas) +
    0.15 * Math.min(1, Math.log10(1 + terminados) / 2) + // 99 trabajos ya da el máximo
    0.1 * Number(t.verificado)
  )
}

const MUEBLES = /mueble|carpinter|ebanist|cocina|cl[oó]set|melamina/i
/** ¿Hace muebles? Lo declara en su ficha (industria, oficio, servicio o capacidad; no basta con cortar MDF). */
export function haceMuebles(t: Taller): boolean {
  const p = t.perfil
  return (
    p.tecnica.industrias.includes("Muebles y carpintería") ||
    (p.oficios || []).some((o) => /carpinter|ebanist/i.test(o)) ||
    [...p.servicios, ...p.capacidades].some((s) => MUEBLES.test(s))
  )
}

/** Hoja estándar de melamina/MDF: 1.22 × 2.44 m. */
export const M2_HOJA = 1.22 * 2.44
/** Corte "desde" por hoja con su tarifa de Corte CNC por m² (redondeado a $10), o null si no la publicó. */
export function desdeHoja(t: Taller): number | null {
  const tf = t.perfil.tarifas["Corte CNC"]
  if (!tf || !(tf.m2 > 0)) return null
  return Math.max(tf.minimo || 0, Math.round((tf.m2 * M2_HOJA) / 10) * 10)
}

/** Para el sort dentro de la misma cercanía: negativo si `a` va antes. */
export function compararTalleres(a: Taller, b: Taller, muebles = false): number {
  return (muebles ? Number(haceMuebles(b)) - Number(haceMuebles(a)) : 0) || puntajeTaller(b) - puntajeTaller(a)
}
