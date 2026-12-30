// Registro PRIVADO de cada diseño digital de HETNA: de dónde salió (hecho por el
// dueño, con licencia, o no se sabe) y la huella de sus archivos para no subir dos
// veces lo mismo. Lo usa la pantalla "Subir diseños".
//
// Va en su propia tabla y NO en product.metadata: la metadata de un producto la
// puede leer cualquiera por la API de la tienda, y aquí hay datos de licencias.
import { createHash } from "crypto"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { updateProductsWorkflow } from "@medusajs/medusa/core-flows"
import { unzipSync } from "fflate"

import { uploadFile } from "./backblaze"
import { revisarArchivo } from "./archivo-seguro"

export const T_ORIGEN = "hetna_diseno_origen"
export const ORIGENES = ["propio", "licencia", "nose"] as const
export type Origen = (typeof ORIGENES)[number]
export const MAX_MB_COMPROBANTE = 10
const MAX_CONTIENE = 1000

const SKU = /^[A-Z0-9-]{4,40}$/
const EXT_DISENO = /\.(dxf|svg|dwg|ai|eps|pdf|stl|step|stp|3mf|obj|crv|crv3d|nc|tap|gcode)$/i
// Hojas que acompañan al diseño dentro de un ZIP: no son el diseño
const ACOMPANA = /licencia|license|leeme|l[eé]ame|readme|instruc/i

const knexDe = (scope: any) => scope.resolve(ContainerRegistrationKeys.PG_CONNECTION) as any

let lista = false
export async function asegurarOrigen(knex: any) {
  if (lista) return
  await knex.raw(`create table if not exists ${T_ORIGEN} (
    sku text primary key,
    product_id text,
    origen text,
    detalle text,
    comprobante_key text,
    huellas text[] not null default '{}',
    error text,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
  )`)
  await knex.raw(`create index if not exists ${T_ORIGEN}_huellas on ${T_ORIGEN} using gin (huellas)`)
  await knex.raw(`create index if not exists ${T_ORIGEN}_producto on ${T_ORIGEN} (product_id)`)
  // Paquetes: la huella de cada archivo que traen y cuántos diseños son (lib/paquete-disenos.ts)
  await knex.raw(`alter table ${T_ORIGEN} add column if not exists contiene text[]`)
  await knex.raw(`alter table ${T_ORIGEN} add column if not exists piezas integer`)
  await knex.raw(`create index if not exists ${T_ORIGEN}_contiene on ${T_ORIGEN} using gin (contiene)`)
  lista = true
}

// ---- Huellas ----------------------------------------------------------------

const sha = (b: Uint8Array | string) => createHash("sha256").update(b).digest("hex")
const baseDe = (n: string) => n.split("/").pop()!.replace(/\.[^.]+$/, "").trim().toLowerCase()

/**
 * Un diseño (aunque venga en varios formatos): la huella de cada archivo. Varios
 * diseños juntos: una sola huella del conjunto ("p:..."), para que un paquete no
 * choque con los diseños sueltos que trae.
 * La MISMA regla está en apps/admin/src/lib/huellas.ts: si cambia una, cambia la otra.
 */
export function juntarHuellas(archivos: { nombre: string; sha: string }[]): string[] {
  const shas = [...new Set(archivos.map((a) => a.sha))].sort()
  if (new Set(archivos.map((a) => baseDe(a.nombre))).size <= 1) return shas
  return [`p:${sha(shas.join(","))}`]
}

/**
 * Cuántos diseños trae un paquete: los nombres distintos, o los que hay de cada formato
 * si todos los formatos traen los mismos (gato1.dxf + corte1.stl). 0 si no es paquete.
 * La MISMA regla está en apps/admin/src/lib/huellas.ts.
 */
export function contarPiezas(nombres: string[]): number {
  const n = new Set(nombres.map(baseDe)).size
  if (n <= 1) return 0
  const porFormato = new Map<string, number>()
  for (const x of nombres) {
    const e = x.split(".").pop()!.toLowerCase()
    porFormato.set(e, (porFormato.get(e) || 0) + 1)
  }
  const cuentas = [...porFormato.values()]
  return cuentas.length > 1 && cuentas[0] > 1 && cuentas.every((c) => c === cuentas[0]) ? cuentas[0] : n
}

export type Contenido = { huellas: string[]; contiene: string[]; piezas: number }

export const huellasDe = (nombre: string, buf: Buffer) => contenidoDe(nombre, buf).huellas

/** Huellas de un archivo ya guardado. De un ZIP se ve lo de adentro, un archivo a la vez. */
export function contenidoDe(nombre: string, buf: Buffer): Contenido {
  const uno = () => ({ huellas: [sha(buf)], contiene: [], piezas: 0 })
  if (!/\.zip$/i.test(nombre)) return uno()
  const datos = new Uint8Array(buf)
  const nombres: string[] = []
  try {
    unzipSync(datos, {
      filter: (f) => {
        if (EXT_DISENO.test(f.name) && !ACOMPANA.test(f.name.split("/").pop()!) && !f.name.startsWith("__MACOSX")) nombres.push(f.name)
        return false
      },
    })
    if (!nombres.length) return uno()
    const archivos = nombres.map((n) => ({ nombre: n, sha: sha(unzipSync(datos, { filter: (f) => f.name === n })[n]) }))
    const piezas = contarPiezas(nombres)
    return { huellas: juntarHuellas(archivos), contiene: piezas ? [...new Set(archivos.map((a) => a.sha))].slice(0, MAX_CONTIENE) : [], piezas }
  } catch {
    return uno() // un ZIP que no se puede abrir aquí: al menos se reconoce el mismo ZIP
  }
}

export const limpiarHuellas = (v: unknown): string[] =>
  Array.isArray(v) ? [...new Set(v.map(String).filter((x) => /^(p:)?[0-9a-f]{64}$/.test(x)))].slice(0, 40) : []

/** Lo que trae un paquete, como lo manda la pantalla. */
export const limpiarContiene = (v: unknown): string[] =>
  Array.isArray(v) ? [...new Set(v.map(String).filter((x) => /^[0-9a-f]{64}$/.test(x)))].slice(0, MAX_CONTIENE) : []

export type Repetido = { sku: string; product_id: string; titulo: string; handle: string; estado: string }

/** Productos que ya tienen alguna de estas huellas (publicados o en borrador). */
export async function buscarRepetidos(knex: any, huellas: string[], sku = ""): Promise<Repetido[]> {
  if (!huellas.length) return []
  await asegurarOrigen(knex)
  const r = await knex.raw(
    `select o.sku, p.id as product_id, p.title as titulo, p.handle, p.status as estado
       from ${T_ORIGEN} o join product p on p.id = o.product_id and p.deleted_at is null
      where o.huellas && string_to_array(?, ' ') and o.sku <> ?
      order by o.created_at limit 5`,
    [huellas.join(" "), sku]
  )
  return r.rows
}

// ---- Origen -----------------------------------------------------------------

/** Revisa el origen antes de poner a la venta. Devuelve el error o null. */
export function revisarOrigen(b: any): string | null {
  if (b?.origen === "nose") return "Un diseño del que no se sabe el origen sólo se puede guardar como borrador."
  if (b?.origen !== "propio" && b?.origen !== "licencia") return "Elige de dónde salió el diseño."
  if (b.origen === "licencia" && String(b.origen_detalle || "").trim().length < 5) return "Escribe de quién es el diseño y dónde está la licencia."
  if (b.derechos_confirmados !== true) return "Confirma que el diseño es tuyo o que tienes derecho a venderlo."
  return null
}

const comprobanteValido = (k: unknown, sku: string) =>
  typeof k === "string" && k.startsWith(`licencias/${sku}/`) && !k.includes("..") && k.length < 200 ? k : null

/** Guarda (o completa) el registro. Lo que no se manda se queda como estaba. */
export async function guardarOrigen(
  knex: any,
  sku: string,
  d: { product_id?: string; origen?: unknown; detalle?: unknown; comprobante_key?: unknown; huellas?: string[]; contiene?: string[]; piezas?: number }
) {
  await asegurarOrigen(knex)
  const fila: Record<string, unknown> = { updated_at: new Date() }
  if (d.product_id) fila.product_id = d.product_id
  if ((ORIGENES as readonly unknown[]).includes(d.origen)) {
    fila.origen = d.origen
    fila.detalle = String(d.detalle || "").trim().slice(0, 500) || null
  }
  const c = comprobanteValido(d.comprobante_key, sku)
  if (c) fila.comprobante_key = c
  if (d.huellas?.length) fila.huellas = d.huellas
  if (d.contiene?.length && Number(d.piezas) > 1) {
    fila.contiene = d.contiene
    fila.piezas = Math.min(100000, Math.round(Number(d.piezas)))
  }
  await knex(T_ORIGEN).insert({ sku, ...fila }).onConflict("sku").merge(fila)
}

/** Licencia, factura o captura que ampara el diseño: al bucket privado. */
export async function guardarComprobante(buffer: Buffer, nombre: string, sku: string) {
  if (!SKU.test(sku)) throw new Error("Primero prepara el diseño; después agrega el comprobante.")
  const ext = (nombre.split(".").pop() || "").toLowerCase()
  if (!["pdf", "jpg", "jpeg", "png", "webp"].includes(ext)) throw new Error("El comprobante debe ser PDF, JPG, PNG o WebP.")
  const rev = await revisarArchivo(buffer, nombre)
  if (!rev.ok) throw new Error(`No se aceptó el comprobante: ${rev.motivo}.`)
  const llave = `licencias/${sku}/comprobante-${rev.sha256.slice(0, 12)}.${ext}`
  const r = await uploadFile(buffer, llave)
  if (!r.ok) throw new Error(`No se pudo guardar el comprobante: ${r.reason}`)
  return { comprobante_key: llave }
}

// ---- Borradores -------------------------------------------------------------

export type Borrador = {
  id: string
  sku: string
  titulo: string
  imagen: string | null
  origen: Origen | null
  detalle: string | null
  comprobante: boolean
  creado: string
}

/** Los diseños guardados como borrador desde "Subir diseños". */
export async function listarBorradores(knex: any): Promise<Borrador[]> {
  await asegurarOrigen(knex)
  const r = await knex.raw(
    `select p.id, o.sku, p.title as titulo, p.thumbnail as imagen, o.origen, o.detalle,
            o.comprobante_key is not null as comprobante, p.created_at as creado
       from ${T_ORIGEN} o join product p on p.id = o.product_id and p.deleted_at is null
      where p.status = 'draft' and o.origen is not null
      order by p.created_at desc limit 500`
  )
  return r.rows
}

/** Pone a la venta un borrador. No hace nada si ya está publicado. */
export async function publicarBorrador(scope: any, productId: string) {
  await updateProductsWorkflow(scope).run({ input: { selector: { id: productId, status: "draft" } as any, update: { status: "published" } as any } })
}

/** Le pone la vista 360 a un diseño que ya está en la tienda. */
export async function ponerGiro360(scope: any, sku: string, url: string) {
  const knex = knexDe(scope)
  await asegurarOrigen(knex)
  const p = await knex(`${T_ORIGEN} as o`).join("product as p", "p.id", "o.product_id").whereNull("p.deleted_at").where("o.sku", sku).first("p.id", "p.metadata")
  if (!p) throw new Error("No encontré ese diseño en la tienda.")
  await updateProductsWorkflow(scope).run({ input: { selector: { id: p.id }, update: { metadata: { ...(p.metadata || {}), giro_360: url } } } })
}

/** Quita un diseño de la venta: queda en borrador, con su origen, y se puede volver a publicar. */
export async function pasarABorrador(scope: any, productId: string) {
  await updateProductsWorkflow(scope).run({ input: { selector: { id: productId, status: "published" } as any, update: { status: "draft" } as any } })
}

export { knexDe }
