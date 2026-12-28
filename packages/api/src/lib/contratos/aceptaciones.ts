// Evidencia de quién aceptó qué contrato: folio, versión, huella del texto, nombre,
// correo, fecha y hora, IP, navegador y dónde se aceptó. Las filas no se cambian ni
// se borran. El texto completo de cada versión se guarda aparte (una sola vez), así
// quien aceptó una versión anterior sigue descargando la suya.
//
// Al borrar una cuenta esto se conserva: Código de Comercio, art. 49 (10 años).
import { createHash } from "crypto"

import { nuevoId } from "../licitacion"
import { CAMBIO_19, taller19a, taller19b } from "./anteriores-taller"
import type { TextoContrato, TipoContrato } from "./datos"
import { CONTRATOS, huellaDe } from "./texto"

export const T_TEXTO = "hetna_contrato_texto"
export const T_ACEPTACION = "hetna_contrato_aceptacion"

let listas = false
export async function asegurarTablasContrato(knex: any) {
  if (listas) return
  await knex.raw(`create table if not exists ${T_TEXTO} (
    sha256 text primary key,
    tipo text not null,
    version text not null,
    texto jsonb not null,
    creado timestamptz not null default now()
  )`)
  await knex.raw(`create table if not exists ${T_ACEPTACION} (
    id text primary key,
    numero bigserial not null unique,
    clave text not null unique,
    tipo text not null,
    version text not null,
    sha256 text not null,
    sujeto_id text,
    representado text,
    nombre text,
    correo text,
    ip text,
    agente text,
    origen text not null,
    referencia text,
    anexo jsonb,
    anexo_sha256 text,
    reconstruida boolean not null default false,
    aceptado timestamptz not null,
    creado timestamptz not null default now()
  )`)
  await knex.raw(`create index if not exists ${T_ACEPTACION}_sujeto on ${T_ACEPTACION} (sujeto_id)`)
  await knex.raw(`create index if not exists ${T_ACEPTACION}_correo on ${T_ACEPTACION} (lower(correo))`)
  listas = true
}

export type Aceptacion = {
  id: string
  numero: number | string
  tipo: TipoContrato
  version: string
  sha256: string
  sujeto_id: string | null
  representado: string | null
  nombre: string | null
  correo: string | null
  ip: string | null
  agente: string | null
  origen: string
  referencia: string | null
  anexo: { concepto: string; precio: string; nota?: string }[] | null
  anexo_sha256: string | null
  reconstruida: boolean
  aceptado: string | Date
}

const corto = (v: unknown, n: number) => String(v ?? "").trim().slice(0, n) || null

export const folioContrato = (a: { tipo: string; numero: number | string }) => `${a.tipo === "taller" ? "CT" : "CC"}-${String(a.numero).padStart(6, "0")}`
export const numeroDeFolio = (f: unknown): number | null => {
  const m = /^C[TC]-0*(\d{1,12})$/i.exec(String(f || "").trim())
  return m ? Number(m[1]) : null
}

type Alta = {
  clave: string
  tipo: TipoContrato
  sujeto_id?: string | null
  representado?: string | null
  nombre?: string | null
  correo?: string | null
  ip?: string | null
  agente?: string | null
  origen: string
  referencia?: string | null
  anexo?: Aceptacion["anexo"]
  aceptado?: string | Date
  /** Sólo para versiones anteriores: el texto que se mostraba entonces */
  anterior?: { version: string; texto: TextoContrato }
}

/** El Anexo A como texto: lo que cubre su huella (jsonb no conserva el orden de las llaves). */
export const textoAnexo = (x: NonNullable<Aceptacion["anexo"]>) => x.map((f) => `${f.concepto}: ${f.precio}${f.nota ? `. ${f.nota}` : ""}`).join("\n")

/** Guarda la aceptación. La misma `clave` no se repite: queda la primera. */
export async function registrarAceptacion(knex: any, a: Alta): Promise<Aceptacion | null> {
  await asegurarTablasContrato(knex)
  const version = a.anterior?.version ?? CONTRATOS[a.tipo].version
  const texto = a.anterior?.texto ?? CONTRATOS[a.tipo].es
  const sha256 = huellaDe(texto, version)
  await knex(T_TEXTO).insert({ sha256, tipo: a.tipo, version, texto: JSON.stringify(texto) }).onConflict("sha256").ignore()
  const anexo = a.anexo?.length ? a.anexo : null
  const [fila] = await knex(T_ACEPTACION)
    .insert({
      id: nuevoId("cto"),
      clave: a.clave,
      tipo: a.tipo,
      version,
      sha256,
      sujeto_id: a.sujeto_id || null,
      representado: corto(a.representado, 160),
      nombre: corto(a.nombre, 160),
      correo: corto(a.correo, 200)?.toLowerCase() ?? null,
      ip: corto(a.ip, 64),
      agente: corto(a.agente, 300),
      origen: a.origen,
      referencia: corto(a.referencia, 80),
      anexo: anexo && JSON.stringify(anexo),
      anexo_sha256: anexo ? createHash("sha256").update(textoAnexo(anexo), "utf8").digest("hex") : null,
      reconstruida: Boolean(a.anterior),
      aceptado: a.aceptado ? new Date(a.aceptado) : new Date(),
    })
    .onConflict("clave")
    .ignore()
    .returning("*")
  return fila || null
}

const correoEn = (v: unknown) => /[^\s<>()]+@[^\s<>()]+\.[^\s<>()]+/.exec(String(v || ""))?.[0] || null

/**
 * El taller que aceptó antes de que existieran estas tablas (o cuya fila no se pudo
 * guardar) tiene su aceptación sólo en seller.metadata: se pasa a la tabla con su
 * fecha, IP y texto originales. De la 1.8 hacia atrás no se inventa el texto.
 */
export async function pasarDeMetadata(knex: any, s: { id: string; name?: string | null; email?: string | null; metadata?: any }): Promise<void> {
  const m = s.metadata || {}
  if (!m.terminos_version || !m.terminos_vendedor_en) return
  const actual = m.terminos_version === CONTRATOS.taller.version
  if (!actual && m.terminos_version !== "1.9") return
  const texto = new Date(m.terminos_vendedor_en) < new Date(CAMBIO_19) ? taller19a : taller19b
  await registrarAceptacion(knex, {
    clave: `taller:${s.id}:${m.terminos_version}`,
    tipo: "taller",
    sujeto_id: s.id,
    representado: s.name,
    nombre: m.terminos_nombre,
    correo: correoEn(m.terminos_quien) || s.email,
    ip: m.terminos_ip,
    agente: m.terminos_agente,
    origen: "panel",
    aceptado: m.terminos_vendedor_en,
    ...(actual ? {} : { anterior: { version: "1.9", texto } }),
  })
}

export type FiltroAceptaciones = { sujeto?: string; correo?: string; folio?: string; tipo?: string; limite?: number; desde?: number }

const filtrar = (q: any, f: FiltroAceptaciones) => {
  if (f.tipo === "taller" || f.tipo === "cliente") q.where("tipo", f.tipo)
  if (f.folio) q.where("numero", numeroDeFolio(f.folio) ?? -1)
  // Con los dos: lo que sea de su cuenta o de su correo (compras sin sesión)
  if (f.sujeto || f.correo)
    q.where((w: any) => {
      if (f.sujeto) w.orWhere("sujeto_id", f.sujeto)
      if (f.correo) w.orWhereRaw("lower(correo) = ?", [f.correo.trim().toLowerCase()])
    })
  return q
}

export async function listarAceptaciones(knex: any, f: FiltroAceptaciones): Promise<Aceptacion[]> {
  await asegurarTablasContrato(knex)
  return filtrar(knex(T_ACEPTACION), f)
    .orderBy("aceptado", "desc")
    .limit(Math.min(f.limite || 100, 200))
    .offset(f.desde || 0)
}

export async function textoGuardado(knex: any, sha256: string): Promise<TextoContrato | null> {
  await asegurarTablasContrato(knex)
  const t = (await knex(T_TEXTO).where({ sha256 }).first("texto"))?.texto
  return t ? (typeof t === "string" ? JSON.parse(t) : t) : null
}

/** Lo que ve quien aceptó (sin IP ni navegador: ésos van en su PDF). */
export const resumenAceptacion = (a: Aceptacion) => ({
  folio: folioContrato(a),
  tipo: a.tipo,
  version: a.version,
  aceptado: a.aceptado,
  origen: a.origen,
  referencia: a.origen === "compra" ? null : a.referencia,
})
