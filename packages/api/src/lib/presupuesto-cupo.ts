// PDF del presupuesto de muebles (B5): con cuenta gratis, 1 diseño al mes.
// Se suelta sin límite:
//   - si ya pagó la descarga de ESE diseño ($20 mueble suelto, $50 proyecto),
//   - o con plan de pago Taller, Pro o Industrial.
// El mismo diseño se puede volver a abrir en el mes sin gastar otro presupuesto.
// Se cuenta por mes de México (cotizador-plan.ts mesActual).
// `alias`: la otra clave del mismo proyecto (el Cuarto completo y su paso 2 la
// calculan distinto); si cualquiera de las dos ya se pagó o ya se usó, no gasta cupo.
// Ojo: el PDF se arma en el navegador, así que es un límite de la interfaz (como
// la descarga de archivos), no un candado del servidor.
import { mesActual } from "./cotizador-plan"

export const T_PRESUPUESTO_USO = "hetna_presupuesto_uso"
export const PRESUPUESTOS_GRATIS_MES = 1

export type MotivoPresupuesto = "plan" | "pagado" | "gratis" | "repetido"
export type DecisionPresupuesto = { ok: true; motivo: MotivoPresupuesto; anotar: boolean } | { ok: false }

/** Regla pura: con qué se suelta el PDF y si hay que anotarlo en el cupo del mes. */
export function decidirPresupuesto(o: { planPago: boolean; pagado: boolean; clave: string; alias?: string | null; usadasMes: string[] }): DecisionPresupuesto {
  if (o.planPago) return { ok: true, motivo: "plan", anotar: false }
  if (o.pagado) return { ok: true, motivo: "pagado", anotar: false }
  if (o.usadasMes.includes(o.clave) || (o.alias && o.usadasMes.includes(o.alias))) return { ok: true, motivo: "repetido", anotar: false }
  if (o.usadasMes.length < PRESUPUESTOS_GRATIS_MES) return { ok: true, motivo: "gratis", anotar: true }
  return { ok: false }
}

let lista = false
async function asegurarTabla(knex: any) {
  if (lista) return
  if (!(await knex.schema.hasTable(T_PRESUPUESTO_USO))) {
    await knex.schema.createTable(T_PRESUPUESTO_USO, (t: any) => {
      t.text("customer_id").notNullable()
      t.text("mes").notNullable()
      t.text("clave").notNullable()
      t.timestamp("created_at", { useTz: true }).notNullable().defaultTo(knex.fn.now())
      t.primary(["customer_id", "mes", "clave"])
    })
  }
  lista = true
}

export async function prepararCupo(knex: any) {
  await asegurarTabla(knex)
}

export async function presupuestosDelMes(knex: any, customerId: string, mes = mesActual()): Promise<string[]> {
  await asegurarTabla(knex)
  const filas = await knex(T_PRESUPUESTO_USO).where({ customer_id: customerId, mes }).select("clave")
  return filas.map((f: { clave: string }) => f.clave)
}

export async function anotarPresupuesto(knex: any, customerId: string, clave: string, mes = mesActual()) {
  await asegurarTabla(knex)
  await knex(T_PRESUPUESTO_USO).insert({ customer_id: customerId, mes, clave }).onConflict(["customer_id", "mes", "clave"]).ignore()
}
