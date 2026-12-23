// Archivos que el cliente pone en su solicitud: al crearla (POST
// /store/solicitudes-taller) o después, desde su liga privada (POST
// /store/solicitudes-taller/:token/archivos). HETNA también puede agregarlos
// por él desde el panel (accion "agregar_archivos"). Muchos escriben "puedo mandar el
// DXF si lo necesitan" y, sin WhatsApp, no tenían por dónde (dic 2026).
import { T_SUBIDA, asegurarSubidas } from "./archivo-seguro"
import { T_ACCESO_ARCHIVO, asegurarAccesos } from "./archivo-acceso"
import { etapaTerminada } from "./conservacion-archivos"
import { MAX_ARCHIVOS_SOLICITUD, T_PROPUESTA, T_SOLICITUD, boton, esClaveDeSolicitud, esc, folioTexto, ligaCotizarTaller, marco, type ArchivoSolicitud } from "./licitacion"
import { T_AVISO, asegurarAvisos } from "./difusion"
import { pushATalleres } from "./push"
import { sendEmail } from "./resend"
import { anotar } from "./seguimiento"

const ES_DISENO = /\.(dxf|dwg|svg|ai|eps|pdf|cdr|stl|step|stp|iges|igs|3mf|obj|f3d|skp|zip|rar|7z)$/i

export class ErrorArchivos extends Error {
  constructor(message: string, readonly status = 400) {
    super(message)
  }
}

// Sólo se aceptan claves que generó /store/solicitud-archivos: así nadie le
// cuelga a su solicitud un archivo ajeno del bucket.
export function leerArchivos(v: unknown): ArchivoSolicitud[] {
  let lista: unknown = v
  if (typeof v === "string") {
    try {
      lista = JSON.parse(v)
    } catch {
      lista = []
    }
  }
  if (!Array.isArray(lista)) return []
  return lista
    .filter((a) => a && esClaveDeSolicitud(a.clave))
    .slice(0, MAX_ARCHIVOS_SOLICITUD)
    .map((a) => ({
      clave: String(a.clave),
      nombre: String(a.nombre || String(a.clave).split("/").pop()).trim().slice(0, 120),
      tamano: Math.max(0, Math.round(Number(a.tamano) || 0)),
      ...(a.solo_elegido === true ? { solo_elegido: true } : {}),
    }))
}

type Resultado = { agregados: string[]; total: number; avisados: number }

/** Agrega a la solicitud de esa liga los archivos que el cliente acaba de subir. */
export async function agregarArchivosCliente(knex: any, token: string, entrada: unknown, logger?: any): Promise<Resultado> {
  if (String(token || "").length < 32) throw new ErrorArchivos("Solicitud no encontrada.", 404)
  return agregar(knex, { token }, "cliente", entrada, logger)
}

/** Lo mismo desde el panel de HETNA: queda en el historial como agregado por HETNA. */
export const agregarArchivosHetna = (knex: any, solicitudId: string, entrada: unknown, logger?: any): Promise<Resultado> =>
  agregar(knex, { id: solicitudId }, "hetna", entrada, logger)

async function agregar(knex: any, cual: { token: string } | { id: string }, quien: "cliente" | "hetna", entrada: unknown, logger?: any): Promise<Resultado> {
  const nuevos = leerArchivos(entrada).filter((a, i, xs) => xs.findIndex((x) => x.clave === a.clave) === i)
  if (!nuevos.length) throw new ErrorArchivos("No llegó ningún archivo.")
  await asegurarSubidas(knex)

  const { s, total, reservados } = await knex.transaction(async (trx: any) => {
    const s = await trx(T_SOLICITUD).where(cual).forUpdate().first()
    if (!s) throw new ErrorArchivos("Solicitud no encontrada.", 404)
    const t = s.trabajo || {}
    if (etapaTerminada(s) || t.archivos_borrados_en) throw new ErrorArchivos("Esta solicitud ya terminó: ya no recibe archivos.", 409)
    const antes: ArchivoSolicitud[] = Array.isArray(t.archivos) ? t.archivos : []
    const libres = MAX_ARCHIVOS_SOLICITUD - antes.length
    if (nuevos.length > libres)
      throw new ErrorArchivos(
        libres > 0
          ? `La solicitud acepta hasta ${MAX_ARCHIVOS_SOLICITUD} archivos: puedes agregar ${libres} más.`
          : `La solicitud ya tiene ${MAX_ARCHIVOS_SOLICITUD} archivos, que es el máximo.`,
        409
      )
    // Sólo los que pasaron la revisión y nadie usa; se apartan aquí mismo
    const apartados = await trx(T_SUBIDA)
      .whereIn("clave", nuevos.map((a) => a.clave))
      .where({ carpeta: "solicitudes" })
      .whereNull("usado_en")
      .whereNull("borrado_en")
      .update({ usado_en: s.id })
    if (Number(apartados) !== nuevos.length) throw new ErrorArchivos("Vuelve a subir tu archivo: no lo encontramos o ya se usó.")
    // Si pidió que sus archivos los vea sólo el taller elegido, los que agrega van igual
    const reservados = antes.length > 0 && antes.every((a) => a.solo_elegido)
    const trabajo = {
      ...t,
      archivos: [...antes, ...nuevos.map((a) => (reservados ? { ...a, solo_elegido: true } : a))],
      ...(nuevos.some((a) => ES_DISENO.test(a.nombre)) ? { tiene_archivo: "Tengo archivo profesional" } : {}),
    }
    await trx(T_SOLICITUD).where({ id: s.id }).update({ trabajo: JSON.stringify(trabajo), updated_at: trx.fn.now() })
    return { s, total: trabajo.archivos.length, reservados }
  })

  const nombres = nuevos.map((a) => a.nombre)
  await anotar(knex, s.id, quien, `${quien === "hetna" ? "HETNA agregó" : "Agregó"} ${nombres.length === 1 ? "el archivo" : "los archivos"} ${nombres.map((n) => `«${n}»`).join(", ")}.`, true).catch(() => null)
  const avisados = await avisarATalleres(knex, s, quien, nombres, reservados, logger).catch((e: Error) => {
    logger?.warn?.(`[archivos-cliente] aviso: ${e.message}`)
    return 0
  })
  return { agregados: nombres, total, avisados }
}

/**
 * Con taller elegido, sólo a él. Si no: cuando lo agrega el cliente, a los que ya
 * bajaron archivos o cotizaron (vieron la versión anterior); cuando lo agrega
 * HETNA, a todos los que recibieron la solicitud, también por correo: muchos no
 * cotizaron porque faltaba el dibujo. Devuelve a cuántos talleres.
 */
async function avisarATalleres(knex: any, s: any, quien: "cliente" | "hetna", nombres: string[], reservados: boolean, logger?: any): Promise<number> {
  const propuestas = (await knex(T_PROPUESTA).where({ solicitud_id: s.id }).select("id", "seller_id")) as { id: string; seller_id: string }[]
  const elegida = s.propuesta_elegida && propuestas.find((p) => p.id === s.propuesta_elegida)
  // Los archivos reservados al taller elegido no se anuncian a quien no puede abrirlos
  const aTodos = quien === "hetna" && !s.propuesta_elegida && !reservados
  let ids: string[]
  if (s.propuesta_elegida) ids = elegida ? [elegida.seller_id] : []
  else {
    await asegurarAccesos(knex)
    const bajaron = (await knex(T_ACCESO_ARCHIVO).where({ solicitud_id: s.id, actor: "taller" }).whereNot({ accion: "negada" }).distinct("actor_id")) as { actor_id: string }[]
    ids = [...propuestas.map((p) => p.seller_id), ...bajaron.map((b) => b.actor_id)]
    if (aTodos) {
      await asegurarAvisos(knex)
      const recibieron = (await knex(T_AVISO).where({ solicitud_id: s.id }).distinct("seller_id")) as { seller_id: string }[]
      ids.push(...recibieron.map((r) => r.seller_id))
    }
  }
  ids = [...new Set(ids.filter(Boolean))]
  if (!ids.length) return 0
  const folio = folioTexto(s.folio)
  if (!aTodos) {
    await pushATalleres(
      knex,
      ids,
      { titulo: quien === "hetna" ? "HETNA agregó archivos" : "El cliente agregó archivos", cuerpo: `${folio}: ${nombres.join(", ")}`.slice(0, 180), url: "/seller/solicitudes", etiqueta: `sol-${s.id}` },
      logger
    )
    return ids.length
  }

  // Quien pausó las solicitudes o ya no está en HETNA no recibe el aviso
  const talleres = ((await knex("seller").whereIn("id", ids).whereNull("deleted_at").select("id", "email", "metadata")) as { id: string; email: string | null; metadata: any }[]).filter(
    (t) => t.metadata?.recibe_solicitudes !== false
  )
  if (!talleres.length) return 0
  // Sin nombres de archivo: aquí va también a quien todavía no tiene permiso de verlos
  const que = nombres.some((n) => ES_DISENO.test(n)) ? "ya está el archivo de diseño" : nombres.length === 1 ? "hay un archivo nuevo" : "hay archivos nuevos"
  await pushATalleres(
    knex,
    talleres.map((t) => t.id),
    { titulo: `${folio}: ${que}`, cuerpo: "Revísalo en tu panel y manda tu precio y tiempo de entrega.", url: `/seller/solicitudes?cotizar=${encodeURIComponent(s.id)}`, etiqueta: `sol-${s.id}` },
    logger
  )
  // Los correos salen en segundo plano: el panel no espera a que terminen
  void (async () => {
    for (const t of talleres) {
      if (!t.email) continue
      const r = await sendEmail({
        to: t.email,
        subject: `[${folio}] ${que[0].toUpperCase()}${que.slice(1)}`,
        html: marco(
          "La solicitud ya tiene archivo",
          `<p style="margin:0 0 12px;color:#40403A">En la solicitud <strong>${esc(folio)}</strong> ${que}. Revísalo en tu panel de HETNA y manda tu precio y tiempo de entrega. Si ya cotizaste y esto cambia tu precio, puedes corregir tu propuesta mientras el cliente no elija.</p>` +
            boton("Ver la solicitud", ligaCotizarTaller(s.id))
        ),
      })
      if (!r.sent) logger?.info?.(`[archivos-cliente] correo no enviado: ${r.reason}`)
      await new Promise((ok) => setTimeout(ok, 600))
    }
  })().catch((e: Error) => logger?.warn?.(`[archivos-cliente] correos: ${e.message}`))
  return talleres.length
}
