// El asistente y la Calculadora CNC hablan el mismo idioma (dic 2026): con lo
// que el cliente ya contestó (material, grosor) y, si subió su archivo, los
// metros de corte y las perforaciones, se corre la calculadora de la máquina
// que conviene y el taller recibe los parámetros de arranque y el tiempo de
// máquina aproximado, con la liga para abrir el cálculo. Al cliente no se le
// pregunta nada más y no se calcula ningún precio.

import type { Calculadora, Entrada } from "@/lib/calculadora/comun"
import { CO2 } from "@/lib/calculadora/laser-co2"
import { FIBRA_CORTE } from "@/lib/calculadora/laser-fibra"
import { PLASMA, amperajeRecomendado } from "@/lib/calculadora/plasma"
import { PRESETS_ROUTER, ROUTER } from "@/lib/calculadora/router"
import { type Material, type Respuestas, grosorFinal, materialFinal, medidasCm, procesoDe } from "./asistente"

export type MedidaArchivo = { tipo: "2d" | "3d"; corte_mm: number; perforaciones: number }
export type ParametrosTaller = {
  maquina: string
  filas: { etiqueta: string; valor: string }[]
  tiempo_min?: number
  /** Abre la Calculadora CNC con estos mismos datos */
  liga: string
}

const SITIO = "https://hetnacnc.com"
const f = (n: number, d = 0) => n.toLocaleString("es-MX", { maximumFractionDigits: d })

// Mismo formato que la liga «compartir» de la Calculadora CNC (CalculadoraCNC.tsx)
function liga(proceso: string, c: Calculadora, e: Entrada) {
  const datos: Record<string, string> = {}
  for (const campo of c.campos) if (e[campo.k] !== undefined && e[campo.k] !== "") datos[campo.k] = String(e[campo.k]).slice(0, 40)
  const json = JSON.stringify(datos)
  const b64 = typeof btoa === "function" ? btoa(unescape(encodeURIComponent(json))) : Buffer.from(json, "utf8").toString("base64")
  return `${SITIO}/mx/calculadora-cnc?proceso=${proceso}&modo=${c.id}&c=${b64.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "")}`
}

const METAL: Partial<Record<Material, string>> = { acero: "acero_dulce", inoxidable: "inoxidable", aluminio: "aluminio" }
const CO2_MAT: Partial<Record<Material, string>> = { mdf: "mdf", madera: "triplay", acrilico: "acrilico" }
const ROUTER_MAT: Partial<Record<Material, string>> = { mdf: "mdf", madera: "madera_blanda", acrilico: "acrilico", pvc: "pvc_espumado", aluminio: "aluminio" }

const minutos = (m: number) => (m < 1 ? "menos de 1 min" : m < 60 ? `${f(Math.ceil(m))} min` : `${f(Math.floor(m / 60))} h ${f(Math.round(m % 60))} min`)

/** Parámetros de arranque para el taller, o null si no hay datos suficientes (o la máquina no tiene calculadora). */
export function parametrosTaller(r: Respuestas, archivo?: MedidaArchivo | null): ParametrosTaller | null {
  const p = procesoDe(r)
  const m = materialFinal(r)
  const g = grosorFinal(r)
  if (!m || !g) return null
  const largo = archivo && archivo.tipo === "2d" && archivo.corte_mm > 0 ? archivo.corte_mm / 1000 : undefined
  const piezas = Math.max(1, r.cantidad || 1)
  const trabajo: Entrada = largo ? { longitud_corte: Number((largo * piezas).toFixed(2)), perforaciones: archivo!.perforaciones * piezas + piezas } : {}
  try {
    if (p.maquina === "Láser de fibra" && METAL[m]) {
      const e: Entrada = { potencia_kw: 1.5, material: METAL[m], espesor: g.mm, ...trabajo }
      const d = FIBRA_CORTE.calcular(e).datos
      return arma("Láser de fibra (fuente de 1.5 kW)", [
        ["Velocidad de corte", `${f(Number(d.velocidad_m_min), 2)} m/min`],
        ["Perforación", `≈ ${f(Number(d.perforacion_s), 1)} s`],
      ], d.tiempo_min, liga("fibra_corte", FIBRA_CORTE, e))
    }
    if (p.maquina === "Plasma CNC" && METAL[m]) {
      const e: Entrada = { fuente: "aire_calidad", amperaje: Number(amperajeRecomendado(g.mm)), thc: "si", material: METAL[m], espesor: g.mm, ...trabajo }
      const d = PLASMA.calcular(e).datos
      return arma(`Plasma CNC (${e.amperaje} A)`, [
        ["Velocidad de corte", `${f(Number(d.velocidad_mm_min))} mm/min`],
        ["Ancho de corte (kerf)", `${f(Number(d.kerf_mm), 1)} mm`],
        ["Voltaje de arco", `${d.voltaje} V`],
      ], d.tiempo_min, liga("plasma", PLASMA, e))
    }
    if (p.maquina === "Láser CO2" && CO2_MAT[m]) {
      const e: Entrada = { tubo: "80", lente: "2", operacion: "corte", material: CO2_MAT[m], espesor: g.mm, ...(largo ? { longitud_corte: trabajo.longitud_corte } : {}) }
      const d = CO2.calcular(e).datos
      return arma("Láser CO2 (tubo de 80 W)", [
        ["Velocidad", `${f(Number(d.velocidad_mm_s), 1)} mm/s`],
        ["Potencia", `${d.potencia_pct} %`],
        ["Pasadas", String(d.pasadas)],
      ], d.tiempo_min, liga("laser_co2", CO2, e))
    }
    if (p.maquina.startsWith("Router CNC") && ROUTER_MAT[m]) {
      const op = r.que === "relieve" || r.forma === "relieve" ? "desbaste_3d" : "perfil"
      const base: Entrada = { ...(PRESETS_ROUTER.find((x) => x.id === "taller")?.valores || {}), material: ROUTER_MAT[m], espesor: g.mm, operacion: op, ...(largo ? { longitud_corte: trabajo.longitud_corte } : {}) }
      const e: Entrada = { ...base, ...(ROUTER.auto?.(base) || {}) }
      const d = ROUTER.calcular(e).datos
      return arma(`Router CNC, fresa de ${f(Number(e.diametro), 1)} mm`, [
        ["RPM", f(Number(d.rpm))],
        ["Avance", `${f(Number(d.avance))} mm/min`],
        ["Pasadas", String(d.pasadas)],
      ], d.tiempo_min, liga("router", ROUTER, e))
    }
  } catch {
    // Si la calculadora no puede con estos datos, el taller cotiza sin ellos
  }
  return null
}

function arma(maquina: string, filas: [string, string][], tiempo: unknown, l: string): ParametrosTaller {
  const t = Number(tiempo)
  const limpias = filas.filter(([, v]) => !/NaN|undefined/.test(v)).map(([etiqueta, valor]) => ({ etiqueta, valor }))
  if (t > 0) limpias.push({ etiqueta: "Tiempo de máquina aprox.", valor: minutos(t) })
  return { maquina, filas: limpias, tiempo_min: t > 0 ? t : undefined, liga: l }
}

/** Renglón para la descripción que recibe el taller */
export function textoParametros(x: ParametrosTaller): string {
  return `Parámetros de arranque (Calculadora CNC HETNA, ${x.maquina}): ${x.filas.map((f) => `${f.etiqueta.toLowerCase()} ${f.valor}`).join(", ")}. Ábrelos y ajústalos a tu máquina: ${x.liga}`
}

/** Geometría leída del archivo, con los nombres de lib/cad (sólo lo que se usa aquí) */
export type GeoPieza = { tipo: "2d" | "3d"; largo: number; ancho: number; alto: number; corte_mm: number; perforaciones: number; volumen_cm3?: number }

/**
 * La pieza en números para la app del taller: con ella su simulador se abre ya
 * lleno (packages/api/src/lib/pieza-trabajo.ts la valida). Sin precio.
 */
export function piezaParaTaller(r: Respuestas, geo?: GeoPieza | null, maquina?: string) {
  const m = materialFinal(r)
  const g = grosorFinal(r)
  const cm = medidasCm(r)
  const base = { material: m || undefined, espesor_mm: g?.mm, maquina: maquina || procesoDe(r).maquina }
  if (geo && geo.tipo === "3d") {
    return { tipo: "3d", de_archivo: true, ancho_mm: geo.largo, alto_mm: geo.ancho, largo_mm: geo.alto, volumen_cm3: geo.volumen_cm3, ...base }
  }
  if (geo) {
    return { tipo: "2d", de_archivo: true, ancho_mm: geo.largo, alto_mm: geo.ancho, corte_mm: Math.round(geo.corte_mm), perforaciones: geo.perforaciones, area_mm2: Math.round(geo.largo * geo.ancho), ...base }
  }
  if (!m && !cm) return undefined
  return { tipo: "2d", de_archivo: false, ancho_mm: cm ? cm[0] * 10 : undefined, alto_mm: cm ? cm[1] * 10 : undefined, ...base }
}
