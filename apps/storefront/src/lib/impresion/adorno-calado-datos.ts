// Datos del adorno calado con nombre sin dependencias pesadas: la ficha de producto (componente
// de cliente) sólo necesita el ancho de la variante, y importar personalizados-laser arrastraba
// el generador (three.js y clipper, ~125 KB comprimidos) al JavaScript de todas las fichas.
import type { MarcoCalado } from "@/lib/generador/adornosApellido"

/** `precio`: lo que se cobra (MXN con IVA), decidido por el dueño (30 nov 2026: costo en lote más margen). */
/** `maxTexto`: letras que caben en este tamaño sin que queden de menos de ~5.5 mm (si no, las del producto). */
/** `marcos`: los que se ofrecen en este tamaño (si no, todos): en el chico, el corazón, la huella y
 *  la gota dejan el nombre tan chico que se cierran los huecos de las letras. */
export type TamanoPersonalizado = { valor: string; ancho: number; precio: number; maxTexto?: number; marcos?: MarcoCalado[] }
export type PersonalizadoLaser = {
  handle: string
  titulo: string
  resumen: string
  etiquetas: string[]
  /** ruta de la herramienta que abre el diseño (lee nombre, marco, adorno, letra y ancho de la URL) */
  herramienta: string
  tamanos: TamanoPersonalizado[]
  /** letras que puede escribir el cliente */
  maxTexto: number
  material: string
  dias: number
}

export const ADORNO_CALADO_PERSONALIZADO: PersonalizadoLaser = {
  handle: "adorno-navideno-calado-con-nombre",
  titulo: "Adorno navideño calado con nombre",
  resumen:
    "Esfera de MDF con el nombre o el apellido calado de lado a lado y apoyado en el marco. Elige el tamaño, escribe el nombre (o dos renglones separados con /) y el diseño; lo cortamos en láser y te lo enviamos.",
  etiquetas: ["adorno navideño con nombre", "esfera con nombre", "navidad", "regalo", "personalizado", "MDF"],
  herramienta: "/disenar/adornos-apellido",
  tamanos: [
    { valor: "Chico (7 cm)", ancho: 70, precio: 60, maxTexto: 10, marcos: ["aro", "copo", "corona"] },
    { valor: "Mediano (9 cm)", ancho: 90, precio: 80, maxTexto: 14 },
    { valor: "Grande (12 cm)", ancho: 120, precio: 100 },
  ],
  maxTexto: 16,
  material: "MDF de 3 mm",
  dias: 3,
}

/**
 * El ancho en mm del adorno de la variante elegida (para la vista previa de la ficha), o null si el
 * producto no es este adorno. Lo toma de `metadata.parametros.ancho` (lo pone el sembrado) o, si
 * falta, del tamaño del catálogo con el mismo título.
 */
export function anchoAdornoDeVariante(
  metaProducto: Record<string, unknown>,
  variante: { title?: string | null; metadata?: Record<string, unknown> | null } | undefined,
): number | null {
  if (metaProducto.personalizado_laser !== true || metaProducto.herramienta_url !== ADORNO_CALADO_PERSONALIZADO.herramienta) return null
  const p = variante?.metadata?.parametros as { ancho?: unknown } | undefined
  const a = Number(p?.ancho) || ADORNO_CALADO_PERSONALIZADO.tamanos.find((t) => t.valor === variante?.title)?.ancho
  return a && a >= 50 && a <= 400 ? a : ADORNO_CALADO_PERSONALIZADO.tamanos[0].ancho
}
