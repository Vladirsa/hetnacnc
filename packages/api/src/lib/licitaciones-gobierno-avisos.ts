// Avisos de licitaciones de gobierno (nivel 2 elegido por el dueño el 13 dic
// 2026: "Guía y armado", empezando por el aviso automático).
//
// Tres avisos, ninguno detiene la sincronización si falla:
//   1. Licitaciones NUEVAS del giro → a los talleres.
//        - Plan Taller o superior: el mismo día, por el panel, el celular
//          (push), WhatsApp (si verificó su número) y correo.
//        - Plan Gratis: un resumen los lunes por panel, celular y WhatsApp
//          (sin correo, para no gastar la cuota) con la invitación a subir de plan.
//   2. RECORDATORIOS a quien se anotó en una licitación: 2 días antes de la
//      junta de aclaraciones y 3 días antes de la entrega de propuestas.
//   3. Cuando un taller se anota → correo a HETNA (para darle seguimiento) y
//      correo de confirmación al taller con la lista de documentos.
//
// Se apaga todo con AVISO_GOBIERNO=off.
import { correosDeLaCasa } from "./cuentas-casa"
import { estaDeBaja, ligaBaja } from "./baja"
import { STORE_URL, VENDOR_URL, boton, esc, marco } from "./licitacion"
import { CATEGORIAS_GOB, T_INTERES_GOB, T_LICITACION_GOB, asegurarGobierno, esPlanPago } from "./licitaciones-gobierno"
import { pushATalleres } from "./push"
import { sendEmail } from "./resend"

type Logger = { info: (s: string) => void; warn: (s: string) => void; error: (s: string) => void }

const apagado = () => process.env.AVISO_GOBIERNO === "off"
const LIGA_PANEL = () => `${VENDOR_URL}/licitaciones-gobierno`
const LIGA_PUBLICA = () => `${STORE_URL}/mx/licitaciones-gobierno`

/** Documentos que casi todas las licitaciones federales piden. Cada licitación
 *  tiene sus propios formatos: siempre hay que leer las bases en la ficha oficial. */
export const DOCUMENTOS_TIPICOS: { doc: string; nota: string }[] = [
  { doc: "e.firma (FIEL) vigente del SAT", nota: "Con ella se firma y se envía la propuesta en ComprasMX." },
  { doc: "Registro como proveedor en ComprasMX", nota: "Sin registro no se puede presentar propuesta." },
  { doc: "Constancia de situación fiscal", nota: "Reciente, descargada del portal del SAT." },
  { doc: "Opinión de cumplimiento del SAT (32-D) en positivo", nota: "Vigencia corta: sácala cerca de la fecha de entrega." },
  { doc: "Opinión de cumplimiento del IMSS", nota: "En positivo; también se descarga en línea." },
  { doc: "Constancia de INFONAVIT (aportaciones patronales)", nota: "Sin adeudos." },
  { doc: "Identificación oficial / acta constitutiva y poder", nota: "Persona física: INE. Persona moral: acta y poder del representante." },
  { doc: "Comprobante de domicilio", nota: "Del domicilio fiscal." },
  { doc: "Escrito de estratificación MIPYME", nota: "Formato de las bases; da preferencia a empresas pequeñas." },
  { doc: "Manifiestos de las bases (no estar impedido, integridad, nacionalidad)", nota: "Se llenan con los formatos de cada licitación." },
  { doc: "Propuesta técnica", nota: "Qué vas a fabricar, materiales, plazos y garantía, según el anexo técnico." },
  { doc: "Propuesta económica", nota: "Precio por partida, IVA y total; con tu cotizador de HETNA la armas rápido." },
  { doc: "Experiencia: contratos o trabajos parecidos", nota: "Si las bases lo piden (fotos, facturas o contratos)." },
]

/** Clave estable de un documento (para guardar cuáles ya tiene listos el taller). */
export const claveDocumento = (doc: string) =>
  doc
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60)

/** Guía paso a paso para participar (nivel 2, parte 2). Las fechas las pone el panel con los datos de cada licitación. */
export const PASOS_GOBIERNO: { clave: string; titulo: string; detalle: string }[] = [
  { clave: "bases", titulo: "Lee las bases", detalle: "Abre la ficha oficial y revisa qué piden comprar (partidas, cantidades, plazos de entrega) y qué requisitos hay. Si no puedes cumplir algo, mejor no participar." },
  { clave: "aclaraciones", titulo: "Manda tus dudas a la junta de aclaraciones", detalle: "Es la única oportunidad de preguntar. Las dudas se mandan por ComprasMX antes de la junta." },
  { clave: "documentos", titulo: "Junta tus documentos", detalle: "Marca en la lista los que ya tienes. Los fiscales (SAT, IMSS, INFONAVIT) tienen vigencia corta: sácalos cerca de la entrega." },
  { clave: "precio", titulo: "Calcula tu precio", detalle: "Saca tus costos reales (material, horas de máquina, mano de obra, flete) y agrega tu utilidad. Con el Cotizador de HETNA lo haces en minutos." },
  { clave: "envio", titulo: "Firma y envía tu propuesta", detalle: "Se envía en ComprasMX con tu e.firma antes de la hora límite. Hazlo con tiempo: el sistema no recibe propuestas después." },
  { clave: "fallo", titulo: "Revisa el fallo", detalle: "La fecha del fallo viene en las bases. Si ganas, te piden garantías y el contrato; si no, pide el motivo y aprende para la siguiente." },
]

const fechaCorta = (d: any) =>
  d ? new Date(d).toLocaleString("es-MX", { timeZone: "America/Mexico_City", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "sin fecha publicada"

const iconoDe = (clave?: string | null) => CATEGORIAS_GOB.find((c) => c.clave === clave)?.icono || "📋"

function listaHtml(lics: any[]) {
  return `<ul style="padding-left:18px;color:#40403A;line-height:1.55">${lics
    .map(
      (l) =>
        `<li style="margin-bottom:8px">${iconoDe(l.categoria)} <strong>${esc(l.titulo)}</strong><br><span style="color:#6B675C;font-size:13px">${esc(
          [l.dependencia, l.entidad].filter(Boolean).join(" · ")
        )} — entrega: ${esc(fechaCorta(l.fecha_limite))}</span></li>`
    )
    .join("")}</ul>`
}

function documentosHtml() {
  return `<ol style="padding-left:20px;color:#40403A;line-height:1.5;font-size:14px">${DOCUMENTOS_TIPICOS.map(
    (d) => `<li style="margin-bottom:6px"><strong>${esc(d.doc)}</strong><br><span style="color:#6B675C">${esc(d.nota)}</span></li>`
  ).join("")}</ol>`
}

/** Talleres a los que se les puede avisar (sin cuentas de prueba ni proveedores de material). */
async function talleres(knex: any) {
  return (await knex("seller as s")
    .whereNull("s.deleted_at")
    .whereRaw(`coalesce(s.metadata->'perfil'->>'tipo_cuenta', 'taller') <> 'proveedor'`)
    .whereRaw(`coalesce((s.metadata->>'prueba')::boolean, false) = false`)
    .select("s.id", "s.name", "s.email", "s.metadata")) as any[]
}

const esLunesCdmx = () => new Date().toLocaleDateString("en-US", { timeZone: "America/Mexico_City", weekday: "short" }) === "Mon"

/** 1. Licitaciones nuevas → talleres. Se llama después de cada sincronización. */
export async function avisarNuevasGobierno(knex: any, logger: Logger) {
  if (apagado()) return { avisadas: 0 }
  await asegurarGobierno(knex)
  // Nuevas = abiertas, nunca avisadas y con al menos un día para preparar la propuesta
  // Por ahora sólo México avisa (las de otros países se ven en la página)
  const nuevas = (await knex(T_LICITACION_GOB)
    .where({ estado: "abierta", pais: "MX", del_giro: true })
    .whereNull("avisada_en")
    .where((w: any) => w.whereNull("fecha_limite").orWhere("fecha_limite", ">", knex.raw("now() + interval '1 day'")))
    .orderBy("fecha_limite", "asc")) as any[]

  const todos = await talleres(knex)
  const pago = todos.filter((t) => esPlanPago(t.metadata))
  const gratis = todos.filter((t) => !esPlanPago(t.metadata))

  if (nuevas.length) {
    const n = nuevas.length
    const titulo = n === 1 ? "Nueva licitación de gobierno para tu taller" : `${n} licitaciones de gobierno nuevas para tu taller`
    const cuerpo = nuevas.slice(0, 3).map((l) => `${iconoDe(l.categoria)} ${l.titulo}`).join("\n") + (n > 3 ? `\n…y ${n - 3} más` : "")
    await pushATalleres(knex, pago.map((t) => t.id), { titulo, cuerpo, url: LIGA_PANEL(), etiqueta: "gobierno-nuevas" }, logger)
    let correos = 0
    for (const t of pago) {
      if (!t.email || (await estaDeBaja(knex, t.email))) continue
      const html = marco(
        titulo,
        `<p style="color:#40403A;line-height:1.5">Hola${t.name ? ` ${esc(t.name)}` : ""}, salieron licitaciones del gobierno que le sirven a tu taller:</p>` +
          listaHtml(nuevas.slice(0, 12)) +
          (n > 12 ? `<p style="color:#6B675C">…y ${n - 12} más en tu panel.</p>` : "") +
          boton("Verlas y anotarme", LIGA_PANEL()) +
          `<p style="color:#6B675C;font-size:13px;line-height:1.5">Al anotarte te recordamos la junta de aclaraciones y la fecha de entrega, y te damos la lista de documentos que normalmente piden.</p>`
      )
      await sendEmail({ to: t.email, subject: titulo, html, bajaUrl: ligaBaja(t.email) }).then(() => correos++).catch(() => undefined)
    }
    await knex(T_LICITACION_GOB).whereIn("id", nuevas.map((l) => l.id)).update({ avisada_en: knex.fn.now() })
    logger.info(`[licitaciones-gobierno] aviso de ${n} nuevas a ${pago.length} talleres con plan (${correos} correos)`)
  }

  // Resumen de los lunes para el plan Gratis (invitación a subir de plan)
  if (esLunesCdmx() && gratis.length) {
    const semana = (await knex(T_LICITACION_GOB)
      .where({ estado: "abierta", pais: "MX", del_giro: true })
      .where("created_at", ">", knex.raw("now() - interval '7 days'"))
      .count({ n: "*" })
      .first()) as any
    const n = Number(semana?.n || 0)
    if (n > 0) {
      await pushATalleres(
        knex,
        gratis.map((t) => t.id),
        {
          titulo: `${n} licitaciones de gobierno esta semana`,
          cuerpo: "Son del giro de tu taller. Verlas es gratis; para anotarte y recibir recordatorios de fechas, sube al plan Taller.",
          url: LIGA_PUBLICA(),
          etiqueta: "gobierno-semana",
        },
        logger
      )
      logger.info(`[licitaciones-gobierno] resumen semanal (${n}) a ${gratis.length} talleres del plan Gratis`)
    }
  }
  return { avisadas: nuevas.length }
}

/** 2. Recordatorios de fechas a quien se anotó. Se llama una vez al día. */
export async function recordatoriosGobierno(knex: any, logger: Logger) {
  if (apagado()) return { enviados: 0 }
  await asegurarGobierno(knex)
  const base = () =>
    knex(`${T_INTERES_GOB} as i`)
      .join(`${T_LICITACION_GOB} as l`, "l.id", "i.licitacion_id")
      .leftJoin("seller as s", "s.id", "i.seller_id")
      .where("l.estado", "abierta")
      .select("i.id as interes_id", "i.seller_id", "s.email", "s.name", "l.*")

  const tipos = [
    {
      col: "recordado_aclaraciones",
      campo: "fecha_aclaraciones",
      horas: 48,
      titulo: (l: any) => `Junta de aclaraciones: ${fechaCorta(l.fecha_aclaraciones)}`,
      texto: "Es tu oportunidad de preguntar lo que no esté claro en las bases. Las preguntas se mandan por ComprasMX antes de la junta.",
    },
    {
      col: "recordado_apertura",
      campo: "fecha_limite",
      horas: 72,
      titulo: (l: any) => `Entrega de propuestas: ${fechaCorta(l.fecha_limite)}`,
      texto: "Revisa que tengas todos los documentos y tu e.firma a la mano. La propuesta se firma y se envía en ComprasMX antes de esa hora.",
    },
  ]
  let enviados = 0
  for (const t of tipos) {
    const filas = (await base()
      .whereNull(`i.${t.col}`)
      .whereNotNull(`l.${t.campo}`)
      .where(`l.${t.campo}`, ">", knex.fn.now())
      .where(`l.${t.campo}`, "<", knex.raw(`now() + interval '${t.horas} hours'`))) as any[]
    for (const f of filas) {
      const titulo = t.titulo(f)
      await pushATalleres(knex, [f.seller_id], { titulo, cuerpo: f.titulo, url: LIGA_PANEL(), etiqueta: `gobierno-${f.interes_id}-${t.col}` }, logger)
      if (f.email) {
        const html = marco(
          titulo,
          `<p style="color:#40403A;line-height:1.5">Te anotaste en la licitación <strong>${esc(f.titulo)}</strong>${
            f.dependencia ? ` (${esc(f.dependencia)})` : ""
          }.</p><p style="color:#40403A;line-height:1.5">${esc(t.texto)}</p>` +
            (f.url_fuente ? boton("Abrir la ficha oficial", f.url_fuente) : "") +
            `<p style="color:#6B675C;font-size:13px;line-height:1.5">Número de procedimiento: ${esc(f.numero_procedimiento || f.id)}</p>` +
            `<p style="color:#40403A;font-weight:bold;margin-top:18px">Documentos que normalmente piden:</p>` +
            documentosHtml()
        )
        await sendEmail({ to: f.email, subject: titulo, html }).catch(() => undefined)
      }
      await knex(T_INTERES_GOB).where({ id: f.interes_id }).update({ [t.col]: knex.fn.now() })
      enviados++
    }
  }
  if (enviados) logger.info(`[licitaciones-gobierno] ${enviados} recordatorios de fechas enviados`)
  return { enviados }
}

/** 3. Un taller se anotó → aviso a HETNA y confirmación al taller. Nunca truena. */
export async function avisarInteresGobierno(knex: any, licitacionId: string, sellerId: string, mensaje?: string) {
  try {
    if (apagado()) return
    const [l, s] = await Promise.all([knex(T_LICITACION_GOB).where({ id: licitacionId }).first(), knex("seller").where({ id: sellerId }).first()])
    if (!l || !s) return
    const para = String(process.env.CONTROL_AVISOS_PARA || correosDeLaCasa()[0] || "")
      .split(",")
      .map((x) => x.trim())
      .filter(Boolean)
    const htmlAdmin = marco(
      "Un taller se anotó en una licitación de gobierno",
      `<p style="color:#40403A;line-height:1.5"><strong>${esc(s.name || s.email || s.id)}</strong> (${esc(s.email || "sin correo")}) quiere participar en:</p>` +
        listaHtml([l]) +
        (mensaje ? `<p style="color:#40403A;line-height:1.5"><em>"${esc(mensaje)}"</em></p>` : "") +
        (l.url_fuente ? boton("Ficha oficial", l.url_fuente) : "")
    )
    for (const to of para) await sendEmail({ to, subject: `Licitación de gobierno: se anotó ${s.name || s.email}`, html: htmlAdmin }).catch(() => undefined)

    if (s.email) {
      const html = marco(
        "Te anotaste en la licitación",
        `<p style="color:#40403A;line-height:1.5">Listo, te anotaste en <strong>${esc(l.titulo)}</strong>${l.dependencia ? ` (${esc(l.dependencia)})` : ""}.</p>` +
          `<ul style="color:#40403A;line-height:1.6;padding-left:18px">` +
          `<li>Junta de aclaraciones: <strong>${esc(fechaCorta(l.fecha_aclaraciones))}</strong></li>` +
          `<li>Entrega de propuestas: <strong>${esc(fechaCorta(l.fecha_limite))}</strong></li></ul>` +
          `<p style="color:#40403A;line-height:1.5">Te recordamos las dos fechas por aquí, en tu panel y por WhatsApp (si lo tienes verificado). La propuesta la firmas y la envías tú en ComprasMX con tu e.firma; ve juntando estos documentos:</p>` +
          documentosHtml() +
          (l.url_fuente ? boton("Leer las bases en la ficha oficial", l.url_fuente) : "")
      )
      await sendEmail({ to: s.email, subject: `Te anotaste: ${String(l.titulo).slice(0, 80)}`, html }).catch(() => undefined)
    }
  } catch {
    // un aviso nunca detiene al taller
  }
}
