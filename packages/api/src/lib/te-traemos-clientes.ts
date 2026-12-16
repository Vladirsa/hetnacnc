// "Te traemos clientes" (plan de los primeros 100 talleres, palanca 2).
//
// Cuando una solicitud abierta sale a los talleres de la red (lib/difusion.ts),
// también se avisa a los talleres que usan la app del Cotizador en el MISMO
// ESTADO que el cliente, aunque todavía no tengan cuenta de taller en HETNA.
// Así el taller ve, dentro de su app, que el Cotizador le trae trabajo.
//
// El aviso va por los caminos de siempre (lib/avisos-taller.ts): alerta en la
// pestaña Alertas de la app, notificación al celular y correo con la liga a la
// página pública del trabajo (sin datos del cliente), donde puede cotizar.
//
// Cuidados:
//   - Sólo solicitudes abiertas (nunca privadas) y con estado del cliente.
//   - El estado del taller sale de su C.P. fiscal, su domicilio o la lada de su
//     teléfono (lib/estado-mx.ts). Si no se sabe, no se le avisa.
//   - Nadie recibe dos veces la misma solicitud, ni más de 3 avisos al día.
//   - Quien ya recibió el aviso como taller de la red (mismo correo) no se repite.
//   - Nunca detiene la difusión: cualquier error se registra y se sigue.
//   - Se apaga con TRAEMOS_CLIENTES=off en el .env de packages/api.
//
// Que ninguna se quede sin respuesta (dic 2026): en la ronda de "nadie ha
// cotizado" (a 24 h del cierre, lib/licitacion-ampliar.ts) también se avisa a
// los talleres de la app: a los de su estado que ya la tenían, un recordatorio
// (una sola vez), y a los de los estados vecinos (VECINOS_MX) que no la tenían.
import { avisarTaller } from "./avisos-taller"
import { supa, supabaseListo } from "./cotizador-suscripciones"
import { VECINOS_MX, estadoDeTaller } from "./estado-mx"
import { type Trabajo, folioTexto, ligaTrabajo } from "./licitacion"

export const T_AVISO_APP = "hetna_aviso_app"
export const MAX_POR_SOLICITUD = 40
export const MAX_POR_DIA = 3
const pausa = (ms: number) => new Promise((r) => setTimeout(r, ms))

export const traemosClientesApagado = () => (process.env.TRAEMOS_CLIENTES || "").toLowerCase() === "off"

export type TallerApp = { id: string; nombre: string; correo: string; plan: string; estado: string | null }

// ── Talleres de la app y su estado (se guarda 1 hora) ─────────────────────
let cache: { en: number; talleres: TallerApp[] } | null = null
const HORA = 3_600_000

const leer = async <T,>(ruta: string): Promise<T[]> => {
  try {
    return (await supa<T[]>(ruta)) || []
  } catch {
    return []
  }
}

export async function talleresApp(ahora = Date.now()): Promise<TallerApp[]> {
  if (cache && ahora - cache.en < HORA) return cache.talleres
  const [negocios, configs, paginas, fiscales] = await Promise.all([
    supa<any[]>(`/rest/v1/negocios?select=id,nombre,correo,telefono,plan&limit=5000`),
    leer<any>(`/rest/v1/configuracion_empresa?select=negocio_id,direccion,telefono1,correo&limit=5000`),
    leer<any>(`/rest/v1/negocios_pagina?select=negocio_id,ciudad&limit=5000`),
    leer<any>(`/rest/v1/negocios_facturapi?select=negocio_id,cp&limit=5000`),
  ])
  const porId = <T extends { negocio_id: string }>(filas: T[]) => new Map(filas.map((f) => [f.negocio_id, f]))
  const cfg = porId(configs)
  const pag = porId(paginas)
  const fis = porId(fiscales)
  const talleres = (negocios || [])
    .filter((n) => n?.id && n.plan !== "master")
    .map((n) => {
      const c = cfg.get(n.id) || ({} as any)
      const u = estadoDeTaller({
        cpFiscal: fis.get(n.id)?.cp,
        direccion: c.direccion,
        ciudad: pag.get(n.id)?.ciudad,
        telefonos: [c.telefono1, n.telefono],
      })
      return {
        id: String(n.id),
        nombre: String(n.nombre || ""),
        correo: String(c.correo || n.correo || "").trim().toLowerCase(),
        plan: String(n.plan || "gratis"),
        estado: u?.estado || null,
      }
    })
  cache = { en: ahora, talleres }
  return talleres
}
export const _limpiarCache = () => {
  cache = null
}

// Primero quienes pagan (que vean el valor de lo que pagan), luego la prueba y
// al final los gratis.
const ORDEN_PLAN: Record<string, number> = { industrial: 0, pro: 0, premium: 0, taller: 1, trial: 2, prueba: 2 }
const ordenPlan = (p: string) => ORDEN_PLAN[p] ?? 3

/** A quién avisar de esta solicitud: mismo estado, sin repetir correos ya avisados. */
export function elegirTalleres(talleres: TallerApp[], estado: string, yaAvisados: Set<string>, tope = MAX_POR_SOLICITUD, vecinos = false) {
  const estados = vecinos ? [estado, ...(VECINOS_MX[estado] || [])] : [estado]
  // Primero los del estado del cliente; luego los vecinos
  const lugar = (t: TallerApp) => estados.indexOf(String(t.estado))
  return talleres
    .filter((t) => lugar(t) >= 0 && !(t.correo && yaAvisados.has(t.correo)))
    .sort((a, b) => Math.min(lugar(a), 1) - Math.min(lugar(b), 1) || ordenPlan(a.plan) - ordenPlan(b.plan))
    .slice(0, tope)
}

/** Clave del registro para el recordatorio de "nadie ha cotizado" (una vez por taller y solicitud). */
export const claveRecordatorio = (solicitudId: string) => `${solicitudId}#sin_propuestas`

// ── Registro: nadie recibe la misma solicitud dos veces ni más de 3 al día ──
let tablaLista = false
async function asegurarTabla(knex: any) {
  if (tablaLista) return
  if (!(await knex.schema.hasTable(T_AVISO_APP))) {
    await knex.schema.createTable(T_AVISO_APP, (t: any) => {
      t.text("solicitud_id").notNullable()
      t.text("negocio_id").notNullable().index()
      t.timestamp("created_at", { useTz: true }).notNullable().defaultTo(knex.fn.now())
      t.primary(["solicitud_id", "negocio_id"])
    })
  }
  tablaLista = true
}

async function filtrarPorRegistro(knex: any, solicitudId: string, ids: string[]): Promise<string[]> {
  if (!ids.length) return []
  const desde = new Date(Date.now() - 24 * HORA)
  const filas = (await knex(T_AVISO_APP).whereIn("negocio_id", ids).select("solicitud_id", "negocio_id", "created_at")) as any[]
  const yaEsta = new Set(filas.filter((f) => f.solicitud_id === solicitudId).map((f) => f.negocio_id))
  const hoy = new Map<string, number>()
  for (const f of filas) if (new Date(f.created_at) >= desde) hoy.set(f.negocio_id, (hoy.get(f.negocio_id) || 0) + 1)
  return ids.filter((id) => !yaEsta.has(id) && (hoy.get(id) || 0) < MAX_POR_DIA)
}

/** Aviso de la ronda "nadie ha cotizado". `cerca`: el taller es de un estado vecino. */
export function textoSinPropuestas(folio: string, estado: string, t: Partial<Trabajo>, cerca: boolean) {
  const detalle = [t.servicio, t.material, t.ciudad].filter(Boolean).join(" · ")
  return {
    titulo: cerca ? `Cliente cerca de ti, en ${estado}: ${folio}` : `Nadie ha cotizado: ${folio}`,
    cuerpo:
      `${detalle ? `${detalle}. ` : ""}` +
      (cerca
        ? `Un cliente de ${estado} no ha recibido ninguna propuesta. Si lo puedes hacer y enviar, la tuya sería la primera.`
        : "Este cliente sigue sin ninguna propuesta. Si cotizas ahora, la tuya es la primera que ve."),
  }
}

export function textoAviso(folio: string, estado: string, t: Partial<Trabajo>) {
  const detalle = [t.servicio, t.material, t.ciudad].filter(Boolean).join(" · ")
  return {
    titulo: `Cliente nuevo en ${estado}: ${folio}`,
    cuerpo: `${detalle ? `${detalle}. ` : ""}Un cliente de tu estado busca taller en HETNA. Ve el trabajo y manda tu precio: cotizar es gratis.`,
  }
}

/**
 * Avisa a los talleres de la app en el estado del cliente. Devuelve a cuántos.
 * `yaAvisados`: correos que ya recibieron el aviso como talleres de la red.
 */
export async function avisarTalleresApp(
  knex: any,
  logger: { info: (m: string) => void; warn: (m: string) => void },
  s: { id: string; folio: number | string; trabajo?: Trabajo | null },
  trabajoTaller: Partial<Trabajo>,
  yaAvisados: string[] = [],
  opc: { sinPropuestas?: boolean } = {}
): Promise<number> {
  try {
    if (traemosClientesApagado() || !supabaseListo()) return 0
    const estado = s.trabajo?.estado_mx || trabajoTaller.estado_mx
    if (!estado) return 0
    const correos = new Set(yaAvisados.map((c) => String(c || "").trim().toLowerCase()).filter(Boolean))
    if (opc.sinPropuestas) return await avisarSinPropuestas(knex, logger, s, trabajoTaller, estado, correos)
    const candidatos = elegirTalleres(await talleresApp(), estado, correos)
    if (!candidatos.length) return 0
    await asegurarTabla(knex)
    const permitidos = new Set(await filtrarPorRegistro(knex, s.id, candidatos.map((c) => c.id)))
    const folio = folioTexto(s.folio)
    const { titulo, cuerpo } = textoAviso(folio, estado, trabajoTaller)
    const liga = `${ligaTrabajo(s.folio)}?utm_source=cotizador&utm_medium=aviso&utm_campaign=te_traemos_clientes`
    let n = 0
    for (const t of candidatos) {
      if (!permitidos.has(t.id)) continue
      // Se registra antes de mandar: si se cae a la mitad, no se repite
      const nuevo = await knex(T_AVISO_APP)
        .insert({ solicitud_id: s.id, negocio_id: t.id })
        .onConflict(["solicitud_id", "negocio_id"])
        .ignore()
        .returning("negocio_id")
        .catch(() => [])
      if (!nuevo?.length) continue
      await avisarTaller({ negocioId: t.id, tipo: "solicitud_en_linea", titulo, cuerpo, liga, boton: "Ver el trabajo y cotizar" }, logger)
      n++
      await pausa(400)
    }
    logger.info(`[traemos-clientes] ${folio}: aviso a ${n} talleres de la app en ${estado}`)
    return n
  } catch (e) {
    logger.warn(`[traemos-clientes] no se pudo avisar: ${(e as Error).message}`)
    return 0
  }
}

/** Ronda "nadie ha cotizado": recordatorio a los de su estado y aviso a los de estados vecinos. */
async function avisarSinPropuestas(
  knex: any,
  logger: { info: (m: string) => void; warn: (m: string) => void },
  s: { id: string; folio: number | string },
  trabajoTaller: Partial<Trabajo>,
  estado: string,
  correos: Set<string>
) {
  const candidatos = elegirTalleres(await talleresApp(), estado, correos, MAX_POR_SOLICITUD, true)
  if (!candidatos.length) return 0
  await asegurarTabla(knex)
  const desde = new Date(Date.now() - 24 * HORA)
  const filas = (await knex(T_AVISO_APP).whereIn("negocio_id", candidatos.map((c) => c.id)).where("created_at", ">=", desde).select("negocio_id")) as any[]
  const hoy = new Map<string, number>()
  for (const f of filas) hoy.set(f.negocio_id, (hoy.get(f.negocio_id) || 0) + 1)
  const folio = folioTexto(s.folio)
  const liga = `${ligaTrabajo(s.folio)}?utm_source=cotizador&utm_medium=aviso&utm_campaign=sin_propuestas`
  let n = 0
  for (const t of candidatos) {
    if ((hoy.get(t.id) || 0) >= MAX_POR_DIA) continue
    const cerca = t.estado !== estado
    const registrar = (clave: string) =>
      knex(T_AVISO_APP)
        .insert({ solicitud_id: clave, negocio_id: t.id })
        .onConflict(["solicitud_id", "negocio_id"])
        .ignore()
        .returning("negocio_id")
        .then((r: any[]) => r?.length > 0)
        .catch(() => false)
    // Primero el registro normal (así la ve en su app). Si ya la tenía y es de
    // su estado, un recordatorio, registrado aparte para no repetirlo.
    if (!(await registrar(s.id)) && (cerca || !(await registrar(claveRecordatorio(s.id))))) continue
    const { titulo, cuerpo } = textoSinPropuestas(folio, estado, trabajoTaller, cerca)
    await avisarTaller({ negocioId: t.id, tipo: "solicitud_en_linea", titulo, cuerpo, liga, boton: "Ver el trabajo y cotizar" }, logger)
    n++
    await pausa(400)
  }
  logger.info(`[traemos-clientes] ${folio} sin propuestas: aviso a ${n} talleres de la app en ${estado} y vecinos`)
  return n
}
