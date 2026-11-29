// Comisión de bienvenida para talleres (28 nov 2026, decisión del dueño):
//   - Cada taller paga 1 % de comisión por venta en la tienda durante sus primeros meses:
//     6 meses si es taller fundador (metadata.fundador), 3 meses los demás.
//   - Cuenta desde que el taller se da de alta; los que ya existían, desde el inicio de la
//     promoción (COMISION_PROMO_DESDE, 28 nov 2026), para que nadie la pierda.
//   - Al terminar, la comisión general: 5 % en toda venta (también máquinas).
//
// Cómo se cobra: en el motor de comisiones de Mercur, una regla por taller
// (código promo-<seller_id>, regla "seller") al PROMO_PCT. Mercur aplica la regla más
// específica; la general (5 %) no tiene reglas, así que la del taller manda. La Academia
// (cursos y libros) conserva su propia comisión (su regla de categoría es más antigua y
// gana el empate). jobs/comision-promo.ts crea, actualiza y apaga estas reglas cada hora.
import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { MercurModules } from "@mercurjs/types"

import { camSellerHandle } from "../modules/cam/catalog"

export const PROMO_PCT = Number(process.env.COMISION_PROMO_PCT ?? 1)
export const COMISION_GENERAL_PCT = Number(process.env.COMISION_GENERAL_PCT ?? 5)
export const MESES_FUNDADOR = 6
export const MESES_NORMAL = 3
export const PROMO_DESDE = () => new Date(process.env.COMISION_PROMO_DESDE || "2026-11-28T06:00:00Z")

export const codigoPromo = (sellerId: string) => `promo-${sellerId}`

type Taller = { id: string; handle?: string | null; created_at: Date | string; metadata?: Record<string, unknown> | null }

const esFundador = (t: Taller) => t.metadata?.fundador === true || t.metadata?.fundador === "true"

/** Suma meses de calendario (31 ene + 1 mes = 28/29 feb, no 3 mar). */
export function sumarMeses(d: Date, meses: number): Date {
  const r = new Date(d.getTime())
  const dia = r.getUTCDate()
  r.setUTCDate(1)
  r.setUTCMonth(r.getUTCMonth() + meses)
  const ultimo = new Date(Date.UTC(r.getUTCFullYear(), r.getUTCMonth() + 1, 0)).getUTCDate()
  r.setUTCDate(Math.min(dia, ultimo))
  return r
}

/** Periodo de comisión de bienvenida del taller. */
export function periodoPromo(t: Taller, desde = PROMO_DESDE()): { inicio: Date; fin: Date; meses: number; fundador: boolean } {
  const alta = new Date(t.created_at)
  const inicio = alta.getTime() > desde.getTime() ? alta : desde
  const fundador = esFundador(t)
  const meses = fundador ? MESES_FUNDADOR : MESES_NORMAL
  return { inicio, fin: sumarMeses(inicio, meses), meses, fundador }
}

export const enPromo = (t: Taller, ahora = Date.now(), desde = PROMO_DESDE()) => {
  const p = periodoPromo(t, desde)
  return ahora >= p.inicio.getTime() && ahora < p.fin.getTime()
}

/** Lo que paga hoy el taller por venta en la tienda (para su panel). */
export function comisionDelTaller(t: Taller, ahora = Date.now()): { pct: number; promo: boolean; hasta: string | null; despues: number; fundador: boolean } {
  const p = periodoPromo(t)
  const promo = ahora >= p.inicio.getTime() && ahora < p.fin.getTime()
  return { pct: promo ? PROMO_PCT : COMISION_GENERAL_PCT, promo, hasta: promo ? p.fin.toISOString() : null, despues: COMISION_GENERAL_PCT, fundador: p.fundador }
}

/**
 * Deja el motor de comisiones como debe estar: general al COMISION_GENERAL_PCT, la regla
 * aparte de máquinas apagada (ya es lo mismo que la general) y una regla al PROMO_PCT por
 * cada taller dentro de su periodo; la de quien ya terminó, apagada.
 */
export async function sincronizarComisionPromo(container: MedusaContainer) {
  const logger = container.resolve("logger")
  const knex = container.resolve(ContainerRegistrationKeys.PG_CONNECTION) as any
  const svc = container.resolve(MercurModules.COMMISSION) as any
  const salida = { general: false, maquinas: false, creadas: 0, actualizadas: 0, apagadas: 0 }

  // 1) General al 5 % y la de máquinas apagada (5 % en todo)
  const [general] = await svc.listCommissionRates({ is_default: true })
  if (general && (Number(general.value) !== COMISION_GENERAL_PCT || general.is_enabled === false)) {
    await svc.updateCommissionRates({ id: general.id, value: COMISION_GENERAL_PCT, is_enabled: true })
    logger.info(`[comision-promo] comisión general: ${general.value}% → ${COMISION_GENERAL_PCT}%`)
    salida.general = true
  }
  const [maquinas] = await svc.listCommissionRates({ code: "maquinas" })
  if (maquinas && maquinas.is_enabled !== false && Number(maquinas.value) !== PROMO_PCT) {
    await svc.updateCommissionRates({ id: maquinas.id, is_enabled: false })
    logger.info(`[comision-promo] regla de máquinas (${maquinas.value}%) apagada: ahora rige la general de ${COMISION_GENERAL_PCT}%`)
    salida.maquinas = true
  }

  // 2) Una regla por taller en su periodo de bienvenida
  const propia = camSellerHandle()
  const talleres: Taller[] = await knex("seller").whereNull("deleted_at").select("id", "handle", "created_at", "metadata")
  const existentes: any[] = await svc.listCommissionRates({ code: { $like: "promo-%" } }, { relations: ["rules"] })
  const porCodigo = new Map(existentes.map((r) => [r.code, r]))
  for (const t of talleres) {
    if (t.handle === propia) continue // la tienda de HETNA no se cobra comisión a sí misma
    const meta = typeof t.metadata === "string" ? JSON.parse(t.metadata) : t.metadata
    const taller = { ...t, metadata: meta }
    const codigo = codigoPromo(t.id)
    const regla = porCodigo.get(codigo)
    if (enPromo(taller)) {
      if (!regla) {
        const p = periodoPromo(taller)
        await svc.createCommissionRates({
          name: `Bienvenida ${PROMO_PCT}% hasta ${p.fin.toISOString().slice(0, 10)} (${t.handle || t.id})`,
          code: codigo,
          type: "percentage",
          value: PROMO_PCT,
          is_enabled: true,
          include_tax: false,
          include_shipping: false,
          rules: [{ reference: "seller", reference_id: t.id }],
        })
        salida.creadas++
      } else if (Number(regla.value) !== PROMO_PCT || regla.is_enabled === false) {
        await svc.updateCommissionRates({ id: regla.id, value: PROMO_PCT, is_enabled: true })
        salida.actualizadas++
      }
    } else if (regla && regla.is_enabled !== false) {
      await svc.updateCommissionRates({ id: regla.id, is_enabled: false })
      salida.apagadas++
    }
  }
  return salida
}

/**
 * Comisión HETNA de una licitación (1 % en la bienvenida, después la general), para el
 * taller con este correo. Si el correo no corresponde a un taller registrado en la tienda
 * se cobra la de bienvenida (no se le puede calcular el periodo y se le cobra lo menor).
 */
export async function pctLicitacionPorCorreo(knex: any, email?: string | null): Promise<number> {
  const correo = String(email || "").trim().toLowerCase()
  if (!correo) return PROMO_PCT
  const t = await knex("seller").whereNull("deleted_at").whereRaw("lower(email) = ?", [correo]).first("id", "created_at", "metadata").catch(() => null)
  if (!t) return PROMO_PCT
  return comisionDelTaller({ ...t, metadata: typeof t.metadata === "string" ? JSON.parse(t.metadata) : t.metadata }).pct
}
