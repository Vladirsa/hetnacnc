// "Te traemos clientes" (plan de los primeros 100 talleres, palanca 2).
//
// Cuando una solicitud abierta sale a los talleres de la red (lib/difusion.ts),
// también se avisa a los talleres que usan la app del Cotizador, aunque todavía
// no tengan cuenta de taller en HETNA. Así el taller ve, dentro de su app, que
// el Cotizador le trae trabajo.
//
// A quién (la cercanía manda): primero TODOS los del estado del cliente; si no
// llegan a META, los de estados vecinos (VECINOS_MX); y si aún faltan y el
// cliente acepta envío, los del resto del país. Antes sólo se avisaba al mismo
// estado: con tan pocos talleres casi nunca había uno y el aviso no le llegaba
// a nadie (23 dic 2026: 0 avisos en 30 días).
//
// El aviso va por los caminos de siempre (lib/avisos-taller.ts): alerta en la
// pestaña Alertas de la app, notificación al celular y correo con la liga a la
// página pública del trabajo (sin datos del cliente), donde puede cotizar.
//
// Cuidados:
//   - Sólo solicitudes abiertas, nunca privadas ni de fuera de México,
//     salvo Estados Unidos si el cliente no rechazó el envío (26 dic 2026):
//     primero los estados de la frontera y luego el resto, por plan.
//   - El estado del cliente sale de lo que escribió, su C.P. o su ciudad; el del
//     taller, de su C.P. fiscal, su domicilio o su lada (lib/estado-mx.ts). Al
//     taller sin estado conocido sólo se le avisa como "resto del país".
//   - Si el cliente marcó su ubicación como confidencial, el aviso no la dice.
//   - Nadie recibe dos veces la misma solicitud, ni más de 3 avisos al día.
//   - Quien ya recibió el aviso como taller de la red (mismo correo) no se repite.
//   - Nunca detiene la difusión: cualquier error se registra y se sigue.
//   - Se apaga con TRAEMOS_CLIENTES=off en el .env de packages/api.
//   - Siempre queda en el log a cuántos se avisó y, si fue a nadie, por qué.
//
// Si nadie cotiza (rondas 2 y 3 de lib/licitacion-ampliar.ts) se avisa a más
// talleres de la app y, una sola vez, se les recuerda a los de su estado.
import { avisarTaller } from "./avisos-taller"
import { supa, supabaseListo } from "./cotizador-suscripciones"
import { FRONTERA_EUA, VECINOS_MX, esDeEua, estadoDeTaller, estadoEnTexto, estadoPorCp, normalizarEstado } from "./estado-mx"
import { type Trabajo, folioTexto, ligaTrabajo } from "./licitacion"

export const T_AVISO_APP = "hetna_aviso_app"
export const MAX_POR_SOLICITUD = 40
export const MAX_POR_DIA = 3
/** A cuántos talleres se busca llegar en cada ronda antes de dejar de alejarse. */
export const META = { 1: 15, 2: 15, 3: 40 } as Record<number, number>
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

/** Dónde está el cliente. `estado` puede ser «Texas, EE. UU.» (esDeEua).
 *  `fuera`: escribió un estado que no es de México ni de Estados Unidos. */
export function lugarDelCliente(t: Partial<Trabajo> | null | undefined): { estado: string | null; fuera: boolean } {
  const escrito = String(t?.estado_mx || "").trim()
  // Antes que el C.P.: el 78040 de Laredo, Texas, es también de San Luis Potosí
  if (esDeEua(escrito)) return { estado: escrito, fuera: false }
  const estado = normalizarEstado(escrito) || estadoPorCp(t?.cp) || estadoEnTexto(escrito)
  if (estado) return { estado, fuera: false }
  if (escrito) return { estado: null, fuera: true }
  return { estado: estadoEnTexto(t?.ciudad), fuera: false }
}

/** 0 = del estado del cliente, 1 = de un estado vecino, 2 = del resto del país (o no se sabe). */
export type Nivel = 0 | 1 | 2
export type Candidato = TallerApp & { nivel: Nivel }

/** Todos los que podrían recibirla, del más cercano al más lejano; a igual cercanía, primero quien paga. */
export function ordenarTalleres(talleres: TallerApp[], estado: string | null, yaAvisados: Set<string>, aceptaEnvio = true): Candidato[] {
  const vecinos = new Set(estado ? VECINOS_MX[estado] || FRONTERA_EUA[estado] || [] : [])
  const nivel = (t: TallerApp): Nivel => (estado && t.estado === estado ? 0 : t.estado && vecinos.has(t.estado) ? 1 : 2)
  return talleres
    .filter((t) => !(t.correo && yaAvisados.has(t.correo)))
    .map((t) => ({ ...t, nivel: nivel(t) }))
    .filter((t) => t.nivel < 2 || aceptaEnvio)
    .sort((a, b) => a.nivel - b.nivel || ordenPlan(a.plan) - ordenPlan(b.plan))
}

/** Todos los del estado (hasta el tope) y, sólo si no llegan a `meta`, los siguientes en cercanía. */
export function elegirTalleres(candidatos: Candidato[], meta: number, tope = MAX_POR_SOLICITUD): Candidato[] {
  const suyos = candidatos.filter((t) => t.nivel === 0).length
  return candidatos.slice(0, Math.min(tope, Math.max(suyos, meta)))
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

/** De esos talleres: quién ya recibió esta solicitud, a quién ya se le recordó y cuántos avisos llevan hoy. */
async function leerRegistro(knex: any, solicitudId: string, ids: string[]) {
  const desde = new Date(Date.now() - 24 * HORA)
  const filas = (await knex(T_AVISO_APP)
    .whereIn("negocio_id", ids)
    .where((q: any) => q.where("created_at", ">=", desde).orWhereIn("solicitud_id", [solicitudId, claveRecordatorio(solicitudId)]))
    .select("solicitud_id", "negocio_id", "created_at")) as any[]
  const recibio = new Set<string>()
  const recordado = new Set<string>()
  const hoy = new Map<string, number>()
  for (const f of filas) {
    if (f.solicitud_id === solicitudId) recibio.add(f.negocio_id)
    if (f.solicitud_id === claveRecordatorio(solicitudId)) recordado.add(f.negocio_id)
    if (new Date(f.created_at) >= desde) hoy.set(f.negocio_id, (hoy.get(f.negocio_id) || 0) + 1)
  }
  return { recibio, recordado, hoy }
}

/** El aviso, según la cercanía y la ronda. `estado` null: no se sabe o el cliente no quiso decirlo. */
export function textoAviso(folio: string, estado: string | null, t: Partial<Trabajo>, nivel: Nivel = 0, sinPropuestas = false) {
  const detalle = [t.servicio, t.material, t.ciudad].filter(Boolean).join(" · ")
  const cliente = estado ? `Un cliente de ${estado}` : "Un cliente"
  const enviar = esDeEua(estado) ? "enviar a Estados Unidos" : "enviar"
  const con = (titulo: string, cuerpo: string) => ({ titulo: `${titulo}: ${folio}`, cuerpo: `${detalle ? `${detalle}. ` : ""}${cuerpo}` })
  if (sinPropuestas) {
    if (nivel === 0) return con("Nadie ha cotizado", "Este cliente sigue sin ninguna propuesta. Si cotizas ahora, la tuya es la primera que ve.")
    return con(
      nivel === 1 && estado ? `Cliente cerca de ti, en ${estado}` : estado ? `Cliente en ${estado} sin propuestas` : "Cliente sin propuestas",
      `${cliente} no ha recibido ninguna propuesta. Si lo puedes hacer y ${enviar}, la tuya sería la primera.`
    )
  }
  if (nivel === 0 && estado) return con(`Cliente nuevo en ${estado}`, "Un cliente de tu estado busca taller en HETNA. Ve el trabajo y manda tu precio: cotizar es gratis.")
  return con(
    nivel === 1 && estado ? `Cliente cerca de ti, en ${estado}` : estado ? `Cliente nuevo en ${estado}` : "Cliente nuevo",
    `${cliente} busca taller en HETNA. Si lo puedes hacer y ${enviar}, manda tu precio: cotizar es gratis.`
  )
}

/**
 * Avisa a los talleres de la app, del más cercano al más lejano. Devuelve a cuántos.
 * `yaAvisados`: correos que ya recibieron el aviso como talleres de la red.
 * `ronda` 2 y 3: nadie ha cotizado (lib/licitacion-ampliar.ts).
 */
export async function avisarTalleresApp(
  knex: any,
  logger: { info: (m: string) => void; warn: (m: string) => void },
  s: { id: string; folio: number | string; trabajo?: Trabajo | null },
  trabajoTaller: Partial<Trabajo>,
  yaAvisados: string[] = [],
  opc: { ronda?: number; pausaMs?: number } = {}
): Promise<number> {
  const folio = folioTexto(s.folio)
  const nadie = (motivo: string) => {
    logger.info(`[traemos-clientes] ${folio}: aviso a 0 talleres de la app (${motivo})`)
    return 0
  }
  try {
    if (traemosClientesApagado()) return nadie("TRAEMOS_CLIENTES=off")
    if (!supabaseListo()) return nadie("falta COTIZADOR_SUPABASE_SERVICE_KEY")
    const ronda = opc.ronda || 1
    const { estado, fuera } = lugarDelCliente(s.trabajo || trabajoTaller)
    if (fuera) return nadie("el cliente está fuera de México y Estados Unidos")
    const todos = await talleresApp()
    if (!todos.length) return nadie("no hay talleres en la app")
    const correos = new Set(yaAvisados.map((c) => String(c || "").trim().toLowerCase()).filter(Boolean))
    const aceptaEnvio = String(s.trabajo?.acepta_envio || trabajoTaller.acepta_envio || "").trim().toLowerCase() !== "no"
    if (!aceptaEnvio && esDeEua(estado)) return nadie("cliente de Estados Unidos que no acepta envío")
    const candidatos = ordenarTalleres(todos, estado, correos, aceptaEnvio)
    if (!candidatos.length) return nadie(aceptaEnvio ? "todos lo recibieron como talleres de la red" : `no acepta envío y no hay talleres en ${estado || "su estado"} ni cerca`)

    await asegurarTabla(knex)
    const { recibio, recordado, hoy } = await leerRegistro(knex, s.id, candidatos.map((c) => c.id))
    // Se descartan antes de elegir: si no, los que ya no pueden recibirla ocuparían el lugar de otros
    const posibles = candidatos.filter(
      (t) => (hoy.get(t.id) || 0) < MAX_POR_DIA && (!recibio.has(t.id) || (ronda > 1 && t.nivel === 0 && !recordado.has(t.id)))
    )
    if (!posibles.length) return nadie("ya la recibieron o llegaron a su tope de avisos del día")
    const elegidos = elegirTalleres(posibles, META[ronda] || META[3])

    // El aviso sólo dice el estado si el cliente deja ver su ubicación
    const visible = trabajoTaller.estado_mx || trabajoTaller.ciudad || trabajoTaller.cp ? estado : null
    const liga = `${ligaTrabajo(s.folio)}?utm_source=cotizador&utm_medium=aviso&utm_campaign=${ronda > 1 ? "sin_propuestas" : "te_traemos_clientes"}`
    const n = [0, 0, 0]
    for (const t of elegidos) {
      // Se registra antes de mandar: si se cae a la mitad, no se repite
      const nuevo = await knex(T_AVISO_APP)
        .insert({ solicitud_id: recibio.has(t.id) ? claveRecordatorio(s.id) : s.id, negocio_id: t.id })
        .onConflict(["solicitud_id", "negocio_id"])
        .ignore()
        .returning("negocio_id")
        .catch(() => [])
      if (!nuevo?.length) continue
      const { titulo, cuerpo } = textoAviso(folio, visible, trabajoTaller, t.nivel, ronda > 1)
      await avisarTaller({ negocioId: t.id, tipo: "solicitud_en_linea", titulo, cuerpo, liga, boton: "Ver el trabajo y cotizar" }, logger)
      n[t.nivel]++
      await pausa(opc.pausaMs ?? 400)
    }
    const total = n[0] + n[1] + n[2]
    logger.info(`[traemos-clientes] ${folio} (ronda ${ronda}): aviso a ${total} talleres de la app (${n[0]} en ${estado || "su estado"}, ${n[1]} vecinos, ${n[2]} del resto del país)`)
    return total
  } catch (e) {
    logger.warn(`[traemos-clientes] ${folio}: no se pudo avisar: ${(e as Error).message}`)
    return 0
  }
}

/** Para "Resultados": a cuántos talleres de la app se les puede avisar, y si algo lo impide. Sólo conteos. */
export async function alcanceApp(): Promise<{ talleres: number; con_estado: number; problema: string | null }> {
  const nada = (problema: string) => ({ talleres: 0, con_estado: 0, problema })
  if (traemosClientesApagado()) return nada("Los avisos están apagados (TRAEMOS_CLIENTES=off).")
  if (!supabaseListo()) return nada("Falta COTIZADOR_SUPABASE_SERVICE_KEY en el servidor.")
  try {
    const t = await talleresApp()
    return { talleres: t.length, con_estado: t.filter((x) => x.estado).length, problema: t.length ? null : "No hay talleres en la app." }
  } catch {
    return nada("No se pudo leer la lista de talleres de la app.")
  }
}
