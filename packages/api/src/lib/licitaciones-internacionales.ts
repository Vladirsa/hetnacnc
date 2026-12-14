// Licitaciones de gobierno de OTROS PAÍSES (decisión del dueño, 13 dic 2026:
// "hay que meter todo lo que podamos").
//
// Cada fuente es una API oficial y abierta. Se leen una vez al día (junto con
// ComprasMX, jobs/licitaciones-gobierno-sync.ts), se filtran con las mismas
// categorías del giro y se guardan en la misma tabla con su país.
//
//   🇺🇸 EE.UU.      SAM.gov (gobierno federal). Necesita SAM_API_KEY (gratis,
//                   se saca en sam.gov → Account Details). Sin clave se salta.
//                   La llave personal tiene pocas consultas al día: se hacen
//                   máximo 4. Se filtra por código NAICS (tipo de industria).
//   🇨🇴 Colombia    SECOP II, datos abiertos (datos.gov.co). Sin clave.
//   🇨🇱 Chile       Mercado Público, API OCDS. Sin clave. Cada licitación se
//                   pide por separado, así que se guardan las ya revisadas
//                   (tabla hetna_gobierno_visto) para no pedirlas otra vez.
//   🇧🇷 Brasil      PNCP (Portal Nacional de Contratações Públicas). Sin clave.
//                   En portugués: se filtra con PALABRAS_PT.
//   🇩🇴 Rep. Dom.   DGCP, datos abiertos. Sin clave.
//
// Formatos verificados contra código que hoy usa estas APIs en producción
// (dic 2026). Ninguna fuente detiene a las demás: si una falla se anota en el
// log y se sigue con la siguiente. Se apaga una con LICITACIONES_SIN="BR,CL".
import { createHash } from "crypto"
import { correosDeLaCasa } from "./cuentas-casa"
import { marco } from "./licitacion"
import { type Idioma, type LicitacionNormal, asegurarGobierno, coincideGiro, guardarLicitacion, limpiarFuente } from "./licitaciones-gobierno"
import { sendEmail } from "./resend"

type Logger = { info: (s: string) => void; warn: (s: string) => void; error: (s: string) => void }

const T_VISTO = "hetna_gobierno_visto"
const AGENTE = "HETNA-CNC/1.0 (+https://hetnacnc.com; licitaciones para talleres)"
const DIA = 86_400_000

const texto = (v: unknown) => (typeof v === "string" ? v.trim() : v == null ? "" : String(v).trim())
const espera = (ms: number) => new Promise((r) => setTimeout(r, ms))
const numero = (v: unknown) => {
  const n = typeof v === "number" ? v : Number(String(v ?? "").replace(/[^0-9.]/g, ""))
  return Number.isFinite(n) && n > 0 ? n : null
}

/** Fecha con zona: si ya trae zona se respeta; si no, se le pone el desfase del país. */
function fechaLocal(v: unknown, desfase: string): Date | null {
  const s = texto(v).replace(" ", "T")
  if (!s) return null
  const conZona = /(Z|[+-]\d{2}:?\d{2})$/.test(s)
  const base = /^\d{4}-\d{2}-\d{2}$/.test(s) ? `${s}T23:59:00` : s
  const d = new Date(conZona ? base : `${base.replace(/\.\d+$/, "")}${desfase}`)
  return Number.isNaN(d.getTime()) ? null : d
}

async function leerJson(url: string, opciones: { timeoutMs?: number; headers?: Record<string, string> } = {}) {
  const ctl = new AbortController()
  const t = setTimeout(() => ctl.abort(), opciones.timeoutMs ?? 30_000)
  try {
    const r = await fetch(url, { headers: { accept: "application/json", "user-agent": AGENTE, ...opciones.headers }, signal: ctl.signal })
    const cuerpo = await r.text()
    if (!r.ok) {
      const limpio = cuerpo.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim()
      const e: any = new Error(`${r.status} en ${new URL(url).host}: ${limpio.slice(0, 120)}`)
      e.status = r.status
      throw e
    }
    try {
      return JSON.parse(cuerpo)
    } catch {
      const limpio = cuerpo.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim()
      throw new Error(`respuesta no válida de ${new URL(url).host}: ${limpio.slice(0, 120)}`)
    }
  } finally {
    clearTimeout(t)
  }
}

type Resultado = { revisadas: number; guardadas: number; abiertas: number }
type Fuente = {
  pais: string
  fuente: string
  idioma: Idioma | null // null = se filtra por código de industria, no por palabras
  leer: (knex: any, logger: Logger) => Promise<{ revisadas: number; licitaciones: LicitacionNormal[] }>
}

/** Arma una licitación si el texto es del giro (null si no). */
// Sólo el TÍTULO decide (las descripciones de Colombia y Chile son largas y
// genéricas: con ellas se colaban lavanderías e interventorías).
function delGiro(base: Omit<LicitacionNormal, "palabras">, idioma: Idioma, _extra = ""): LicitacionNormal | null {
  const palabras = coincideGiro(base.titulo, "", idioma)
  return palabras.length ? { ...base, palabras } : null
}

// ---------------------------------------------------------------- 🇨🇴 Colombia
const leerColombia: Fuente["leer"] = async () => {
  const ahora = new Date(Date.now() - 5 * 3_600_000).toISOString().slice(0, 19) // hora de Bogotá aprox.
  const campos =
    "id_del_proceso,referencia_del_proceso,nombre_del_procedimiento,descripci_n_del_procedimiento,entidad,departamento_entidad," +
    "modalidad_de_contratacion,precio_base,fecha_de_publicacion_del,fecha_de_recepcion_de,urlproceso"
  const vistos = new Set<string>()
  const lics: LicitacionNormal[] = []
  let revisadas = 0
  for (let pagina = 0; pagina < 10; pagina++) {
    const url = new URL("https://www.datos.gov.co/resource/p6dx-8zbt.json")
    url.searchParams.set("$select", campos)
    url.searchParams.set("$where", `estado_del_procedimiento = 'Publicado' AND fecha_de_recepcion_de > '${ahora}'`)
    url.searchParams.set("$order", "id_del_proceso")
    url.searchParams.set("$limit", "2000")
    url.searchParams.set("$offset", String(pagina * 2000))
    const filas = (await leerJson(url.href, { timeoutMs: 60_000 })) as any[]
    if (!Array.isArray(filas)) throw new Error("SECOP II no devolvió una lista")
    for (const f of filas) {
      const id = texto(f.id_del_proceso)
      if (!id || vistos.has(id)) continue
      vistos.add(id)
      revisadas++
      const titulo = texto(f.nombre_del_procedimiento)
      if (!titulo) continue
      const l = delGiro(
        {
          id: `secop:${id}`,
          fuente: "secop",
          pais: "CO",
          titulo,
          descripcion: texto(f.descripci_n_del_procedimiento),
          dependencia: texto(f.entidad),
          entidad: texto(f.departamento_entidad),
          monto: numero(f.precio_base),
          moneda: "COP",
          fecha_publicacion: fechaLocal(f.fecha_de_publicacion_del, "-05:00"),
          fecha_limite: fechaLocal(f.fecha_de_recepcion_de, "-05:00"),
          numero_procedimiento: texto(f.referencia_del_proceso) || id,
          tipo_procedimiento: texto(f.modalidad_de_contratacion),
          url_fuente: texto(f.urlproceso?.url ?? f.urlproceso) || null,
        },
        "es",
        texto(f.descripci_n_del_procedimiento)
      )
      if (l) lics.push(l)
    }
    if (filas.length < 2000) break
    await espera(500)
  }
  return { revisadas, licitaciones: lics }
}

// ---------------------------------------------------------------- 🇧🇷 Brasil
const leerBrasil: Fuente["leer"] = async () => {
  const hasta = new Date(Date.now() + 90 * DIA).toISOString().slice(0, 10).replaceAll("-", "")
  const lics: LicitacionNormal[] = []
  let revisadas = 0
  const maxPaginas = Number(process.env.PNCP_MAX_PAGINAS || 40)
  for (let pagina = 1; pagina <= maxPaginas; pagina++) {
    const url = `https://pncp.gov.br/api/consulta/v1/contratacoes/proposta?dataFinal=${hasta}&pagina=${pagina}&tamanhoPagina=50`
    let j: any
    try {
      j = await leerJson(url, { timeoutMs: 45_000 })
    } catch (e) {
      // PNCP limita las consultas ("Limite de requisições excedido"): nos
      // quedamos con lo que ya se leyó y mañana se sigue.
      if (pagina === 1) throw e
      break
    }
    const datos = Array.isArray(j?.data) ? j.data : []
    for (const f of datos) {
      revisadas++
      const titulo = texto(f.objetoCompra)
      const cnpj = texto(f.orgaoEntidade?.cnpj)
      if (!titulo) continue
      const l = delGiro(
        {
          id: `pncp:${texto(f.numeroControlePNCP) || `${cnpj}-${f.anoCompra}-${f.sequencialCompra}`}`,
          fuente: "pncp",
          pais: "BR",
          titulo,
          descripcion: texto(f.informacaoComplementar),
          dependencia: texto(f.orgaoEntidade?.razaoSocial),
          entidad: [texto(f.unidadeOrgao?.municipioNome), texto(f.unidadeOrgao?.ufSigla)].filter(Boolean).join(", "),
          monto: numero(f.valorTotalEstimado),
          moneda: "BRL",
          fecha_publicacion: fechaLocal(f.dataPublicacaoPncp, "-03:00"),
          fecha_limite: fechaLocal(f.dataEncerramentoProposta, "-03:00"),
          numero_procedimiento: texto(f.numeroControlePNCP),
          tipo_procedimiento: texto(f.modalidadeNome),
          url_fuente: cnpj && f.anoCompra && f.sequencialCompra ? `https://pncp.gov.br/app/editais/${cnpj}/${f.anoCompra}/${f.sequencialCompra}` : null,
        },
        "pt",
        texto(f.informacaoComplementar)
      )
      if (l) lics.push(l)
    }
    const restantes = Number(j?.paginasRestantes ?? 0)
    if (!datos.length || restantes <= 0) break
    await espera(2500)
  }
  return { revisadas, licitaciones: lics }
}

// ---------------------------------------------------------------- 🇩🇴 República Dominicana
const leerDominicana: Fuente["leer"] = async () => {
  const lics: LicitacionNormal[] = []
  let revisadas = 0
  const ahora = Date.now()
  for (let pagina = 1; pagina <= 15; pagina++) {
    const j = await leerJson(`https://datosabiertos.dgcp.gob.do/api-dgcp/v1/procesos?page=${pagina}&limit=200`)
    if (j?.hasError) throw new Error("DGCP respondió con error")
    const filas = Array.isArray(j?.payload?.content) ? j.payload.content : []
    let abiertasEnPagina = 0
    for (const f of filas) {
      revisadas++
      if (texto(f.estado_proceso) !== "Proceso publicado") continue
      const limite = fechaLocal(f.fecha_fin_recepcion_ofertas, "-04:00")
      if (!limite || limite.getTime() <= ahora) continue
      abiertasEnPagina++
      const titulo = texto(f.titulo)
      if (!titulo) continue
      const l = delGiro(
        {
          id: `dgcp:${texto(f.codigo_proceso)}`,
          fuente: "dgcp",
          pais: "DO",
          titulo,
          descripcion: texto(f.descripcion),
          dependencia: texto(f.unidad_compra),
          monto: numero(f.monto_estimado),
          moneda: texto(f.divisa) || "DOP",
          fecha_publicacion: fechaLocal(f.fecha_publicacion, "-04:00"),
          fecha_limite: limite,
          numero_procedimiento: texto(f.codigo_proceso),
          tipo_procedimiento: texto(f.modalidad),
          url_fuente: /^https:\/\//.test(texto(f.url)) ? texto(f.url) : null,
        },
        "es",
        texto(f.descripcion)
      )
      if (l) lics.push(l)
    }
    // La lista viene de la más nueva a la más vieja: cuando una página ya no
    // trae nada abierto, lo que sigue es más viejo y ya cerró.
    if (filas.length < 200 || (pagina > 3 && abiertasEnPagina === 0)) break
    await espera(1200) // límite de 60 consultas por minuto
  }
  return { revisadas, licitaciones: lics }
}

// ---------------------------------------------------------------- 🇨🇱 Chile
async function asegurarVisto(knex: any) {
  if (!(await knex.schema.hasTable(T_VISTO)))
    await knex.schema.createTable(T_VISTO, (t: any) => {
      t.text("id").primary()
      t.timestamp("visto_en", { useTz: true }).notNullable().defaultTo(knex.fn.now())
    })
}

// Mercado Público contesta errores con 200 y { status, detail }
async function leerMercadoPublico(url: string) {
  const j = await leerJson(url, { timeoutMs: 30_000 })
  if (Number.isInteger(j?.status) && j.status >= 400) {
    const e: any = new Error(`Mercado Público ${j.status}: ${texto(j.detail).split(/\s+at\s/)[0].slice(0, 160)}`)
    e.status = j.status
    throw e
  }
  return j
}

const leerChile: Fuente["leer"] = async (knex) => {
  await asegurarVisto(knex)
  const base = "https://api.mercadopublico.cl/APISOCDS/OCDS"
  // Lista de los dos últimos meses (los primeros días de un mes la lista nueva aún no existe)
  const ocids: string[] = []
  for (const atras of [0, 1]) {
    const d = new Date()
    d.setUTCDate(1)
    d.setUTCMonth(d.getUTCMonth() - atras)
    for (let desde = 0; desde < 5000; desde += 500) {
      try {
        const j = await leerMercadoPublico(`${base}/listaOCDSAgnoMes/${d.getUTCFullYear()}/${d.getUTCMonth() + 1}/${desde}/500`)
        const filas = Array.isArray(j?.data) ? j.data : []
        for (const f of filas) if (/^ocds-70d2nz-[\w-]+$/.test(texto(f?.ocid))) ocids.push(f.ocid)
        if (filas.length < 500) break
      } catch (e: any) {
        if (e?.status === 404) break
        throw e
      }
      await espera(400)
    }
  }
  // Sólo se piden las que no hemos revisado antes
  const unicos = [...new Set(ocids)]
  const yaVistos = new Set<string>()
  for (let i = 0; i < unicos.length; i += 1000) {
    const filas = (await knex(T_VISTO).whereIn("id", unicos.slice(i, i + 1000)).select("id")) as { id: string }[]
    for (const f of filas) yaVistos.add(f.id)
  }
  const porRevisar = unicos.filter((o) => !yaVistos.has(o)).slice(0, Number(process.env.CHILE_MAX_DETALLES || 800))
  const lics: LicitacionNormal[] = []
  let revisadas = 0
  for (let i = 0; i < porRevisar.length; i += 4) {
    const lote = porRevisar.slice(i, i + 4)
    const detalles = await Promise.allSettled(
      lote.map((ocid) => leerMercadoPublico(`${base}/tender/${encodeURIComponent(ocid.slice("ocds-70d2nz-".length))}`))
    )
    for (let k = 0; k < lote.length; k++) {
      const r = detalles[k]
      if (r.status !== "fulfilled") continue
      revisadas++
      await knex(T_VISTO).insert({ id: lote[k] }).onConflict("id").ignore()
      const releases: any[] = Array.isArray(r.value?.releases) ? r.value.releases : []
      const rel = releases.sort((a, b) => Date.parse(b?.date) - Date.parse(a?.date))[0]
      const t = rel?.tender
      if (!t || (t.status && t.status !== "active")) continue
      const titulo = texto(t.title)
      if (!titulo) continue
      const codigo = texto(t.id)
      const l = delGiro(
        {
          id: `mercadopublico:${codigo || lote[k]}`,
          fuente: "mercadopublico",
          pais: "CL",
          titulo,
          descripcion: texto(t.description),
          dependencia: texto(rel?.buyer?.name) || texto(t.procuringEntity?.name),
          monto: numero(t.value?.amount),
          moneda: texto(t.value?.currency) || "CLP",
          fecha_publicacion: fechaLocal(rel?.date, "-03:00"),
          fecha_limite: fechaLocal(t.tenderPeriod?.endDate, "-03:00"),
          numero_procedimiento: codigo,
          tipo_procedimiento: texto(t.procurementMethodDetails) || texto(t.procurementMethod),
          url_fuente: codigo ? `https://www.mercadopublico.cl/Procurement/Modules/RFB/DetailsAcquisition.aspx?idlicitacion=${encodeURIComponent(codigo)}` : null,
        },
        "es",
        texto(t.description)
      )
      if (l) lics.push(l)
    }
    await espera(300)
  }
  return { revisadas, licitaciones: lics }
}

// ---------------------------------------------------------------- 🇺🇸 EE.UU.
// Códigos NAICS (tipo de industria) del giro y su categoría en HETNA.
const NAICS_CATEGORIA: Record<string, string> = {
  "332710": "maquinado", // Machine shops
  "333514": "maquinado", // Special die, tool, jig and fixture
  "333511": "maquinado", // Industrial mold
  "332721": "maquinado", // Precision turned products
  "332312": "metal", // Fabricated structural metal
  "332311": "metal", // Prefabricated metal buildings
  "332322": "metal", // Sheet metal work
  "332323": "metal", // Ornamental and architectural metal work
  "332999": "metal", // Misc. fabricated metal products
  "339950": "senaletica", // Sign manufacturing
  "337127": "mobiliario", // Institutional furniture
  "337211": "mobiliario", // Wood office furniture
  "337214": "mobiliario", // Office furniture (except wood)
  "337212": "mobiliario", // Custom architectural woodwork and millwork
  "337215": "mobiliario", // Showcase, partition, shelving and locker
  "326199": "plasticos", // All other plastics products
  "811310": "industrial", // Commercial and industrial machinery repair
}

const leerEEUU: Fuente["leer"] = async (knex, logger) => {
  const clave = process.env.SAM_API_KEY
  if (!clave) throw new Error("sin SAM_API_KEY (se salta EE.UU.)")
  await revisarEdadSam(knex, logger)
  const fmt = (d: Date) => `${String(d.getUTCMonth() + 1).padStart(2, "0")}/${String(d.getUTCDate()).padStart(2, "0")}/${d.getUTCFullYear()}`
  const desde = fmt(new Date(Date.now() - 3 * DIA))
  const hasta = fmt(new Date())
  const lics: LicitacionNormal[] = []
  let revisadas = 0
  const ahora = Date.now()
  // La llave personal tiene pocas consultas al día: máximo 4 páginas de 1000
  for (let pagina = 0; pagina < Number(process.env.SAM_MAX_PAGINAS || 4); pagina++) {
    const url =
      `https://api.sam.gov/opportunities/v2/search?api_key=${encodeURIComponent(clave)}` +
      `&postedFrom=${encodeURIComponent(desde)}&postedTo=${encodeURIComponent(hasta)}&limit=1000&offset=${pagina}`
    let j: any
    try {
      j = await leerJson(url, { timeoutMs: 60_000 })
    } catch (e: any) {
      if (e?.status === 401 || e?.status === 403) await avisoSam(knex, "vencida", logger)
      throw e
    }
    const filas = Array.isArray(j?.opportunitiesData) ? j.opportunitiesData : []
    for (const f of filas) {
      revisadas++
      const naics = texto(f.naicsCode)
      const categoria = NAICS_CATEGORIA[naics]
      if (!categoria) continue
      if (texto(f.active) && texto(f.active) !== "Yes") continue
      const tipo = texto(f.type)
      if (!/solicitation/i.test(tipo)) continue // sólo convocatorias (no adjudicaciones ni avisos)
      const limite = fechaLocal(f.responseDeadLine, "-05:00")
      if (limite && limite.getTime() <= ahora) continue
      const lugar = f.placeOfPerformance || {}
      lics.push({
        id: `sam:${texto(f.noticeId)}`,
        fuente: "sam",
        pais: "US",
        titulo: texto(f.title),
        descripcion: [`NAICS ${naics}`, tipo, texto(f.typeOfSetAsideDescription)].filter(Boolean).join(" · "),
        dependencia: texto(f.fullParentPathName).split(".").slice(0, 2).join(" · "),
        entidad: [texto(lugar.city?.name), texto(lugar.state?.code)].filter(Boolean).join(", "),
        moneda: "USD",
        fecha_publicacion: fechaLocal(f.postedDate, "-05:00"),
        fecha_limite: limite,
        numero_procedimiento: texto(f.solicitationNumber),
        tipo_procedimiento: tipo,
        url_fuente: texto(f.noticeId) ? `https://sam.gov/opp/${encodeURIComponent(texto(f.noticeId))}/view` : null,
        palabras: [`naics ${naics}`],
        categoria,
      })
    }
    if (filas.length < 1000) break
  }
  return { revisadas, licitaciones: lics }
}

// ---------------------------------------------------------------- Clave de SAM.gov
// La llave personal de SAM.gov vence a los 90 días (dic 2026). Para que no se
// le pase al dueño: se guarda desde cuándo está puesta ESTA clave (por su
// huella, nunca la clave) y se manda un correo a HETNA
//   - a partir del día 84, recordando renovarla, y
//   - si SAM.gov la rechaza (401/403), avisando que ya venció.
// Máximo un correo de cada tipo por día.
const T_SAM = "hetna_sam_clave"
const DIAS_AVISO = 84

const PASOS_SAM = `<ol style="color:#40403A;line-height:1.6;padding-left:20px">
<li>Entra a <a href="https://sam.gov">sam.gov</a> → tu nombre → <strong>Account Details</strong> → sección <strong>API Key</strong>.</li>
<li>Escribe tu contraseña y pide una clave nueva. Cópiala.</li>
<li>En el servidor borra la línea vieja y pon la nueva:<br><code>cd /root/hetnacnc &amp;&amp; sed -i '/^SAM_API_KEY=/d' packages/api/.env &amp;&amp; read -rsp "SAM key: " K &amp;&amp; echo &amp;&amp; echo "SAM_API_KEY=$K" &gt;&gt; packages/api/.env &amp;&amp; unset K &amp;&amp; pm2 restart hetna-api</code></li>
</ol>`

/** Fila de la clave actual (la crea la primera vez que se ve). */
async function filaClaveSam(knex: any) {
  if (!(await knex.schema.hasTable(T_SAM)))
    await knex.schema.createTable(T_SAM, (t: any) => {
      t.text("huella").primary()
      t.timestamp("desde", { useTz: true }).notNullable().defaultTo(knex.fn.now())
      t.text("ultimo_aviso") // "AAAA-MM-DD:tipo"
    })
  const huella = createHash("sha256").update(String(process.env.SAM_API_KEY || "")).digest("hex").slice(0, 16)
  await knex(T_SAM).insert({ huella }).onConflict("huella").ignore()
  return { huella, fila: (await knex(T_SAM).where({ huella }).first()) as { desde: Date; ultimo_aviso: string | null } }
}

async function avisoSam(knex: any, tipo: "renovar" | "vencida", logger: Logger) {
  try {
    const { huella, fila } = await filaClaveSam(knex)
    const hoy = new Date().toISOString().slice(0, 10)
    if (fila?.ultimo_aviso === `${hoy}:${tipo}`) return
    const dias = Math.floor((Date.now() - new Date(fila.desde).getTime()) / DIA)
    const asunto =
      tipo === "vencida"
        ? "La clave de SAM.gov venció: renuévala para ver las licitaciones de EE.UU."
        : `La clave de SAM.gov vence pronto (lleva ${dias} días)`
    const intro =
      tipo === "vencida"
        ? "SAM.gov ya no acepta la clave, así que hoy no se actualizaron las licitaciones de Estados Unidos. Los demás países siguen normal."
        : `La clave de SAM.gov lleva ${dias} días y vence a los 90. Renuévala antes para que no se corten las licitaciones de Estados Unidos.`
    const para = String(process.env.CONTROL_AVISOS_PARA || correosDeLaCasa()[0] || "")
      .split(",")
      .map((x) => x.trim())
      .filter(Boolean)
    for (const to of para)
      await sendEmail({ to, subject: asunto, html: marco(asunto, `<p style="color:#40403A;line-height:1.5">${intro}</p>${PASOS_SAM}`) }).catch(() => undefined)
    await knex(T_SAM).where({ huella }).update({ ultimo_aviso: `${hoy}:${tipo}` })
    logger.info(`[licitaciones-gobierno] aviso de clave SAM.gov (${tipo}) enviado`)
  } catch {
    // un aviso nunca detiene la sincronización
  }
}

/** Antes de leer EE.UU.: si la clave ya tiene 84 días o más, recordatorio. */
async function revisarEdadSam(knex: any, logger: Logger) {
  if (!process.env.SAM_API_KEY) return
  try {
    const { fila } = await filaClaveSam(knex)
    const dias = Math.floor((Date.now() - new Date(fila.desde).getTime()) / DIA)
    if (dias >= DIAS_AVISO) await avisoSam(knex, "renovar", logger)
  } catch {
    // nada
  }
}

const FUENTES: Fuente[] = [
  { pais: "US", fuente: "sam", idioma: null, leer: leerEEUU },
  { pais: "CO", fuente: "secop", idioma: "es", leer: leerColombia },
  { pais: "CL", fuente: "mercadopublico", idioma: "es", leer: leerChile },
  { pais: "BR", fuente: "pncp", idioma: "pt", leer: leerBrasil },
  { pais: "DO", fuente: "dgcp", idioma: "es", leer: leerDominicana },
]

/** Lee todas las fuentes de otros países. Una que falle no detiene a las demás. */
export async function sincronizarInternacionales(knex: any, logger: Logger) {
  await asegurarGobierno(knex)
  const apagadas = String(process.env.LICITACIONES_SIN || "")
    .toUpperCase()
    .split(",")
    .map((x) => x.trim())
  const resumen: Record<string, Resultado | { error: string }> = {}
  for (const f of FUENTES) {
    if (apagadas.includes(f.pais)) continue
    const inicio = Date.now()
    try {
      const { revisadas, licitaciones } = await f.leer(knex, logger)
      let abiertas = 0
      for (const l of licitaciones) if (await guardarLicitacion(knex, l)) abiertas++
      if (f.idioma) await limpiarFuente(knex, f.fuente, f.idioma)
      resumen[f.pais] = { revisadas, guardadas: licitaciones.length, abiertas }
      logger.info(
        `[licitaciones-gobierno] ${f.pais} (${f.fuente}): ${revisadas} revisadas, ${licitaciones.length} del giro (${abiertas} abiertas) en ${Math.round((Date.now() - inicio) / 1000)} s`
      )
    } catch (e) {
      resumen[f.pais] = { error: (e as Error).message }
      logger.warn(`[licitaciones-gobierno] ${f.pais} (${f.fuente}) no se pudo leer: ${(e as Error).message}`)
    }
  }
  await knex("hetna_gobierno_licitacion").where({ estado: "abierta" }).where("fecha_limite", "<", knex.fn.now()).update({ estado: "cerrada" })
  return resumen
}
