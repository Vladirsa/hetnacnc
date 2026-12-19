// Fase B2: talleres rankeados en la ciudad del cliente (/cotizar). Dentro de
// la misma cercanía (lib/ubicacion/cercania.ts) se ordena por lo que el taller
// HIZO: calificación (promedio bayesiano, el mismo de /talleres/ranking) y el
// puntaje que HETNA mide cada día (packages/api/src/lib/reputacion-medida.ts:
// terminados, puntualidad, respuesta y reclamos). Todo lo escribe HETNA; el
// taller no lo puede cambiar (PROTEGIDAS_PERFIL). En un proyecto de muebles
// van primero los que hacen muebles, y cada uno dice su corte "desde" por hoja.

import type { Taller } from "./talleres"

// Con pocas reseñas la calificación se acerca a 4.0: una sola de 5 no gana a 30 de 4.8
const PRIOR = 4
const PESO = 3
export const calificacionBayes = (valor: number | undefined | null, n: number | undefined | null) =>
  valor == null || !Number.isFinite(valor) || !n || !(n > 0) ? null : (PRIOR * PESO + valor * n) / (PESO + n)

/** 0–1: responde en ≤ 2 h → 1; en 24 h → 0.5; en ≥ 72 h → 0. Sin dato → 0.3. */
export const puntoRespuesta = (h: number | null | undefined) => {
  if (h == null || !Number.isFinite(h) || h < 0) return 0.3
  if (h <= 2) return 1
  if (h <= 24) return 1 - (0.5 * (h - 2)) / 22
  return Math.max(0, 0.5 - (0.5 * (h - 24)) / 48)
}

/**
 * 0 a 1: calificación 55 % y lo medido 45 %. Con historial suficiente lo medido
 * es el puntaje de HETNA (incluye reclamos y cancelaciones); sin él, la respuesta
 * y los trabajos terminados que haya.
 */
export function puntajeTaller(t: Taller): number {
  const p = t.perfil
  const m = p.medido
  const cal = calificacionBayes(p.calificacion, p.resenas)
  const medido =
    m?.suficiente && m.puntaje != null
      ? Math.max(0, Math.min(100, m.puntaje)) / 100
      : 0.6 * puntoRespuesta(m?.respuesta_horas) + 0.4 * Math.min(1, Math.log10(1 + (m?.terminados ?? 0)) / 2) // 99 trabajos ya da el máximo
  return 0.55 * ((cal ?? 3.5) / 5) + 0.45 * medido
}

const MUEBLES = /mueble|carpinter|ebanist|cocina|cl[oó]set|melamina/i
/** ¿Hace muebles? Lo declara en su ficha (industria, oficio, servicio o capacidad; no basta con cortar MDF). */
export function haceMuebles(t: Taller): boolean {
  const p = t.perfil
  return (
    (p.tecnica?.industrias || []).includes("Muebles y carpintería") ||
    (p.oficios || []).some((o) => /carpinter|ebanist/i.test(o)) ||
    [...(p.servicios || []), ...(p.capacidades || [])].some((s) => MUEBLES.test(s))
  )
}

/** Hoja estándar de melamina/MDF: 1.22 × 2.44 m. */
export const M2_HOJA = 1.22 * 2.44
/**
 * Corte "desde" por hoja con su tarifa de Corte CNC por m² (redondeado a $10).
 * null si no la publicó o si también cobra por metro de corte: en muebles eso es
 * lo que más pesa y el "desde" saldría engañosamente barato.
 */
export function desdeHoja(t: Taller): number | null {
  const tf = t.perfil.tarifas["Corte CNC"]
  if (!tf || !(tf.m2 > 0) || (tf.metro || 0) > 0) return null
  return Math.max(tf.minimo || 0, Math.round((tf.m2 * M2_HOJA) / 10) * 10)
}

type Clave = { muebles: boolean; verificado: boolean; puntaje: number }
/** Se calcula una vez por taller (no en cada comparación del sort). */
export const claveOrden = (t: Taller): Clave => ({ muebles: haceMuebles(t), verificado: t.verificado, puntaje: puntajeTaller(t) })

/** Dentro de la misma cercanía: los que hacen muebles (si es un proyecto de muebles), verificados y luego el puntaje. */
export function compararClaves(a: Clave, b: Clave, muebles = false): number {
  return (muebles ? Number(b.muebles) - Number(a.muebles) : 0) || Number(b.verificado) - Number(a.verificado) || b.puntaje - a.puntaje
}
export const compararTalleres = (a: Taller, b: Taller, muebles = false) => compararClaves(claveOrden(a), claveOrden(b), muebles)
