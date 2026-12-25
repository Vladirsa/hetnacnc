// La primera propuesta de cada taller no pide tarjeta (24 dic 2026).
//
// Sólo 3 de 17 talleres habían verificado una tarjeta y las solicitudes se
// quedaban sin precios. Ahora un taller con su correo confirmado, su tienda
// aprobada y los Términos aceptados manda (y corrige) su primera propuesta; la
// tarjeta se pide desde la segunda y, como antes, para cobrar sus ventas
// (api/admin/hetna-saldos/pagar).
//
// No cuentan los pedidos de "Precio firme": los crea el cliente con las tarifas
// del taller, no son una propuesta que el taller haya mandado.
import { T_PROPUESTA, T_SOLICITUD } from "./licitacion"
import { estadoRequisitos } from "./requisitos-vendedor"

const propias = (knex: any) =>
  knex(`${T_PROPUESTA} as p`).join(`${T_SOLICITUD} as s`, "s.id", "p.solicitud_id").whereRaw("s.trabajo->'precio_firme' is null")

/**
 * ¿Todavía no manda su primera propuesta? Con `solicitudId`, la que ya mandó a
 * esa solicitud no cuenta: así puede corregir la primera. Si no se puede
 * revisar, false (se pide la tarjeta, como siempre).
 */
export async function primeraPropuestaLibre(knex: any, sellerId: string, solicitudId?: string): Promise<boolean> {
  try {
    const q = propias(knex).where("p.seller_id", sellerId)
    if (solicitudId) q.whereNot("p.solicitud_id", solicitudId)
    return !(await q.first("p.id"))
  } catch {
    return false
  }
}

/** Los talleres que ya mandaron al menos una propuesta. */
export async function talleresConPropuesta(knex: any): Promise<Set<string>> {
  const filas = (await propias(knex).distinct("p.seller_id").catch(() => [])) as { seller_id: string }[]
  return new Set(filas.map((f) => f.seller_id))
}

/**
 * De estos talleres, a cuáles hay que decirles en el aviso de una solicitud que su
 * primera propuesta no pide tarjeta: no la han verificado y todavía no mandan
 * ninguna. El valor dice si también les falta aceptar los Términos. Si no se puede
 * revisar, vacío: no se promete lo que no se sabe.
 */
export async function avisarPrimeraSinTarjeta(knex: any, sellerIds: (string | null | undefined)[]): Promise<Map<string, { faltanTerminos: boolean }>> {
  const salida = new Map<string, { faltanTerminos: boolean }>()
  const ids = [...new Set(sellerIds.filter(Boolean))] as string[]
  if (!ids.length) return salida
  try {
    const conPropuesta = new Set(
      ((await propias(knex).whereIn("p.seller_id", ids).distinct("p.seller_id")) as { seller_id: string }[]).map((f) => f.seller_id)
    )
    const talleres = (await knex("seller").whereIn("id", ids).select("id", "email", "metadata")) as any[]
    for (const s of talleres) {
      const e = estadoRequisitos(s)
      if (e.exento || e.tarjeta.ok || conPropuesta.has(s.id)) continue
      salida.set(s.id, { faltanTerminos: !e.terminos.ok })
    }
  } catch {
    salida.clear()
  }
  return salida
}

/** El renglón del aviso. Pura. */
export const textoPrimeraSinTarjeta = (o: { faltanTerminos: boolean }) =>
  `Tu primera propuesta no pide tarjeta: manda tu precio hoy y la verificas después.${o.faltanTerminos ? " Sólo tienes que aceptar los Términos en tu panel." : ""}`

/** ¿Puede mandar una propuesta ahora? (términos, y tarjeta sólo desde la segunda). La aprobación de la tienda se revisa aparte. */
export function puedeCotizar(seller: any, primeraLibre: boolean): boolean {
  const e = estadoRequisitos(seller)
  return e.completo || (e.terminos.ok && primeraLibre)
}
