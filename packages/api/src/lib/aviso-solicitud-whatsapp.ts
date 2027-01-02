// WhatsApp a los talleres cuando entra una solicitud (dic 2026): el trabajo con
// sus características, la foto o boceto del cliente si se puede compartir, y la
// liga al portal para cotizar. Antes sólo salía el texto corto de la
// notificación al celular (folio · servicio · material · estado).
//
// Lo que se muestra es lo mismo que ve un taller que todavía no participa
// (trabajoParaTaller): respeta la privacidad que eligió el cliente, y la foto
// sólo sale si ese permiso ya la deja ver.
import { ligaArchivo, tokenArchivo } from "./archivo-acceso"
import { avisoArchivosCad } from "./archivos-cad"
import { STORE_URL, T_SOLICITUD, folioTexto, ligaCotizarTaller } from "./licitacion"
import { EXT_VISTA_3D, ID_VISTA_WHATSAPP, MAX_BYTES_VISTA } from "./vista-3d"
import { esFoto, modalidadDe, puedeDescargarAhora, trabajoParaTaller } from "./licitacion-privacidad"
import { avisarPrimeraSinTarjeta, textoPrimeraSinTarjeta } from "./primera-propuesta"
import { T_WA, asegurarWhatsapp, enviarMedia, enviarTexto, whatsappListo } from "./whatsapp"

// Del texto que arma el asistente (lib/cotizador/asistente.ts de la tienda) se
// dejan las líneas útiles y se quitan sus notas internas.
const FICHA = ["Qué es", "Cómo", "Dónde va", "Máquina"]
const NOTAS_INTERNAS = /^(\(Datos del asistente|Parámetros de arranque|Material a usar:)/i

/** Lo que pidió el cliente con sus palabras y las líneas de ficha del asistente. Pura. */
export function resumenDescripcion(descripcion: string | null | undefined): { idea: string; ficha: string[] } {
  const idea: string[] = []
  const ficha: string[] = []
  for (const l of String(descripcion || "").split(/\r?\n/).map((x) => x.trim())) {
    if (!l || NOTAS_INTERNAS.test(l)) continue
    const m = l.match(/^([^:]{2,20}):\s*(.+)$/)
    if (m && FICHA.includes(m[1].trim())) ficha.push(`${m[1].trim()}: ${m[2].trim().replace(/\.$/, "")}`)
    else idea.push(l)
  }
  return { idea: idea.join(" ").slice(0, 280), ficha }
}

type TrabajoTaller = {
  servicio?: string
  material?: string
  cantidad?: string
  medidas?: string
  fecha?: string
  acabado?: string
  tolerancia?: string
  ciudad?: string
  estado_mx?: string
  descripcion?: string
  descripcion_restringida?: boolean
}

/** Texto del WhatsApp para el taller. Pura. */
export function textoSolicitudTaller(
  o: { folio: number | string; suministro?: boolean; intro?: string; liga: string; conFoto?: boolean; conVista?: boolean; sinTarjeta?: string; archivosCad?: string[] },
  t: TrabajoTaller
): string {
  const lugar = [t.ciudad, t.estado_mx].filter(Boolean).join(", ")
  const { idea, ficha } = t.descripcion_restringida ? { idea: "", ficha: [] as string[] } : resumenDescripcion(t.descripcion)
  const titulo = [t.servicio && t.servicio !== "Otro" ? t.servicio : "", t.material].filter(Boolean).join(" · ")
  const datos = [
    ...ficha,
    t.medidas && `Medidas: ${t.medidas}`,
    t.cantidad && `Cantidad: ${t.cantidad}`,
    t.acabado && `Acabado: ${t.acabado}`,
    t.tolerancia && `Tolerancia: ${t.tolerancia}`,
    t.fecha && `Lo necesita para: ${t.fecha}`,
  ].filter(Boolean) as string[]
  return [
    `*${o.intro || (o.suministro ? "Nueva solicitud de suministro" : "Nueva solicitud de fabricación")}*  ${folioTexto(o.folio)}`,
    ...(titulo ? ["", titulo] : []),
    ...(lugar ? [`📍 ${lugar}`] : []),
    ...(idea ? ["", `Lo que pide el cliente: “${idea}”`] : []),
    ...(datos.length ? ["", ...datos.map((d) => `• ${d}`)] : []),
    ...(o.conFoto ? ["", "📷 La imagen que mandó el cliente va en este mensaje."] : []),
    // Fase 8: sin foto del cliente, va una vista de su archivo 3D
    ...(!o.conFoto && o.conVista ? ["", "🧊 La imagen es una vista de su archivo 3D. Las medidas exactas están en el portal."] : []),
    // Fase 7: que sepa que hay un STL o DXF que puede ver en el portal
    ...(o.archivosCad?.length ? ["", ...o.archivosCad] : []),
    "",
    "Revisa tus solicitudes en el portal y manda tu propuesta (precio y tiempo de entrega):",
    o.liga,
    ...(o.sinTarjeta ? ["", `✅ ${o.sinTarjeta}`] : []),
    ...(o.suministro ? [] : ["", `También puedes cotizar contestando aquí: ${folioTexto(o.folio)} 1500, 3 días`, "O por conceptos, un renglón por cosa: «Corte láser 10 x 45», «Envío 150», «+ IVA» y «3 días»."]),
  ].join("\n")
}

/** Liga de 30 min a la imagen de la pieza 3D (api/api/hetna-vista-3d). null sin secreto. */
function ligaVista(solicitudId: string, clave: string): string | null {
  try {
    return `${STORE_URL}/api/hetna-vista-3d/${tokenArchivo({ s: solicitudId, k: clave, a: "hetna", i: ID_VISTA_WHATSAPP }, 30)}`
  } catch {
    return null
  }
}

/**
 * Manda el aviso a los talleres con WhatsApp verificado y avisos activos.
 * Devuelve cuántos recibieron el mensaje. Nunca truena al que lo llama.
 */
export async function avisarTalleresSolicitudWhatsapp(
  knex: any,
  solicitudId: string,
  sellerIds: (string | null | undefined)[],
  o: { intro?: string } = {},
  logger?: any
): Promise<number> {
  try {
    const ids = [...new Set(sellerIds.filter(Boolean))] as string[]
    if (!ids.length || !whatsappListo()) return 0
    const s = await knex(T_SOLICITUD).where({ id: solicitudId }).first()
    if (!s) return 0
    await asegurarWhatsapp(knex)
    const filas = (await knex(T_WA).whereNotNull("verificado_en").where("avisos", true).whereIn("seller_id", ids).select("numero", "seller_id")) as {
      numero: string
      seller_id: string
    }[]
    if (!filas.length) return 0

    // Lo que ve un taller que aún no participa; en privada, el invitado
    const rel = { invitado: modalidadDe(s) === "privada", acceso: "ninguno" as const, propuso: false, elegido: false }
    const vista = trabajoParaTaller(s, rel) as TrabajoTaller & { archivos?: { nombre: string }[] }
    const foto = ((s.trabajo?.archivos || []) as { clave: string; nombre: string }[]).find((a) => esFoto(a.nombre) && puedeDescargarAhora(s, rel, a.nombre))
    // Sin foto, una imagen dibujada de su STL/OBJ (Fase 8): sólo si el archivo
    // ya está abierto para un taller nuevo. El archivo nunca va en el WhatsApp.
    const pieza = foto
      ? undefined
      : ((s.trabajo?.archivos || []) as { clave: string; nombre: string; tamano: number }[]).find(
          (a) => EXT_VISTA_3D.test(a.nombre) && Number(a.tamano) <= MAX_BYTES_VISTA && puedeDescargarAhora(s, rel, a.nombre)
        )
    // Sólo nombres y si ya los puede abrir: el archivo nunca va en el WhatsApp
    const archivosCad = avisoArchivosCad(
      ((s.trabajo?.archivos || []) as { nombre: string }[]).map((a) => ({ nombre: a.nombre, abierto: puedeDescargarAhora(s, rel, a.nombre) }))
    )
    const primeras = await avisarPrimeraSinTarjeta(knex, filas.map((f) => f.seller_id))
    let n = 0
    for (const f of filas) {
      const primera = primeras.get(f.seller_id)
      const texto = textoSolicitudTaller(
        { folio: s.folio, suministro: s.tipo === "suministro", intro: o.intro, liga: ligaCotizarTaller(s.id), conFoto: !!foto, conVista: !!pieza, sinTarjeta: primera && textoPrimeraSinTarjeta(primera), archivosCad },
        vista
      )
      try {
        // Liga de una hora, hecha justo antes de mandar. La abre el servidor de WhatsApp, no el taller.
        const url = foto ? ligaArchivo({ s: s.id, k: foto.clave, a: "hetna", i: "whatsapp-aviso" }, true) : pieza ? ligaVista(s.id, pieza.clave) : null
        let conFoto = false
        if (url) conFoto = await enviarMedia(f.numero, url, "image", texto).then(() => true, () => false)
        if (!conFoto) await enviarTexto(f.numero, texto.replace(/\n\n(?:📷|🧊)[^\n]*/, ""))
        n++
        await require("./whatsapp-promo").anotarProactivo(knex, f.numero, "aviso")
        await require("./whatsapp-bot").asegurar(knex).then(() => require("./whatsapp-bot").guardarMsg(knex, f.numero, "aviso", texto)).catch(() => null)
      } catch (e) {
        logger?.warn?.(`[aviso-solicitud-whatsapp] ${(e as Error).message}`)
        if (/tope diario/i.test((e as Error).message)) break
      }
    }
    return n
  } catch (e) {
    logger?.warn?.(`[aviso-solicitud-whatsapp] ${(e as Error).message}`)
    return 0
  }
}
