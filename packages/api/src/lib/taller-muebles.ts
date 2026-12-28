// "Mi taller de muebles": las reglas del taller (holguras, corredera, cazoleta…), el inventario
// de retazos, los precios del material y los tableros propios («Mis materiales»), guardados en la
// cuenta del cliente para que valgan en cualquier equipo.
//
// El navegador no manda el inventario completo sino qué agregó y qué quitó (y de los precios,
// sólo los que cambió): así dos equipos abiertos a la vez no se borran lo del otro.
import { createHash } from "crypto"

import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { z } from "@medusajs/framework/zod"

const T = "hetna_taller_muebles"
/** Cuántos retazos guarda una cuenta (igual que REGLAS_RETAZO.maximo en el sitio). */
export const MAX_RETAZOS = 200
/** Cuántos precios guarda una cuenta (igual que MAX_PRECIOS en lib/muebles/preciosCuenta.ts del sitio). */
export const MAX_PRECIOS = 400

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
// "melamina-blanca|18", "canto", "h:Bisagra…" → el precio como lo escribió la persona; null lo quita
const Precios = z.record(z.string().min(1).max(120), z.string().max(20).nullable()).refine((p) => Object.keys(p).length <= MAX_PRECIOS)
/** Cuántos tableros propios guarda una cuenta (igual que MAX_PROPIOS en lib/muebles/misMateriales.ts del sitio). */
export const MAX_MATERIALES = 60
// qué grosores sirven para armar un mueble lo decide el sitio; aquí sólo que sea un tablero creíble
const Material = z.object({
  nombre: z.string().trim().min(1).max(60),
  tipo: z.enum(["melamina", "mdf", "triplay", "madera", "otro"]),
  grosor: z.number().min(2).max(60),
  veta: z.boolean(),
  canto: z.boolean(),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  creado: z.string().max(10).optional(),
})
// "propio-k3x9a2bq" → el tablero como lo dio de alta la persona; null lo quita
const Materiales = z.record(z.string().regex(/^propio-[a-z0-9]{4,24}$/), Material.nullable()).refine((m) => Object.keys(m).length <= MAX_MATERIALES)
export const CambiosTaller = z.object({
  /** seña de la cuenta que el navegador cree que está abierta: si ya es otra, no se guarda */
  cuenta: z.string().max(40).optional(),
  reglas: Reglas.optional(),
  agregar: z.array(Retazo).max(MAX_RETAZOS).optional(),
  quitar: z.array(z.string().min(1).max(40)).max(MAX_RETAZOS * 2).optional(),
  precios: Precios.optional(),
  materiales: Materiales.optional(),
})
export type RetazoCuenta = z.infer<typeof Retazo>
export type Cambios = z.infer<typeof CambiosTaller>
export type MaterialCuenta = z.infer<typeof Material>
export type Taller = { reglas: Record<string, number> | null; retazos: RetazoCuenta[]; precios: Record<string, string>; materiales: Record<string, MaterialCuenta> }

/** Los precios con los cambios encima. Los que ya estaban no se pierden aunque se llegue al máximo. */
export function cambiarPrecios(antes: Record<string, string>, cambios: Record<string, string | null>): Record<string, string> {
  const m = new Map(Object.entries(antes))
  for (const [k, v] of Object.entries(cambios)) {
    if (v === null) m.delete(k)
    else if (m.has(k) || m.size < MAX_PRECIOS) m.set(k, v)
  }
  return Object.fromEntries(m)
}

/** Los tableros propios con los cambios encima: uno que ya estaba se puede corregir aunque se llegue al máximo. */
export function cambiarMateriales(antes: Record<string, MaterialCuenta>, cambios: Record<string, MaterialCuenta | null>): Record<string, MaterialCuenta> {
  const m = new Map(Object.entries(antes))
  for (const [k, v] of Object.entries(cambios)) {
    if (v === null) m.delete(k)
    else if (m.has(k) || m.size < MAX_MATERIALES) m.set(k, v)
  }
  return Object.fromEntries(m)
}

/** El taller después de los cambios. Repetir los mismos cambios no duplica ni borra de más. */
export function aplicarCambios(t: Taller, c: Cambios): Taller {
  const fuera = new Set(c.quitar || [])
  const ya = new Set(t.retazos.map((r) => r.id))
  const entran = (c.agregar || []).filter((r) => !fuera.has(r.id) && !ya.has(r.id) && !!ya.add(r.id))
  return {
    reglas: c.reglas ?? t.reglas,
    retazos: [...entran, ...t.retazos.filter((r) => !fuera.has(r.id))].slice(0, MAX_RETAZOS),
    precios: c.precios ? cambiarPrecios(t.precios, c.precios) : t.precios,
    materiales: c.materiales ? cambiarMateriales(t.materiales, c.materiales) : t.materiales,
  }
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
  // la tabla ya existía sin precios (dic 2026)
  await knex.raw(`alter table ${T} add column if not exists precios jsonb not null default '{}'::jsonb`)
  // …y sin los tableros propios
  await knex.raw(`alter table ${T} add column if not exists materiales jsonb not null default '{}'::jsonb`)
  lista = true
}
const mapa = (x: unknown) => (x && typeof x === "object" && !Array.isArray(x) ? (x as Record<string, any>) : {})
const deFila = (f: any): Taller => ({ reglas: f?.reglas ?? null, retazos: Array.isArray(f?.retazos) ? f.retazos : [], precios: mapa(f?.precios), materiales: mapa(f?.materiales) })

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
    await trx(T).where({ customer_id: customerId }).update({ reglas: t.reglas ? JSON.stringify(t.reglas) : null, retazos: JSON.stringify(t.retazos), precios: JSON.stringify(t.precios), materiales: JSON.stringify(t.materiales), actualizado: new Date() })
    return t
  })
}
