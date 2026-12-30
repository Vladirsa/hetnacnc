// Diseños digitales que no se venden y qué conviene hacer con cada uno
// (Dashboard > Diseños sin movimiento).
//
// Etapa 1: SÓLO LEE. No cambia precios, no manda correos, no regala nada.
//
// La escalera (días desde que se publicó, sin ninguna venta pagada):
//   menos de 30   nuevo: se le da tiempo
//   30 a 44       correo: sacarlo en el correo semanal
//   45 a 74       descuento: 30 % menos
//   75 o más      paquete: juntarlo con otros de su categoría
//                 gratis: sólo si casi nadie lo abre (máximo 5 por semana)
// Con una venta sale de la escalera. Sin origen confirmado no entra: primero
// hay que saber que el diseño es tuyo.
import { asegurarOrigen, T_ORIGEN } from "./origen-disenos"
import { PAGADO_SQL } from "./pago-pedido"

export const REGLAS = {
  diasCorreo: 30,
  diasDescuento: 45,
  diasPaquete: 75,
  descuentoPct: 30,
  /** "Casi nadie lo abre": menos aperturas que esto en toda su historia */
  vistasMinimas: 5,
  gratisPorSemana: 5,
}

export type Accion = "origen" | "vendido" | "nuevo" | "correo" | "descuento" | "paquete" | "gratis"

export type DisenoMovimiento = {
  id: string
  titulo: string
  handle: string
  imagen: string | null
  dias: number
  vistas: number
  vistas30: number
  ventas: number
  origen: string | null
  accion: Accion
}

export function accionPara(d: { dias: number; vistas: number; ventas: number; origen: string | null }): Accion {
  if (d.ventas > 0) return "vendido"
  if (d.origen !== "propio" && d.origen !== "licencia") return "origen"
  if (d.dias < REGLAS.diasCorreo) return "nuevo"
  if (d.dias < REGLAS.diasDescuento) return "correo"
  if (d.dias < REGLAS.diasPaquete) return "descuento"
  return d.vistas < REGLAS.vistasMinimas ? "gratis" : "paquete"
}

/** Sólo los menos vistos (y más viejos) se proponen gratis; el resto va a paquete. */
export function limitarGratis<T extends { accion: Accion; vistas: number; dias: number }>(filas: T[]): T[] {
  const elegidos = new Set(
    filas
      .filter((f) => f.accion === "gratis")
      .sort((a, b) => a.vistas - b.vistas || b.dias - a.dias)
      .slice(0, REGLAS.gratisPorSemana)
  )
  return filas.map((f) => (f.accion === "gratis" && !elegidos.has(f) ? { ...f, accion: "paquete" as Accion } : f))
}

export async function disenosSinMovimiento(knex: any, ahora = Date.now()) {
  await asegurarOrigen(knex)
  const desde30 = new Date(ahora - 30 * 86_400_000).toISOString().slice(0, 10)
  const { rows } = await knex.raw(
    `select p.id, p.title, p.handle, p.thumbnail, p.created_at,
       (select coalesce(sum(v.total), 0) from producto_vista v where v.product_id = p.id and v.deleted_at is null) as vistas,
       (select coalesce(sum(v.total), 0) from producto_vista v where v.product_id = p.id and v.deleted_at is null and v.dia >= ?) as vistas30,
       (select count(distinct o.id) from order_line_item li
          join order_item oi on oi.item_id = li.id and oi.deleted_at is null
          join "order" o on o.id = oi.order_id and o.deleted_at is null and o.canceled_at is null
         where li.product_id = p.id and ${PAGADO_SQL}) as ventas,
       (select d.origen from ${T_ORIGEN} d where d.product_id = p.id order by d.updated_at desc limit 1) as origen
     from product p
     where p.deleted_at is null and p.status = 'published'
       and p.metadata->>'producto_digital' = 'true'
       and p.metadata->>'digital_factory_sku' is not null
       and coalesce(p.metadata->>'archivo_gratis', 'false') <> 'true'`,
    [desde30]
  )
  const filas: DisenoMovimiento[] = rows.map((r: any) => {
    const base = {
      id: r.id,
      titulo: r.title,
      handle: r.handle,
      imagen: r.thumbnail || null,
      dias: Math.max(0, Math.floor((ahora - new Date(r.created_at).getTime()) / 86_400_000)),
      vistas: Number(r.vistas) || 0,
      vistas30: Number(r.vistas30) || 0,
      ventas: Number(r.ventas) || 0,
      origen: r.origen || null,
    }
    return { ...base, accion: accionPara(base) }
  })
  const disenos = limitarGratis(filas).sort((a, b) => b.dias - a.dias || a.vistas - b.vistas)
  const resumen: Record<Accion, number> = { origen: 0, vendido: 0, nuevo: 0, correo: 0, descuento: 0, paquete: 0, gratis: 0 }
  for (const d of disenos) resumen[d.accion]++
  return { reglas: REGLAS, resumen, disenos }
}
