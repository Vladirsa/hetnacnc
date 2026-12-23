// Capa de Muse (el agente que publica en grupos y redes): lo único que necesita
// para trabajar, con su propio token de sólo lectura, en lugar de una cuenta del
// panel. Aquí sólo hay piezas puras y la tabla del registro de publicaciones;
// las rutas están en api/api/muse.
//
//   - Token propio (MUSE_TOKEN, se puede revocar sin tocar nada más).
//   - Contenido que atrae clientes y talleres: herramientas y artículos del blog.
//   - Registro de lo publicado (id + grupo/red + fecha): "nunca dos veces en el
//     mismo grupo" vive aquí, no en la memoria de Muse.
import { timingSafeEqual } from "crypto"

import { FECHAS, hoyMx, proxima } from "./fabrica/calendario"
import { HERRAMIENTAS, urlHerramienta } from "./herramienta-correo"
import { IMAGENES_HERRAMIENTA } from "./muse-imagenes"
import { STORE_URL } from "./licitacion"

export const T_MUSE = "hetna_muse_publicacion"
export const MUSE_TOKEN_MIN = 24

/** Redes donde Muse puede registrar una publicación. */
export const REDES_MUSE = ["grupos_facebook", "facebook", "instagram", "linkedin", "reddit", "threads", "pinterest", "telegram", "whatsapp", "tiktok", "youtube", "otra"] as const
export type RedMuse = (typeof REDES_MUSE)[number]
export const ESTADOS_MUSE = ["publicado", "omitido", "bloqueado"] as const

/** Reglas anti-spam que Muse debe respetar (las manda el servidor para que no dependan de su prompt). */
export const REGLAS_MUSE = {
  max_por_grupo_al_dia: 1,
  minutos_entre_publicaciones: 3,
  solo_grupos_que_permiten_ofertas: true,
  no_repetir_id_en_el_mismo_grupo: true,
  no_agregar_precios_ni_datos_del_cliente: true,
  no_publicar_despues_de_publicar_hasta: true,
}

const limpio = (v: string) => String(v || "").trim().replace(/^["']|["']$/g, "")

/** El token va en `x-muse-token`, en `Authorization: Bearer` o (para quien sólo puede abrir una liga) en `?token=`. */
export function tokenMuseValido(req: any): boolean {
  const esperado = limpio(process.env.MUSE_TOKEN || "")
  if (esperado.length < MUSE_TOKEN_MIN) return false // sin token (o corto) la capa queda apagada
  const h = req?.headers || {}
  const bearer = /^Bearer\s+(.+)$/i.exec(String(h.authorization || ""))
  const dado = Buffer.from(limpio(String(h["x-muse-token"] || bearer?.[1] || req?.query?.token || "")))
  const bueno = Buffer.from(esperado)
  return dado.length === bueno.length && timingSafeEqual(dado, bueno)
}

// ---- Registro ----------------------------------------------------------------

export type Registro = { item_id: string; destino: string; red: RedMuse; estado: (typeof ESTADOS_MUSE)[number]; url: string | null; nota: string | null }

/** Texto de fuera (Muse): sin caracteres de control ni < > (se pinta en paneles), recortado. */
const texto = (v: unknown, max: number) =>
  String(v ?? "")
    .replace(/[\u0000-\u001f\u007f<>]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max)

export function validarRegistro(b: any): { ok: true; datos: Registro } | { ok: false; error: string } {
  const item_id = texto(b?.id ?? b?.item_id, 120)
  if (!/^[A-Za-z0-9_:.\-]{1,120}$/.test(item_id)) return { ok: false, error: "Falta el id de la publicación (el mismo que viene en el feed)." }
  const destino = texto(b?.destino ?? b?.grupo, 120)
  if (!destino) return { ok: false, error: "Falta el destino (nombre del grupo o de la red)." }
  const red = (REDES_MUSE as readonly string[]).includes(b?.red) ? (b.red as RedMuse) : null
  if (!red) return { ok: false, error: `La red debe ser una de: ${REDES_MUSE.join(", ")}.` }
  const estado = (ESTADOS_MUSE as readonly string[]).includes(b?.estado) ? b.estado : "publicado"
  const liga = String(b?.url ?? "").trim()
  const url = /^https:\/\/[^\s<>"']{4,480}$/.test(liga) ? liga : null
  return { ok: true, datos: { item_id, destino, red, estado, url, nota: texto(b?.nota, 300) || null } }
}

let tablaLista = false
export async function asegurarMuse(knex: any) {
  if (tablaLista) return
  if (!(await knex.schema.hasTable(T_MUSE))) {
    await knex.schema
      .createTable(T_MUSE, (t: any) => {
        t.increments("id").primary()
        t.text("item_id").notNullable()
        t.text("destino").notNullable()
        t.text("red").notNullable()
        t.text("estado").notNullable().defaultTo("publicado")
        t.text("url")
        t.text("nota")
        t.timestamp("created_at", { useTz: true }).notNullable().defaultTo(knex.fn.now())
        t.index(["item_id", "destino"])
      })
      .catch(() => {}) // otra instancia la creó al mismo tiempo
  }
  tablaLista = true
}

// ---- Contenido que atrae clientes y talleres -----------------------------------

export type Pieza = {
  id: string
  tipo: "herramienta" | "articulo"
  para: "clientes" | "comunidad"
  titulo: string
  texto: string
  liga: string
  imagen: string | null
  /** Fechas especiales de la pieza (claves de lib/fabrica/calendario). Sin ellas, sirve todo el año. */
  temporada?: string[]
  /** Último día para publicarla (AAAA-MM-DD, hora de México). Sólo en piezas de temporada. */
  publicar_hasta?: string
}

/** Herramientas que Muse no ofrece en grupos. */
export const NO_PROMOVER = new Set([
  // De salud: las debe revisar el profesional que las indicó
  "ferulas-3d",
  // Se mudaron al CAM (su liga redirige) y el texto de aquí ya no las describe
  "costillas-desde-imagen", "despiece-muebles", "molduras-tallados", "muebles-desde-imagen", "muebles-ensamble",
])

/** Herramientas de una sola fecha: fuera de su temporada no se ofrecen. */
export const TEMPORADA_HERRAMIENTA: Record<string, string[]> = {
  "esferas-navidad": ["navidad"],
  "adornos-apellido": ["navidad"],
  "copos-nieve": ["navidad"],
  "esfera-discos": ["navidad"],
  "arbol-encastre": ["navidad"],
  nacimiento: ["navidad"],
  "calendario-adviento": ["navidad"],
  "corazon-nombres": ["san_valentin"],
  // las rosas y el portarretrato también son regalo para mamá
  "caja-rosas": ["san_valentin", "dia_madre"],
  "portarretrato-pareja": ["san_valentin"],
  "calavera-catrina": ["muertos"],
  "altar-muertos": ["muertos"],
  "navidad-3d": ["navidad"],
  "corona-reyes": ["reyes"],
  "papel-picado": ["patrio", "muertos"],
}

const quitaNombre = (s: string) => s.replace(/\s+/g, " ").trim()

/** Una pieza por herramienta del diseñador. Sin precios ni promesas: sólo qué hace y dónde probarla. */
export function piezasDeHerramientas(): Pieza[] {
  return Object.entries(HERRAMIENTAS)
    .filter(([slug]) => !NO_PROMOVER.has(slug))
    .map(([slug, [nombre]]) => ({
      id: `herramienta:${slug}`,
      tipo: "herramienta" as const,
      para: "clientes" as const,
      titulo: nombre,
      texto: `🛠️ ${nombre}: diseña tu archivo para CNC, corte láser o impresión 3D desde el navegador, sin instalar nada.\n\nPruébala aquí: ${urlHerramienta(slug)}`,
      liga: urlHerramienta(slug),
      imagen: IMAGENES_HERRAMIENTA.has(slug) ? `${STORE_URL}/img/estudio/${slug}.jpg` : null,
      ...(TEMPORADA_HERRAMIENTA[slug] ? { temporada: TEMPORADA_HERRAMIENTA[slug] } : {}),
    }))
}

const dos = (n: number) => String(n).padStart(2, "0")

/**
 * Separa lo de temporada del resto, con las fechas del calendario de la casa
 * (lib/fabrica/calendario): lo que está en temporada va primero (la fecha más
 * cercana gana) y lleva `publicar_hasta`; lo que está fuera no sale.
 * Reyes empieza el 26 de diciembre, para no encimarse con Navidad.
 */
export function porTemporada(piezas: Pieza[], ahora = new Date()): { temporada: Pieza[]; resto: Pieza[] } {
  const hoy = hoyMx(ahora)
  const activas = FECHAS.map((f) => ({ f, x: proxima(f, ahora) }))
    .filter(({ f, x }) => x && x.faltan <= f.anticipacion && !(f.clave === "reyes" && hoy.mes === 12 && hoy.dia < 26))
    .sort((a, b) => a.x!.faltan - b.x!.faltan)
  const temporada = activas.flatMap(({ f, x }) =>
    piezas.filter((p) => p.temporada?.includes(f.clave)).map((p) => ({ ...p, publicar_hasta: `${x!.anio}-${dos(x!.mes)}-${dos(x!.dia)}` }))
  )
  return { temporada, resto: piezas.filter((p) => !p.temporada) }
}

/** Primero lo que lleva imagen: sin ella, Facebook muestra el logo y la publicación no luce. */
export const conImagenPrimero = <T extends { imagen: string | null }>(xs: T[]): T[] => [...xs.filter((x) => x.imagen), ...xs.filter((x) => !x.imagen)]

export type ArticuloBlog = { slug: string; title: string; excerpt?: string | null; cover_image_url?: string | null }

export function piezasDeArticulos(articulos: ArticuloBlog[]): Pieza[] {
  return articulos
    .filter((a) => a?.slug && a?.title)
    .map((a) => {
      const liga = `${STORE_URL}/mx/foro-cnc/blog/${a.slug}`
      const resumen = quitaNombre(String(a.excerpt || "")).slice(0, 220)
      return {
        id: `articulo:${a.slug}`,
        tipo: "articulo" as const,
        para: "comunidad" as const,
        titulo: a.title,
        texto: `📖 ${a.title}${resumen ? `\n\n${resumen}` : ""}\n\nLéelo completo: ${liga}`,
        liga,
        imagen: a.cover_image_url || null,
      }
    })
}

/** Cada día empieza por una pieza distinta, para no ofrecer siempre las primeras. */
export function rotar<T>(xs: T[], ahora = new Date()): T[] {
  if (!xs.length) return xs
  const dia = Math.floor(ahora.getTime() / 86_400_000)
  const k = dia % xs.length
  return [...xs.slice(k), ...xs.slice(0, k)]
}

export type FilaRegistro = { item_id: string; destino: string; estado: string; created_at: string | Date }

const DIAS_REPETIR_CONTENIDO = 90

/**
 * Lo que todavía se puede publicar en un destino. Las solicitudes y el anuncio de
 * métricas sólo salen una vez por grupo; el contenido evergreen puede volver a los 90 días.
 * Un "omitido" o "bloqueado" también cuenta: ahí no se insiste.
 */
export function pendientesEn<T extends { id: string }>(piezas: T[], registros: FilaRegistro[], destino: string, evergreen: boolean, ahora = new Date()): T[] {
  const d = destino.trim().toLowerCase()
  const vistos = new Map<string, number>()
  for (const r of registros) {
    if (String(r.destino).trim().toLowerCase() !== d) continue
    const t = new Date(r.created_at).getTime()
    vistos.set(r.item_id, Math.max(vistos.get(r.item_id) || 0, t))
  }
  return piezas.filter((p) => {
    const t = vistos.get(p.id)
    if (!t) return true
    return evergreen && ahora.getTime() - t > DIAS_REPETIR_CONTENIDO * 86_400_000
  })
}

/** Dónde ya se publicó cada pieza (para que Muse lo vea sin pedir el registro aparte). */
export function destinosPor(registros: FilaRegistro[]): Map<string, string[]> {
  const m = new Map<string, string[]>()
  for (const r of registros) {
    if (r.estado !== "publicado") continue
    const l = m.get(r.item_id) || []
    if (!l.includes(r.destino)) l.push(r.destino)
    m.set(r.item_id, l)
  }
  return m
}
