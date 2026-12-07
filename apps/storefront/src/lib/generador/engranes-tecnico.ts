// Datos técnicos de un engrane recto de evolvente (sin corrimiento de perfil), para el plano y la
// revisión del diseño en el generador de engranes:
//
//   d  = m·z            diámetro primitivo      da = d + 2m   cabeza     df = d − 2.5m   pie
//   db = d·cos α        diámetro base           p  = π·m      paso
//   Medida sobre k dientes (Wildhaber), la que se toma con calibrador de bocas planas:
//     k  = redondear(z·α/180° + 0.5)
//     Wk = m·cos α·[π·(k − 0.5) + z·inv α]       inv α = tan α − α
//   Con juego (lo que se quita al espesor del diente) la medida baja juego·cos α.
//   Grado de recubrimiento del par:
//     εα = [√(ra1² − rb1²) + √(ra2² − rb2²) − a·sen α] / (π·m·cos α)
import { perfilEngrane } from "./engranes"

export type Proceso = "impresion" | "cnc"

export type EntradaTecnica = {
  dientes: number
  modulo: number
  presion: number // grados
  juego: number // mm quitados al espesor del diente
  barreno: number // mm (0 = sin barreno)
  espesor: number // mm (ancho de la cara del engrane)
  proceso: Proceso
  boquilla: number // mm (impresión 3D)
  fresa: number // mm de diámetro (CNC)
  dientesPar?: number // si hay par
}

export type Comprobacion = { ok: boolean; titulo: string; detalle: string }

export type DatosTecnicos = {
  primitivo: number
  cabeza: number
  pie: number
  base: number
  paso: number
  k: number
  wk: number // sin juego
  wkJuego: number // con el juego aplicado
  espesorCabeza: number // grueso del diente en la punta (mm de cuerda aproximada)
  huecoPie: number // ancho del hueco entre dientes en el pie (mm)
  par?: { distancia: number; relacion: number; recubrimiento: number }
  comprobaciones: Comprobacion[]
}

const inv = (a: number) => Math.tan(a) - a

/** Medida sobre k dientes (Wildhaber), con el juego ya quitado al espesor del diente. */
export function medidaSobreDientes(z: number, m: number, presion: number, k: number, juego = 0) {
  const a = (presion * Math.PI) / 180
  return m * Math.cos(a) * (Math.PI * (k - 0.5) + z * inv(a)) - juego * Math.cos(a)
}
const r2 = (n: number) => Math.round(n * 100) / 100

// número de dientes mínimo sin socavado (sin corrimiento de perfil), como en las tablas de taller
export const dientesMinimos = (presion: number) => (presion <= 15 ? 32 : presion <= 20 ? 17 : 12)

export function datosTecnicos(e: EntradaTecnica): DatosTecnicos {
  const z = e.dientes
  const m = e.modulo
  const a = (e.presion * Math.PI) / 180
  const d = m * z
  const da = d + 2 * m
  const df = Math.max(1, d - 2.5 * m)
  const db = d * Math.cos(a)
  const k = Math.max(2, Math.round((z * e.presion) / 180 + 0.5))
  const wk = medidaSobreDientes(z, m, e.presion, k)
  const wkJuego = medidaSobreDientes(z, m, e.presion, k, e.juego)

  // grueso del diente en la cabeza: s_a = da·(s/d + inv α − inv α_a), con s = π·m/2 − juego
  const ra = da / 2
  const rb = db / 2
  const aa = Math.acos(Math.min(1, rb / ra))
  const s = (Math.PI * m) / 2 - e.juego
  const espesorCabeza = Math.max(0, da * (s / d + inv(a) - inv(aa)))
  // hueco en el pie: el paso en el círculo de pie menos el grueso del diente ahí (≈ en el círculo base
  // o de pie, el que sea mayor)
  const rRef = Math.max(df / 2, rb)
  const aRef = Math.acos(Math.min(1, rb / rRef))
  const dienteRef = 2 * rRef * (s / d + inv(a) - inv(aRef))
  const huecoPie = Math.max(0, (2 * Math.PI * (df / 2)) / z - dienteRef * (df / 2 / rRef))

  const comprobaciones: Comprobacion[] = []
  const zMin = dientesMinimos(e.presion)
  comprobaciones.push(
    z >= zMin
      ? { ok: true, titulo: "Sin socavado", detalle: `${z} dientes ≥ ${zMin}, el mínimo a ${e.presion}°.` }
      : { ok: false, titulo: "Pie del diente socavado", detalle: `Con menos de ${zMin} dientes a ${e.presion}° el pie se adelgaza. Funciona, pero con más dientes o 25° queda más fuerte.` },
  )
  const punta = perfilEngrane(z, m, e.presion, e.juego).puntiagudo
  comprobaciones.push(
    punta
      ? { ok: false, titulo: "Dientes en punta", detalle: "La cabeza del diente se cierra: sube los dientes o baja el ángulo de presión." }
      : { ok: true, titulo: "Cabeza del diente", detalle: `Grueso en la punta: ${r2(espesorCabeza)} mm.` },
  )
  if (e.barreno > 0) {
    const corona = df / 2 - e.barreno / 2
    comprobaciones.push(
      corona >= 2 * m
        ? { ok: true, titulo: "Barreno", detalle: `Quedan ${r2(corona)} mm de material entre el barreno y el pie.` }
        : { ok: false, titulo: "Barreno muy grande", detalle: `Sólo quedan ${r2(Math.max(0, corona))} mm entre el barreno y el pie; se recomiendan ${r2(2 * m)} mm (2 × módulo).` },
    )
  }
  if (e.proceso === "impresion") {
    const min = 2 * e.boquilla
    comprobaciones.push(
      espesorCabeza >= min
        ? { ok: true, titulo: "Imprimible", detalle: `La punta del diente (${r2(espesorCabeza)} mm) es más gruesa que 2 pasadas de la boquilla de ${e.boquilla} mm.` }
        : { ok: false, titulo: "Punta muy delgada para la boquilla", detalle: `La punta mide ${r2(espesorCabeza)} mm y la boquilla de ${e.boquilla} mm necesita ${r2(min)} mm. Sube el módulo o usa boquilla más fina.` },
    )
    if (e.juego < 0.1)
      comprobaciones.push({ ok: false, titulo: "Juego muy chico para impresión", detalle: "En impresión 3D usa al menos 0.1–0.2 mm de juego para que los engranes no se traben." })
  } else {
    comprobaciones.push(
      e.fresa <= huecoPie
        ? { ok: true, titulo: "La fresa entra", detalle: `Fresa de ${e.fresa} mm; el hueco en el pie mide ${r2(huecoPie)} mm.` }
        : { ok: false, titulo: "La fresa no entra entre los dientes", detalle: `El hueco en el pie mide ${r2(huecoPie)} mm y la fresa ${e.fresa} mm: el pie quedará redondeado o sin cortar. Usa fresa de ${r2(huecoPie)} mm o menos, o sube el módulo.` },
    )
  }
  if (e.espesor < m * 3)
    comprobaciones.push({ ok: false, titulo: "Engrane delgado", detalle: `Con ${e.espesor} mm de espesor el diente aguanta poco; lo usual es de 6 a 10 veces el módulo (${r2(6 * m)}–${r2(10 * m)} mm).` })

  let par: DatosTecnicos["par"]
  if (e.dientesPar) {
    const z2 = e.dientesPar
    const d2 = m * z2
    const ra2 = d2 / 2 + m
    const rb2 = (d2 / 2) * Math.cos(a)
    const distancia = (d + d2) / 2
    const recubrimiento = (Math.sqrt(ra ** 2 - rb ** 2) + Math.sqrt(ra2 ** 2 - rb2 ** 2) - distancia * Math.sin(a)) / (Math.PI * m * Math.cos(a))
    par = { distancia, relacion: z2 / z, recubrimiento }
    comprobaciones.push(
      recubrimiento >= 1.2
        ? { ok: true, titulo: "Engranan suave", detalle: `Grado de recubrimiento ${r2(recubrimiento)} (≥ 1.2: siempre hay más de un diente en contacto).` }
        : { ok: false, titulo: "Recubrimiento bajo", detalle: `Grado de recubrimiento ${r2(recubrimiento)}: por debajo de 1.2 el par golpea. Usa más dientes.` },
    )
  }

  return { primitivo: d, cabeza: da, pie: df, base: db, paso: Math.PI * m, k, wk, wkJuego, espesorCabeza, huecoPie, par, comprobaciones }
}
