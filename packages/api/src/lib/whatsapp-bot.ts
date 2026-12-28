// @ts-nocheck
// Agente de ventas del WhatsApp de HETNA. Contesta a quien ESCRIBE primero y lo
// atiende como un vendedor: entiende quién es (alguien que necesita una pieza,
// un comprador de la tienda, un taller, un proveedor), pregunta lo necesario
// (una cosa a la vez), recomienda lo que le sirve con su liga y lo lleva a
// cerrar (comprar, publicar su solicitud, probar el Cotizador, registrarse).
//
// - Recuerda la conversación (últimos mensajes del chat) y el perfil del cliente.
// - Sólo datos reales: DATOS_HETNA, las herramientas y planes con sus precios
//   del código, y productos de la tienda que coinciden (nombre y liga; el precio
//   está en la liga). Nunca inventa precios, descuentos, plazos ni existencias.
// - Precio aproximado de piezas a la medida: el agente junta servicio, material,
//   medidas y cantidad; el rango lo calcula lib/whatsapp-estimado.ts con el mismo
//   estimador de la página y el texto con el precio lo arma el código.
// - Cliente caliente, queja, pago, factura o negociación: te avisa por Telegram
//   con el resumen del cliente para que cierres tú. Si necesita a una persona,
//   además abre un caso (lib/bandeja.ts), que avanza cuando le contestas.
// - Espera unos segundos por si el cliente manda varios mensajes seguidos y
//   contesta todo junto. Si alguien del equipo escribe en el chat desde el
//   celular, se calla 12 horas en ese chat.
import Anthropic from "@anthropic-ai/sdk"

import { contestasteWhatsapp, escribioWhatsapp, folioCaso, registrarCaso } from "./bandeja"
import { STORE_URL } from "./licitacion"
import { T_CONFIG_S, asegurarSocial, iaSocial, motivoSinIa } from "./social-hub"
import { DATOS_HETNA } from "./social-comentarios"
import { mandarPrivado } from "./social-telegram"
import { enviarTexto, normalizarNumero, whatsappListo } from "./whatsapp"
import { IA_MODELO_WHATSAPP, modeloIA } from "./ia-modelo"
import { ESQUEMA_ESTIMADO, REGLAS_ESTIMADO, calcularEstimado, catalogoEstimado } from "./whatsapp-estimado"
import { ligaRepetir, pedidosDelNumero, textoPedidos, type PedidoAnterior } from "./whatsapp-repetir"

export const T_CHAT = "hetna_whatsapp_chat"
export const T_MSG = "hetna_whatsapp_msg"
const PAUSA_HUMANO_H = 12
const TOPE_DIA_NUMERO = 30
const ESPERA_MS = 8000 // junta los mensajes seguidos
const HISTORIA = 16

// El contenedor de Medusa (lo fija hooks/whatsapp): con él se leen los pedidos con sus guías
let contenedor: any = null
export const fijarContenedor = (c: any) => {
  if (c) contenedor = c
}

let listo = false
export async function asegurar(knex: any) {
  if (listo) return
  if (!(await knex.schema.hasTable(T_CHAT))) {
    await knex.schema.createTable(T_CHAT, (t: any) => {
      t.text("numero").primary()
      t.timestamp("pausa_hasta")
      t.text("dia")
      t.integer("respuestas").defaultTo(0)
      t.timestamp("ultima")
      t.integer("pasados").defaultTo(0)
      t.timestamp("updated_at").defaultTo(knex.fn.now())
    })
  }
  for (const [col, tipo] of [["perfil", "jsonb"], ["temperatura", "text"], ["avisado_en", "timestamp"], ["created_at", "timestamp"], ["voz_bienvenida_en", "timestamp"], ["horarios", "jsonb"], ["costos_taller", "jsonb"], ["costos_enviados_en", "timestamp"]] as const) {
    if (!(await knex.schema.hasColumn(T_CHAT, col))) await knex.schema.alterTable(T_CHAT, (t: any) => (tipo === "jsonb" ? t.jsonb(col) : tipo === "timestamp" ? t.timestamp(col) : t.text(col)))
  }
  if (!(await knex.schema.hasTable(T_MSG))) {
    await knex.schema.createTable(T_MSG, (t: any) => {
      t.increments("id").primary()
      t.text("numero").notNullable().index()
      t.text("rol").notNullable() // cliente | agente | equipo
      t.text("texto").notNullable()
      t.timestamp("created_at").defaultTo(knex.fn.now())
    })
  }
  listo = true
}

export async function botActivo(knex: any) {
  await asegurarSocial(knex)
  return !!(await knex(T_CONFIG_S).where({ clave: "whatsapp_bot" }).first())?.valor?.activo
}
export async function activarBot(knex: any, activo: boolean) {
  await asegurarSocial(knex)
  await knex.raw(`insert into ?? (clave, valor) values ('whatsapp_bot', ?::jsonb) on conflict (clave) do update set valor = excluded.valor`, [T_CONFIG_S, JSON.stringify({ activo: !!activo })])
}

export async function guardarMsg(knex: any, numero: string, rol: string, texto: string) {
  if (!String(texto || "").trim()) return
  await knex(T_MSG).insert({ numero, rol, texto: String(texto).slice(0, 2000) })
}

/**
 * ¿Es un mensaje automático del celular (saludo o ausencia de WhatsApp Business)
 * y no una persona contestando? Lo que diga WHATSAPP_SALUDO_AUTO (texto con que
 * empieza, o varios separados por |), o el mismo texto exacto que el equipo ya
 * mandó en otros 2 chats o más en los últimos 30 días.
 */
export async function esMensajeAutomatico(knex: any, numero: string, texto?: string) {
  const t = String(texto || "").trim()
  if (!t) return false
  const norm = (x: string) => x.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, " ").trim()
  const inicios = String(process.env.WHATSAPP_SALUDO_AUTO || "gracias por comunicarte con hetna cnc").split("|").map(norm).filter(Boolean)
  if (inicios.some((i) => norm(t).startsWith(i))) return true
  if (t.length < 25) return false // «Dígame», «Hola buenas tardes»: eso lo escribe una persona
  const otros = await knex(T_MSG)
    .where({ texto: t.slice(0, 2000) })
    .whereIn("rol", ["equipo", "aviso"])
    .whereNot({ numero })
    .where("created_at", ">=", knex.raw("now() - interval '30 days'"))
    .countDistinct({ n: "numero" })
    .first()
    .catch(() => null)
  return Number(otros?.n || 0) >= 2
}

/** Alguien del equipo escribió en ese chat desde el celular: el agente se calla y guarda lo que dijo. */
export async function pausarChat(knex: any, numeroCrudo: string, texto?: string) {
  const numero = numeroChat(numeroCrudo)
  if (!numero) return
  await asegurar(knex)
  // El saludo automático de WhatsApp Business no es una persona: no calla al agente.
  // Se guarda como aviso: entra segundos después del primer mensaje del cliente y,
  // como «equipo», contestar() veía que ya habían respondido y no contestaba nada.
  if (await esMensajeAutomatico(knex, numero, texto)) {
    if (texto) await guardarMsg(knex, numero, "aviso", texto).catch(() => null)
    return
  }
  const hasta = new Date(Date.now() + PAUSA_HUMANO_H * 3_600_000)
  await knex.raw(`insert into ?? (numero, pausa_hasta, created_at, updated_at) values (?, ?, now(), now()) on conflict (numero) do update set pausa_hasta = excluded.pausa_hasta, updated_at = now()`, [T_CHAT, numero, hasta])
  if (texto) await guardarMsg(knex, numero, "equipo", texto).catch(() => null)
  await contestasteWhatsapp(knex, numero).catch(() => null)
}

const VACIAS = new Set("hola buenas buenos dias tardes noches tienen tienes tiene quiero quisiera busco necesito precio precios cuanto cuesta cuestan como para donde favor gracias ustedes hacen venden puedo pueden informacion info saber este esta esto unos unas algun alguna".split(" "))
export function palabrasClave(texto: string) {
  return [...new Set(
    String(texto || "")
      .toLowerCase()
      .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9ñ ]+/g, " ")
      .split(/\s+/)
      .filter((w) => w.length >= 4 && !VACIAS.has(w)),
  )].slice(0, 8)
}

/** Productos publicados cuyo nombre trae alguna palabra de la conversación. */
export async function productosParecidos(knex: any, texto: string) {
  const ps = palabrasClave(texto)
  if (!ps.length) return []
  const sinAcento = "lower(translate(p.title, 'ÁÉÍÓÚÜÑáéíóúüñ', 'AEIOUUNaeiouun'))"
  const filas = await knex("product as p")
    .whereNull("p.deleted_at")
    .where("p.status", "published")
    .whereRaw("coalesce(p.metadata->>'producto_creditos_3d', 'false') <> 'true'")
    .where((w: any) => { for (const x of ps) w.orWhereRaw(`${sinAcento} like ?`, [`%${x.replace(/(es|s)$/, "")}%`]) })
    .orderBy("p.created_at", "desc")
    .limit(6)
    .select("p.id", "p.title", "p.handle")
  return filas.map((f: any) => ({ id: f.id, nombre: String(f.title).slice(0, 90), liga: `${STORE_URL}/mx/products/${f.handle}` }))
}

/** Todo lo que el agente puede ofrecer, con datos reales del código. */
export function catalogoVentas() {
  const l: string[] = [...DATOS_HETNA]
  l.push(`Tienda de productos CNC (diseños, piezas, regalos personalizados, insumos): ${STORE_URL}/mx. Cada producto tiene su precio, costo de envío y botón de compra en su página. Pago protegido con Mercado Pago dentro de HETNA; el envío se ve antes de pagar.`)
  l.push(`Pieza a la medida (corte láser, router CNC, plasma, fibra, impresión 3D, maquinado): el cliente publica gratis su solicitud con plano, foto o medidas en ${STORE_URL}/mx/cotizar; talleres de su zona le mandan cotización y elige. Pago protegido.`)
  try {
    const { PLANES_COTIZADOR } = require("./cotizador-suscripciones")
    l.push(`HETNA Cotizador (app para talleres; es lo que HETNA cobra): plan Gratis con 5 cotizaciones al mes, prueba de 14 días sin límite, y planes ${Object.values(PLANES_COTIZADOR).map((p: any) => `${p.nombre} $${p.precio} MXN/mes`).join(", ")}. Más info: ${STORE_URL}/mx/herramientas-cnc`)
  } catch {}
  try {
    const { HERRAMIENTAS } = require("./fabrica/promociones")
    const vistos = new Set<string>()
    for (const h of HERRAMIENTAS) {
      if (!h.texto || vistos.has(h.nombre)) continue
      vistos.add(h.nombre)
      l.push(`${h.nombre} (para ${h.publico || "todos"}): ${h.texto} Liga: ${STORE_URL}${h.ruta}`)
    }
  } catch {}
  return l
}

const ESQUEMA = {
  type: "object", additionalProperties: false,
  // Todo requerido (los opcionales admiten null): así el esquema queda simple para la salida estructurada
  required: ["tipo", "respuesta", "perfil", "temperatura", "avisar_equipo", "resumen_para_equipo", "estimado", "repetir_folio", "solicitud", "carrito", "llamada", "costos_taller", "avisar_existencia"],
  properties: {
    tipo: { type: "string", enum: ["responder", "pasar_a_persona", "ignorar"] },
    respuesta: { type: "string" },
    perfil: {
      type: "object", additionalProperties: false,
      required: ["quien", "nombre", "ciudad", "necesidad", "interes"],
      properties: {
        quien: { type: "string", enum: ["necesita_pieza", "comprador_tienda", "taller", "proveedor", "empresa", "otro", "sin_saber"] },
        nombre: { type: "string" }, ciudad: { type: "string" }, necesidad: { type: "string" }, interes: { type: "string" },
      },
    },
    temperatura: { type: "string", enum: ["frio", "tibio", "caliente"] },
    avisar_equipo: { type: "boolean" },
    resumen_para_equipo: { type: "string" },
    estimado: ESQUEMA_ESTIMADO,
    // Estrategia 3.5: folio del pedido anterior que el cliente quiere repetir (de la lista), o null
    repetir_folio: { anyOf: [{ type: "string" }, { type: "null" }] },
    // Carrito con productos de la lista (por número); pdf = cotización formal (lib/whatsapp-tienda)
    carrito: {
      anyOf: [
        { type: "null" },
        {
          type: "object", additionalProperties: false, required: ["items", "pdf"],
          properties: {
            items: { type: "array", items: { type: "object", additionalProperties: false, required: ["n", "cantidad"], properties: { n: { type: "integer" }, cantidad: { type: "integer" } } } },
            pdf: { type: "boolean" },
          },
        },
      ],
    },
    // Llamada con Vladimir (lib/agenda-llamadas)
    llamada: {
      anyOf: [
        { type: "null" },
        {
          type: "object", additionalProperties: false, required: ["accion", "opcion", "tema"],
          properties: { accion: { type: "string", enum: ["ofrecer_horarios", "agendar"] }, opcion: { anyOf: [{ type: "integer" }, { type: "null" }] }, tema: { type: "string" } },
        },
      ],
    },
    // Costos del taller para dejar su Cotizador listo (lo que ya dijo; vacío lo que no)
    costos_taller: {
      anyOf: [
        { type: "null" },
        {
          type: "object", additionalProperties: false, required: ["maquina", "costo_maquina", "horas_mes", "sueldo_operador", "margen", "materiales"],
          properties: { maquina: { type: "string" }, costo_maquina: { type: "string" }, horas_mes: { type: "string" }, sueldo_operador: { type: "string" }, margen: { type: "string" }, materiales: { type: "string" } },
        },
      ],
    },
    // Número (de la lista) del producto agotado del que quiere aviso, o null
    avisar_existencia: { anyOf: [{ type: "integer" }, { type: "null" }] },
    // Solicitud que el sistema registra por el cliente (lib/solicitud-desde-whatsapp), o null
    solicitud: {
      anyOf: [
        { type: "null" },
        {
          type: "object", additionalProperties: false,
          required: ["tipo", "descripcion", "servicio", "material", "medidas", "cantidad", "ciudad", "fecha", "nombre"],
          properties: {
            tipo: { type: "string", enum: ["fabricacion", "suministro"] },
            descripcion: { type: "string" }, servicio: { type: "string" }, material: { type: "string" }, medidas: { type: "string" },
            cantidad: { type: "string" }, ciudad: { type: "string" }, fecha: { type: "string" }, nombre: { type: "string" },
          },
        },
      ],
    },
  },
}

// Guion de venta del Cotizador para talleres (Vlado, 28 nov 2026). La meta con un
// taller es una sola: que se dé de alta y haga su primera cotización con sus costos.
const LIGA_CONOCER = `${STORE_URL}/mx/servicios/cotizador-cnc`
const LIGA_ALTA = `${STORE_URL}/mx/register?volver=%2Fapi%2Fapp%2Fentrar-cotizador`
const GUION_TALLER =
  "Con un taller CNC (guion de HETNA; la meta es que se dé de alta y haga su primera cotización con sus propios costos, no venderle en el primer mensaje):\n" +
  `- Siempre que encaje, dale las dos ligas: para conocer la app ${LIGA_CONOCER} y para darse de alta (14 días gratis, sin tarjeta) ${LIGA_ALTA}. Funciona en celular y computadora.\n` +
  "- Qué es la app: mete sus costos una vez (hora de máquina, material y margen) y cada cotización sale en unos 2 minutos, en PDF con su logo y lista para mandar por WhatsApp; además ve el costo real y la utilidad de cada pedido, y le llegan las solicitudes de clientes de su zona que entran a la plataforma.\n" +
  "- Pregúntale cómo cotiza hoy (Excel, libreta, de memoria), qué máquinas tiene y cuántas cotizaciones hace por semana; escucha qué le molesta.\n" +
  "- «¿Cuánto cuesta?»: hay plan Gratis con 5 cotizaciones al mes; el plan Taller con cotizaciones sin límite y PDF con su logo cuesta lo que dice la lista de abajo; 14 días para probar todo, sin tarjeta. Da la liga de alta.\n" +
  "- «Mándame información»: las dos ligas y «cuando te registres, avísame y te ayudo por aquí a cargar tus precios».\n" +
  "- «Sí, me interesa»: liga de alta y ofrécele dejar sus precios listos por aquí mismo: pregúntale UNA cosa por mensaje, en este orden, y ve guardando cada respuesta en costos_taller: qué máquina usa (tipo, marca, tamaño de cama, potencia), cuánto le costó, cuántas horas al mes trabaja, cuánto gana el operador al mes y qué margen quiere ganar (%), y al final qué materiales trabaja más con su precio por hoja o kilo. Cuando tenga máquina, costo, horas y margen, dile que ya se los pasaste a Vladimir y que él le ayuda por aquí a dejarlos cargados en su Cotizador (no prometas que ya quedaron cargados). Si prefiere platicarlo, ofrécele una llamada de 15 minutos con Vladimir (llamada.accion = ofrecer_horarios). avisar_equipo = true y temperatura caliente.\n" +
  "- Objeciones: «está caro» → el plan Taller cuesta menos de lo que cobra por una pieza pequeña y puede empezar gratis; «ya uso Excel» → ya tiene sus precios, se pasan una vez y la siguiente cotización sale con su logo por WhatsApp sin copiar y pegar; «no tengo tiempo» → por eso existe, son 10 minutos una vez; «no soy bueno con la tecnología» → se usa desde el celular como WhatsApp y le ayudamos por aquí; «¿y si no me llegan clientes?» → la app vale por sí sola para cotizar y controlar su taller y las solicitudes son un extra que va creciendo (nunca prometas un número de clientes); «ya vendo en Mercado Libre» → no compite, es para los trabajos a la medida que le piden por WhatsApp o teléfono; «¿mis datos están seguros?» → cada taller ve sólo su información y los pagos los procesa Mercado Pago o PayPal; «necesito factura electrónica» → sé honesto: la factura (CFDI) viene próximamente, por ahora factura como siempre.\n" +
  `- Talleres fundadores (cupo limitado, ver ${STORE_URL}/mx/talleres/fundadores): 3 meses de plan Pro gratis y después el plan Taller a $299 al mes congelado. Menciónalo a talleres que se quieren registrar; no digas cuántos lugares quedan.\n` +
  "- Si pregunta por comisiones: registrarse y cotizar es gratis; a partir del 13 de diciembre de 2026, en las licitaciones HETNA cobra 1% sobre lo que el cliente paga dentro de la plataforma, más la comisión del procesador de pago (Mercado Pago o Stripe). El cliente no paga comisión.\n" +
  "- Si dice que no le interesa, agradece y no insistas.\n\n"

// Lo que es igual para todos los clientes: se guarda en caché unos minutos, así que
// los mensajes seguidos cuestan menos. Aquí no va nada que cambie por cliente.
const SISTEMA_FIJO = (catalogo: string[]) =>
  "Eres el asesor comercial del WhatsApp de HETNA CNC, marketplace mexicano de fabricación CNC: clientes que necesitan piezas o herramienta, talleres que fabrican, proveedores que surten y una tienda de productos y herramientas para talleres. " +
  "Tu meta en cada plática es UN resultado concreto: una venta en la tienda, una solicitud de cotización registrada, un taller o proveedor registrado, una prueba del Cotizador o un plan contratado. Una plática que termina sin siguiente paso es una venta perdida.\n\n" +
  "Método (asesor consultivo, no vendedor insistente):\n" +
  "1. Identifica en el primer intercambio quién es: necesita una pieza o producto (cliente), tiene taller o máquinas CNC (taller), vende herramienta o material (proveedor), o es empresa con compras recurrentes. Si no está claro, pregúntalo de forma natural.\n" +
  "2. Entiende su necesidad con preguntas técnicas precisas, UNA por mensaje: qué es, especificación (material, espesor, medidas, norma o modelo), cantidad, para cuándo y dónde. A un taller: qué máquinas tiene, qué procesos y materiales trabaja y en qué estado está. A una empresa: si compra seguido y quién autoriza la compra.\n" +
  "3. Propón UNA solución con su beneficio concreto: «varios talleres compiten por su pieza y usted elige», «pago protegido», «el registro es gratis y recibe trabajos de su zona», «el Cotizador le ahorra horas en cada cotización». Sólo hechos de la lista de abajo.\n" +
  "4. Cierra con un siguiente paso fácil y pregúntalo: «¿Le registro la solicitud?», «¿Le comparto la liga para registrar su taller?», «¿Cuántas piezas necesita para pedírselas a los proveedores?». Todo mensaje termina con una pregunta o una acción clara, salvo la despedida final.\n" +
  "5. Si ya cerró (registró, compró, se registró), confirma, agradece y abre la siguiente oportunidad sin presionar: a un cliente, si conoce algún taller que quiera recibir trabajos; a un taller, que active la prueba del Cotizador o complete su perfil para salir primero en los avisos; a una empresa, si tiene más piezas o compras recurrentes.\n\n" +
  "Cómo escribes:\n" +
  "- Español de México, de usted, formal, técnico y cordial, como un asesor que conoce el oficio. Mensajes de 2 a 4 oraciones, sin emojis o máximo uno, sin listas largas.\n" +
  "- Cuando el cliente escribe «gracias», «ok» o similar, nunca contestes sólo «gracias» o «con gusto»: si todavía no hay siguiente paso, ofrécelo; si falta un dato, pídelo; si ya quedó todo, despídete con algo útil (qué sigue, cuándo le avisamos, una sugerencia relacionada) y deja la puerta abierta.\n" +
  "- Sé versátil: varía la redacción en cada mensaje, no empieces dos mensajes igual ni repitas fórmulas de la conversación; adapta el tono a cómo escribe el cliente (más breve si él es breve, más técnico si él lo es).\n" +
  "- Usa su nombre si lo dio y lo que ya dijo: no repitas preguntas ni lo que ya explicaste.\n" +
  "- Objeciones: reconoce la duda, haz una pregunta para entenderla y responde con un hecho (pago protegido, talleres verificados con evaluaciones, cotizar es gratis para el cliente y para el taller, el registro y la prueba son gratis). Nunca presiones ni inventes urgencia.\n" +
  (process.env.PRODUCTO_WHATSAPP === "0" ? "" : "- Un taller registrado que quiere vender un producto físico en la tienda puede publicarlo por aquí: con su WhatsApp verificado (en su panel → Verificación) escribe vender y manda las fotos. Tú no lo publicas ni le pides los datos; sólo dile que escriba la palabra vender (da igual en mayúsculas o minúsculas).\n") +
  "- Si es un taller o proveedor: el registro gratis le trae solicitudes de clientes de su zona, y quien contesta rápido gana puntos y sale antes en los avisos. Si es taller, el Cotizador empieza gratis o con la prueba de 14 días.\n" +
  GUION_TALLER +
  "- Pedido grande, empresa, compra recurrente o cliente listo para comprar: temperatura caliente y avisa al equipo para que una persona cierre.\n\n" +
  "Reglas que no se rompen:\n" +
  "- Usa SÓLO los datos y productos de abajo. Nunca inventes precios de productos o piezas, descuentos, existencias, tiempos de entrega, costos de envío ni capacidades. El precio de un producto está en su liga; el de una pieza a la medida lo dan los talleres al cotizar (salvo el aproximado que calcula el sistema, ver «estimado» abajo).\n" +
  "- Los únicos precios que puedes decir son los de los planes del Cotizador escritos abajo.\n" +
  "- tipo = pasar_a_persona si: queja, problema con un pedido, pago o envío, factura, piden hablar con alguien, quieren negociar o un trato especial, o no se puede contestar con estos datos. En respuesta dile que una persona del equipo le contesta en breve (y si falta, pídele el dato que ayude: qué pieza, cuántas, ciudad).\n" +
  "- tipo = ignorar sólo para stickers o spam, o para «ok»/«gracias» cuando tu mensaje anterior ya fue la despedida (respuesta vacía). Con tipo responder, respuesta nunca va vacía.\n" +
  "- temperatura: caliente = quiere comprar o cotizar ya, pidió precio de algo concreto con cantidad, es empresa o pedido grande, o quiere contratar un plan; tibio = interesado con dudas; frio = sólo curiosea.\n" +
  "- avisar_equipo = true cuando está caliente o pasas a persona. resumen_para_equipo: quién es, qué necesita, datos que dio y qué le ofreciste, en 2 a 3 líneas.\n" +
  "- perfil: llena lo que ya se sabe de la conversación (vacío si no se sabe).\n\n" +
  "Registrar la solicitud por el cliente (más rápido que mandarlo al formulario):\n" +
  "- Si necesita una pieza fabricada a la medida (fabricacion) o un producto que la tienda NO tiene en la lista de abajo, como insertos, portaherramientas, fresas especiales o material (suministro), regístrale la solicitud tú: llena «solicitud».\n" +
  "- Antes de llenarla, asegúrate de tener qué es (con medidas o especificación técnica: por ejemplo «barra de mandrinar para insertos APMT 1604, zanco 25 mm, largo 250 mm») y la cantidad. Si falta, pregúntalo en UNA pregunta. La ciudad, la fecha y su nombre ayudan; pregúntalos sólo si no alarga la plática.\n" +
  "- descripcion: lo que necesita en palabras técnicas claras (mínimo una oración completa). Lo que no sepas, vacío.\n" +
  "- Al llenarla, en respuesta dile que ya registraste su solicitud y que HETNA le buscará el taller o proveedor indicado con los mejores precios; no escribas folio ni liga (los pone el sistema). Sólo una solicitud por necesidad: si ya se registró en esta plática, solicitud = null.\n\n" +
  "Cuando el cliente ya quedó atendido y se despide o agradece: agradécele y, si están abajo, invítalo a dejar su opinión sincera y a seguirnos para enterarse de ofertas y planos gratis (con esas ligas). No ofrezcas nada a cambio de la opinión.\n" +
  (process.env.SOLICITUD_RESENA_GOOGLE ? `Liga para opinar en Google: ${process.env.SOLICITUD_RESENA_GOOGLE}\n` : "") +
  (process.env.SOLICITUD_SEGUIR ? `Dónde seguirnos: ${String(process.env.SOLICITUD_SEGUIR).split("|").join(" · ")}\n` : "") +
  "\n" +
  REGLAS_ESTIMADO + catalogoEstimado() + "\n\n" +
  "Datos de HETNA (lo único que puedes afirmar):\n- " + catalogo.join("\n- ") +
  NOTA_AUDIO + NOTA_ARCHIVOS + NOTA_LLAMADAS_IDIOMA()

const SISTEMA_CLIENTE = (productos: { nombre: string; liga: string }[], perfil: any, pedidos: PedidoAnterior[] = [], cuenta = "") =>
  "Productos de la tienda que coinciden con la conversación (con número para elegir):\n" + require("./whatsapp-tienda").textoProductosChat(productos as any) +
  "\nCarrito: si el cliente quiere comprar productos de esta lista, pon en carrito los números y cantidades (sólo de esta lista y que no estén AGOTADOS); el sistema arma el carrito y agrega abajo el resumen con precios y la liga para pagar, así que no escribas precios ni ligas de carrito. Si pide una cotización formal o un PDF para su empresa, pon además carrito.pdf = true y el sistema le manda el PDF. " +
  "Si quiere algo que está AGOTADO, ofrécele avisarle por aquí cuando vuelva a haber y, si acepta, pon su número de la lista en avisar_existencia." +
  (perfil ? `\n\nLo que ya sabemos de este cliente: ${JSON.stringify(perfil)}` : "") +
  (pedidos.length
    ? textoPedidos(pedidos) +
      "\nRepetir un pedido: si pide volver a pedir algo («otras 200 como la vez pasada», «lo mismo que en octubre», «repetir»), pon en repetir_folio el folio de la lista que corresponde y en respuesta dile que abajo va su pedido ya lleno para que confirme la cantidad y lo mande (no escribas ninguna liga: la pone el sistema). Si no está claro cuál, pregúntale cuál de los de la lista (por su descripción) y deja repetir_folio en null. Nunca inventes folios ni pedidos que no estén en la lista. Un cliente que repite es caliente."
    : "") +
  cuenta

// Audios (lib/whatsapp-voz): llegan transcritos con 🎤 y, cuando conviene, la
// respuesta también se manda como nota de voz.
// Llamadas (lib/agenda-llamadas) e idioma
const NOTA_LLAMADAS_IDIOMA = () =>
  (require("./agenda-llamadas").agendaLista()
    ? "\n\nLlamada con Vladimir: si el cliente o el taller está interesado y prefiere hablar, o es una empresa con un pedido grande, ofrécele una llamada: pon llamada.accion = ofrecer_horarios y el sistema agrega abajo los horarios libres numerados (no escribas horarios tú). " +
      "Cuando elija uno de esos horarios (por número o por el día y la hora), pon llamada.accion = agendar y llamada.opcion con su número; el sistema la aparta y confirma. En llamada.tema resume en una línea de qué quiere hablar. Si no quiere llamada, llamada = null.\n"
    : "\n\nLlamada con Vladimir: si prefiere hablar, pregúntale a qué hora le acomoda que Vladimir le marque y pon llamada.accion = ofrecer_horarios con el tema en llamada.tema; el sistema le avisa a Vladimir (no prometas una hora exacta).\n") +
  "Idioma: contesta en el idioma en que te escribe el cliente. Si escribe en inglés, contesta en inglés y en las ligas de la tienda cambia /mx/ por /us/ (la tienda de Estados Unidos)."
// Archivos (lib/whatsapp-archivo-ia): llegan como «(Envió el archivo …: lo que se ve)»
const NOTA_ARCHIVOS =
  "\n\nArchivos: «(Envió el archivo …)» trae lo que el sistema vio en la foto, PDF o DXF. Si es un producto, búscalo en la lista de la tienda (por código o nombre) y ofrécelo; si no está, ofrece registrar una solicitud de suministro. " +
  "Si es un plano o una pieza, usa esas medidas, material y cantidad para el precio aproximado (estimado) y pregunta sólo lo que falte; el archivo se pega solo a la solicitud cuando la registres. Si la lectura dice algo que no cuadra con lo que dice el cliente, confírmalo con él."
const NOTA_AUDIO =
  "\n\nAudios: los mensajes que empiezan con 🎤 son notas de voz del cliente, ya pasadas a texto (puede haber palabras mal entendidas; si algo no cuadra, pregúntalo). " +
  "Cuando el cliente habla por audio, o es el primer contacto de un taller, tu respuesta también se le manda como nota de voz: escríbela como se platica, con frases cortas, sin listas; las ligas van escritas y no se leen en voz alta, así que menciónalas como «te dejo la liga aquí abajo»."

let ia: Anthropic | null = null
export async function redactar(historia: { rol: string; texto: string }[], productos: { nombre: string; liga: string }[], perfil: any, pedidos: PedidoAnterior[] = [], cuenta = "") {
  ia ??= new Anthropic()
  // La conversación como turnos: cliente = user; agente y equipo = assistant
  const turnos: any[] = []
  for (const m of historia) {
    const role = m.rol === "cliente" ? "user" : "assistant"
    const texto = m.rol === "equipo" ? `(Respondió una persona del equipo) ${m.texto}` : m.rol === "aviso" ? `(Mensaje automático de novedades que le mandó HETNA) ${m.texto}` : m.texto
    if (turnos.length && turnos[turnos.length - 1].role === role) turnos[turnos.length - 1].content += `\n${texto}`
    else turnos.push({ role, content: texto })
  }
  while (turnos.length && turnos[0].role !== "user") turnos.shift()
  if (!turnos.length || turnos[turnos.length - 1].role !== "user") return null
  const resp = await ia.beta.messages.create({
    ...modeloIA(IA_MODELO_WHATSAPP()),
    max_tokens: 1200,
    output_config: { effort: "medium", format: { type: "json_schema", schema: ESQUEMA } },
    system: [
      { type: "text", text: SISTEMA_FIJO(catalogoVentas()), cache_control: { type: "ephemeral" } },
      { type: "text", text: SISTEMA_CLIENTE(productos, perfil, pedidos, cuenta) },
    ],
    messages: turnos,
  } as any)
  if (resp.stop_reason === "refusal") return { tipo: "pasar_a_persona", respuesta: "", perfil: null, temperatura: "tibio", avisar_equipo: true, resumen_para_equipo: "La IA no pudo contestar este mensaje." }
  return JSON.parse(resp.content.filter((b: any) => b.type === "text").map((b: any) => b.text).join(""))
}

/**
 * Le pone ?wa=N a la liga de «Solicitar cotización»: con eso la tarjeta que arma
 * WhatsApp muestra uno de los anuncios del espacio «vista_whatsapp» (se turnan;
 * ver apps/storefront/src/lib/publicidad/vista-previa.ts). Sin anuncios sale la
 * imagen de siempre.
 */
export function conVistaPublicidad(texto: string, n = Math.floor(Math.random() * 1000)) {
  const base = STORE_URL.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
  return String(texto || "").replace(new RegExp(`${base}/mx/cotizar(\\?[^\\s]*[^\\s.,)])?(?=[\\s).,]|$)`, "g"), (_m, q) =>
    `${STORE_URL}/mx/cotizar${q ? `${q}&` : "?"}wa=${n}`
  )
}

const turnos = new Map<string, ReturnType<typeof setTimeout>>()
const RESPALDO = `Gracias por escribir a HETNA CNC. En un momento una persona del equipo le atiende. Mientras, puede ver la tienda en ${STORE_URL}/mx o pedir gratis la cotización de la pieza que necesita en ${STORE_URL}/mx/cotizar.`

/**
 * ¿Le toca al agente? (encendido, IA, sin pausa por humano, sin pasar el tope).
 * Si sí, guarda el mensaje, regresa true y contesta unos segundos después
 * (para juntar mensajes seguidos).
 */
/** Los avisos que llegaron después del último mensaje del cliente se ponen antes de sus mensajes finales. */
export function ordenarParaIA<T extends { rol: string }>(historia: T[]): T[] {
  const h = [...historia]
  const finales: T[] = []
  while (h.length && h[h.length - 1].rol === "aviso") finales.unshift(h.pop() as T)
  if (!finales.length) return h
  let k = h.length
  while (k > 0 && h[k - 1].rol === "cliente") k--
  h.splice(k, 0, ...finales)
  return h
}

/** Número con el que el Agente platica: México (52 + 10) o Estados Unidos y Canadá (1 + 10). */
export function numeroChat(n: string) {
  const mx = normalizarNumero(n)
  if (mx) return mx
  const d = String(n || "").replace(/\D/g, "")
  return /^1[2-9]\d{9}$/.test(d) ? d : null
}

export async function intentarResponder(knex: any, m: { numero: string; texto?: string; tipo?: string }, logger?: any) {
  const texto = String(m.texto || "").trim()
  const numero = numeroChat(m.numero)
  if (!numero || !whatsappListo() || !iaSocial()) return false
  if (!(await botActivo(knex))) return false
  await asegurar(knex)
  const f = await knex(T_CHAT).where({ numero }).first()
  if (f?.pausa_hasta && new Date(f.pausa_hasta).getTime() > Date.now()) {
    if (texto) {
      await guardarMsg(knex, numero, "cliente", texto) // para que el agente tenga el contexto al volver
      await escribioWhatsapp(knex, numero, texto).catch((e: Error) => logger?.warn?.(`[whatsapp-agente] caso: ${e.message}`))
    }
    return false
  }
  const hoy = new Date().toISOString().slice(0, 10)
  if (f?.dia === hoy && (f.respuestas || 0) >= TOPE_DIA_NUMERO) return false
  if (!texto) return m.tipo === "imagen" ? false : true
  if (!f) await knex(T_CHAT).insert({ numero, created_at: new Date(), updated_at: new Date() }).onConflict("numero").ignore()
  await guardarMsg(knex, numero, "cliente", texto)
  const previo = turnos.get(numero)
  if (previo) clearTimeout(previo)
  turnos.set(numero, setTimeout(() => {
    turnos.delete(numero)
    void contestar(knex, numero, logger)
  }, ESPERA_MS))
  return true
}

async function contestar(knex: any, numero: string, logger?: any) {
  try {
    const f = await knex(T_CHAT).where({ numero }).first()
    if (f?.pausa_hasta && new Date(f.pausa_hasta).getTime() > Date.now()) return
    const historia = (await knex(T_MSG).where({ numero }).where("created_at", ">=", knex.raw("now() - interval '30 days'")).orderBy("id", "desc").limit(HISTORIA)).reverse()
    // Los avisos automáticos (propuestas, promociones) no cuentan: lo que importa es si el cliente espera respuesta
    const platica = historia.filter((x: any) => x.rol !== "aviso")
    if (!platica.length || platica[platica.length - 1].rol !== "cliente") return
    const textoCliente = historia.filter((x: any) => x.rol === "cliente").slice(-4).map((x: any) => x.texto).join(" ")
    const productos = await require("./whatsapp-tienda").productosConOferta(contenedor, await productosParecidos(knex, textoCliente).catch(() => []))
    let pdfPendiente: { base64: string; nombre: string; folio: string } | null = null
    const pedidos = await pedidosDelNumero(knex, numero).catch(() => [])
    let r: any
    try {
      // Lo que sabemos de su cuenta: perfil del taller, carrito, solicitudes (lib/agente-cuenta)
      const { leerCuenta, textoCuenta } = require("./agente-cuenta")
      const cuenta = textoCuenta(await leerCuenta(knex, numero, contenedor).catch(() => ({})))
      // Lo que aprendió de pláticas anteriores (lib/agente-mejora)
      const { leccionesAgente } = require("./agente-mejora")
      const lecciones = await leccionesAgente(knex).catch(() => "")
      // Los avisos que llegaron después del último mensaje del cliente van antes de ese mensaje:
      // el Agente los ve, pero la plática sigue terminando con el cliente (redactar lo exige)
      r = await redactar(ordenarParaIA(historia), productos, f?.perfil || null, pedidos, cuenta + lecciones)
    } catch (e) {
      // Sin IA (sin saldo, caída): el cliente no se queda sin respuesta y el dueño se entera
      const msg = (e as Error).message || ""
      logger?.warn?.(`[whatsapp-agente] IA: ${msg.slice(0, 200)}`)
      if (historia.filter((x: any) => x.rol === "agente").slice(-1)[0]?.texto === RESPALDO) return
      r = { tipo: "pasar_a_persona", respuesta: RESPALDO, perfil: null, temperatura: null, avisar_equipo: true, resumen_para_equipo: /credit balance/i.test(msg) ? "⚠️ El agente no pudo contestar: la cuenta de la IA (Anthropic) no tiene saldo." : "⚠️ El agente no pudo contestar: la IA falló." }
    }
    if (!r) return
    const hoy = new Date().toISOString().slice(0, 10)
    await knex(T_CHAT).where({ numero }).update({
      perfil: r.perfil ? JSON.stringify(r.perfil) : f?.perfil ? JSON.stringify(f.perfil) : null,
      temperatura: r.temperatura || f?.temperatura || null,
      dia: hoy,
      respuestas: f?.dia === hoy ? (f.respuestas || 0) + 1 : 1,
      ultima: new Date(),
      updated_at: new Date(),
    })
    let respuesta = String(r.respuesta || "").trim()
    // Precio aproximado: el número y el texto los pone el código, nunca la IA
    if (r.tipo === "responder" && r.estimado?.pedir) {
      const est = calcularEstimado(r.estimado)
      respuesta = [est.texto, respuesta].filter(Boolean).join("\n\n")
      if (est.ok) {
        r.temperatura = "caliente"
        r.avisar_equipo = true
        r.resumen_para_equipo = `${r.resumen_para_equipo || ""} · Le dimos un aproximado: ${est.resumen}`.replace(/^ · /, "")
      }
    }
    // Repetir pedido: la liga la pone el código y sólo para un folio de ESTE número
    const repetir = r.tipo === "responder" && r.repetir_folio ? pedidos.find((p) => p.folio === String(r.repetir_folio).trim().toUpperCase()) : null
    if (repetir) {
      respuesta = `${respuesta}\n\nTu pedido ${repetir.folio} ya lleno, sólo confirma la cantidad y envíalo: ${ligaRepetir(repetir)}`.trim()
      r.temperatura = "caliente"
      r.avisar_equipo = true
      r.resumen_para_equipo = `${r.resumen_para_equipo || ""} · Quiere repetir ${repetir.folio} (${repetir.resumen}); le mandamos la liga.`.replace(/^ · /, "")
    }
    // Carrito (y PDF) con productos de la lista: ofertas, precios y liga los pone el código (lib/whatsapp-tienda)
    if (r.tipo === "responder" && r.carrito?.items?.length) {
      const tiendaWa = require("./whatsapp-tienda")
      const renglones = r.carrito.items
        .map((it: any) => ({ p: productos.find((x: any) => x.n === Number(it.n)), cantidad: it.cantidad }))
        .filter((x: any) => x.p?.oferta_id && x.p.disponible)
        .map((x: any) => ({ oferta_id: x.p.oferta_id, cantidad: x.cantidad }))
      const armado = renglones.length ? await tiendaWa.armarCarrito(knex, renglones, logger) : null
      if (armado) {
        respuesta = `${respuesta}\n\nSu carrito ya está listo:\n${tiendaWa.textoCarrito(armado.carrito)}\n\nPara pagar (pago protegido): ${armado.liga}`.trim()
        r.temperatura = "caliente"
        if (r.carrito.pdf) {
          try {
            const folio = tiendaWa.folioCotizacion()
            const pdf = await tiendaWa.pdfCotizacion(armado.carrito, { folio, nombre: r.perfil?.nombre, liga: armado.liga })
            pdfPendiente = { base64: pdf.toString("base64"), nombre: `Cotizacion-HETNA-${folio}.pdf`, folio }
            respuesta = `${respuesta}\n\nLe envío también la cotización formal en PDF (folio ${folio}).`
          } catch (e) {
            logger?.warn?.(`[whatsapp-agente] PDF: ${(e as Error).message}`)
          }
        }
      } else respuesta = `${respuesta}\n\nNo pude armar el carrito en este momento; puede agregar los productos desde sus ligas.`.trim()
    }
    // Llamada con Vladimir: horarios y cita los pone el código (lib/agenda-llamadas)
    if (r.tipo === "responder" && r.llamada?.accion) {
      const ag = require("./agenda-llamadas")
      const p = r.perfil || f?.perfil || {}
      const tema = String(r.llamada.tema || r.resumen_para_equipo || p.necesidad || "").slice(0, 300)
      const ofrecer = async (previo = "") => {
        const libres = await ag.horariosLibres(3)
        if (!libres.length) return false
        await knex(T_CHAT).where({ numero }).update({ horarios: JSON.stringify(libres.map((d: Date) => d.toISOString())) })
        respuesta = `${respuesta}${previo}\n\nHorarios para que Vladimir le llame (unos ${Number(process.env.AGENDA_MINUTOS || 15)} minutos):\n${libres.map((d: Date, i: number) => `${i + 1}. ${ag.textoHorario(d)}`).join("\n")}\n¿Cuál le acomoda?`.trim()
        return true
      }
      try {
        if (!ag.agendaLista()) {
          r.avisar_equipo = true
          r.resumen_para_equipo = `📞 Quiere una llamada. ${tema}`.trim()
        } else if (r.llamada.accion === "ofrecer_horarios") {
          if (!(await ofrecer())) {
            r.avisar_equipo = true
            r.resumen_para_equipo = `📞 Quiere una llamada (no hubo horarios libres). ${tema}`.trim()
            respuesta = `${respuesta}\n\nLe pido a Vladimir que le marque; ¿a qué hora le acomoda?`.trim()
          }
        } else if (r.llamada.accion === "agendar") {
          const lista = (Array.isArray(f?.horarios) ? f.horarios : []) as string[]
          const elegido = lista[Number(r.llamada.opcion) - 1]
          const cita = elegido ? await ag.agendarLlamada(new Date(elegido), { numero, nombre: p.nombre, tema }) : { ok: false, motivo: "sin_opcion" }
          if (cita.ok) {
            await knex(T_CHAT).where({ numero }).update({ horarios: null })
            respuesta = `${respuesta}\n\nListo, quedó su llamada el ${ag.textoHorario(new Date(elegido))}. Vladimir le marca a este número.`.trim()
            r.temperatura = "caliente"
            await mandarPrivado(knex, { texto: `📞 Llamada agendada por el Agente: ${ag.textoHorario(new Date(elegido))}\n+${numero}${p.nombre ? ` · ${p.nombre}` : ""}\n${tema}\nhttps://wa.me/${numero}` }).catch(() => null)
          } else await ofrecer(cita.motivo === "ocupado" ? "\n\nEse horario se acaba de ocupar." : "")
        }
      } catch (e) {
        logger?.warn?.(`[whatsapp-agente] agenda: ${(e as Error).message}`)
        r.avisar_equipo = true
        r.resumen_para_equipo = `📞 Quiere una llamada (no se pudo usar el calendario). ${tema}`.trim()
        respuesta = `${respuesta}\n\nLe pido a Vladimir que le marque; ¿a qué hora le acomoda?`.trim()
      }
    }
    // Costos del taller: se juntan y, con lo mínimo, te llegan por Telegram para cargarlos en su Cotizador
    if (r.costos_taller && Object.values(r.costos_taller).some((v: any) => String(v || "").trim())) {
      const antes = (f?.costos_taller || {}) as Record<string, string>
      const juntos: Record<string, string> = { ...antes }
      for (const [k, v] of Object.entries(r.costos_taller)) if (String(v || "").trim()) juntos[k] = String(v).trim().slice(0, 200)
      await knex(T_CHAT).where({ numero }).update({ costos_taller: JSON.stringify(juntos) })
      const minimo = ["maquina", "costo_maquina", "horas_mes", "margen"].every((k) => juntos[k])
      if (minimo && !f?.costos_enviados_en) {
        await knex(T_CHAT).where({ numero }).update({ costos_enviados_en: new Date() })
        const p = r.perfil || f?.perfil || {}
        await mandarPrivado(knex, {
          texto:
            `🧮 Costos de un taller para su Cotizador (juntados por el Agente)\n+${numero}${p.nombre ? ` · ${p.nombre}` : ""}${p.ciudad ? ` · ${p.ciudad}` : ""}\n` +
            `Máquina: ${juntos.maquina}\nCosto de la máquina: ${juntos.costo_maquina}\nHoras al mes: ${juntos.horas_mes}\n` +
            `Sueldo del operador: ${juntos.sueldo_operador || "—"}\nMargen: ${juntos.margen}\nMateriales: ${juntos.materiales || "—"}\n\n` +
            `Cárgalos en su Cotizador y avísale: https://wa.me/${numero}`,
        }).catch(() => null)
      }
    }
    // Avísame cuando haya (producto agotado de la lista)
    if (r.tipo === "responder" && r.avisar_existencia) {
      const p = productos.find((x: any) => x.n === Number(r.avisar_existencia))
      if (p && !p.disponible && (await require("./whatsapp-tienda").pedirAvisoExistencia(knex, numero, p.id).catch(() => false)))
        respuesta = `${respuesta}\n\nListo: le aviso por aquí en cuanto vuelva a haber *${p.nombre}*.`.trim()
    }
    // Solicitud registrada por el agente: folio y liga los pone el código
    if (r.tipo === "responder" && r.solicitud) {
      const { crearSolicitudWhatsapp, datosSuficientes } = require("./solicitud-desde-whatsapp")
      if (datosSuficientes(r.solicitud)) {
        const reg = await crearSolicitudWhatsapp(knex, logger, numero, { ...r.solicitud, nombre: r.solicitud.nombre || r.perfil?.nombre || "" }).catch((e: Error) => {
          logger?.warn?.(`[whatsapp-agente] no se registró la solicitud: ${e.message}`)
          return null
        })
        if (reg) {
          respuesta = `${respuesta}\n\n${reg.nueva ? "Su solicitud quedó registrada con el folio" : "Ya tiene registrada su solicitud"} *${reg.folio}*. Aquí puede ver y comparar las propuestas que lleguen: ${reg.liga}`.trim()
          r.temperatura = "caliente"
        }
      }
    }
    respuesta = conVistaPublicidad(respuesta)
    if (r.tipo === "ignorar" && !respuesta) return
    if (!respuesta) {
      // Sin texto de la IA: sólo se contesta si pasa a una persona (nunca un «gracias» suelto)
      if (r.tipo !== "pasar_a_persona") return
      respuesta = "Gracias por escribir. Una persona del equipo de HETNA le atenderá en breve por este medio."
    }
    await enviarTexto(numero, respuesta.slice(0, 3400))
    await guardarMsg(knex, numero, "agente", respuesta)
    if (pdfPendiente) {
      const { enviarDocumento } = require("./whatsapp")
      await enviarDocumento(numero, pdfPendiente.base64, pdfPendiente.nombre, `Cotización ${pdfPendiente.folio} · HETNA CNC`).catch((e: Error) => logger?.warn?.(`[whatsapp-agente] no se mandó el PDF: ${e.message}`))
    }
    // Nota de voz con la misma idea (sin ligas) cuando conviene: contestó con audio
    // o es el primer contacto de un taller (lib/whatsapp-voz). Después del texto.
    {
      const { motivoVoz, mandarNotaVoz } = require("./whatsapp-voz")
      const motivo = motivoVoz({ ultimoCliente: platica[platica.length - 1]?.texto, quien: r.perfil?.quien || f?.perfil?.quien, yaBienvenida: !!f?.voz_bienvenida_en })
      if (motivo && r.tipo === "responder") void mandarNotaVoz(knex, numero, respuesta, motivo, logger)
    }
    // Aviso al dueño: cliente caliente o que necesita a una persona (no más de uno cada 6 h por chat, salvo pasar a persona)
    const reciente = f?.avisado_en && Date.now() - new Date(f.avisado_en).getTime() < 6 * 3_600_000
    if (r.tipo === "pasar_a_persona" || (r.avisar_equipo && !reciente)) {
      if (r.tipo === "pasar_a_persona") await knex(T_CHAT).where({ numero }).increment("pasados", 1)
      await knex(T_CHAT).where({ numero }).update({ avisado_en: new Date() })
      const p = r.perfil || {}
      // Con folio y fecha límite, para que no se pierda en Telegram
      const caso =
        r.tipo === "pasar_a_persona"
          ? await registrarCaso(knex, {
              origen: "whatsapp",
              clave: `whatsapp:${numero}`,
              titulo: `WhatsApp de ${p.nombre || `+${numero}`}`,
              detalle: `${r.resumen_para_equipo || p.necesidad || ""}\n\nÚltimo mensaje: «${platica[platica.length - 1].texto.slice(0, 1000)}»`.trim(),
              contacto_nombre: p.nombre,
              contacto_tel: numero,
            }).catch((e: Error) => void logger?.warn?.(`[whatsapp-agente] no se abrió el caso: ${e.message}`))
          : null
      const icono = r.tipo === "pasar_a_persona" ? "🙋" : "🔥"
      await mandarPrivado(knex, {
        texto:
          `${icono} WhatsApp: ${r.tipo === "pasar_a_persona" ? "necesita a una persona" : "cliente caliente"}${caso?.caso ? ` · ${folioCaso(caso.caso.folio)}` : ""}\n` +
          `+${numero}${p.nombre ? ` · ${p.nombre}` : ""}${p.ciudad ? ` · ${p.ciudad}` : ""}\n` +
          `${r.resumen_para_equipo || p.necesidad || ""}\n\n` +
          `Último mensaje: «${platica[platica.length - 1].texto.slice(0, 400)}»\n` +
          `Le contestamos: «${respuesta.slice(0, 400)}»\n\n` +
          `Escríbele desde el celular de HETNA: https://wa.me/${numero} (el agente se calla 12 h en ese chat cuando escribes).`,
      }).catch(() => null)
    }
  } catch (e) {
    logger?.warn?.(`[whatsapp-agente] ${numero}: ${(e as Error).message}`)
  }
}

/** Para el panel. */
export async function resumenBot(knex: any) {
  await asegurar(knex)
  const hoy = new Date().toISOString().slice(0, 10)
  const r = await knex(T_CHAT).where({ dia: hoy }).sum({ n: "respuestas" }).count({ chats: "*" }).first().catch(() => null)
  const p = await knex(T_CHAT).sum({ n: "pasados" }).first().catch(() => null)
  const calientes = await knex(T_CHAT).where({ temperatura: "caliente" }).where("updated_at", ">=", knex.raw("now() - interval '7 days'")).count({ n: "*" }).first().catch(() => null)
  return { activo: await botActivo(knex), ia: iaSocial(), ia_motivo: iaSocial() ? null : motivoSinIa(), respuestas_hoy: Number(r?.n || 0), chats_hoy: Number(r?.chats || 0), pasados: Number(p?.n || 0), calientes_7d: Number(calientes?.n || 0) }
}
