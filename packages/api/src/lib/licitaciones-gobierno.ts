// Licitaciones de GOBIERNO (distinto del módulo de Licitaciones de clientes
// que ya existe en lib/licitacion.ts): aquí se trata de contratos que publica
// el gobierno de México y que le sirven a un taller CNC/metal-mecánica.
//
// Regla de negocio (decisión del dueño, 5 dic 2026):
//   - Se muestran GRATIS a cualquiera, con o sin sesión.
//   - Para "participar" (pedir ayuda de HETNA para armar la propuesta) el
//     taller necesita el plan Taller o uno superior (mismo concepto que
//     lib/cam-cupo.ts: el plan Gratis sólo mira, no usa el beneficio).
//
// Fuente: API oficial de Datos Abiertos del gobierno de México, Estándar de
// Datos para las Contrataciones Abiertas (EDCA, la versión mexicana de OCDS):
//   https://api.datos.gob.mx/v1/contratacionesabiertas
// Es gratis, pública y no pide llave. El formato es un "record package" OCDS:
//   { records: [ { ocid, compiledRelease: { tender, buyer, parties, date } } ] }
//
// Nota para producción: la paginación exacta de este endpoint (parámetros
// page/pageSize, límites por llamada) no se pudo probar desde este entorno
// porque el sandbox de desarrollo no tiene salida a internet abierta; el
// servidor real sí la tiene. La primera corrida en producción hay que
// revisarla en los logs ("[licitaciones-gobierno] ..."): si regresa 0
// resultados o un error, es cuestión de ajustar la URL/parámetros aquí abajo
// — el resto (tabla, clasificación por giro, plan mínimo) ya funciona igual.
import { NOMBRE_PLAN, type PlanCam } from "./cam-cupo"

export const T_LICITACION_GOB = "hetna_gobierno_licitacion"
export const T_INTERES_GOB = "hetna_gobierno_interes"

const API_BASE = process.env.CONTRATACIONES_ABIERTAS_API_URL || "https://api.datos.gob.mx/v1/contratacionesabiertas"

// Palabras que identifican una licitación del giro de HETNA. Se comparan sin
// acentos y en minúsculas contra el título y la descripción de la licitación.
// Se puede ampliar esta lista según lo que se vea llegar (no requiere migrar
// nada: es sólo una constante).
export const PALABRAS_GIRO = [
  "cnc",
  "router cnc",
  "corte laser",
  "corte por laser",
  "corte plasma",
  "corte por plasma",
  "maquinado",
  "torno",
  "fresado",
  "fresadora",
  "metal mecanica",
  "metalmecanica",
  "fabricacion de piezas",
  "fabricacion metalica",
  "lamina",
  "acero",
  "aluminio",
  "soldadura",
  "troquelado",
  "doblado de lamina",
  "senaletica",
  "letreros",
  "manufactura de piezas",
  "maquinaria industrial",
  "mantenimiento industrial",
  "prototipos",
  "grabado laser",
  "estructuras metalicas",
] as const

const sinAcentos = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "")
const normalizar = (s: string) => sinAcentos(String(s || "").toLowerCase())

/** Palabras del giro CNC que aparecen en el título o la descripción (vacío = no es del giro). */
export function coincideGiro(titulo: string, descripcion: string): string[] {
  const texto = normalizar(`${titulo} ${descripcion}`)
  return PALABRAS_GIRO.filter((p) => texto.includes(normalizar(p)))
}

let listo = false
export async function asegurarGobierno(knex: any) {
  if (listo) return
  const crear = async (t: string, fn: (tb: any) => void) => {
    if (!(await knex.schema.hasTable(t))) await knex.schema.createTable(t, fn)
  }
  await crear(T_LICITACION_GOB, (t: any) => {
    t.text("id").primary() // ocid de la fuente oficial
    t.text("fuente").notNullable().defaultTo("datos_gob_mx")
    t.text("titulo").notNullable()
    t.text("descripcion")
    t.text("dependencia")
    t.decimal("monto", 18, 2)
    t.text("moneda")
    t.timestamp("fecha_publicacion", { useTz: true })
    t.timestamp("fecha_limite", { useTz: true })
    t.text("estado").notNullable().defaultTo("abierta") // abierta | cerrada
    t.text("url_fuente")
    t.jsonb("palabras_giro") // qué palabras hicieron match (para revisar la clasificación)
    t.timestamps(true, true)
    t.index(["estado", "fecha_limite"])
  })
  await crear(T_INTERES_GOB, (t: any) => {
    t.bigIncrements("id").primary()
    t.text("licitacion_id").notNullable().references("id").inTable(T_LICITACION_GOB).onDelete("CASCADE")
    t.text("seller_id").notNullable()
    t.text("mensaje")
    t.timestamp("created_at", { useTz: true }).notNullable().defaultTo(knex.fn.now())
    t.unique(["licitacion_id", "seller_id"])
  })
  listo = true
}

// ---------------------------------------------------------------------
// Sincronización con la fuente oficial (job diario, lib/jobs/licitaciones-gobierno-sync.ts)
// ---------------------------------------------------------------------
type ParteOCDS = { name?: string; roles?: string[] }
type ReleaseOCDS = {
  ocid?: string
  tender?: {
    title?: string
    description?: string
    value?: { amount?: number; currency?: string }
    tenderPeriod?: { startDate?: string; endDate?: string }
    status?: string
  }
  buyer?: { name?: string }
  parties?: ParteOCDS[]
  date?: string
}

function compradorDe(r: ReleaseOCDS): string {
  if (r.buyer?.name) return r.buyer.name
  const p = (r.parties || []).find((x) => (x.roles || []).includes("buyer") || (x.roles || []).includes("procuringEntity"))
  return p?.name || ""
}

type Logger = { info: (s: string) => void; warn: (s: string) => void; error: (s: string) => void }

export async function sincronizarLicitacionesGobierno(knex: any, logger: Logger) {
  await asegurarGobierno(knex)
  let vistas = 0
  let guardadas = 0
  try {
    const url = `${API_BASE}?pageSize=200`
    const r = await fetch(url, { signal: AbortSignal.timeout(30_000) })
    if (!r.ok) throw new Error(`API de contrataciones abiertas respondió ${r.status}`)
    const cuerpo = (await r.json()) as { records?: { ocid?: string; compiledRelease?: ReleaseOCDS }[] }
    const registros = cuerpo.records || []
    for (const reg of registros) {
      vistas++
      const rel = reg.compiledRelease || {}
      const ocid = reg.ocid || rel.ocid
      const titulo = rel.tender?.title || ""
      if (!ocid || !titulo) continue
      const descripcion = rel.tender?.description || ""
      const palabras = coincideGiro(titulo, descripcion)
      if (!palabras.length) continue // sólo se guarda lo que le sirve a un taller CNC
      await knex(T_LICITACION_GOB)
        .insert({
          id: String(ocid),
          fuente: "datos_gob_mx",
          titulo: titulo.slice(0, 300),
          descripcion: descripcion.slice(0, 4000),
          dependencia: compradorDe(rel).slice(0, 200) || null,
          monto: rel.tender?.value?.amount ?? null,
          moneda: rel.tender?.value?.currency || null,
          fecha_publicacion: rel.date ? new Date(rel.date) : null,
          fecha_limite: rel.tender?.tenderPeriod?.endDate ? new Date(rel.tender.tenderPeriod.endDate) : null,
          estado: rel.tender?.status === "complete" || rel.tender?.status === "cancelled" ? "cerrada" : "abierta",
          url_fuente: `https://www.gob.mx/contratacionesabiertas/ficha#!/ejecucion/${encodeURIComponent(String(ocid))}`,
          palabras_giro: JSON.stringify(palabras),
          updated_at: knex.fn.now(),
        })
        .onConflict("id")
        .merge(["titulo", "descripcion", "dependencia", "monto", "moneda", "fecha_publicacion", "fecha_limite", "estado", "palabras_giro", "updated_at"])
      guardadas++
    }
    // Cierra sola la que ya venció y seguía "abierta" (por si la fuente no la marcó a tiempo)
    await knex(T_LICITACION_GOB).where({ estado: "abierta" }).where("fecha_limite", "<", knex.fn.now()).update({ estado: "cerrada" })
    logger.info(`[licitaciones-gobierno] ${vistas} revisadas, ${guardadas} del giro CNC guardadas/actualizadas`)
  } catch (e) {
    logger.error(`[licitaciones-gobierno] no se pudo sincronizar: ${(e as Error).message}`)
  }
}

// ---------------------------------------------------------------------
// Lectura (pública, gratis — GET /store/hetna-gobierno)
// ---------------------------------------------------------------------
export async function listarLicitacionesGobierno(knex: any, o: { q?: string; estado?: string; limit?: number } = {}) {
  await asegurarGobierno(knex)
  const limit = Math.min(Math.max(o.limit || 50, 1), 200)
  const q = knex(T_LICITACION_GOB).orderBy("fecha_limite", "asc").limit(limit)
  if (o.estado && o.estado !== "todas") q.where({ estado: o.estado })
  else if (!o.estado) q.where({ estado: "abierta" }) // por omisión, lo que sigue abierto
  if (o.q?.trim()) {
    const like = `%${o.q.trim()}%`
    q.where((x: any) => x.whereILike("titulo", like).orWhereILike("descripcion", like).orWhereILike("dependencia", like))
  }
  return q
}

export async function licitacionGobierno(knex: any, id: string) {
  await asegurarGobierno(knex)
  return knex(T_LICITACION_GOB).where({ id }).first()
}

/** ids de licitaciones en las que este taller ya avisó su interés. */
export async function misInteresesGobierno(knex: any, sellerId: string): Promise<Set<string>> {
  await asegurarGobierno(knex)
  const filas = await knex(T_INTERES_GOB).where({ seller_id: sellerId }).select("licitacion_id")
  return new Set(filas.map((f: { licitacion_id: string }) => f.licitacion_id))
}

/** Para el panel de HETNA: quién ya avisó que le interesa cuál licitación. */
export async function interesesDeGobierno(knex: any) {
  await asegurarGobierno(knex)
  return knex(T_INTERES_GOB)
    .join(T_LICITACION_GOB, `${T_LICITACION_GOB}.id`, `${T_INTERES_GOB}.licitacion_id`)
    .leftJoin("seller", "seller.id", `${T_INTERES_GOB}.seller_id`)
    .orderBy(`${T_INTERES_GOB}.created_at`, "desc")
    .select(
      `${T_INTERES_GOB}.id as id`,
      `${T_INTERES_GOB}.mensaje as mensaje`,
      `${T_INTERES_GOB}.created_at as created_at`,
      `${T_LICITACION_GOB}.id as licitacion_id`,
      `${T_LICITACION_GOB}.titulo as licitacion_titulo`,
      "seller.name as taller_nombre",
      "seller.email as taller_correo"
    )
}

// ---------------------------------------------------------------------
// "Participar": requiere plan Taller o superior
// ---------------------------------------------------------------------
export class ErrorPlanGobierno extends Error {
  plan_necesario: PlanCam
  constructor(mensaje: string, planNecesario: PlanCam = "taller") {
    super(mensaje)
    this.plan_necesario = planNecesario
  }
}

export function esPlanPago(metadata: unknown): boolean {
  const m = (typeof metadata === "string" ? JSON.parse(metadata || "{}") : metadata) as Record<string, unknown> | null
  const plan = String((m as any)?.plan || "").toLowerCase()
  const vence = (m as any)?.plan_vence ? Date.parse(String((m as any).plan_vence)) : NaN
  if (!Number.isNaN(vence) && vence < Date.now()) return false
  return plan === "taller" || plan === "pro" || plan === "industrial"
}

export async function registrarInteresGobierno(knex: any, o: { licitacionId: string; sellerId: string; sellerMetadata: unknown; mensaje?: string }) {
  await asegurarGobierno(knex)
  if (!esPlanPago(o.sellerMetadata)) {
    throw new ErrorPlanGobierno(`Para participar en licitaciones de gobierno necesitas el plan ${NOMBRE_PLAN.taller} o superior. El plan Gratis sólo puede verlas.`, "taller")
  }
  const lic = await licitacionGobierno(knex, o.licitacionId)
  if (!lic) throw new Error("No encontramos esa licitación.")
  if (lic.estado !== "abierta") throw new Error("Esta licitación ya no está abierta.")
  await knex(T_INTERES_GOB)
    .insert({ licitacion_id: o.licitacionId, seller_id: o.sellerId, mensaje: (o.mensaje || "").slice(0, 600) || null })
    .onConflict(["licitacion_id", "seller_id"])
    .merge(["mensaje"])
  return { ok: true as const }
}
