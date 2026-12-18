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

// Categorías del giro de HETNA (decisión del dueño, 13 dic 2026: "amplía la
// lista lo más que podamos"). Cada licitación cae en la primera categoría
// que coincida; con eso se le pone su ícono y su color en la página.
// Las palabras se comparan sin acentos, en minúsculas y como palabra entera
// (con plural opcional): "torno" NO coincide con "entorno".
// Ampliar o quitar palabras no requiere migrar nada: son constantes.
export type CategoriaGob = { clave: string; nombre: string; icono: string; palabras: string[] }

export const CATEGORIAS_GOB: CategoriaGob[] = [
  {
    clave: "corte",
    nombre: "Corte CNC, láser y plasma",
    icono: "⚡",
    palabras: [
      "cnc", "router cnc", "fresadora cnc", "corte laser", "corte por laser", "corte con laser", "maquina laser",
      "corte plasma", "corte por plasma", "corte con plasma", "plasma cnc", "oxicorte", "corte con agua",
      "waterjet", "pantografo", "grabado laser", "grabado en placas", "grabado en metal", "corte de lamina", "corte de placa", "corte y doblez",
    ],
  },
  {
    clave: "maquinado",
    nombre: "Maquinado y piezas",
    icono: "⚙️",
    palabras: [
      "maquinado", "maquinados", "maquinado de piezas", "mecanizado", "torno", "torneado", "fresado", "fresadora",
      "rectificado", "piezas maquinadas", "fabricacion de piezas", "manufactura de piezas", "piezas especiales",
      "piezas metalicas", "refacciones industriales", "refacciones de maquinaria", "refacciones maquinadas",
      "moldes", "troquel", "troqueles", "troquelado", "engrane", "engranes", "bujes", "flechas de transmision",
      "prototipos", "prototipo", "maquinas herramienta", "maquina herramienta",
    ],
  },
  {
    clave: "metal",
    nombre: "Herrería y estructuras metálicas",
    icono: "🔩",
    palabras: [
      "metal mecanica", "metalmecanica", "metal-mecanica", "fabricacion metalica", "fabricaciones metalicas",
      "estructura metalica", "estructuras metalicas", "herreria", "soldadura", "paileria", "pailería",
      "lamina", "lamina galvanizada", "lamina de acero", "placa de acero", "acero inoxidable", "acero al carbon",
      "perfiles de acero", "aluminio", "canceleria", "cancel", "puertas metalicas", "puerta metalica", "porton metalico",
      "portones metalicos", "porton de herreria", "rejas", "reja", "barandal", "barandales", "pasamanos", "protecciones metalicas", "protecciones",
      "escalera metalica", "escaleras metalicas", "techumbre", "techumbres", "cubierta metalica", "malla ciclonica",
      "doblado de lamina", "dobladora", "plegado", "rolado", "estructura de acero", "tanques metalicos", "contenedores metalicos",
    ],
  },
  {
    clave: "senaletica",
    nombre: "Señalética, letreros y exhibición",
    icono: "🪧",
    palabras: [
      "senaletica", "senalizacion", "senalamientos", "senales", "letreros", "letrero", "rotulos", "rotulo",
      "rotulacion", "anuncio luminoso", "anuncios luminosos", "placas conmemorativas", "placa conmemorativa",
      "placas de identificacion", "placas de inauguracion", "nomenclatura", "totem", "totems", "displays", "display",
      "exhibidores", "exhibidor", "stands", "stand", "modulos de exhibicion", "mamparas", "reconocimientos",
      "trofeos", "preseas", "medallas", "galardones", "letras corporeas", "letras 3d",
    ],
  },
  {
    clave: "mobiliario",
    nombre: "Mobiliario y carpintería",
    icono: "🪑",
    palabras: [
      "mobiliario", "muebles", "mueble", "carpinteria", "de madera", "en madera", "mdf", "triplay", "aglomerado", "melamina",
      "anaqueles", "anaquel", "estanteria", "estantes", "gabinetes", "gabinete metalico", "lockers", "casilleros",
      "escritorios", "mesas de trabajo", "mesas", "bancas", "pupitres", "mesabancos", "archiveros",
      "libreros", "closets", "cocina integral", "cocinas integrales", "mostradores", "mostrador", "atriles",
      "podium", "pizarrones", "lambrines", "puertas de madera",
    ],
  },
  {
    clave: "plasticos",
    nombre: "Acrílico, plásticos e impresión 3D",
    icono: "🧊",
    palabras: [
      "acrilico", "acrilicos", "policarbonato", "pvc espumado", "estireno", "nylamid", "teflon", "plasticos de ingenieria",
      "termoformado", "impresion 3d", "impresora 3d", "impresoras 3d", "manufactura aditiva", "urnas de acrilico",
      "urnas", "mamparas de acrilico", "protectores de acrilico", "maquetas", "maqueta",
    ],
  },
  {
    clave: "industrial",
    nombre: "Maquinaria y mantenimiento industrial",
    icono: "🏭",
    palabras: [
      "maquinaria industrial", "mantenimiento industrial", "mantenimiento de maquinaria", "mantenimiento a maquinaria",
      "equipo industrial", "fabricacion de equipo", "fabricacion de maquinaria", "maquinaria y equipo industrial",
      "taller mecanico", "taller de maquinado", "servicios de maquinado", "servicios de soldadura",
    ],
  },
]

// Si el título trae alguna de estas, NO es del giro aunque diga "acero" o
// "mesa" (instrumental médico, consultorios, etc.).
export const PALABRAS_FUERA = [
  "medicamento", "medicamentos", "farmaco", "farmacos", "vacuna", "vacunas", "quirurgico", "quirurgica",
  "material de curacion", "laboratorio clinico", "reactivos", "hemodialisis", "oncologico", "consultorio medico",
  "mesa de exploracion", "mesa quirurgica", "mesas quirurgicas", "instrumental medico", "dental", "odontologico",
  "alimentos", "despensas", "vales de despensa", "combustible", "gasolina", "seguros", "seguro de",
  "vigilancia", "limpieza", "fumigacion", "arrendamiento de vehiculos", "boletos de avion", "pasajes",
  "computadoras", "computo", "impresoras", "toner", "consumibles de computo", "papeleria", "software", "licencias",
  "subrogado", "audiologia", "imagenologia", "radiologia", "tramo", "carretera", "pavimentacion", "tuberia", "fontaneria",
  "alquiler", "arrendamiento", "renta de", "interventoria", "consultoria", "lavado", "higienizado", "lavanderia", "impermeabilizacion",
  "poliza", "polizas", "bienes muebles", "inmuebles", "bioseguridad", "subasta", "remate",
]

/** Lista plana de todas las palabras del giro (la usan las pruebas y el panel). */
export const PALABRAS_GIRO: string[] = CATEGORIAS_GOB.flatMap((c) => c.palabras)

// Brasil (PNCP) publica en portugués: mismas categorías, otras palabras.
export const PALABRAS_PT: Record<string, string[]> = {
  corte: ["cnc", "corte a laser", "corte laser", "corte com laser", "corte a plasma", "corte plasma", "gravacao a laser", "oxicorte", "corte de chapas"],
  maquinado: ["usinagem", "usinados", "pecas usinadas", "tornearia", "tornearia mecanica", "torneamento", "fresamento", "retifica de pecas", "moldes", "matrizes", "estampos", "fabricacao de pecas", "prototipos"],
  metal: [
    "serralheria", "caldeiraria", "estrutura metalica", "estruturas metalicas", "chapa de aco", "chapas de aco", "aco inoxidavel",
    "aluminio", "soldagem", "portoes", "portao metalico", "grades", "guarda corpo", "corrimao", "cobertura metalica", "coberturas metalicas",
    "esquadrias metalicas", "calhas", "dobra de chapas",
  ],
  senaletica: ["sinalizacao", "placas de sinalizacao", "placas de identificacao", "letreiros", "letreiro", "totens", "totem", "trofeus", "medalhas", "fachadas em acm", "expositores", "displays"],
  mobiliario: [
    "mobiliario", "moveis", "moveis planejados", "marcenaria", "armarios", "armario de aco", "estantes", "prateleiras", "carteiras escolares",
    "conjuntos escolares", "mesas", "arquivos de aco", "roupeiros", "balcoes", "divisorias",
  ],
  plasticos: ["acrilico", "policarbonato", "impressao 3d", "impressora 3d", "maquetes", "maquete", "urnas de acrilico"],
  industrial: ["manutencao industrial", "maquinas industriais", "equipamentos industriais", "manutencao de maquinas"],
}
export const PALABRAS_FUERA_PT = [
  "medicamentos", "medicamento", "hospitalar", "odontologico", "laboratorio", "generos alimenticios", "alimentacao", "merenda",
  "combustivel", "combustiveis", "limpeza", "vigilancia", "seguranca patrimonial", "informatica", "computadores", "impressoras",
  "toner", "software", "papel", "pavimentacao", "obras de", "servicos medicos", "exames", "veiculos", "pneus",
  "leiloeiro", "leiloeiros", "leilao", "leiloes", "alienacao", "bens moveis", "funerarias", "funerarios", "funeraria", "funerario",
  "despachantes", "locacao", "seguro", "seguros",
]

const sinAcentos = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "")
const normalizar = (s: string) => sinAcentos(String(s || "").toLowerCase()).replace(/[^a-z0-9]+/g, " ").trim()

const escapar = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
// Palabra entera con plural opcional ("s"/"es")
const patron = (p: string) => new RegExp(`(^| )${escapar(normalizar(p))}(s|es)?( |$)`)
export type Idioma = "es" | "pt"
const listas = (idioma: Idioma) =>
  idioma === "pt"
    ? { cats: Object.entries(PALABRAS_PT).map(([clave, palabras]) => ({ clave, palabras })), fuera: PALABRAS_FUERA_PT }
    : { cats: CATEGORIAS_GOB.map((c) => ({ clave: c.clave, palabras: c.palabras })), fuera: PALABRAS_FUERA }
const compilar = (idioma: Idioma) => {
  const l = listas(idioma)
  return {
    cats: l.cats.map((c) => ({ clave: c.clave, palabras: c.palabras.map((p) => ({ p, re: patron(p) })) })),
    fuera: l.fuera.map(patron),
  }
}
const PATRONES_IDIOMA: Record<Idioma, ReturnType<typeof compilar>> = { es: compilar("es"), pt: compilar("pt") }
// palabra → categoría (de los dos idiomas) para categoriaDe()
const CLAVE_DE_PALABRA = new Map<string, string>()
for (const idioma of ["es", "pt"] as Idioma[]) for (const c of listas(idioma).cats) for (const p of c.palabras) if (!CLAVE_DE_PALABRA.has(p)) CLAVE_DE_PALABRA.set(p, c.clave)

/** Palabras del giro que aparecen en el título o la descripción (vacío = no es del giro). */
export function coincideGiro(titulo: string, descripcion: string, idioma: Idioma = "es"): string[] {
  const texto = normalizar(`${titulo} ${descripcion}`)
  if (!texto) return []
  const pat = PATRONES_IDIOMA[idioma] || PATRONES_IDIOMA.es
  if (pat.fuera.some((re) => re.test(texto))) return []
  const hallazgos: string[] = []
  for (const c of pat.cats) for (const { p, re } of c.palabras) if (re.test(texto) && !hallazgos.includes(p)) hallazgos.push(p)
  return hallazgos
}

// Al elegir categoría, primero lo que dice QUÉ se fabrica (un letrero, un
// mueble) y después el proceso o el material: "placas conmemorativas de
// aluminio" es señalética, no herrería.
const PRIORIDAD_CATEGORIA = ["senaletica", "mobiliario", "plasticos", "corte", "maquinado", "metal", "industrial"]

/** Categoría de una licitación según las palabras que coincidieron. */
export function categoriaDe(palabras: string[]): string {
  const claves = new Set(palabras.map((p) => CLAVE_DE_PALABRA.get(p)).filter(Boolean))
  for (const clave of PRIORIDAD_CATEGORIA) if (claves.has(clave)) return clave
  return "corte"
}

let listo = false
export async function asegurarGobierno(knex: any) {
  if (listo) return
  const crear = async (t: string, fn: (tb: any) => void) => {
    if (!(await knex.schema.hasTable(t))) await knex.schema.createTable(t, fn)
  }
  await crear(T_LICITACION_GOB, (t: any) => {
    t.text("id").primary() // "comprasmx:<número de procedimiento>"
    t.text("fuente").notNullable().defaultTo("comprasmx")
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
  // Columnas agregadas el 13 dic 2026 (tarjetas visuales y avisos)
  const columnas: [string, string, (t: any) => void][] = [
    [T_LICITACION_GOB, "categoria", (t) => t.text("categoria")],
    [T_LICITACION_GOB, "entidad", (t) => t.text("entidad")],
    [T_LICITACION_GOB, "numero_procedimiento", (t) => t.text("numero_procedimiento")],
    [T_LICITACION_GOB, "tipo_procedimiento", (t) => t.text("tipo_procedimiento")],
    [T_LICITACION_GOB, "fecha_aclaraciones", (t) => t.timestamp("fecha_aclaraciones", { useTz: true })],
    [T_LICITACION_GOB, "avisada_en", (t) => t.timestamp("avisada_en", { useTz: true })],
    [T_LICITACION_GOB, "pais", (t) => t.text("pais").notNullable().defaultTo("MX")],
    // 14 dic 2026: de ComprasMX se guardan TODAS (para las páginas por estado);
    // del_giro marca las que le sirven a un taller. Todo lo demás sólo ve del_giro.
    [T_LICITACION_GOB, "del_giro", (t) => t.boolean("del_giro").notNullable().defaultTo(true)],
    [T_INTERES_GOB, "recordado_aclaraciones", (t) => t.timestamp("recordado_aclaraciones", { useTz: true })],
    // 17 dic 2026 (nivel 2, parte 2): documentos que el taller ya tiene listos
    [T_INTERES_GOB, "documentos_listos", (t) => t.jsonb("documentos_listos")],
    [T_INTERES_GOB, "recordado_apertura", (t) => t.timestamp("recordado_apertura", { useTz: true })],
  ]
  for (const [tabla, col, fn] of columnas) {
    if (!(await knex.schema.hasColumn(tabla, col))) await knex.schema.alterTable(tabla, fn)
  }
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
      const delGiro = palabras.length > 0 // las demás se guardan para las páginas por estado
      // Fecha límite = apertura de proposiciones (después ya no se recibe nada)
      const limite = fechaComprasMx(reg.fecha_apertura)
      const abierta = limite ? limite.getTime() > ahora : !/cancel|desiert|adjudic|conclu|fallo/i.test(estatus)
      if (!abierta && delGiro) yaCerradas++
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
          categoria: delGiro ? categoriaDe(palabras) : null,
          del_giro: delGiro,
          entidad: String(reg.entidad_federativa_contratacion || "").trim().slice(0, 80) || null,
          numero_procedimiento: numero.slice(0, 80),
          tipo_procedimiento: String(reg.tipo_procedimiento || "").trim().slice(0, 120) || null,
          fecha_aclaraciones: fechaComprasMx(reg.fecha_aclaraciones),
          updated_at: knex.fn.now(),
        })
        .onConflict("id")
        .merge([
          "titulo", "descripcion", "dependencia", "monto", "fecha_publicacion", "fecha_limite", "estado", "url_fuente",
          "palabras_giro", "categoria", "del_giro", "entidad", "numero_procedimiento", "tipo_procedimiento", "fecha_aclaraciones", "updated_at",
        ])
      if (delGiro) guardadas++
    }
    // Las que antes eran del giro y ya no pasan el filtro (cambió la lista de
    // palabras) se quedan, pero como "no del giro" (siguen en su estado).
    const enLista = (await knex(T_LICITACION_GOB).where({ fuente: "comprasmx", estado: "abierta", del_giro: true }).select("id", "titulo")) as {
      id: string
      titulo: string
    }[]
    const sobran = enLista.filter((g) => !coincideGiro(g.titulo, "").length).map((g) => g.id)
    if (sobran.length) {
      await knex(T_LICITACION_GOB).whereIn("id", sobran).update({ del_giro: false, categoria: null })
      logger.info(`[licitaciones-gobierno] ${sobran.length} que ya no son del giro pasan a "otras"`)
    }
    // Sin fecha y sin verse en 3 semanas en ComprasMX: ya no está publicada
    if (vistas > 0)
      await knex(T_LICITACION_GOB)
        .where({ fuente: "comprasmx", estado: "abierta" })
        .whereNull("fecha_limite")
        .where("updated_at", "<", knex.raw("now() - interval '21 days'"))
        .update({ estado: "cerrada" })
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
// Guardado común (lo usan también las fuentes de otros países,
// lib/licitaciones-internacionales.ts)
// ---------------------------------------------------------------------
export type LicitacionNormal = {
  id: string
  fuente: string
  pais: string
  titulo: string
  descripcion?: string | null
  dependencia?: string | null
  entidad?: string | null
  monto?: number | null
  moneda?: string | null
  fecha_publicacion?: Date | null
  fecha_limite?: Date | null
  fecha_aclaraciones?: Date | null
  numero_procedimiento?: string | null
  tipo_procedimiento?: string | null
  url_fuente?: string | null
  palabras: string[]
  categoria?: string
}

export async function guardarLicitacion(knex: any, l: LicitacionNormal) {
  const abierta = l.fecha_limite ? l.fecha_limite.getTime() > Date.now() : true
  const fila = {
    id: l.id.slice(0, 200),
    fuente: l.fuente,
    pais: l.pais,
    titulo: String(l.titulo).slice(0, 300),
    descripcion: l.descripcion ? String(l.descripcion).slice(0, 4000) : null,
    dependencia: l.dependencia ? String(l.dependencia).slice(0, 200) : null,
    entidad: l.entidad ? String(l.entidad).slice(0, 80) : null,
    monto: l.monto && Number.isFinite(l.monto) && l.monto > 0 ? l.monto : null,
    moneda: l.moneda || null,
    fecha_publicacion: l.fecha_publicacion || null,
    fecha_limite: l.fecha_limite || null,
    fecha_aclaraciones: l.fecha_aclaraciones || null,
    numero_procedimiento: l.numero_procedimiento ? String(l.numero_procedimiento).slice(0, 80) : null,
    tipo_procedimiento: l.tipo_procedimiento ? String(l.tipo_procedimiento).slice(0, 120) : null,
    url_fuente: l.url_fuente || null,
    palabras_giro: JSON.stringify(l.palabras),
    categoria: l.categoria || categoriaDe(l.palabras),
    del_giro: true,
    estado: abierta ? "abierta" : "cerrada",
    updated_at: knex.fn.now(),
  }
  await knex(T_LICITACION_GOB)
    .insert(fila)
    .onConflict("id")
    .merge(Object.keys(fila).filter((k) => k !== "id" && k !== "fuente"))
  return abierta
}

/** Quita de la lista las de una fuente cuyo título ya no pasa el filtro del giro
 *  (si un taller ya se anotó, sólo se cierra). */
export async function limpiarFuente(knex: any, fuente: string, idioma: Idioma) {
  const enLista = (await knex(T_LICITACION_GOB).where({ fuente, estado: "abierta" }).select("id", "titulo")) as { id: string; titulo: string }[]
  const sobran = enLista.filter((g) => !coincideGiro(g.titulo, "", idioma).length).map((g) => g.id)
  if (!sobran.length) return 0
  const conInteres = new Set(((await knex(T_INTERES_GOB).whereIn("licitacion_id", sobran).select("licitacion_id")) as any[]).map((x) => x.licitacion_id))
  const borrar = sobran.filter((id) => !conInteres.has(id))
  if (borrar.length) await knex(T_LICITACION_GOB).whereIn("id", borrar).delete()
  const cerrar = sobran.filter((id) => conInteres.has(id))
  if (cerrar.length) await knex(T_LICITACION_GOB).whereIn("id", cerrar).update({ estado: "cerrada" })
  return sobran.length
}

/** Países que se muestran, con su bandera y moneda. */
export const PAISES_GOB = [
  { clave: "MX", nombre: "México", bandera: "🇲🇽" },
  { clave: "US", nombre: "Estados Unidos", bandera: "🇺🇸" },
  { clave: "CO", nombre: "Colombia", bandera: "🇨🇴" },
  { clave: "CL", nombre: "Chile", bandera: "🇨🇱" },
  { clave: "BR", nombre: "Brasil", bandera: "🇧🇷" },
  { clave: "DO", nombre: "República Dominicana", bandera: "🇩🇴" },
]

/** Cuántas abiertas hay por país (para las pestañas). */
export async function conteosPorPais(knex: any): Promise<Record<string, number>> {
  await asegurarGobierno(knex)
  const filas = (await knex(T_LICITACION_GOB).where({ estado: "abierta", del_giro: true }).groupBy("pais").select("pais").count({ n: "*" })) as any[]
  return Object.fromEntries(filas.map((f) => [f.pais, Number(f.n)]))
}

// ---------------------------------------------------------------------
// Lectura (pública, gratis — GET /store/hetna-gobierno)
// ---------------------------------------------------------------------
// Comparación sin acentos ni mayúsculas en SQL ("senaletica" encuentra "SEÑALÉTICA")
const SQL_SIN_ACENTOS = (col: string) => `translate(lower(coalesce(${col}, '')), 'áéíóúüñàèìòùâêîôûãõç', 'aeiouunaeiouaeiouaoc')`
const sinAcentosJs = (v: string) => sinAcentos(String(v || "").toLowerCase())

export async function listarLicitacionesGobierno(
  knex: any,
  o: {
    q?: string
    estado?: string
    limit?: number
    categoria?: string
    pais?: string
    entidad?: string
    orden?: string // "cierre" (por omisión) | "nuevas" | "monto"
    cierraEnDias?: number // sólo las que cierran en los próximos N días
  } = {}
) {
  await asegurarGobierno(knex)
  const limit = Math.min(Math.max(o.limit || 100, 1), 300)
  const q = knex(T_LICITACION_GOB).limit(limit).where({ del_giro: true })
  if (o.orden === "nuevas") q.orderByRaw("coalesce(fecha_publicacion, created_at) desc")
  else if (o.orden === "monto") q.orderByRaw("monto desc nulls last")
  else q.orderByRaw("fecha_limite asc nulls last")
  if (o.estado && o.estado !== "todas") q.where({ estado: o.estado })
  else if (!o.estado) q.where({ estado: "abierta" }) // por omisión, lo que sigue abierto
  if (o.categoria && CATEGORIAS_GOB.some((c) => c.clave === o.categoria)) q.where({ categoria: o.categoria })
  // País: por omisión México; "todos" muestra todos
  if (o.pais !== "todos") q.where({ pais: PAISES_GOB.some((p) => p.clave === o.pais) ? o.pais : "MX" })
  if (o.entidad?.trim()) q.where({ entidad: o.entidad.trim() })
  if (o.cierraEnDias && o.cierraEnDias > 0) {
    q.whereNotNull("fecha_limite").where("fecha_limite", "<", knex.raw(`now() + interval '${Math.min(90, Math.floor(o.cierraEnDias))} days'`))
  }
  if (o.q?.trim()) {
    // Cada palabra debe aparecer (en título, descripción, dependencia, estado o número)
    const palabras = sinAcentosJs(o.q.trim()).split(/\s+/).filter(Boolean).slice(0, 6)
    for (const w of palabras) {
      const like = `%${w.replace(/[%_]/g, "")}%`
      q.where((x: any) =>
        x
          .whereRaw(`${SQL_SIN_ACENTOS("titulo")} like ?`, [like])
          .orWhereRaw(`${SQL_SIN_ACENTOS("descripcion")} like ?`, [like])
          .orWhereRaw(`${SQL_SIN_ACENTOS("dependencia")} like ?`, [like])
          .orWhereRaw(`${SQL_SIN_ACENTOS("entidad")} like ?`, [like])
          .orWhereRaw(`${SQL_SIN_ACENTOS("numero_procedimiento")} like ?`, [like])
      )
    }
  }
  return q
}

/** Estados / departamentos con licitaciones abiertas en un país (para el filtro). */
export async function entidadesDePais(knex: any, pais: string) {
  await asegurarGobierno(knex)
  const filas = (await knex(T_LICITACION_GOB)
    .where({ estado: "abierta", del_giro: true, pais: PAISES_GOB.some((p) => p.clave === pais) ? pais : "MX" })
    .whereNotNull("entidad")
    .whereNot("entidad", "")
    .groupBy("entidad")
    .select("entidad")
    .count({ n: "*" })
    .orderBy("entidad", "asc")) as any[]
  return filas.map((f) => ({ entidad: String(f.entidad), abiertas: Number(f.n) }))
}

// ---------------------------------------------------------------------
// Páginas por estado de México (/mx/licitaciones-gobierno/<estado>)
// 14 dic 2026: Semrush mostró que la gente busca "licitaciones puebla" (1,300
// al mes), "licitaciones hidalgo", "oaxaca"… y no por categoría. Cada página
// muestra arriba las del giro y abajo TODAS las de ComprasMX de ese estado.
// ---------------------------------------------------------------------
export const ESTADOS_MX: { slug: string; nombre: string }[] = [
  { slug: "aguascalientes", nombre: "Aguascalientes" },
  { slug: "baja-california", nombre: "Baja California" },
  { slug: "baja-california-sur", nombre: "Baja California Sur" },
  { slug: "campeche", nombre: "Campeche" },
  { slug: "chiapas", nombre: "Chiapas" },
  { slug: "chihuahua", nombre: "Chihuahua" },
  { slug: "ciudad-de-mexico", nombre: "Ciudad de México" },
  { slug: "coahuila", nombre: "Coahuila" },
  { slug: "colima", nombre: "Colima" },
  { slug: "durango", nombre: "Durango" },
  { slug: "estado-de-mexico", nombre: "Estado de México" },
  { slug: "guanajuato", nombre: "Guanajuato" },
  { slug: "guerrero", nombre: "Guerrero" },
  { slug: "hidalgo", nombre: "Hidalgo" },
  { slug: "jalisco", nombre: "Jalisco" },
  { slug: "michoacan", nombre: "Michoacán" },
  { slug: "morelos", nombre: "Morelos" },
  { slug: "nayarit", nombre: "Nayarit" },
  { slug: "nuevo-leon", nombre: "Nuevo León" },
  { slug: "oaxaca", nombre: "Oaxaca" },
  { slug: "puebla", nombre: "Puebla" },
  { slug: "queretaro", nombre: "Querétaro" },
  { slug: "quintana-roo", nombre: "Quintana Roo" },
  { slug: "san-luis-potosi", nombre: "San Luis Potosí" },
  { slug: "sinaloa", nombre: "Sinaloa" },
  { slug: "sonora", nombre: "Sonora" },
  { slug: "tabasco", nombre: "Tabasco" },
  { slug: "tamaulipas", nombre: "Tamaulipas" },
  { slug: "tlaxcala", nombre: "Tlaxcala" },
  { slug: "veracruz", nombre: "Veracruz" },
  { slug: "yucatan", nombre: "Yucatán" },
  { slug: "zacatecas", nombre: "Zacatecas" },
]

/** Estado de México al que corresponde el texto de "entidad" de ComprasMX (o null). */
export function estadoDeEntidad(entidad: string | null | undefined): string | null {
  const e = sinAcentos(String(entidad || "").toUpperCase()).replace(/[^A-Z ]+/g, " ").replace(/\s+/g, " ").trim()
  if (!e) return null
  if (e === "MEXICO" || e.startsWith("ESTADO DE MEXICO")) return "estado-de-mexico"
  if (e.startsWith("CIUDAD DE MEXICO") || e.startsWith("DISTRITO FEDERAL") || e === "CDMX") return "ciudad-de-mexico"
  if (e.startsWith("BAJA CALIFORNIA SUR")) return "baja-california-sur"
  if (e.startsWith("BAJA CALIFORNIA")) return "baja-california"
  for (const est of ESTADOS_MX) {
    const n = sinAcentos(est.nombre.toUpperCase())
    if (est.slug === "estado-de-mexico" || est.slug === "ciudad-de-mexico" || est.slug.startsWith("baja-california")) continue
    if (e === n || e.startsWith(`${n} `)) return est.slug
  }
  return null
}

/** Valores de "entidad" (tal como están guardados) agrupados por estado. */
async function entidadesPorEstado(knex: any) {
  const filas = (await knex(T_LICITACION_GOB)
    .where({ estado: "abierta", pais: "MX" })
    .whereNotNull("entidad")
    .groupBy("entidad", "del_giro")
    .select("entidad", "del_giro")
    .count({ n: "*" })) as any[]
  const mapa = new Map<string, { valores: Set<string>; del_giro: number; total: number }>()
  for (const f of filas) {
    const slug = estadoDeEntidad(f.entidad)
    if (!slug) continue
    const m = mapa.get(slug) || { valores: new Set<string>(), del_giro: 0, total: 0 }
    m.valores.add(String(f.entidad))
    m.total += Number(f.n)
    if (f.del_giro) m.del_giro += Number(f.n)
    mapa.set(slug, m)
  }
  return mapa
}

/** Los 32 estados con cuántas licitaciones abiertas tienen (del giro y en total). */
export async function conteosPorEstado(knex: any) {
  await asegurarGobierno(knex)
  const mapa = await entidadesPorEstado(knex)
  return ESTADOS_MX.map((e) => ({ ...e, del_giro: mapa.get(e.slug)?.del_giro || 0, total: mapa.get(e.slug)?.total || 0 }))
}

/** Licitaciones abiertas de un estado: las del giro y las demás. */
export async function licitacionesDeEstado(knex: any, slug: string, limiteOtras = 150) {
  await asegurarGobierno(knex)
  const estado = ESTADOS_MX.find((e) => e.slug === slug)
  if (!estado) return null
  const mapa = await entidadesPorEstado(knex)
  const valores = [...(mapa.get(slug)?.valores || [])]
  if (!valores.length) return { estado, del_giro: [], otras: [], total_otras: 0 }
  const base = () => knex(T_LICITACION_GOB).where({ estado: "abierta", pais: "MX" }).whereIn("entidad", valores)
  const [delGiro, otras, total] = await Promise.all([
    base().where({ del_giro: true }).orderByRaw("fecha_limite asc nulls last").limit(100),
    base()
      .where({ del_giro: false })
      .orderByRaw("fecha_limite asc nulls last")
      .limit(limiteOtras)
      .select("id", "titulo", "dependencia", "fecha_limite", "tipo_procedimiento", "url_fuente", "numero_procedimiento"),
    base().where({ del_giro: false }).count({ n: "*" }).first(),
  ])
  return { estado, del_giro: delGiro, otras, total_otras: Number((total as any)?.n || 0) }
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

/** Documentos que cada taller ya marcó como listos, por licitación: { licitacion_id: [clave, ...] }. */
export async function documentosListosGobierno(knex: any, sellerId: string): Promise<Record<string, string[]>> {
  await asegurarGobierno(knex)
  const filas = await knex(T_INTERES_GOB).where({ seller_id: sellerId }).select("licitacion_id", "documentos_listos")
  const r: Record<string, string[]> = {}
  for (const f of filas) r[f.licitacion_id] = Array.isArray(f.documentos_listos) ? f.documentos_listos : []
  return r
}

/** Guarda la lista de documentos listos de una licitación a la que el taller ya se anotó. */
export async function guardarDocumentosListos(knex: any, o: { licitacionId: string; sellerId: string; listos: string[] }) {
  await asegurarGobierno(knex)
  const n = await knex(T_INTERES_GOB)
    .where({ licitacion_id: o.licitacionId, seller_id: o.sellerId })
    .update({ documentos_listos: JSON.stringify(o.listos) })
  if (!n) throw new Error("Primero anótate en esta licitación.")
  return { ok: true as const }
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
