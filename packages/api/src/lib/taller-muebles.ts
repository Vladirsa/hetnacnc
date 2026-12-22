// "Mi taller de muebles": las reglas del taller (holguras, corredera, cazoleta…) y el inventario
// de retazos, guardados en la cuenta del cliente para que valgan en cualquier equipo.
//
// El navegador no manda el inventario completo sino qué agregó y qué quitó: así dos equipos
// abiertos a la vez no se borran los retazos uno al otro.
import { createHash } from "crypto"

import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { z } from "@medusajs/framework/zod"

const T = "hetna_taller_muebles"
/** Cuántos retazos guarda una cuenta (igual que REGLAS_RETAZO.maximo en el sitio). */
export const MAX_RETAZOS = 200

export const Retazo = z.object({
  id: z.string().min(1).max(40),
  material: z.string().trim().min(1).max(80),
  largo: z.number().positive().max(6000),
  ancho: z.number().positive().max(6000),
  origen: z.string().max(60).default(""),
  fecha: z.string().max(10).default(""),
  vetaLargo: z.boolean().optional(),
})
// los límites de cada regla los pone el sitio al leerlas; aquí sólo que sean medidas razonables en mm
const Reglas = z.record(z.string().regex(/^[a-zA-Z]{1,30}$/), z.number().min(0).max(100)).refine((r) => Object.keys(r).length <= 20)
export const CambiosTaller = z.object({
  reglas: Reglas.optional(),
  agregar: z.array(Retazo).max(MAX_RETAZOS).optional(),
  quitar: z.array(z.string().min(1).max(40)).max(MAX_RETAZOS * 2).optional(),
})
export type RetazoCuenta = z.infer<typeof Retazo>
export type Cambios = z.infer<typeof CambiosTaller>
export type Taller = { reglas: Record<string, number> | null; retazos: RetazoCuenta[] }

/** El taller después de los cambios. Repetir los mismos cambios no duplica ni borra de más. */
export function aplicarCambios(t: Taller, c: Cambios): Taller {
  const fuera = new Set(c.quitar || [])
  const ya = new Set(t.retazos.map((r) => r.id))
  const entran = (c.agregar || []).filter((r) => !fuera.has(r.id) && !ya.has(r.id) && !!ya.add(r.id))
  return { reglas: c.reglas ?? t.reglas, retazos: [...entran, ...t.retazos.filter((r) => !fuera.has(r.id))].slice(0, MAX_RETAZOS) }
}

/** Seña de la cuenta para que el navegador sepa de quién es lo que tiene guardado (no es el id del cliente). */
export const senaCuenta = (customerId: string) => createHash("sha256").update(`taller:${customerId}`).digest("hex").slice(0, 16)

const knexDe = (c: MedusaContainer) => c.resolve(ContainerRegistrationKeys.PG_CONNECTION) as any
let lista = false
async function tabla(knex: any) {
  if (lista) return
  await knex.raw(`create table if not exists ${T} (
    customer_id text primary key,
    reglas jsonb,
    retazos jsonb not null default '[]'::jsonb,
    creado timestamptz not null default now(),
    actualizado timestamptz not null default now()
  )`)
  lista = true
}
const deFila = (f: any): Taller => ({ reglas: f?.reglas ?? null, retazos: Array.isArray(f?.retazos) ? f.retazos : [] })

export async function leerTaller(c: MedusaContainer, customerId: string): Promise<Taller> {
  const knex = knexDe(c)
  await tabla(knex)
  return deFila(await knex(T).where({ customer_id: customerId }).first())
}

export async function cambiarTaller(c: MedusaContainer, customerId: string, cambios: Cambios): Promise<Taller> {
  const knex = knexDe(c)
  await tabla(knex)
  return knex.transaction(async (trx: any) => {
    await trx(T).insert({ customer_id: customerId }).onConflict("customer_id").ignore()
    // la fila queda apartada hasta terminar: dos equipos guardando al mismo tiempo van uno tras otro
    const t = aplicarCambios(deFila(await trx(T).where({ customer_id: customerId }).forUpdate().first()), cambios)
    await trx(T).where({ customer_id: customerId }).update({ reglas: t.reglas ? JSON.stringify(t.reglas) : null, retazos: JSON.stringify(t.retazos), actualizado: new Date() })
    return t
  })
}
