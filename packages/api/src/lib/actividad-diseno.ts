// Última vez que el cliente hizo algo con un diseño: bajó archivos (también los
// incluidos en su plan o ya pagados antes) o abrió el PDF del presupuesto. Así el
// correo "tu diseño te espera" (disenos-correos.ts) no le llega a quien ya lo usó,
// aunque no haya gastado créditos ni ocupado su presupuesto gratis.
export const T_ACTIVIDAD_DISENO = "hetna_actividad_diseno"

let lista = false
async function asegurarTabla(knex: any) {
  if (lista) return
  if (!(await knex.schema.hasTable(T_ACTIVIDAD_DISENO))) {
    await knex.schema.createTable(T_ACTIVIDAD_DISENO, (t: any) => {
      t.text("customer_id").primary()
      t.timestamp("ultimo", { useTz: true }).notNullable().defaultTo(knex.fn.now())
    })
  }
  lista = true
}

/** Anota la actividad sin estorbar: si falla, la descarga o el PDF siguen igual. */
export async function anotarActividad(knex: any, customerId: string) {
  try {
    await asegurarTabla(knex)
    await knex(T_ACTIVIDAD_DISENO).insert({ customer_id: customerId, ultimo: knex.fn.now() }).onConflict("customer_id").merge(["ultimo"])
  } catch {
    // nada: es solo para no mandar recordatorios de más
  }
}
