// Proceso de corte y calibres para las herramientas gratis de diseño.
// Un mismo diseño sirve para varias máquinas; lo que cambia es el material, el
// grueso (en plasma, el calibre), la holgura de los encastres y si la máquina
// puede grabar. Las cifras son de referencia de taller: cada máquina tiene su kerf.
import { ACERO_COTIZADOR, ACERO_PRECIO, type ContextoCotizacion, calibrePlasmaPrecio, contextoMDF, precioMDF } from "./aCotizador"
import type { Dibujo } from "./vectores"

export type ProcesoCorte = "co2" | "fibra" | "router" | "plasma" | "3d"

export const PROCESOS_CORTE: { id: ProcesoCorte; nombre: string; nota: string }[] = [
  { id: "co2", nombre: "Láser CO₂", nota: "MDF, acrílico, cartón, madera" },
  { id: "fibra", nombre: "Láser de fibra", nota: "Lámina de metal: corta delgada y marca" },
  { id: "router", nombre: "Router CNC", nota: "MDF, madera, plástico" },
  { id: "plasma", nombre: "Plasma", nota: "Acero por calibre: sólo corta, no graba" },
  { id: "3d", nombre: "Impresión 3D", nota: "Descarga el SVG y conviértelo en STL" },
]

/** Calibre de lámina de acero (Manufacturers' Standard Gauge) → milímetros. */
export const CALIBRES_ACERO: { cal: string; mm: number }[] = [
  { cal: "22", mm: 0.76 },
  { cal: "20", mm: 0.91 },
  { cal: "18", mm: 1.21 },
  { cal: "16", mm: 1.52 },
  { cal: "14", mm: 1.9 },
  { cal: "12", mm: 2.65 },
  { cal: "11", mm: 3.04 },
  { cal: "10", mm: 3.42 },
  { cal: "3/16\"", mm: 4.76 },
  { cal: "1/4\"", mm: 6.35 },
]

export type ReglasProceso = {
  /** ¿graba (trazo de poca profundidad o marcado)? El plasma no. */
  graba: boolean
  /** Holgura extra en cada lado de una ranura, en mm, por el ancho del corte. */
  holgura: number
  /** Hueco o puente mínimo, en múltiplos del grueso (o mm si el grueso es menor). */
  minimoMm: (espesor: number) => number
  materiales: string
}

export const REGLAS_PROCESO: Record<ProcesoCorte, ReglasProceso> = {
  co2: { graba: true, holgura: 0.1, minimoMm: (e) => Math.max(0.8, e * 0.5), materiales: "MDF, acrílico o cartón" },
  fibra: { graba: true, holgura: 0.05, minimoMm: (e) => Math.max(0.3, e), materiales: "Lámina de acero o aluminio delgada" },
  router: { graba: true, holgura: 0.15, minimoMm: () => 3, materiales: "MDF o madera" },
  plasma: { graba: false, holgura: 0.8, minimoMm: (e) => Math.max(3, e * 1.5), materiales: "Lámina de acero" },
  "3d": { graba: false, holgura: 0.2, minimoMm: () => 1.2, materiales: "PLA o PETG" },
}

/** Procesos que una herramienta puede entregar. */
export const PROCESOS_DE: Record<string, ProcesoCorte[]> = {
  posavasos: ["co2", "fibra", "router", "plasma", "3d"],
  cruz: ["co2", "fibra", "router", "plasma", "3d"],
  laberinto: ["co2", "fibra", "router"],
  soporte: ["co2", "router", "3d"],
  "calendario-cubos": ["co2", "router"],
  "calendario-ventana": ["co2", "fibra", "router"],
  "calendario-fichas": ["co2", "fibra", "router", "plasma", "3d"],
  "marcalugar-placa": ["co2", "fibra", "router", "plasma", "3d"],
  "marcalugar-letras": ["co2", "fibra", "3d"],
  "marcalugar-servilletero": ["co2", "fibra", "router", "plasma", "3d"],
  "marcalugar-copa": ["co2", "fibra", "router", "plasma", "3d"],
  "numero-mesa": ["co2", "fibra", "router", "plasma", "3d"],
  "placa-casa": ["co2", "fibra", "router", "plasma", "3d"],
  "maceta-lamina": ["fibra", "plasma"],
  "tabla-quesos": ["co2", "router"],
  calavera: ["co2", "fibra", "router", "plasma", "3d"],
  altar: ["co2", "router"],
  "adviento-cajonera": ["co2"],
  "adviento-arbol": ["co2", "fibra", "router", "plasma", "3d"],
  nacimiento: ["co2", "fibra", "router", "plasma", "3d"],
  "corazon-nombres": ["co2", "fibra", "router", "plasma", "3d"],
  "caja-rosas": ["co2", "router"],
  "portarretrato-pareja": ["co2", "fibra", "router", "plasma", "3d"],
  letrero: ["co2", "fibra", "router", "plasma", "3d"],
  picado: ["co2", "fibra", "router", "plasma", "3d"],
  separador: ["co2", "fibra"],
  regla: ["co2", "fibra"],
  "adorno-calado": ["co2", "fibra", "router", "plasma", "3d"],
  "adorno-grabado": ["co2", "fibra", "router"],
  esferas: ["co2", "fibra", "router", "plasma", "3d"],
  "navidad-2d": ["co2", "fibra", "router", "plasma", "3d"],
  multicapa: ["co2", "fibra", "router", "plasma", "3d"],
}

export const mmDeCalibre = (cal: string) => CALIBRES_ACERO.find((c) => c.cal === cal)?.mm ?? 1.9

/** Quita el grabado si la máquina no graba; avisa por qué. */
export function ajustarAProceso(dibujo: Dibujo, avisos: string[], proceso: ProcesoCorte): { dibujo: Dibujo; avisos: string[] } {
  const reglas = REGLAS_PROCESO[proceso]
  const hayGrabado = dibujo.trazos.some((t) => t.capa === "grabado")
  if (reglas.graba || !hayGrabado) return { dibujo, avisos }
  const extra =
    proceso === "plasma"
      ? "El plasma no graba: el nombre y los detalles grabados se quitaron. Si los quieres, usa láser de fibra o pégalos aparte; en plasma el contorno sale limpio."
      : "En impresión 3D el grabado no aplica: usa el contorno y dale el grueso en tu programa de impresión."
  return { dibujo: { ...dibujo, trazos: dibujo.trazos.filter((t) => t.capa !== "grabado") }, avisos: [...avisos, extra] }
}

export const esMetal = (p: ProcesoCorte) => p === "plasma" || p === "fibra"

/** Con qué se abre el Cotizador (claves de hetna/cotizador/datos.json). */
export function contextoProceso(p: ProcesoCorte, espesor: number): ContextoCotizacion {
  if (p === "plasma") return { servicio: "plasma", tipo: "Celosía/Calado", material: ACERO_COTIZADOR }
  if (p === "fibra") return { servicio: "laser_fibra" }
  if (p === "3d") return { servicio: "impresion_3d", material: "PLA" }
  return contextoMDF(p === "router" ? "router" : "laser", espesor)
}

/** Servicio y material del precio en vivo. En 3D no hay: se cobra por volumen, no por corte. */
export function precioProceso(p: ProcesoCorte, espesor: number) {
  if (p === "3d") return undefined
  if (p === "plasma" || p === "fibra") return { servicio: p === "plasma" ? ("plasma" as const) : ("laser_fibra" as const), material: ACERO_PRECIO, calibre: calibrePlasmaPrecio(espesor) }
  return precioMDF(p === "router" ? "router" : "laser", espesor)
}

/** Material como lo lee el taller. */
export function materialProceso(p: ProcesoCorte, espesor: number, calibre: string): string {
  if (esMetal(p)) return `Lámina de acero ${calibre.includes('"') ? `de ${calibre}` : `calibre ${calibre}`} (${espesor} mm)`
  if (p === "3d") return "PLA o PETG"
  return `MDF de ${espesor} mm`
}
