// El cliente sabe todo de su pedido por WhatsApp (pedido de Vlado, 17 dic 2026:
// «el cliente tiene que saber todo sobre su pedido»). Hasta ahora el WhatsApp
// sólo completaba datos y avisaba de propuestas nuevas; las etapas (revisión,
// con los talleres, elegida, pagada, entregada, cerrada) y los avances del
// taller sólo iban por correo, y mucha gente no lo lee.
//
// - Cada cambio de etapa (lib/seguimiento.cambiarEtapa) y cada nota visible para
//   el cliente (anotar) le llega por WhatsApp con su liga privada.
// - Sólo a quien ya platica con HETNA por WhatsApp sobre esa solicitud y nunca
//   si escribió BAJA (lib/cliente-whatsapp).
// - "nueva" y "cotizada" no: la primera la cubre el mensaje de bienvenida
//   (lib/solicitud-whatsapp) y la segunda el aviso de propuesta (lib/propuesta-aviso).
// - La invitación a opinar en Google o Facebook va hasta que el proyecto se
//   cierra con un taller elegido: antes no hay servicio que opinar, y la liga de
//   Google sola salía en WhatsApp como «Sign in - Google Accounts».
import { T_SOLICITUD, folioTexto, ligaPropuestas } from "./licitacion"

type Etapa = "nueva" | "en_revision" | "enviada_talleres" | "cotizada" | "aceptada" | "en_produccion" | "entregada" | "cerrada" | "cancelada"

const ACTORES_AVISAN = new Set(["taller", "hetna", "sistema"])

/** Invitación a opinar y a seguirnos (variables del .env), o líneas vacías. */
export function lineasOpinar(): string[] {
  const google = (process.env.SOLICITUD_RESENA_GOOGLE || "").trim()
  const facebook = (process.env.SOLICITUD_RESENA_FACEBOOK || "").trim()
  const opinar = [google && `Google: ${google}`, facebook && `Facebook: ${facebook}`].filter(Boolean) as string[]
  const seguir = String(process.env.SOLICITUD_SEGUIR || "").split("|").map((x) => x.trim()).filter(Boolean)
  return [
    ...(opinar.length ? ["", "Si quedó satisfecho, nos ayudaría mucho que compartiera su opinión, con toda sinceridad:", ...opinar] : []),
    ...(seguir.length ? ["", "Síganos para enterarse de ofertas, planos gratis y novedades:", ...seguir] : []),
  ]
}

/** Texto del aviso de una etapa, o "" si esa etapa no lleva aviso por WhatsApp. */
export function textoEtapaWhatsapp(
  s: { folio: number | string; token: string; propuesta_elegida?: string | null },
  etapa: Etapa,
  o: { nota?: string; extra?: Record<string, unknown>; actor?: string } = {}
): string {
  const f = `*${folioTexto(s.folio)}*`
  const liga = ligaPropuestas(s.token)
  // Lo que hizo el propio cliente («Elegiste…», «Confirmaste…») no se le repite
  const nota = o.actor === "cliente" ? "" : String(o.nota || "").trim()
  const extra = o.extra || {}
  const conNota = (base: string) => (nota ? `${base}\n\n${nota}` : base)
  let cuerpo: string[]
  switch (etapa) {
    case "en_revision":
      cuerpo = [conNota(`Estamos revisando su solicitud ${f}: confirmamos que tenga lo necesario para que los talleres le den un precio real. Si falta algo le escribimos por aquí.`)]
      break
    case "enviada_talleres":
      cuerpo = [conNota(`Su solicitud ${f} ya está con los talleres que hacen ese trabajo. Le avisaremos por aquí cada vez que llegue una propuesta.`)]
      break
    case "aceptada":
      cuerpo = [conNota(`Recibimos su elección para ${f}.`), "", "Falta confirmar el pago para que el taller empiece. Puede pagar desde su liga; el dinero queda protegido hasta que usted confirme que recibió su pedido."]
      break
    case "en_produccion":
      cuerpo = [nota ? `Su pedido ${f}: ${nota}` : `Pago confirmado para ${f}. El taller ya está fabricando su pedido.`, "", "Le avisaremos por aquí de cada avance."]
      break
    case "entregada": {
      const envio = [extra.paqueteria && `Paquetería: ${extra.paqueteria}`, extra.guia && `Guía: ${extra.guia}`].filter(Boolean) as string[]
      cuerpo = [
        conNota(`El taller entregó o envió su pedido ${f}.`),
        ...(envio.length ? ["", ...envio] : []),
        "",
        "Cuando lo tenga en sus manos, confírmelo en su liga: así cerramos el proyecto y el taller recibe su pago. Si algo no llegó bien, repórtelo desde la misma liga o escríbanos por aquí.",
      ]
      break
    }
    case "cerrada":
      if (!s.propuesta_elegida) {
        return [
          conNota(`Cerramos su solicitud ${f}.`),
          "",
          "Si todavía necesita fabricarlo, respóndanos por aquí y le ayudamos a buscar taller.",
          "",
          `Su solicitud: ${liga}`,
        ].join("\n")
      }
      return [
        conNota(`Cerramos su proyecto ${f}. ¡Gracias por fabricar con HETNA CNC!`),
        "",
        `Califique al taller en un minuto (ayuda a otros clientes y a los buenos talleres): ${liga}`,
        ...lineasOpinar(),
      ].join("\n")
    case "cancelada":
      cuerpo = [conNota(`Su solicitud ${f} se canceló.`), "", "Si tiene dudas o quiere mandarla de nuevo, respóndanos por aquí."]
      break
    default:
      return ""
  }
  return [...cuerpo, "", `Su pedido: ${liga}`].join("\n")
}

/** Texto de una novedad (avance del taller, pregunta de HETNA…). */
export function textoNotaWhatsapp(s: { folio: number | string; token: string }, actor: string, nota: string) {
  const quien = actor === "taller" ? "El taller le manda un avance" : "Novedad"
  return `${quien} de su pedido *${folioTexto(s.folio)}*:\n\n${nota.trim()}\n\nSu pedido: ${ligaPropuestas(s.token)}`
}

const fila = (knex: any, id: string) => knex(T_SOLICITUD).where({ id }).first()

/** Aviso de etapa. Nunca truena al que lo llama. */
export async function avisarEtapaWhatsapp(
  knex: any,
  solicitudId: string,
  etapa: Etapa,
  o: { nota?: string; extra?: Record<string, unknown>; actor?: string; logger?: any } = {}
) {
  try {
    const s = await fila(knex, solicitudId)
    if (!s) return false
    const texto = textoEtapaWhatsapp(s, etapa, o)
    if (!texto) return false
    const { avisarClienteWhatsapp } = require("./cliente-whatsapp")
    return await avisarClienteWhatsapp(knex, s, texto, o.logger)
  } catch (e) {
    o.logger?.warn?.(`[aviso-pedido-whatsapp] ${(e as Error).message}`)
    return false
  }
}

/** Aviso de una nota visible para el cliente (no las que escribe él mismo). */
export async function avisarNotaWhatsapp(knex: any, solicitudId: string, actor: string, nota: string, logger?: any) {
  try {
    if (!ACTORES_AVISAN.has(actor) || !String(nota || "").trim()) return false
    const s = await fila(knex, solicitudId)
    if (!s) return false
    const { avisarClienteWhatsapp } = require("./cliente-whatsapp")
    return await avisarClienteWhatsapp(knex, s, textoNotaWhatsapp(s, actor, nota), logger)
  } catch (e) {
    logger?.warn?.(`[aviso-pedido-whatsapp] ${(e as Error).message}`)
    return false
  }
}
