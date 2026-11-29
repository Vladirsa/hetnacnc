// Preguntas y respuestas públicas y opiniones de talleres en el catálogo de maquinaria.
//   - Preguntas: cualquiera pregunta en la página del modelo; se avisa por correo a los
//     vendedores que lo ofrecen y la pregunta sólo se ve en público cuando un vendedor la
//     responde (así no se publica nada sin revisar). Al responder, le llega al que preguntó.
//   - Opiniones: sólo talleres con cuenta en HETNA (panel del vendedor), una por modelo,
//     de 1 a 5 estrellas. "Taller verificado" si el taller pasó la verificación
//     (seller.metadata.verificado). HETNA puede ocultar cualquiera desde el dashboard.
import { randomBytes } from "crypto"

import { sendEmail } from "../resend"
import { STORE_URL, VENDOR_URL, boton, esc, marco } from "../licitacion"

export const T_PREGUNTA = "hetna_maquina_pregunta"
export const T_OPINION = "hetna_maquina_opinion"
const CORREO = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/
const id = (p: string) => `${p}_${Date.now().toString(36)}${randomBytes(3).toString("hex")}`

export class ErrorComunidad extends Error {
  constructor(public status: number, m: string) { super(m) }
}

let listo = false
export async function asegurarComunidad(knex: any) {
  if (listo) return
  if (!(await knex.schema.hasTable(T_PREGUNTA))) {
    await knex.schema.createTable(T_PREGUNTA, (t: any) => {
      t.text("id").primary()
      t.text("product_id").notNullable().index()
      t.text("nombre").notNullable()
      t.text("email").notNullable()
      t.text("pregunta").notNullable()
      t.text("respuesta").nullable()
      t.text("respondio_seller_id").nullable()
      t.text("respondio_nombre").nullable()
      t.text("estado").notNullable().defaultTo("pendiente") // pendiente | respondida | oculta
      t.text("ip").nullable()
      t.timestamp("created_at", { useTz: true }).notNullable().defaultTo(knex.fn.now())
      t.timestamp("respondida_en", { useTz: true }).nullable()
    })
  }
  if (!(await knex.schema.hasTable(T_OPINION))) {
    await knex.schema.createTable(T_OPINION, (t: any) => {
      t.text("id").primary()
      t.text("product_id").notNullable().index()
      t.text("seller_id").notNullable()
      t.text("taller").notNullable()
      t.integer("estrellas").notNullable()
      t.text("texto").notNullable()
      t.boolean("verificado").notNullable().defaultTo(false)
      t.text("estado").notNullable().defaultTo("visible") // visible | oculta
      t.timestamp("created_at", { useTz: true }).notNullable().defaultTo(knex.fn.now())
      t.unique(["product_id", "seller_id"])
    })
  }
  listo = true
}

/** Lo público de un modelo: preguntas respondidas, opiniones visibles y el promedio. */
export async function comunidadModelo(knex: any, productId: string) {
  await asegurarComunidad(knex)
  const [preguntas, opiniones] = await Promise.all([
    knex(T_PREGUNTA).where({ product_id: productId, estado: "respondida" }).orderBy("respondida_en", "desc").limit(50)
      .select("id", "nombre", "pregunta", "respuesta", "respondio_nombre", "created_at", "respondida_en"),
    knex(T_OPINION).where({ product_id: productId, estado: "visible" }).orderBy("created_at", "desc").limit(50)
      .select("id", "taller", "estrellas", "texto", "verificado", "created_at"),
  ])
  const promedio = opiniones.length ? opiniones.reduce((s: number, o: any) => s + Number(o.estrellas), 0) / opiniones.length : null
  return {
    preguntas: preguntas.map((p: any) => ({ ...p, nombre: String(p.nombre).split(/\s+/)[0] })), // sólo el nombre de pila
    opiniones,
    calificacion: promedio != null ? { promedio: Math.round(promedio * 10) / 10, total: opiniones.length } : null,
  }
}

/** Pregunta pública: se guarda pendiente y se avisa a los vendedores del modelo. */
export async function preguntar(scope: any, knex: any, logger: any, b: { product_id?: string; nombre?: string; email?: string; pregunta?: string }, ip: string) {
  await asegurarComunidad(knex)
  const nombre = String(b.nombre || "").trim().slice(0, 80)
  const email = String(b.email || "").trim().toLowerCase().slice(0, 200)
  const pregunta = String(b.pregunta || "").trim().slice(0, 800)
  if (nombre.length < 2) throw new ErrorComunidad(400, "Escribe tu nombre.")
  if (!CORREO.test(email)) throw new ErrorComunidad(400, "Escribe un correo válido para avisarte de la respuesta.")
  if (pregunta.length < 8) throw new ErrorComunidad(400, "Escribe tu pregunta.")
  // Nada de datos de contacto en una pregunta pública
  if (/\b\d{10}\b|@|https?:\/\//.test(pregunta)) throw new ErrorComunidad(400, "No pongas teléfonos, correos ni ligas en la pregunta: el vendedor te responde aquí.")
  const desde = new Date(Date.now() - 86_400_000)
  const n = await knex(T_PREGUNTA).where("created_at", ">", desde).andWhere((q: any) => q.where({ email }).orWhere({ ip })).count("* as n").first()
  if (Number(n?.n || 0) >= 10) throw new ErrorComunidad(429, "Ya hiciste muchas preguntas hoy. Intenta mañana.")

  const query = scope.resolve("query")
  const { data: prods } = await query.graph({ entity: "product", fields: ["id", "title", "handle", "status", "metadata"], filters: { id: String(b.product_id || "") } as any })
  const p = (prods as any[])[0]
  if (!p?.metadata?.maquina || p.status !== "published") throw new ErrorComunidad(404, "No encontramos esa máquina.")
  await knex(T_PREGUNTA).insert({ id: id("mqp"), product_id: p.id, nombre, email, pregunta, ip })

  const { data: ofertas } = await query.graph({ entity: "offer", fields: ["seller.email", "seller.name"], filters: { product_id: p.id } as any })
  const correos = [...new Set((ofertas as any[]).map((o) => String(o.seller?.email || "")).filter((c) => CORREO.test(c)))]
  for (const c of correos) {
    await sendEmail({
      to: c,
      subject: `Pregunta sobre ${p.title}`,
      html: marco(`Te preguntan sobre ${p.title}`, `<p style="white-space:pre-wrap;background:#FAF6EF;padding:10px;border-radius:8px">${esc(pregunta)}</p><p>Respóndela desde tu panel: la respuesta queda pública en la ficha y le avisamos a quien preguntó. Las preguntas respondidas ayudan a vender.</p>${boton("Responder", `${VENDOR_URL}/maquinas`)}`),
    }).catch((e) => logger.warn(`[maquinas] aviso de pregunta falló: ${(e as Error).message}`))
  }
  return { ok: true }
}

/** Preguntas pendientes de los modelos que ofrece el vendedor. */
export async function preguntasDelVendedor(scope: any, knex: any, sellerId: string) {
  await asegurarComunidad(knex)
  const query = scope.resolve("query")
  const { data: ofertas } = await query.graph({ entity: "offer", fields: ["product_id", "product.title", "product.handle", "product.metadata"], filters: { seller_id: sellerId } as any })
  const prods = new Map((ofertas as any[]).filter((o) => o.product?.metadata?.maquina).map((o) => [o.product_id, o.product]))
  if (!prods.size) return []
  const filas = await knex(T_PREGUNTA).whereIn("product_id", [...prods.keys()]).whereIn("estado", ["pendiente", "respondida"]).orderBy("created_at", "desc").limit(100)
    .select("id", "product_id", "nombre", "pregunta", "respuesta", "respondio_nombre", "estado", "created_at")
  return filas.map((f: any) => ({ ...f, titulo: prods.get(f.product_id)?.title, nombre: String(f.nombre).split(/\s+/)[0] }))
}

export async function responder(scope: any, knex: any, logger: any, sellerId: string, preguntaId: string, respuesta: string) {
  await asegurarComunidad(knex)
  const r = String(respuesta || "").trim().slice(0, 1500)
  if (r.length < 3) throw new ErrorComunidad(400, "Escribe la respuesta.")
  const p = await knex(T_PREGUNTA).where({ id: preguntaId }).first()
  if (!p || p.estado === "oculta") throw new ErrorComunidad(404, "No encontramos esa pregunta.")
  const query = scope.resolve("query")
  const { data: ofertas } = await query.graph({ entity: "offer", fields: ["id", "seller.name", "product.title", "product.handle", "product.metadata"], filters: { product_id: p.product_id, seller_id: sellerId } as any })
  const o = (ofertas as any[])[0]
  if (!o) throw new ErrorComunidad(403, "Sólo responden los vendedores que ofrecen esta máquina.")
  await knex(T_PREGUNTA).where({ id: preguntaId }).update({ respuesta: r, respondio_seller_id: sellerId, respondio_nombre: o.seller?.name || "Vendedor", estado: "respondida", respondida_en: knex.fn.now() })
  const cat = o.product?.metadata?.maquina?.categoria
  await sendEmail({
    to: p.email,
    subject: `Te respondieron: ${o.product?.title}`,
    html: marco("Ya respondieron tu pregunta", `<p><b>${esc(o.seller?.name || "El vendedor")}</b> respondió sobre <b>${esc(o.product?.title || "")}</b>:</p><p style="white-space:pre-wrap;background:#FAF6EF;padding:10px;border-radius:8px">${esc(r)}</p>${boton("Ver la máquina", `${STORE_URL}/mx/maquinas/${cat}/${o.product?.handle}`)}`),
  }).catch((e) => logger.warn(`[maquinas] aviso de respuesta falló: ${(e as Error).message}`))
  return { ok: true }
}

/** Opinión de un taller (una por modelo; la vuelve a escribir si ya tenía). */
export async function opinar(scope: any, knex: any, sellerId: string, b: { product_id?: string; estrellas?: unknown; texto?: string }) {
  await asegurarComunidad(knex)
  const estrellas = Math.round(Number(b.estrellas))
  const texto = String(b.texto || "").trim().slice(0, 1200)
  if (!(estrellas >= 1 && estrellas <= 5)) throw new ErrorComunidad(400, "Elige de 1 a 5 estrellas.")
  if (texto.length < 20) throw new ErrorComunidad(400, "Cuéntanos un poco más (mínimo 20 letras): cuánto tiempo la usas y qué tal te ha ido.")
  const query = scope.resolve("query")
  const [{ data: prods }, { data: sellers }, { data: propias }] = await Promise.all([
    query.graph({ entity: "product", fields: ["id", "status", "metadata"], filters: { id: String(b.product_id || "") } as any }),
    query.graph({ entity: "seller", fields: ["id", "name", "metadata"], filters: { id: sellerId } as any }),
    query.graph({ entity: "offer", fields: ["id"], filters: { product_id: String(b.product_id || ""), seller_id: sellerId } as any }),
  ])
  const p = (prods as any[])[0]
  const s = (sellers as any[])[0]
  if (!p?.metadata?.maquina || p.status !== "published") throw new ErrorComunidad(404, "No encontramos esa máquina.")
  if ((propias as any[]).length) throw new ErrorComunidad(403, "No puedes opinar de una máquina que tú vendes.")
  const verificado = s?.metadata?.verificado === true || s?.metadata?.verificado === "true"
  const fila = { product_id: p.id, seller_id: sellerId, taller: String(s?.name || "Taller"), estrellas, texto, verificado, estado: "visible" }
  const ya = await knex(T_OPINION).where({ product_id: p.id, seller_id: sellerId }).first("id")
  if (ya) await knex(T_OPINION).where({ id: ya.id }).update({ ...fila, created_at: knex.fn.now() })
  else await knex(T_OPINION).insert({ id: id("mqo"), ...fila })
  return { ok: true, verificado }
}

/** Dashboard: lo último de preguntas y opiniones para moderar. */
export async function listaModeracion(knex: any) {
  await asegurarComunidad(knex)
  const [preguntas, opiniones] = await Promise.all([
    knex(T_PREGUNTA).orderBy("created_at", "desc").limit(100).select("id", "product_id", "nombre", "pregunta", "respuesta", "respondio_nombre", "estado", "created_at"),
    knex(T_OPINION).orderBy("created_at", "desc").limit(100).select("id", "product_id", "taller", "estrellas", "texto", "verificado", "estado", "created_at"),
  ])
  return { preguntas, opiniones }
}

export async function moderar(knex: any, tipo: "pregunta" | "opinion", itemId: string, ocultar: boolean) {
  await asegurarComunidad(knex)
  if (tipo === "pregunta") {
    const p = await knex(T_PREGUNTA).where({ id: itemId }).first("respuesta")
    if (!p) throw new ErrorComunidad(404, "No existe.")
    await knex(T_PREGUNTA).where({ id: itemId }).update({ estado: ocultar ? "oculta" : p.respuesta ? "respondida" : "pendiente" })
  } else {
    const n = await knex(T_OPINION).where({ id: itemId }).update({ estado: ocultar ? "oculta" : "visible" })
    if (!n) throw new ErrorComunidad(404, "No existe.")
  }
  return { ok: true }
}
