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
// Fuente: ComprasMX (la plataforma federal que reemplazó a CompraNet),
// pestaña "Anuncios vigentes" del sitio público:
//   https://comprasmx.buengobierno.gob.mx/sitiopublico/
// La fuente anterior (api.datos.gob.mx, contrataciones abiertas) dejó de
// responder en dic 2026 y además sólo traía contratos ya adjudicados.
import { NOMBRE_PLAN, type PlanCam } from "./cam-cupo"

export const T_LICITACION_GOB = "hetna_gobierno_licitacion"
export const T_INTERES_GOB = "hetna_gobierno_interes"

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
    t.text("id").primary() // "comprasmx:<número de procedimiento>"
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
// Sincronización con ComprasMX (job diario, jobs/licitaciones-gobierno-sync.ts)
// ---------------------------------------------------------------------
// Por qué un navegador y no un fetch: ComprasMX (antes CompraNet) no publica
// una API abierta para las licitaciones vigentes. Su sitio público firma cada
// consulta desde el propio navegador. No imitamos esa firma: abrimos la página
// pública como cualquier visitante (una vez al día), pulsamos "Buscar" y leemos
// la lista que la misma página recibe. Así respetamos su protección y sólo
// vemos lo que cualquiera ve en pantalla.
//
// El navegador (Chromium de playwright-core) lo instala scripts/desplegar.sh.
// Si falta, la sincronización sólo avisa en el log y el sitio sigue normal.

type Logger = { info: (s: string) => void; warn: (s: string) => void; error: (s: string) => void }

const COMPRASMX_SITIO = process.env.COMPRASMX_URL || "https://comprasmx.buengobierno.gob.mx/sitiopublico/#/"
const COMPRASMX_ORIGEN = "https://comprasmx.buengobierno.gob.mx"
const ENDPOINT_LISTA = "/whitney/sitiopublico/expedientes"
const MAX_PAGINAS = Number(process.env.COMPRASMX_MAX_PAGINAS || 60)
const TIEMPO_MAX_MS = 8 * 60_000

type RegistroComprasMx = {
  numero_procedimiento?: string
  uuid_procedimiento?: string
  nombre_procedimiento?: string
  siglas?: string
  unidad_compradora?: string
  estatus_alterno?: string
  tipo_procedimiento?: string
  fecha_apertura?: string
  fecha_aclaraciones?: string
  fecha_publicacion?: string
  monto?: number | string | null
  entidad_federativa_contratacion?: string
  [k: string]: unknown
}

/** Fechas de ComprasMX: "20/12/2026 10:00" o ISO. Se toman en hora de CDMX. */
export function fechaComprasMx(v: unknown): Date | null {
  const s = String(v ?? "").trim()
  if (!s) return null
  const m = s.match(/^(\d{2})\/(\d{2})\/(\d{4})(?:\s+(\d{1,2}):(\d{2})(?::(\d{2}))?)?/)
  if (m) {
    const [, d, mes, a, h = "00", mi = "00", se = "00"] = m
    const iso = `${a}-${mes}-${d}T${h.padStart(2, "0")}:${mi}:${se}-06:00`
    const f = new Date(iso)
    return Number.isNaN(f.getTime()) ? null : f
  }
  const f = new Date(/[zZ]|[+-]\d{2}:?\d{2}$/.test(s) ? s : `${s}-06:00`)
  return Number.isNaN(f.getTime()) ? null : f
}

function montoComprasMx(v: unknown): number | null {
  if (v === null || v === undefined || v === "") return null
  const n = typeof v === "number" ? v : Number(String(v).replace(/[^0-9.]/g, ""))
  return Number.isFinite(n) && n > 0 ? n : null
}

/** Lee las filas de "Anuncios vigentes" abriendo el sitio público en un navegador sin ventana. */
async function leerComprasMx(logger: Logger): Promise<RegistroComprasMx[]> {
  let chromium: any
  // scripts/desplegar.sh deja el navegador en /opt/ms-playwright
  if (!process.env.PLAYWRIGHT_BROWSERS_PATH) process.env.PLAYWRIGHT_BROWSERS_PATH = "/opt/ms-playwright"
  try {
    // import dinámico: si el paquete no está instalado, no tumba el servidor
    chromium = (await import("playwright-core")).chromium
  } catch {
    throw new Error("falta playwright-core en el servidor (se instala con scripts/desplegar.sh)")
  }
  const inicio = Date.now()
  const navegador = await chromium.launch({ headless: true, args: ["--no-sandbox", "--disable-dev-shm-usage"] })
  const filas = new Map<string, RegistroComprasMx>()
  try {
    const pagina = await navegador.newPage({ locale: "es-MX", timezoneId: "America/Mexico_City" })
    const esLista = (r: any) => String(r.url()).includes(ENDPOINT_LISTA)
    const guardar = async (resp: any) => {
      const cuerpo = JSON.parse(await resp.text()) as { success?: boolean; data?: { registros?: RegistroComprasMx[] }[]; error?: string }
      if (cuerpo.success === false) throw new Error(`ComprasMX respondió error: ${cuerpo.error || "sin detalle"}`)
      const regs = cuerpo.data?.[0]?.registros || []
      for (const r of regs) if (r.numero_procedimiento) filas.set(String(r.numero_procedimiento), r)
      return regs.length
    }

    await pagina.goto(COMPRASMX_SITIO, { waitUntil: "domcontentloaded", timeout: 60_000 })
    const buscar = pagina.locator('button:has-text("Buscar")').first()
    await buscar.waitFor({ state: "visible", timeout: 60_000 })
    await pagina.waitForTimeout(5_000) // que la página termine de arrancar

    const primera = pagina.waitForResponse(esLista, { timeout: 90_000 })
    await buscar.click({ timeout: 15_000 })
    let enPagina = await guardar(await primera)
    let paginas = 1
    while (enPagina > 0 && paginas < MAX_PAGINAS && Date.now() - inicio < TIEMPO_MAX_MS) {
      const siguiente = pagina.locator("button.p-paginator-next").first()
      const deshabilitado = await siguiente
        .evaluate((el: any) => el.disabled || el.classList.contains("p-disabled"))
        .catch(() => true)
      if (deshabilitado) break
      const resp = pagina.waitForResponse(esLista, { timeout: 60_000 }).catch(() => null)
      await siguiente.click({ timeout: 15_000 }).catch(() => siguiente.evaluate((el: any) => el.click()))
      const r = await resp
      if (!r) break
      enPagina = await guardar(r)
      paginas++
      await pagina.waitForTimeout(800) // sin prisa: es el sitio del gobierno
    }
    logger.info(`[licitaciones-gobierno] ComprasMX: ${paginas} páginas leídas, ${filas.size} procedimientos`)
  } finally {
    await navegador.close().catch(() => undefined)
  }
  return [...filas.values()]
}

export async function sincronizarLicitacionesGobierno(knex: any, logger: Logger) {
  await asegurarGobierno(knex)
  let vistas = 0
  let guardadas = 0
  let yaCerradas = 0
  const estatusVistos = new Map<string, number>()
  try {
    const registros = await leerComprasMx(logger)
    const ahora = Date.now()
    for (const reg of registros) {
      vistas++
      const numero = String(reg.numero_procedimiento || "").trim()
      const titulo = String(reg.nombre_procedimiento || "").trim()
      if (!numero || !titulo) continue
      const estatus = String(reg.estatus_alterno || "").trim()
      estatusVistos.set(estatus || "(vacío)", (estatusVistos.get(estatus || "(vacío)") || 0) + 1)
      const palabras = coincideGiro(titulo, "")
      if (!palabras.length) continue // sólo lo que le sirve a un taller CNC
      // Fecha límite = apertura de proposiciones (después ya no se recibe nada)
      const limite = fechaComprasMx(reg.fecha_apertura)
      const abierta = limite ? limite.getTime() > ahora : !/cancel|desiert|adjudic|conclu|fallo/i.test(estatus)
      if (!abierta) yaCerradas++
      const unidad = String(reg.unidad_compradora || "").trim()
      const dependencia = [reg.siglas, unidad].filter(Boolean).join(" · ")
      const detalle = [
        reg.tipo_procedimiento ? `Tipo: ${reg.tipo_procedimiento}` : "",
        estatus ? `Estatus en ComprasMX: ${estatus}` : "",
        reg.entidad_federativa_contratacion ? `Entidad: ${reg.entidad_federativa_contratacion}` : "",
        reg.fecha_aclaraciones ? `Junta de aclaraciones: ${reg.fecha_aclaraciones}` : "",
        reg.fecha_apertura ? `Apertura de proposiciones: ${reg.fecha_apertura}` : "",
        `Número de procedimiento: ${numero}`,
      ].filter(Boolean).join("\n")
      await knex(T_LICITACION_GOB)
        .insert({
          id: `comprasmx:${numero}`,
          fuente: "comprasmx",
          titulo: titulo.slice(0, 300),
          descripcion: detalle.slice(0, 4000),
          dependencia: dependencia.slice(0, 200) || null,
          monto: montoComprasMx(reg.monto),
          moneda: null, // el listado no dice la moneda; no la inventamos
          fecha_publicacion: fechaComprasMx(reg.fecha_publicacion),
          fecha_limite: limite,
          estado: abierta ? "abierta" : "cerrada",
          url_fuente: reg.uuid_procedimiento
            ? `${COMPRASMX_ORIGEN}/sitiopublico/#/sitiopublico/detalle/${encodeURIComponent(String(reg.uuid_procedimiento))}/procedimiento`
            : COMPRASMX_SITIO,
          palabras_giro: JSON.stringify(palabras),
          updated_at: knex.fn.now(),
        })
        .onConflict("id")
        .merge(["titulo", "descripcion", "dependencia", "monto", "fecha_publicacion", "fecha_limite", "estado", "url_fuente", "palabras_giro", "updated_at"])
      guardadas++
    }
    // La que ya venció y seguía "abierta" se cierra sola
    await knex(T_LICITACION_GOB).where({ estado: "abierta" }).where("fecha_limite", "<", knex.fn.now()).update({ estado: "cerrada" })
    const resumenEstatus = [...estatusVistos.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([e, n]) => `${e}: ${n}`).join(", ")
    logger.info(`[licitaciones-gobierno] ${vistas} revisadas, ${guardadas} del giro CNC guardadas (${guardadas - yaCerradas} abiertas). Estatus vistos → ${resumenEstatus || "ninguno"}`)
    return { ok: true as const, revisadas: vistas, guardadas, abiertas: guardadas - yaCerradas }
  } catch (e) {
    logger.error(`[licitaciones-gobierno] no se pudo sincronizar: ${(e as Error).message}`)
    return { ok: false as const, error: (e as Error).message, revisadas: vistas, guardadas }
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
