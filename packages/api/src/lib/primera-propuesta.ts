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

/** ¿Puede mandar una propuesta ahora? (términos, y tarjeta sólo desde la segunda). La aprobación de la tienda se revisa aparte. */
export function puedeCotizar(seller: any, primeraLibre: boolean): boolean {
  const e = estadoRequisitos(seller)
  return e.completo || (e.terminos.ok && primeraLibre)
}
