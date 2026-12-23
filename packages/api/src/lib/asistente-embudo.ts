// Embudo del asistente de /cotizar (components/hetna/cotizador/AsistenteCotizar):
// cuánta gente llega a cada pregunta y cuántos mandan la solicitud. Lo cuenta
// el navegador una vez por paso, página de entrada y sesión. No se guarda nada
// personal: sólo el contador del día.
//
// «visto» y «empezo» (dic 2026) reemplazan a «que» («Abrieron el cotizador»), que
// contaba a cualquiera que bajara una guía con el cotizador adentro. Las filas
// viejas de «que» se quedan en la tabla pero ya no se suman.
import type { Embudo, Paso } from "./embudo-compra"
import { mayorPerdida } from "./embudo-compra"
import { inicioConteo } from "./herramienta-uso"

export const T_ASISTENTE = "hetna_asistente_paso"

/** Lo vieron, lo tocaron, las preguntas (en orden) y lo que pasa dentro de ellas. */
export const PREGUNTAS_ASISTENTE = ["visto", "empezo", "forma", "lugar", "material", "grosor", "tamano", "cantidad", "idea", "datos"] as const
export const EXTRAS_ASISTENTE = ["enviada", "foto", "foto_ia", "foto_ia_usada", "archivo", "error_envio"] as const
export const PASOS_ASISTENTE = [...PREGUNTAS_ASISTENTE, ...EXTRAS_ASISTENTE] as const
export type PasoAsistente = (typeof PASOS_ASISTENTE)[number]

export const NOMBRE_PASO: Record<PasoAsistente, string> = {
  visto: "Vieron el cotizador",
  empezo: "Empezaron (tocaron algo)",
  forma: "Forma",
  lugar: "Adentro o afuera",
  material: "Material",
  grosor: "Grosor",
  tamano: "Tamaño",
  cantidad: "Cantidad",
  idea: "Foto o descripción",
  datos: "Llegaron a sus datos",
  enviada: "Mandaron la solicitud",
  foto: "Subieron una foto",
  foto_ia: "La IA leyó una pieza en la foto",
  foto_ia_usada: "Agregaron lo que leyó la IA",
  archivo: "Subieron un archivo (DXF, SVG, STL…)",
  error_envio: "Falló el envío",
}

export const pasoValido = (p: unknown): p is PasoAsistente => typeof p === "string" && (PASOS_ASISTENTE as readonly string[]).includes(p)

/** Página de entrada: el servicio en minúsculas y con guiones ("corte-plasma"), o "general". */
export function origenValido(o: unknown): string {
  if (typeof o !== "string") return "general"
  const s = o
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 40)
  return s || "general"
}

let listo = false
export async function asegurarTablaAsistente(knex: any) {
  if (listo) return
  await knex.raw(`CREATE TABLE IF NOT EXISTS ${T_ASISTENTE} (
    dia date NOT NULL,
    paso text NOT NULL,
    origen text NOT NULL DEFAULT 'general',
    n integer NOT NULL DEFAULT 0,
    PRIMARY KEY (dia, paso, origen)
  )`)
  listo = true
}

/** Suma 1 al contador del día (fecha de Ciudad de México). */
export async function contarPasoAsistente(knex: any, paso: PasoAsistente, origen: string) {
  await asegurarTablaAsistente(knex)
  await knex.raw(
    `INSERT INTO ${T_ASISTENTE} (dia, paso, origen, n) VALUES ((now() AT TIME ZONE 'America/Mexico_City')::date, ?, ?, 1)
     ON CONFLICT (dia, paso, origen) DO UPDATE SET n = ${T_ASISTENTE}.n + 1`,
    [paso, origen]
  )
}

export type FilaAsistente = { paso: string; origen: string; n: number }
export type ResumenAsistente = {
  total: Embudo
  pasos: { paso: PasoAsistente; nombre: string; n: number }[]
  por_origen: { origen: string; vieron: number; empezaron: number; datos: number; enviadas: number }[]
  /** Sólo si el conteo nuevo empezó a la mitad del periodo: primer día que se suma (AAAA-MM-DD). */
  desde?: string
}

/** Arma el embudo con las filas (paso, origen, n) del periodo. */
export function armarResumenAsistente(filas: FilaAsistente[]): ResumenAsistente {
  const suma = new Map<string, number>()
  const origenes = new Map<string, { vieron: number; empezaron: number; datos: number; enviadas: number }>()
  for (const f of filas) {
    if (!pasoValido(f.paso)) continue
    const n = Number(f.n) || 0
    suma.set(f.paso, (suma.get(f.paso) || 0) + n)
    const o = origenes.get(f.origen) || { vieron: 0, empezaron: 0, datos: 0, enviadas: 0 }
    if (f.paso === "visto") o.vieron += n
    if (f.paso === "empezo") o.empezaron += n
    if (f.paso === "datos") o.datos += n
    if (f.paso === "enviada") o.enviadas += n
    origenes.set(f.origen, o)
  }
  const n = (p: PasoAsistente) => suma.get(p) || 0
  // Sólo los pasos por los que pasa todo el mundo; los demás van en la tabla.
  const pasos: Paso[] = [
    { id: "visto", nombre: "Vieron el cotizador", n: n("visto") },
    { id: "empezo", nombre: "Empezaron (tocaron algo)", n: n("empezo") },
    { id: "cantidad", nombre: "Llegaron a la cantidad", n: n("cantidad") },
    { id: "idea", nombre: "Llegaron a foto o descripción", n: n("idea") },
    { id: "datos", nombre: "Llegaron a sus datos", n: n("datos") },
    { id: "enviada", nombre: "Mandaron la solicitud", n: n("enviada") },
  ]
  return {
    total: { pasos, perdida: mayorPerdida(pasos) },
    pasos: PASOS_ASISTENTE.map((p) => ({ paso: p, nombre: NOMBRE_PASO[p], n: n(p) })),
    por_origen: [...origenes.entries()]
      .map(([origen, o]) => ({ origen, ...o }))
      .filter((o) => o.vieron || o.enviadas)
      .sort((a, b) => b.vieron - a.vieron)
      .slice(0, 20),
  }
}

export async function resumenAsistente(knex: any, periodo: Date): Promise<ResumenAsistente> {
  await asegurarTablaAsistente(knex)
  const inicio = await inicioConteo(knex, T_ASISTENTE, "paso", "visto", periodo)
  const desde = inicio.toISOString().slice(0, 10)
  const { rows } = await knex.raw(
    `SELECT paso, origen, sum(n)::int AS n FROM ${T_ASISTENTE} WHERE dia >= ?::date GROUP BY 1, 2`,
    [desde]
  )
  return { ...armarResumenAsistente(rows as FilaAsistente[]), ...(inicio > periodo ? { desde } : {}) }
}
