// Datos de la pieza en números (dic 2026): el asistente de hetnacnc.com/cotizar
// ya sabe material, espesor y, si el cliente subió su DXF/SVG/STL, medidas,
// metros de corte y perforaciones. Se guardan aparte del texto para que la app
// del Cotizador abra el simulador del taller ya lleno (lib/cotizador-solicitudes.ts)
// sin volver a capturar nada ni descargar el archivo del cliente.
//
// Todo llega del navegador: se valida y se acota aquí. Nunca lleva datos del cliente.

export type PiezaTrabajo = {
  tipo: "2d" | "3d"
  /** Caja envolvente en mm (en 2D: ancho × alto de la lámina) */
  ancho_mm?: number
  alto_mm?: number
  /** Sólo 3D: la tercera medida */
  largo_mm?: number
  /** Sólo 2D y sólo si vino de un archivo */
  corte_mm?: number
  perforaciones?: number
  area_mm2?: number
  /** Sólo 3D */
  volumen_cm3?: number
  espesor_mm?: number
  /** Clave del asistente: acero, inoxidable, aluminio, mdf, madera, acrilico, pvc, plastico */
  material?: string
  /** La máquina que recomendó el asistente (p. ej. «Plasma CNC») */
  maquina?: string
  /** true = las medidas salieron del archivo del cliente; false = las escribió o son aproximadas */
  de_archivo: boolean
}

const MATERIALES = ["acero", "inoxidable", "aluminio", "mdf", "madera", "acrilico", "pvc", "plastico"]

const num = (v: unknown, max: number, decimales = 2): number | undefined => {
  const n = Number(v)
  if (!Number.isFinite(n) || n <= 0 || n > max) return undefined
  const f = 10 ** decimales
  return Math.round(n * f) / f
}

/** La pieza validada, o null si no trae nada útil. */
export function piezaSegura(x: unknown): PiezaTrabajo | null {
  if (!x || typeof x !== "object" || Array.isArray(x)) return null
  const o = x as Record<string, unknown>
  const tipo = o.tipo === "3d" ? "3d" : "2d"
  const p: PiezaTrabajo = { tipo, de_archivo: o.de_archivo === true }
  const set = <K extends keyof PiezaTrabajo>(k: K, v: PiezaTrabajo[K] | undefined) => {
    if (v !== undefined) p[k] = v
  }
  set("ancho_mm", num(o.ancho_mm, 20_000, 1))
  set("alto_mm", num(o.alto_mm, 20_000, 1))
  set("espesor_mm", num(o.espesor_mm, 300, 2))
  if (tipo === "2d") {
    set("corte_mm", num(o.corte_mm, 10_000_000, 0))
    const perf = Number(o.perforaciones)
    if (Number.isInteger(perf) && perf >= 0 && perf <= 100_000) p.perforaciones = perf
    set("area_mm2", num(o.area_mm2, 400_000_000, 0))
  } else {
    set("largo_mm", num(o.largo_mm, 20_000, 1))
    set("volumen_cm3", num(o.volumen_cm3, 10_000_000, 1))
  }
  const m = String(o.material ?? "").trim().toLowerCase()
  if (MATERIALES.includes(m)) p.material = m
  const maq = String(o.maquina ?? "").replace(/[<>]/g, "").trim().slice(0, 60)
  if (maq) p.maquina = maq
  const util = p.ancho_mm || p.alto_mm || p.corte_mm || p.volumen_cm3 || p.espesor_mm || p.material
  return util ? p : null
}
