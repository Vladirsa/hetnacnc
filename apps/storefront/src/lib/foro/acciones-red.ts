"use server"

// Acciones de la red profesional del foro: seguir, currículum, avales,
// recomendaciones y postulaciones. Igual que acciones.ts: la sesión de la
// tienda decide quién hace qué; el navegador sólo manda lo que pidió.

import { listarTalleres } from "@/lib/hetna/talleres"
import { misCursosTerminados } from "@/lib/data/courses"

import { avisar, perfilesDeTaller } from "./avisos"
import { sesionForo } from "./consultas"
import { claveError, db } from "./db"
import { revisarTexto } from "./filtro"
import { type EstadoRed, estadoRed } from "./red"
import {
  MAX_APTITUDES,
  MAX_FOTOS_PROYECTO,
  MAX_PASOS,
  type Paso,
  RELACIONES,
  TIPOS_TRAYECTORIA,
  type TipoTrayectoria,
  esObjetivo,
  objetivoPerfil,
  urlPerfil,
  urlTema,
} from "./tipos"

type Res<T = {}> = ({ ok: true } & T) | { ok: false; error: string }

const texto = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/\r\n?/g, "\n").trim().slice(0, max) : "")
const linea = (v: unknown, max: number) => texto(v, max).replace(/\s+/g, " ")

// Sin la migración de la red, las tablas o columnas nuevas no existen.
const fallo = (e: unknown): { ok: false; error: string } => {
  const pg = e as { code?: string }
  if (pg.code === "42P01" || pg.code === "42703") return { ok: false, error: "red_no_activa" }
  const clave = claveError(e)
  if (clave === "error") console.error("[foro red]", e)
  return { ok: false, error: clave }
}

async function conPerfil() {
  const s = await sesionForo()
  if (!s) return { error: "sin_sesion" as const }
  if (!s.perfil) return { error: "sin_perfil" as const }
  if (s.perfil.suspendido) return { error: "perfil_suspendido" as const }
  return { perfil: s.perfil }
}

// Cuántas veces hizo algo en las últimas 24 horas
async function hoy(tabla: string, columna: string, perfilId: string) {
  const { rows } = await db().query(
    `select count(*) as n from foro.${tabla} where ${columna} = $1 and creado > now() - interval '1 day'`,
    [perfilId]
  )
  return Number(rows[0]?.n) || 0
}

// ---------------------------------------------------------------------
// Seguir a una persona, un taller o una sección
// ---------------------------------------------------------------------

async function objetivoExiste(objetivo: string): Promise<boolean> {
  const valor = objetivo.slice(2)
  if (objetivo.startsWith("p:")) {
    const { rows } = await db().query(`select 1 from foro.perfiles where id = $1 and suspendido = false`, [valor])
    return rows.length > 0
  }
  if (objetivo.startsWith("s:")) {
    const { rows } = await db().query(`select 1 from foro.secciones where slug = $1`, [valor])
    return rows.length > 0
  }
  return (await listarTalleres()).some((t) => t.id === valor)
}

export async function seguir(objetivo: string, quiere: boolean): Promise<Res<EstadoRed>> {
  const p = await conPerfil()
  if ("error" in p) return { ok: false, error: p.error as string }
  if (!esObjetivo(objetivo)) return { ok: false, error: "error" }
  const { perfil } = p
  if (objetivo === `p:${perfil.id}` || objetivo === objetivoPerfil(perfil)) return { ok: false, error: "a_ti_mismo" }
  try {
    if (quiere) {
      if (!(await objetivoExiste(objetivo))) return { ok: false, error: "no_existe" }
      if ((await hoy("seguimientos", "seguidor_id", perfil.id)) >= 300) return { ok: false, error: "limite_diario" }
      const nuevo = await db().query(
        `insert into foro.seguimientos (seguidor_id, objetivo) values ($1, $2) on conflict do nothing`,
        [perfil.id, objetivo]
      )
      // Se le avisa a la persona (o al taller) sólo la primera vez
      if (nuevo.rowCount && !objetivo.startsWith("s:")) {
        const para = objetivo.startsWith("p:") ? [objetivo.slice(2)] : await perfilesDeTaller(objetivo.slice(2))
        await avisar({
          para,
          actor: perfil.id,
          tipo: "seguidor",
          texto: `${perfil.nombre} ${objetivo.startsWith("t:") ? "empezó a seguir a tu taller" : "empezó a seguirte"}`,
          url: urlPerfil(perfil.usuario),
        })
      }
    } else {
      await db().query(`delete from foro.seguimientos where seguidor_id = $1 and objetivo = $2`, [perfil.id, objetivo])
    }
    // Una persona ligada a un taller se cuenta junto con su taller
    let objetivos = [objetivo]
    if (objetivo.startsWith("t:")) {
      const { rows } = await db().query(`select id from foro.perfiles where vendedor_id = $1`, [objetivo.slice(2)])
      objetivos = [objetivo, ...rows.map((f) => `p:${f.id}`)]
    }
    if (!quiere) {
      // Dejar de seguir a un taller también deja de seguir a su perfil (y al revés)
      await db().query(`delete from foro.seguimientos where seguidor_id = $1 and objetivo = any($2)`, [perfil.id, objetivos])
    }
    return { ok: true, ...(await estadoRed(objetivos, perfil.id)) }
  } catch (e) {
    return fallo(e)
  }
}

// ---------------------------------------------------------------------
// Currículum: aptitudes, trayectoria y "abierto a trabajo"
// ---------------------------------------------------------------------

const esTipoPaso = (v: unknown): v is TipoTrayectoria => typeof v === "string" && v in TIPOS_TRAYECTORIA

// Portafolio: sólo fotos que subió esta misma persona (no exportada: no es una acción)
async function fotosDelPerfil(perfilId: string, pasos: unknown[]): Promise<Set<string>> {
  const ids = new Set<string>()
  for (const x of pasos) {
    const f = (x && typeof x === "object" ? (x as Record<string, unknown>).fotos : null) as unknown
    if (Array.isArray(f)) for (const id of f) if (typeof id === "string" && /^[0-9a-f-]{36}$/.test(id)) ids.add(id)
  }
  if (!ids.size) return ids
  const { rows } = await db().query(`select id from foro.fotos where perfil_id = $1 and id = any($2::uuid[])`, [perfilId, [...ids].slice(0, 80)])
  return new Set(rows.map((r: { id: string }) => r.id))
}

export async function guardarRed(d: { aptitudes?: unknown; trayectoria?: unknown; abierto?: unknown; titular?: unknown }): Promise<Res> {
  const p = await conPerfil()
  if ("error" in p) return { ok: false, error: p.error as string }

  const aptitudes: string[] = []
  for (const a of Array.isArray(d.aptitudes) ? d.aptitudes : []) {
    const limpio = revisarTexto(linea(a, 40)).texto
    if (limpio.length < 2 || limpio.includes("[dato")) continue
    if (!aptitudes.some((x) => x.toLowerCase() === limpio.toLowerCase())) aptitudes.push(limpio)
  }
  if (aptitudes.length > MAX_APTITUDES) return { ok: false, error: `Máximo ${MAX_APTITUDES} aptitudes.` }

  const trayectoria: Paso[] = []
  const crudos = Array.isArray(d.trayectoria) ? d.trayectoria : []
  let propias: Set<string>
  try {
    propias = await fotosDelPerfil(p.perfil.id, crudos)
  } catch (e) {
    return fallo(e)
  }
  // Cursos de la Academia: sólo se marcan como verificados los que de verdad terminó
  const pideHetna = crudos.some((x) => x && typeof x === "object" && typeof (x as Record<string, unknown>).hetna === "string")
  const terminados = pideHetna ? new Map((await misCursosTerminados()).map((c) => [c.course_id, c])) : new Map()
  for (const x of crudos) {
    const h = x && typeof x === "object" ? (x as Record<string, unknown>).hetna : null
    const curso = typeof h === "string" ? terminados.get(h) : undefined
    if (curso) {
      if (!trayectoria.some((p) => p.hetna === curso.course_id)) {
        trayectoria.push({
          tipo: "certificacion",
          titulo: curso.titulo.slice(0, 100),
          lugar: "Academia HETNA",
          desde: "",
          hasta: curso.terminado_en.slice(0, 4),
          detalle: `Curso en línea de ${curso.lecciones} ${curso.lecciones === 1 ? "lección" : "lecciones"}, terminado en HETNA.`,
          hetna: curso.course_id,
        })
      }
      continue
    }
    if (!x || typeof x !== "object") continue
    const f = x as Record<string, unknown>
    const titulo = revisarTexto(linea(f.titulo, 100)).texto
    if (!titulo) continue
    if (!esTipoPaso(f.tipo)) return { ok: false, error: "Elige si es experiencia, estudios, certificación o proyecto." }
    if (titulo.length < 2) return { ok: false, error: "Cada paso necesita un título." }
    trayectoria.push({
      tipo: f.tipo,
      titulo,
      lugar: revisarTexto(linea(f.lugar, 100)).texto,
      // También pasan por el filtro: 20 caracteres alcanzan para un teléfono
      desde: revisarTexto(linea(f.desde, 20)).texto,
      hasta: revisarTexto(linea(f.hasta, 20)).texto,
      detalle: revisarTexto(texto(f.detalle, 500)).texto,
      ...(f.tipo === "proyecto" && Array.isArray(f.fotos)
        ? { fotos: [...new Set(f.fotos.filter((id): id is string => typeof id === "string" && propias.has(id)))].slice(0, MAX_FOTOS_PROYECTO) }
        : {}),
    })
  }
  if (trayectoria.length > MAX_PASOS) return { ok: false, error: `Máximo ${MAX_PASOS} renglones en tu trayectoria.` }

  try {
    await db().query(`update foro.perfiles set aptitudes = $2, trayectoria = $3::jsonb, abierto = $4 where id = $1`, [
      p.perfil.id,
      aptitudes,
      JSON.stringify(trayectoria),
      d.abierto === true,
    ])
    // El titular llegó con la migración del 31 de octubre: si aún no está, lo demás ya quedó guardado.
    if (typeof d.titular === "string") {
      const titular = revisarTexto(linea(d.titular, 100)).texto
      await db()
        .query(`update foro.perfiles set titular = $2 where id = $1`, [p.perfil.id, titular.includes("[dato") ? "" : titular])
        .catch((e) => {
          if ((e as { code?: string }).code !== "42703") throw e
        })
    }
    // Los avales de una aptitud que ya quitó se van con ella
    await db().query(`delete from foro.avales where perfil_id = $1 and not (aptitud = any($2))`, [p.perfil.id, aptitudes])
    return { ok: true }
  } catch (e) {
    return fallo(e)
  }
}

// ---------------------------------------------------------------------
// Avales
// ---------------------------------------------------------------------

export async function avalar(perfilId: string, aptitud: string, quiere: boolean): Promise<Res<{ n: number; yo: boolean }>> {
  const p = await conPerfil()
  if ("error" in p) return { ok: false, error: p.error as string }
  if (!/^[0-9a-f-]{36}$/.test(perfilId)) return { ok: false, error: "error" }
  if (perfilId === p.perfil.id) return { ok: false, error: "a_ti_mismo" }
  try {
    const { rows } = await db().query(`select aptitudes, usuario from foro.perfiles where id = $1 and suspendido = false`, [perfilId])
    if (!rows[0] || !(rows[0].aptitudes || []).includes(aptitud)) return { ok: false, error: "no_existe" }
    if (quiere) {
      if ((await hoy("avales", "autor_id", p.perfil.id)) >= 100) return { ok: false, error: "limite_diario" }
      const nuevo = await db().query(`insert into foro.avales (perfil_id, aptitud, autor_id) values ($1, $2, $3) on conflict do nothing`, [
        perfilId,
        aptitud,
        p.perfil.id,
      ])
      if (nuevo.rowCount)
        await avisar({
          para: perfilId,
          actor: p.perfil.id,
          tipo: "aval",
          texto: `${p.perfil.nombre} avaló tu aptitud “${aptitud}”`,
          url: urlPerfil(rows[0].usuario),
        })
    } else {
      await db().query(`delete from foro.avales where perfil_id = $1 and aptitud = $2 and autor_id = $3`, [perfilId, aptitud, p.perfil.id])
    }
    const c = await db().query(`select count(*) as n from foro.avales where perfil_id = $1 and aptitud = $2`, [perfilId, aptitud])
    return { ok: true, n: Number(c.rows[0]?.n) || 0, yo: quiere }
  } catch (e) {
    return fallo(e)
  }
}

// ---------------------------------------------------------------------
// Recomendaciones: las escribe otro; salen hasta que el dueño las acepta
// ---------------------------------------------------------------------

export async function recomendar(perfilId: string, relacion: string, cuerpo: string): Promise<Res> {
  const p = await conPerfil()
  if ("error" in p) return { ok: false, error: p.error as string }
  if (!/^[0-9a-f-]{36}$/.test(perfilId)) return { ok: false, error: "error" }
  if (perfilId === p.perfil.id) return { ok: false, error: "a_ti_mismo" }
  if (!(relacion in RELACIONES)) return { ok: false, error: "Elige de dónde se conocen." }
  const t = revisarTexto(texto(cuerpo, 1500))
  if (t.texto.length < 30) return { ok: false, error: "Cuenta un poco más: qué trabajo hizo, cómo quedó y por qué lo recomiendas." }
  try {
    const { rows } = await db().query(`select usuario from foro.perfiles where id = $1 and suspendido = false`, [perfilId])
    if (!rows[0]) return { ok: false, error: "no_existe" }
    if ((await hoy("recomendaciones", "autor_id", p.perfil.id)) >= 5) return { ok: false, error: "limite_diario" }
    await db().query(
      `insert into foro.recomendaciones (perfil_id, autor_id, relacion, texto) values ($1, $2, $3, $4)
       on conflict (perfil_id, autor_id) do update set relacion = excluded.relacion, texto = excluded.texto,
         estado = 'pendiente', creado = now()`,
      [perfilId, p.perfil.id, relacion, t.texto]
    )
    await avisar({
      para: perfilId,
      actor: p.perfil.id,
      tipo: "recomendacion",
      texto: `${p.perfil.nombre} te escribió una recomendación. Decide si sale en tu perfil.`,
      url: `${urlPerfil(rows[0].usuario)}#recomendaciones`,
    })
    return { ok: true }
  } catch (e) {
    return fallo(e)
  }
}

export async function decidirRecomendacion(id: number, estado: "publicada" | "oculta"): Promise<Res> {
  const p = await conPerfil()
  if ("error" in p) return { ok: false, error: p.error as string }
  if (!Number.isSafeInteger(id) || !["publicada", "oculta"].includes(estado)) return { ok: false, error: "error" }
  try {
    const r = await db().query(`update foro.recomendaciones set estado = $3 where id = $1 and perfil_id = $2`, [id, p.perfil.id, estado])
    return r.rowCount ? { ok: true } : { ok: false, error: "no_existe" }
  } catch (e) {
    return fallo(e)
  }
}

// ---------------------------------------------------------------------
// Postularse a una vacante. El mensaje sólo lo ve quien la publicó, así que
// aquí sí puede llevar su teléfono o correo para que lo contacten.
// ---------------------------------------------------------------------

export async function postularme(temaId: number, mensaje: string): Promise<Res> {
  const p = await conPerfil()
  if ("error" in p) return { ok: false, error: p.error as string }
  if (!Number.isSafeInteger(temaId) || temaId <= 0) return { ok: false, error: "error" }
  const m = texto(mensaje, 1500)
  if (m.length < 10) return { ok: false, error: "Cuéntale en dos o tres renglones qué sabes hacer y cómo contactarte." }
  try {
    const { rows } = await db().query(
      `select t.tipo, t.autor_id, t.estado, t.titulo, t.slug, s.slug as seccion
       from foro.temas t join foro.secciones s on s.id = t.seccion_id where t.id = $1`,
      [temaId]
    )
    const t = rows[0]
    if (!t || t.estado !== "publicado") return { ok: false, error: "tema_no_existe" }
    if (t.tipo !== "vacante") return { ok: false, error: "no_es_vacante" }
    if (t.autor_id === p.perfil.id) return { ok: false, error: "a_ti_mismo" }
    if ((await hoy("postulaciones", "perfil_id", p.perfil.id)) >= 15) return { ok: false, error: "limite_diario" }
    const r = await db().query(
      `insert into foro.postulaciones (tema_id, perfil_id, mensaje) values ($1, $2, $3) on conflict do nothing`,
      [temaId, p.perfil.id, m]
    )
    if (!r.rowCount) return { ok: false, error: "ya_postulado" }
    await avisar({
      para: t.autor_id,
      actor: p.perfil.id,
      tipo: "postulacion",
      texto: `${p.perfil.nombre} se postuló a tu vacante “${t.titulo}”`,
      url: `${urlTema({ seccion: t.seccion, slug: t.slug })}#postulaciones`,
    })
    return { ok: true }
  } catch (e) {
    return fallo(e)
  }
}
