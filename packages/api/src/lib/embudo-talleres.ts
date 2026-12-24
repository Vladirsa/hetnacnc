// Embudo de los TALLERES para la pantalla "Resultados": en qué paso del alta se
// quedan antes de poder cotizar, y si los que ya pueden, cotizan.
//
//   Registrados → confirmaron el correo → tienda aprobada → aceptaron los
//   términos → verificaron la tarjeta (ya pueden cotizar) → mandaron una propuesta
//
// Es una foto de hoy (no depende del periodo) y cada paso cuenta sólo a quienes
// pasaron todos los anteriores. Las cuentas de la casa (exentas) no cuentan.
// Aparte, del periodo: cuántas solicitudes llegaron, cuántas siguen sin ninguna
// propuesta y a cuántos talleres de la app se les avisó.
// No se guarda nada nuevo ni se muestran nombres ni correos: son conteos.
import { correoConfirmado } from "./alta-taller"
import { type SellerApp } from "./cotizador-solicitudes"
import { T_AVISO_APP, alcanceApp } from "./te-traemos-clientes"
import { T_PROPUESTA, T_SOLICITUD } from "./licitacion"
import { esExento, estadoRequisitos } from "./requisitos-vendedor"
import { esTallerDePrueba } from "./taller-prueba"

export type PasoTaller = { id: string; nombre: string; n: number }
export type ResumenTalleres = {
  pasos: PasoTaller[]
  /** Dónde está parado cada taller que aún no puede cotizar (cada uno cuenta una vez). */
  atorados: { id: string; nombre: string; n: number }[]
  perdida: { de: string; a: string; pct: number } | null
  periodo: { solicitudes: number; sin_propuesta: number; propuestas: number; talleres_app_avisados: number; avisos: number }
  suspendidos: number
  /** Talleres de la app del Cotizador a los que se les puede avisar, y si algo lo impide. */
  app?: { talleres: number; con_estado: number; problema: string | null }
}

const SIN_CUENTA = new Set(["suspended", "terminated"])

/** Pura: arma el embudo a partir de las tiendas y de quiénes ya mandaron propuesta. */
export function armarEmbudoTalleres(
  tiendas: SellerApp[],
  conPropuesta: Set<string>,
  periodo: ResumenTalleres["periodo"]
): ResumenTalleres {
  const propias = tiendas.filter((s) => !esExento(s))
  const suspendidos = propias.filter((s) => SIN_CUENTA.has(String(s.status))).length
  const activas = propias.filter((s) => !SIN_CUENTA.has(String(s.status)))

  const criterios: { id: string; nombre: string; ok: (s: SellerApp) => boolean; atoro: string }[] = [
    { id: "registrados", nombre: "Talleres registrados", ok: () => true, atoro: "" },
    { id: "correo", nombre: "Confirmaron su correo", ok: (s) => correoConfirmado(s as any), atoro: "Sin confirmar el correo" },
    { id: "aprobada", nombre: "Tienda aprobada", ok: (s) => s.status === "open", atoro: "Esperando aprobación" },
    { id: "terminos", nombre: "Aceptaron los términos (ya pueden mandar su primera propuesta)", ok: (s) => estadoRequisitos(s).terminos.ok, atoro: "Sin aceptar términos" },
    // La primera propuesta no pide tarjeta (lib/primera-propuesta.ts)
    { id: "propuesta", nombre: "Mandaron una propuesta", ok: (s) => conPropuesta.has(s.id), atoro: "Pueden cotizar y no han cotizado" },
    { id: "tarjeta", nombre: "Verificaron su tarjeta (pueden seguir cotizando)", ok: (s) => estadoRequisitos(s).tarjeta.ok, atoro: "Ya cotizaron y falta su tarjeta" },
  ]

  const pasos: PasoTaller[] = []
  const atorados: ResumenTalleres["atorados"] = []
  let vivos = activas
  for (const c of criterios) {
    const siguen = vivos.filter(c.ok)
    pasos.push({ id: c.id, nombre: c.nombre, n: siguen.length })
    if (c.atoro) atorados.push({ id: c.id, nombre: c.atoro, n: vivos.length - siguen.length })
    vivos = siguen
  }

  let perdida: ResumenTalleres["perdida"] = null
  for (let i = 1; i < pasos.length; i++) {
    const a = pasos[i - 1].n
    if (a < 3) continue
    const pct = Math.round((1 - Math.min(pasos[i].n, a) / a) * 100)
    if (!perdida || pct > perdida.pct) perdida = { de: pasos[i - 1].nombre, a: pasos[i].nombre, pct }
  }
  return { pasos, atorados, perdida, periodo, suspendidos }
}

const contar = async (q: any): Promise<number> => Number((await q.count({ n: "*" }).first().catch(() => ({ n: 0 })))?.n || 0)

export async function resumenTalleres(knex: any, query: any, desde: Date): Promise<ResumenTalleres> {
  const { data } = await query.graph({
    entity: "seller",
    fields: ["id", "email", "name", "status", "created_at", "metadata"],
    pagination: { take: 5000 },
  })
  const tiendas = ((data || []) as SellerApp[]).filter((t) => !esTallerDePrueba(t as any))

  const filas = (await knex(T_PROPUESTA).distinct("seller_id").catch(() => [])) as { seller_id: string }[]
  const conPropuesta = new Set(filas.map((f) => f.seller_id))

  const solicitudes = await contar(knex(T_SOLICITUD).where("created_at", ">=", desde))
  const sinPropuesta = await contar(
    knex(T_SOLICITUD)
      .where("created_at", ">=", desde)
      .whereNotExists(knex(T_PROPUESTA).whereRaw(`${T_PROPUESTA}.solicitud_id = ${T_SOLICITUD}.id`).select(knex.raw("1")))
  )
  const propuestas = await contar(knex(T_PROPUESTA).where("created_at", ">=", desde))
  const avisos = await contar(knex(T_AVISO_APP).where("created_at", ">=", desde))
  const avisados = Number(
    (await knex(T_AVISO_APP).where("created_at", ">=", desde).countDistinct({ n: "negocio_id" }).first().catch(() => ({ n: 0 })))?.n || 0
  )

  return {
    ...armarEmbudoTalleres(tiendas, conPropuesta, {
      solicitudes,
      sin_propuesta: sinPropuesta,
      propuestas,
      talleres_app_avisados: avisados,
      avisos,
    }),
    app: await alcanceApp(),
  }
}
