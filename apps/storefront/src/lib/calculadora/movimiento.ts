// Tiempo real de un recorrido: la máquina no va todo el camino a la velocidad programada.
// En cada esquina frena, y vuelve a acelerar. En piezas chicas o muy caladas casi nunca
// alcanza el avance del programa, así que "metros ÷ avance" se queda corto.
//
// Modelo: perfil trapezoidal de velocidad (aceleración constante), el mismo que usan los
// controladores (GRBL, Mach3, Ruida, LinuxCNC) para planear el movimiento. Cada tramo entre
// dos esquinas arranca y termina a la velocidad de esquina:
//
//   distancia para acelerar:  d = (v² − ve²) ÷ (2·a)
//   tramo largo (L ≥ 2·d):    t = L ÷ v + (v − ve)² ÷ (a·v)
//   tramo corto (L < 2·d):    pico vp = √(ve² + a·L),  t = 2·(vp − ve) ÷ a
//
// Unidades: mm, mm/s, mm/s², segundos. Sin IA: son cuentas exactas de cinemática.

/** Aceleración típica por clase de máquina (mm/s²). Son valores de arranque, NO medidos en la
 *  máquina del taller: la real está en el controlador (parámetro de aceleración de cada eje). */
export const ACELERACION_TIPICA: Record<string, { a: number; esquina: number; nota: string }> = {
  router_hobby: { a: 400, esquina: 5, nota: "Router 6040/6090 con motores a pasos" },
  router: { a: 1000, esquina: 8, nota: "Router 1325/1530 de taller, cremallera" },
  router_industrial: { a: 2500, esquina: 12, nota: "Router industrial con servos" },
  laser_co2: { a: 3000, esquina: 15, nota: "Láser CO₂ de banda (Ruida), aceleración de corte" },
  plasma: { a: 1200, esquina: 10, nota: "Mesa de plasma de taller" },
  laser_fibra: { a: 8000, esquina: 20, nota: "Láser de fibra con servos (≈ 0.8 g)" },
}

/** Segundos que tarda un tramo recto de `largo` mm que arranca y termina a `vEsquina`. */
export function tiempoTramo(largo: number, v: number, a: number, vEsquina = 0): number {
  if (!(largo > 0) || !(v > 0)) return 0
  if (!(a > 0) || !Number.isFinite(a)) return largo / v
  const ve = Math.min(Math.max(0, vEsquina), v)
  if (ve >= v) return largo / v
  const d = (v * v - ve * ve) / (2 * a)
  if (largo >= 2 * d) return largo / v + ((v - ve) * (v - ve)) / (a * v)
  const vp = Math.sqrt(ve * ve + a * largo)
  return (2 * (vp - ve)) / a
}

export type Recorrido = {
  /** mm de corte en total */
  longitud: number
  /** Veces que la máquina tiene que frenar: esquinas marcadas + arranques de cada contorno */
  esquinas: number
  /** Avance programado, mm/min */
  avance: number
  /** mm/s² */
  aceleracion: number
  /** Velocidad a la que pasa las esquinas, mm/s */
  velEsquina?: number
}

/** Tiempo del recorrido (s) y velocidad efectiva (mm/min). Reparte la longitud en tramos iguales
 *  entre esquinas: es exacto para polígonos regulares y una buena media para el resto. */
export function tiempoRecorrido(r: Recorrido): { segundos: number; efectiva: number; alcanzaAvance: boolean; factor: number } {
  const v = r.avance / 60
  if (!(r.longitud > 0) || !(v > 0)) return { segundos: 0, efectiva: 0, alcanzaAvance: false, factor: 1 }
  const tramos = Math.max(1, Math.round(r.esquinas))
  const largo = r.longitud / tramos
  const ve = r.velEsquina ?? 0
  const segundos = tramos * tiempoTramo(largo, v, r.aceleracion, ve)
  const d = r.aceleracion > 0 ? (v * v - Math.min(ve, v) ** 2) / (2 * r.aceleracion) : 0
  return { segundos, efectiva: (r.longitud / segundos) * 60, alcanzaAvance: largo >= 2 * d, factor: segundos / (r.longitud / v) }
}

/** Cuenta las esquinas de un contorno (lista de puntos): cambios de dirección de más de
 *  `umbral` grados. Las curvas suaves hechas de muchos tramitos no cuentan. */
export function contarEsquinas(puntos: { x: number; y: number }[], cerrado = true, umbral = 30): number {
  const n = puntos.length
  if (n < 3) return n < 2 ? 0 : 1
  let esquinas = 0
  const lim = (umbral * Math.PI) / 180
  const hasta = cerrado ? n : n - 1
  for (let i = cerrado ? 0 : 1; i < hasta; i++) {
    const a = puntos[(i - 1 + n) % n], b = puntos[i], c = puntos[(i + 1) % n]
    const ux = b.x - a.x, uy = b.y - a.y, vx = c.x - b.x, vy = c.y - b.y
    const lu = Math.hypot(ux, uy), lv = Math.hypot(vx, vy)
    if (lu < 1e-6 || lv < 1e-6) continue
    const ang = Math.acos(Math.max(-1, Math.min(1, (ux * vx + uy * vy) / (lu * lv))))
    if (ang > lim) esquinas++
  }
  // Un contorno sin esquinas (un círculo) igual arranca y frena una vez
  return Math.max(1, esquinas)
}


/**
 * Cuántas veces más tarda un recorrido real que "metros ÷ avance" por frenar y volver a acelerar en las
 * esquinas. Mismo cálculo que `factorFrenado` de la app (Cotizador, lib/simulador2/recetas.dart): un tramo típico
 * de 150 mm entre esquinas, que arranca y termina a 8 mm/s. Avance en mm/min, aceleración en mm/s².
 */
export function factorFrenado(avanceMMin: number, aceleracion: number, tramoMm = 150, esquinaMMs = 8): number {
  const v = avanceMMin / 60
  if (!(v > 0) || !(aceleracion > 0) || !(tramoMm > 0)) return 1
  const ve = Math.min(Math.max(0, esquinaMMs), v)
  if (ve >= v) return 1
  const d = (v * v - ve * ve) / (2 * aceleracion)
  const t = tramoMm >= 2 * d ? tramoMm / v + (v - ve) ** 2 / (aceleracion * v) : (2 * (Math.sqrt(ve * ve + aceleracion * tramoMm) - ve)) / aceleracion
  return t / (tramoMm / v)
}
