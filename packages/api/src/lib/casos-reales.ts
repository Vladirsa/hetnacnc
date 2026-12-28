// Trabajos reales (auditoría de mejoras del 14 nov 2026, tarea 5: confianza).
// Casos que HETNA carga desde el admin ("Trabajos reales"): foto de la pieza
// terminada, ciudad, material, tipo de trabajo y tiempo de entrega. Sólo se
// publican con permiso del cliente; la sección del sitio no aparece mientras
// no haya ninguno (nunca contenido de ejemplo como si fuera real).
//
// Desde el 28 dic 2026 el cliente también los manda solo, desde la página de su
// pedido ya entregado (lib/casos-cliente.ts): llegan aquí sin publicar.
import { STORE_URL } from "./licitacion"

export const T_CASO = "hetna_caso_real"

let listo = false
export async function asegurarCasos(knex: any) {
  if (listo) return
  if (!(await knex.schema.hasTable(T_CASO))) {
    await knex.schema.createTable(T_CASO, (t: any) => {
      t.text("id").primary()
      t.text("titulo").notNullable()
      t.text("foto_url").notNullable()
      t.text("ciudad").nullable()
      t.text("material").nullable()
      t.text("tipo_trabajo").nullable()
      t.text("tiempo_entrega").nullable()
      t.boolean("permiso_cliente").notNullable().defaultTo(false)
      t.boolean("publicado").notNullable().defaultTo(false)
      t.integer("orden").notNullable().defaultTo(0)
      t.timestamp("created_at", { useTz: true }).notNullable().defaultTo(knex.fn.now())
      t.timestamp("updated_at", { useTz: true }).notNullable().defaultTo(knex.fn.now())
    })
  }
  if (!(await knex.schema.hasColumn(T_CASO, "solicitud_id"))) {
    await knex.schema.alterTable(T_CASO, (t: any) => {
      t.text("solicitud_id").nullable().unique()
      t.text("seller_id").nullable().index()
      t.jsonb("fotos").notNullable().defaultTo("[]") // ids en hetna_caso_foto
      t.timestamp("permiso_en", { useTz: true }).nullable()
      t.text("permiso_texto").nullable() // lo que aceptó, palabra por palabra
    })
  }
  listo = true
}

const texto = (v: unknown, n: number) => {
  const s = String(v ?? "").trim().slice(0, n)
  return s || null
}

/** Valida lo que manda el admin. Devuelve el mensaje de error o los datos. */
export function leerCaso(b: any): { error: string } | { datos: Record<string, unknown> } {
  const titulo = texto(b?.titulo, 120)
  const foto_url = texto(b?.foto_url, 600)
  if (!titulo) return { error: "Escribe qué se fabricó." }
  if (!foto_url || !/^https:\/\//i.test(foto_url)) return { error: "Sube la foto de la pieza terminada." }
  const permiso = b?.permiso_cliente === true
  const publicado = b?.publicado === true
  if (publicado && !permiso) return { error: "Sólo se publica con permiso del cliente." }
  return {
    datos: {
      titulo,
      foto_url,
      ciudad: texto(b?.ciudad, 80),
      material: texto(b?.material, 80),
      tipo_trabajo: texto(b?.tipo_trabajo, 80),
      tiempo_entrega: texto(b?.tiempo_entrega, 60),
      permiso_cliente: permiso,
      publicado,
      orden: Math.max(0, Math.min(999, Number(b?.orden) || 0)),
    },
  }
}

export const urlFoto = (id: string) => `${STORE_URL}/api/resena-foto/trabajo/${id}`
export const idsFotos = (v: unknown): string[] => (Array.isArray(v) ? v : typeof v === "string" ? JSON.parse(v || "[]") : []).map(String)

/** `taller` y `handle` vienen de la tienda que lo fabricó, si el pedido fue por HETNA. */
export const casoPublico = (c: any) => ({
  id: c.id,
  titulo: c.titulo,
  foto_url: c.foto_url,
  // Las que subió el cliente (la primera es la portada); las del admin sólo traen foto_url
  fotos: idsFotos(c.fotos),
  ciudad: c.ciudad,
  material: c.material,
  tipo_trabajo: c.tipo_trabajo,
  tiempo_entrega: c.tiempo_entrega,
  taller: c.taller && c.handle ? { nombre: c.taller, handle: c.handle } : null,
})

/** Los publicados, con su taller. */
export async function casosPublicos(knex: any, limite = 60) {
  await asegurarCasos(knex)
  const filas = await knex(`${T_CASO} as c`)
    .leftJoin("seller as v", "v.id", "c.seller_id")
    .where({ "c.publicado": true, "c.permiso_cliente": true })
    .orderBy([{ column: "c.orden" }, { column: "c.created_at", order: "desc" }])
    .limit(limite)
    .select("c.*", "v.name as taller", "v.handle")
  return filas.map(casoPublico)
}
