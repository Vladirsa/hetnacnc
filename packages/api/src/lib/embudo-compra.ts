// Embudo de compra para el dashboard (pantalla "Resultados"): en qué paso se
// pierde la gente antes de pagar. Dos caminos:
//
//  - Herramientas del Estudio (hetna_herramienta_uso, lo cuenta el navegador
//    una vez por herramienta y sesión): abren → diseñan → ven precio →
//    descargan / mandan a cotizar o fabricar → solicitudes de fabricación.
//  - Tienda (carritos de Medusa): carrito con productos → llegó al pago (dejó
//    correo y dirección) → pedido hecho → pedido pagado.
//
// No se guarda nada personal: son conteos.
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

import { type ResumenAsistente, resumenAsistente } from "./asistente-embudo"
import { type ResumenTalleres, resumenTalleres } from "./embudo-talleres"
import { type FilaUso, resumenUso } from "./herramienta-uso"
import { CAMPOS_PAGO, pedidoPagado } from "./pago-pedido"

export type Paso = { id: string; nombre: string; n: number }
export type Embudo = { pasos: Paso[]; perdida: { de: string; a: string; pct: number } | null }

/** Paso con la mayor caída (en %) entre uno y el siguiente; sólo si el de antes tiene ≥ `min` personas. */
export function mayorPerdida(pasos: Paso[], min = 5): Embudo["perdida"] {
  let peor: Embudo["perdida"] = null
  for (let i = 1; i < pasos.length; i++) {
    const a = pasos[i - 1].n
    if (a < min) continue
    const pct = Math.round((1 - Math.min(pasos[i].n, a) / a) * 100)
    if (!peor || pct > peor.pct) peor = { de: pasos[i - 1].nombre, a: pasos[i].nombre, pct }
  }
  return peor
}

/** Embudo de las herramientas sumando todas (o las filas que se den). */
export function embudoHerramientas(filas: FilaUso[]): Embudo {
  const s = (f: (h: FilaUso) => number) => filas.reduce((t, h) => t + (f(h) || 0), 0)
  const pasos: Paso[] = [
    { id: "vista", nombre: "Abrieron una herramienta", n: s((h) => h.vista) },
    { id: "diseno", nombre: "Diseñaron (cambiaron algo o subieron archivo)", n: s((h) => h.diseno) },
    { id: "precio", nombre: "Vieron el precio", n: s((h) => h.precio) },
    { id: "accion", nombre: "Descargaron o mandaron a cotizar/fabricar", n: s((h) => Math.max(h.descarga, h.cotizar + h.fabricar)) },
    { id: "solicitudes", nombre: "Solicitudes de fabricación", n: s((h) => h.solicitudes) },
  ]
  return { pasos, perdida: mayorPerdida(pasos) }
}

type Carrito = { email?: string | null; completed_at?: unknown; items?: unknown[] | null; shipping_address?: { id?: string | null } | null }

/** Embudo de la tienda a partir de los carritos y pedidos del periodo. */
export function embudoTienda(carritos: Carrito[], pedidos: any[]): Embudo {
  const conProductos = carritos.filter((c) => (c.items || []).length > 0)
  const pasos: Paso[] = [
    { id: "carrito", nombre: "Carritos con productos", n: conProductos.length },
    { id: "pago", nombre: "Llegaron al pago (correo y dirección)", n: conProductos.filter((c) => !!c.email && !!c.shipping_address?.id).length },
    { id: "pedido", nombre: "Pedidos hechos", n: pedidos.filter((o) => o.status !== "canceled").length },
    { id: "pagado", nombre: "Pedidos pagados", n: pedidos.filter((o) => o.status !== "canceled" && pedidoPagado(o)).length },
  ]
  return { pasos, perdida: mayorPerdida(pasos) }
}

export async function calcularEmbudo(scope: any, dias: number, logger?: any) {
  const knex = scope.resolve(ContainerRegistrationKeys.PG_CONNECTION)
  const query = scope.resolve(ContainerRegistrationKeys.QUERY)
  const desde = new Date(Date.now() - dias * 864e5)

  let herramientas: { total: Embudo; por_herramienta: (FilaUso & { nombre?: string })[] } | null = null
  try {
    const filas = await resumenUso(knex, desde, logger)
    herramientas = { total: embudoHerramientas(filas), por_herramienta: filas.slice(0, 25) }
  } catch (e) {
    logger?.warn?.(`[embudo] herramientas: ${(e as Error).message}`)
  }

  let asistente: ResumenAsistente | null = null
  try {
    asistente = await resumenAsistente(knex, desde)
  } catch (e) {
    logger?.warn?.(`[embudo] asistente: ${(e as Error).message}`)
  }

  let talleres: ResumenTalleres | null = null
  try {
    talleres = await resumenTalleres(knex, query, desde)
  } catch (e) {
    logger?.warn?.(`[embudo] talleres: ${(e as Error).message}`)
  }

  let tienda: Embudo | null = null
  try {
    const { data: carritos } = await query.graph({
      entity: "cart",
      fields: ["id", "email", "completed_at", "items.id", "shipping_address.id"],
      filters: { created_at: { $gte: desde } },
      pagination: { take: 20000 },
    })
    const { data: pedidos } = await query.graph({
      entity: "order",
      fields: ["id", "status", ...CAMPOS_PAGO],
      filters: { created_at: { $gte: desde } },
      pagination: { take: 20000 },
    })
    tienda = embudoTienda(carritos || [], pedidos || [])
  } catch (e) {
    logger?.warn?.(`[embudo] tienda: ${(e as Error).message}`)
  }

  return { dias, desde: desde.toISOString().slice(0, 10), asistente, talleres, herramientas, tienda }
}
