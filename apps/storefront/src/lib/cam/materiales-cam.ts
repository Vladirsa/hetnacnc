// Biblioteca de materiales del CAM (fase 2C): cada material trae su tabla de
// corte por diámetro de fresa. Los cinco de fábrica son el punto de partida:
// se duplican y se ajustan a lo que de verdad funciona en el taller.
import type { MaterialCam, RecetaCorte } from "@/lib/data/cam-maquinas"

/** Los mismos valores que usa el motor (infra/cam/materiales.json), conservadores a propósito. */
export const MATERIALES_FABRICA: MaterialCam[] = [
  { id: "mdf", nombre: "MDF", densidad: 0.75, notas: "El más común en router. Genera mucho polvo fino: aspiración obligatoria.", tabla: [
    { diametro: 3, avance: 1800, penetracion: 600, pasada: 2, rpm: 18000 },
    { diametro: 6, avance: 2400, penetracion: 800, pasada: 4, rpm: 16000 },
    { diametro: 8, avance: 2800, penetracion: 900, pasada: 5, rpm: 15000 },
  ] },
  { id: "acrilico", nombre: "Acrílico", densidad: 1.18, notas: "Se funde si la fresa va lenta. Mejor avance alto y una sola pasada de acabado.", tabla: [
    { diametro: 3, avance: 1200, penetracion: 400, pasada: 1.5, rpm: 16000 },
    { diametro: 6, avance: 1800, penetracion: 600, pasada: 3, rpm: 14000 },
    { diametro: 8, avance: 2000, penetracion: 700, pasada: 4, rpm: 13000 },
  ] },
  { id: "pino", nombre: "Pino / madera blanda", densidad: 0.5, notas: "Perdona mucho. Cuidado con la fibra en cortes a contrahílo.", tabla: [
    { diametro: 3, avance: 2000, penetracion: 700, pasada: 3, rpm: 18000 },
    { diametro: 6, avance: 3000, penetracion: 1000, pasada: 6, rpm: 16000 },
    { diametro: 8, avance: 3500, penetracion: 1200, pasada: 8, rpm: 15000 },
  ] },
  { id: "encino", nombre: "Encino / madera dura", densidad: 0.75, notas: "Menos profundidad por pasada que el pino o se quema el filo.", tabla: [
    { diametro: 3, avance: 1400, penetracion: 500, pasada: 2, rpm: 18000 },
    { diametro: 6, avance: 2000, penetracion: 700, pasada: 4, rpm: 16000 },
    { diametro: 8, avance: 2400, penetracion: 800, pasada: 5, rpm: 15000 },
  ] },
  { id: "aluminio", nombre: "Aluminio", densidad: 2.7, notas: "Necesita lubricación y fresa para aluminio. Pasadas chicas y avance constante.", tabla: [
    { diametro: 3, avance: 400, penetracion: 120, pasada: 0.4, rpm: 14000 },
    { diametro: 6, avance: 600, penetracion: 180, pasada: 0.8, rpm: 12000 },
    { diametro: 8, avance: 700, penetracion: 200, pasada: 1, rpm: 11000 },
  ] },
]

/** Prefijo con el que el selector de material distingue un material propio. */
export const PREFIJO_PROPIO = "propio:"
export const esMaterialPropio = (v: string) => v.startsWith(PREFIJO_PROPIO)
export const idPropio = (v: string) => v.slice(PREFIJO_PROPIO.length)

export const FILA_NUEVA: RecetaCorte = { diametro: 6, avance: 1500, penetracion: 500, pasada: 2, rpm: 16000 }

/** Copia de un material de fábrica, lista para editarse como propio. */
export function copiaDeFabrica(id: string): MaterialCam | undefined {
  const m = MATERIALES_FABRICA.find((x) => x.id === id)
  return m ? { ...m, id: "", nombre: `${m.nombre} (mío)`, tabla: m.tabla.map((r) => ({ ...r })) } : undefined
}

/** Lo que usará el motor para esa fresa: la fila del diámetro igual o el menor más cercano; si es más delgada que todas, se reduce en proporción. */
export function filaParaDiametro(m: MaterialCam, diametro: number): RecetaCorte | undefined {
  const tabla = [...m.tabla].sort((a, b) => a.diametro - b.diametro)
  if (!tabla.length) return undefined
  let elegida = tabla[0]
  for (const r of tabla) if (r.diametro <= diametro + 1e-9) elegida = r
  if (!(diametro > 0) || diametro >= elegida.diametro - 1e-9) return elegida
  const k = diametro / elegida.diametro
  return { ...elegida, avance: Math.max(10, Math.round(elegida.avance * k)), penetracion: Math.max(5, Math.round(elegida.penetracion * k)), pasada: Math.max(0.05, Math.round(elegida.pasada * k * 100) / 100) }
}

/** Lo que se manda al motor: {nombre, notas, por_diametro:{"6":{...}}}. */
export function paraElMotor(m: MaterialCam) {
  const por_diametro: Record<string, { avance: number; penetracion: number; profundidad_pasada: number; rpm: number }> = {}
  for (const r of m.tabla) {
    por_diametro[String(r.diametro)] = { avance: r.avance, penetracion: r.penetracion, profundidad_pasada: r.pasada, rpm: r.rpm }
  }
  return { nombre: m.nombre, notas: m.notas, por_diametro }
}

/** Revisa que la tabla tenga sentido antes de guardarla. */
export function avisosDeMaterial(m: MaterialCam): string[] {
  const a: string[] = []
  if (!m.nombre.trim()) a.push("Ponle nombre al material.")
  if (!m.tabla.length) a.push("Agrega al menos una fila: el CAM necesita saber qué avance usar.")
  const vistos = new Set<number>()
  for (const r of m.tabla) {
    if (vistos.has(r.diametro)) a.push(`El diámetro ${r.diametro} mm está repetido.`)
    vistos.add(r.diametro)
    if (r.penetracion > r.avance) a.push(`Ø${r.diametro}: la bajada en Z (${r.penetracion}) es más rápida que el avance (${r.avance}). Normalmente baja más despacio.`)
    if (r.pasada > r.diametro * 2) a.push(`Ø${r.diametro}: una pasada de ${r.pasada} mm es más de 2 veces el diámetro; revisa que sea correcta.`)
  }
  return a
}

export function resumenMaterial(m: MaterialCam): string {
  const diam = m.tabla.map((r) => `Ø${r.diametro}`).join(", ")
  return `${m.nombre} · ${m.tabla.length} ${m.tabla.length === 1 ? "fresa" : "fresas"}${diam ? ` (${diam})` : ""}`
}

const texto = (v: unknown, max: number) => String(v ?? "").replace(/[<>]/g, "").trim().slice(0, max)
const num = (v: unknown, min: number, max: number, def: number) => {
  const n = Number(v)
  return Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : def
}

/** Limpia los materiales que vienen de la cuenta o del navegador: nada fuera de rango, nada de más. */
export function limpiarMateriales(crudo: unknown): MaterialCam[] {
  return (Array.isArray(crudo) ? crudo : []).slice(0, 30).map((m: any, i: number): MaterialCam => ({
    id: texto(m?.id, 24) || `mat${i}`,
    nombre: texto(m?.nombre, 40) || `Material ${i + 1}`,
    densidad: num(m?.densidad, 0, 25, 0),
    notas: texto(m?.notas, 200),
    tabla: (Array.isArray(m?.tabla) ? m.tabla : [])
      .slice(0, 20)
      .map((r: any): RecetaCorte => ({
        diametro: num(r?.diametro, 0.1, 30, 6),
        avance: num(r?.avance, 10, 30000, 1000),
        penetracion: num(r?.penetracion, 5, 10000, 300),
        pasada: num(r?.pasada, 0.05, 50, 1),
        rpm: Math.round(num(r?.rpm, 500, 60000, 12000)),
      }))
      .sort((a: RecetaCorte, b: RecetaCorte) => a.diametro - b.diametro),
  }))
}
