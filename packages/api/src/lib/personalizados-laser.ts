// Personalizados de corte láser que HETNA vende hechos (30 nov 2026): el adorno navideño calado
// con nombre y los que sigan. El catálogo (precios, tamaños, opciones) y las medidas de corte de cada tamaño salen de la
// tienda (apps/storefront/scripts/generar-personalizados-laser.ts → docs/personalizados-laser/
// catalogo.json); el script scripts/sembrar-personalizados-laser.ts los publica. Si cambian las
// opciones del generador (marcos, adornos, letras) o el precio, hay que volver a correr el
// generador (con FUENTES_DIR y OPENTYPE_JS) y luego el sembrado.
//
// El cliente elige el tamaño (una variante por tamaño), llena la personalización de la oferta de
// HETNA (nombre, marco, adorno, letra: lib/personalizacion) y paga. En el pedido llega una liga
// que abre ese diseño en la herramienta (ligaDiseno), de donde se baja el archivo para cortar.
import { STORE_URL } from "./licitacion"
import { leerValores } from "./personalizacion"
import { precioInstantaneo } from "./precio-instantaneo"

export const OPCION_TAMANO = "Tamaño"
export const MATERIAL_LASER_PRECIO = "MDF/Madera (3-5mm)"
/** MDF: 0.75 g/cm³; el empaque, 120 g. */
const DENSIDAD_MDF = 0.75
const EMPAQUE_G = 120

export type TamanoLaser = { valor: string; ancho: number; precio?: number; max_texto?: number; campos?: unknown[]; corte_mm: number; perforaciones: number; medidas_mm: [number, number, number]; letra_min_mm?: number }
export type PersonalizadoLaser = {
  handle: string
  titulo: string
  resumen: string
  etiquetas: string[]
  herramienta_url: string
  material: string
  dias: number
  foto: string
  max_texto: number
  campos: unknown[]
  tamanos: TamanoLaser[]
}

/** El precio de un tamaño: el del catálogo (lo decide el dueño) o, si no trae, el de referencia. */
export function precioTamano(t: TamanoLaser): number | null {
  return typeof t.precio === "number" && Number.isFinite(t.precio) && t.precio >= 10 ? Math.round(t.precio) : precioReferencia(t, 1)
}

/**
 * Costo de referencia de un tamaño por pieza al cortar `lote` piezas: el mismo motor de
 * /store/precio-instantaneo (corte láser en MDF de 3 mm con los milímetros de corte y los barrenos
 * del peor caso), redondeado a $10 hacia arriba, ya con IVA. Una pieza sola cae en el pedido mínimo.
 */
export function precioReferencia(t: TamanoLaser, lote = 1): number | null {
  const [x, y] = t.medidas_mm
  const r = precioInstantaneo({ servicio: "laser_co2", material: MATERIAL_LASER_PRECIO, ancho: x / 10, largo: y / 10, cantidad: lote, corte_mm: t.corte_mm, perforaciones: t.perforaciones })
  if (!r.ok) return null
  return Math.max(10, Math.ceil(r.resultado.total / lote / 10) * 10)
}

/** Peso de envío (kg) y caja (cm) de un tamaño. */
export function envioTamano(t: TamanoLaser) {
  const [x, y, z] = t.medidas_mm
  const gramos = (x / 10) * (y / 10) * (z / 10) * DENSIDAD_MDF + EMPAQUE_G
  return { weight: Math.round(gramos) / 1000, length: Math.ceil(Math.max(x, y) / 10) + 2, width: Math.ceil(Math.min(x, y) / 10) + 2, height: 2 }
}

/**
 * Liga que abre en la herramienta el diseño de un renglón del pedido: la ruta del producto
 * (metadata.herramienta_url), el ancho del tamaño (metadata.parametros de la variante) y lo que
 * llenó el cliente (cada campo de la personalización como parámetro, por su id). La herramienta
 * acepta las opciones por su nombre.
 */
export function ligaDiseno(base: string, herramienta: unknown, parametros: unknown, valores: { id: string; valor: string }[]): string | null {
  if (typeof herramienta !== "string" || !/^\/disenar\/[a-z0-9-]+$/.test(herramienta)) return null
  const q = new URLSearchParams()
  if (parametros && typeof parametros === "object") for (const [k, v] of Object.entries(parametros as Record<string, unknown>)) if (/^[a-z_]{1,20}$/.test(k) && (typeof v === "number" || typeof v === "string")) q.set(k, String(v))
  for (const v of valores) if (/^[A-Za-z0-9_-]{1,24}$/.test(v.id)) q.set(v.id, v.valor)
  return `${base.replace(/\/$/, "")}/mx${herramienta}?${q.toString()}`
}

/**
 * La liga al diseño de un renglón del pedido (con `variant.metadata` y `variant.product.metadata`
 * consultados), o null si no es un personalizado de corte láser. La usan el correo del pedido y
 * el panel del taller.
 */
export function ligaRenglon(item: any, base = STORE_URL): string | null {
  const prod = item?.variant?.product?.metadata || {}
  if (!prod.personalizado_laser) return null
  const valores = leerValores(item?.metadata?.personalizacion)
  // sin nombre, la herramienta abriría el diseño de ejemplo: mejor sin liga
  if (!valores.some((v) => v.id === "nombre" && v.valor.trim())) return null
  return ligaDiseno(base, prod.herramienta_url, item?.variant?.metadata?.parametros, valores)
}

/** Las ofertas que no se pueden crear: variantes de un personalizado de otro taller. */
export function ofertasAjenas(
  ofertas: { variant_id?: string; seller_id?: string }[],
  dueno: Map<string, string | null>,
): string[] {
  return ofertas
    .filter((o) => {
      if (!o.variant_id || !dueno.has(o.variant_id)) return false
      const d = dueno.get(o.variant_id)
      return !d || d !== o.seller_id
    })
    .map((o) => o.variant_id!)
}
