// Embudo de compra para el dashboard (pantalla "Resultados"): en qué paso se
// pierde la gente antes de pagar. Dos caminos:
//
//  - Herramientas del Estudio (hetna_herramienta_uso, lo cuenta el navegador
//    una vez por herramienta y sesión): abren → diseñan → ven precio →
//    descargan / mandan a cotizar o fabricar → solicitudes de fabricación.
//  - Tienda (carritos de Medusa): carrito con productos → escribió sus datos →
//    eligió envío → eligió forma de pago → pedido hecho → pedido pagado.
//    Son personas distintas, sin contar a la casa (dic 2026: 134 «carritos»
//    mezclaban los de prueba y varios de la misma persona).
//
// No se guarda nada personal: son conteos.
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

import { type ResumenAsistente, resumenAsistente } from "./asistente-embudo"
import { type ResumenTalleres, resumenTalleres } from "./embudo-talleres"
import { type FilaUso, inicioUso, resumenUso } from "./herramienta-uso"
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

type Carrito = {
  id?: string
  customer_id?: string | null
  metadata?: Record<string, unknown> | null
  email?: string | null
  completed_at?: unknown
  items?: unknown[] | null
  shipping_address?: { address_1?: string | null } | null
  shipping_methods?: unknown[] | null
  payment_collection?: { payment_sessions?: unknown[] | null } | null
}

/**
 * ¿El cliente escribió sus datos en el checkout? No basta con que haya correo y
 * dirección: Medusa le pone a cada carrito nuevo una dirección con sólo el país,
 * y el correo de la cuenta si hay sesión. Antes eso contaba como «llegó al pago»
 * y el número salía inflado. La calle sólo existe si guardó el formulario
 * (en compras digitales el checkout escribe «Entrega digital»).
 */
const escribioDatos = (c: Carrito) => !!c.email && !!c.shipping_address?.address_1

export type EmbudoTienda = Embudo & {
  /** En piezas, para cuadrar con Medusa: carritos con productos y pedidos pagados que sí cuentan */
  carritos: number
  pedidos_pagados: number
  /** De esos carritos, los que armó el asistente de WhatsApp */
  de_whatsapp: number
  /** Carritos con productos de la casa: correos del panel o aparatos marcados en /no-contar */
  de_casa: number
}

const correoDe = (c: { email?: string | null }) => (c.email || "").trim().toLowerCase()

/**
 * Embudo de la tienda a partir de los carritos y pedidos del periodo, en
 * personas: el mismo correo (o la misma cuenta) cuenta una vez aunque tenga
 * varios carritos. Sin correo ni cuenta no hay cómo juntarlos: cada carrito es
 * alguien. `casa`: correos de quienes entran al panel; no se cuentan.
 */
export function embudoTienda(carritos: Carrito[], pedidos: any[], casa: string[] = []): EmbudoTienda {
  const deCasa = new Set(casa.map((x) => x.trim().toLowerCase()).filter(Boolean))
  const marcado = (c: { metadata?: Record<string, unknown> | null }) => c.metadata?.sin_contar === true
  for (const c of [...carritos, ...pedidos]) if (marcado(c) && correoDe(c)) deCasa.add(correoDe(c))
  const cuenta = (c: any) => !marcado(c) && !deCasa.has(correoDe(c))
  // Una cuenta puede tener carritos de antes de que Medusa les pusiera su correo
  const correoDeCuenta = new Map<string, string>()
  for (const c of [...carritos, ...pedidos]) if (c.customer_id && correoDe(c)) correoDeCuenta.set(c.customer_id, correoDe(c))
  const personas = (filas: any[]) =>
    new Set(filas.map((c, i) => correoDe(c) || (c.customer_id && (correoDeCuenta.get(c.customer_id) || c.customer_id)) || c.id || `sin-id-${i}`)).size

  const todos = carritos.filter((c) => (c.items || []).length > 0)
  const conProductos = todos.filter(cuenta)
  const conDatos = conProductos.filter(escribioDatos)
  const conEnvio = conDatos.filter((c) => (c.shipping_methods || []).length > 0)
  const conPago = conEnvio.filter((c) => (c.payment_collection?.payment_sessions || []).length > 0)
  const hechos = pedidos.filter((o) => o.status !== "canceled" && cuenta(o))
  const pagados = hechos.filter((o) => pedidoPagado(o))
  const pasos: Paso[] = [
    { id: "carrito", nombre: "Pusieron productos en el carrito", n: personas(conProductos) },
    { id: "datos", nombre: "Escribieron sus datos en el checkout", n: personas(conDatos) },
    { id: "envio", nombre: "Eligieron envío", n: personas(conEnvio) },
    { id: "pago", nombre: "Eligieron forma de pago", n: personas(conPago) },
    { id: "pedido", nombre: "Hicieron un pedido", n: personas(hechos) },
    { id: "pagado", nombre: "Pagaron", n: personas(pagados) },
  ]
  return {
    pasos,
    perdida: mayorPerdida(pasos),
    carritos: conProductos.length,
    pedidos_pagados: pagados.length,
    de_whatsapp: conProductos.filter((c) => c.metadata?.origen === "whatsapp_agente").length,
    de_casa: todos.length - conProductos.length,
  }
}

export async function calcularEmbudo(scope: any, dias: number, logger?: any) {
  const knex = scope.resolve(ContainerRegistrationKeys.PG_CONNECTION)
  const query = scope.resolve(ContainerRegistrationKeys.QUERY)
  const desde = new Date(Date.now() - dias * 864e5)

  let herramientas: { total: Embudo; por_herramienta: (FilaUso & { nombre?: string })[]; desde?: string } | null = null
  try {
    const filas = await resumenUso(knex, desde, logger)
    const inicio = await inicioUso(knex, desde)
    herramientas = { total: embudoHerramientas(filas), por_herramienta: filas.slice(0, 25), ...(inicio > desde ? { desde: inicio.toISOString().slice(0, 10) } : {}) }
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

  let tienda: EmbudoTienda | null = null
  try {
    const { data: carritos } = await query.graph({
      entity: "cart",
      fields: ["id", "email", "customer_id", "metadata", "completed_at", "items.id", "shipping_address.address_1", "shipping_methods.id", "payment_collection.payment_sessions.id"],
      filters: { created_at: { $gte: desde } },
      pagination: { take: 20000 },
    })
    const { data: pedidos } = await query.graph({
      entity: "order",
      fields: ["id", "status", "email", "customer_id", "metadata", ...CAMPOS_PAGO],
      filters: { created_at: { $gte: desde } },
      pagination: { take: 20000 },
    })
    // Quienes entran al panel de administración: sus compras son pruebas
    const { data: usuarios } = await query.graph({ entity: "user", fields: ["email"], pagination: { take: 500 } })
    tienda = embudoTienda(carritos || [], pedidos || [], (usuarios || []).map((u: any) => u.email || ""))
  } catch (e) {
    logger?.warn?.(`[embudo] tienda: ${(e as Error).message}`)
  }

  return { dias, desde: desde.toISOString().slice(0, 10), asistente, talleres, herramientas, tienda }
}
