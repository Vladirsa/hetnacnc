// "Sube la foto de la tabla de tu máquina": el taller fotografía la tabla de parámetros que
// trae su láser, su plasma o su router (la pegatina o el manual) y la IA la pasa a filas:
// material, espesor, velocidad, potencia o amperaje.
//
// Lo que NO hace la IA: validar. Cada fila pasa después por un revisor determinista
// (`revisarFilas`): convierte la velocidad a mm/min y la marca "revisar" si sale de lo posible
// para ese tipo de máquina (por ejemplo, un plasma a 90,000 mm/min es un error de lectura o de
// unidades). El taller confirma cada fila antes de guardarla en su perfil; nada se guarda solo.
//
// Mismo esquema de gasto y de freno que la lectura de piezas por foto (solicitud-foto-ia.ts).
import Anthropic from "@anthropic-ai/sdk"

import { IA_MODELO, modeloIA } from "./ia-modelo"
import { ErrorFoto, MEDIOS_FOTO, type MedioFoto } from "./solicitud-foto-ia"

export { ErrorFoto, MEDIOS_FOTO, type MedioFoto }

export const PROCESOS_TABLA = ["router", "laser_co2", "plasma", "laser_fibra", "otro"] as const
export type ProcesoTabla = (typeof PROCESOS_TABLA)[number]
export const UNIDADES_VELOCIDAD = ["mm/min", "mm/s", "m/min", "in/min"] as const
export type UnidadVelocidad = (typeof UNIDADES_VELOCIDAD)[number]

export type FilaLeida = {
  material: string
  espesor_mm: number | null
  velocidad: number | null
  unidad_velocidad: UnidadVelocidad | null
  potencia_pct: number | null
  potencia_w: number | null
  amperaje: number | null
  pasadas: number | null
  nota: string | null
}
export type FilaRevisada = FilaLeida & {
  /** Velocidad ya convertida a mm/min (null si no se pudo) */
  velocidad_mm_min: number | null
  /** Qué no cuadra; vacío = pasó la revisión */
  revisar: string[]
}
export type LecturaTabla = {
  es_tabla: boolean
  proceso: ProcesoTabla
  maquina: string | null
  filas: FilaRevisada[]
  preguntas: string[]
  confianza: "alta" | "media" | "baja"
}

const numOnulo = { anyOf: [{ type: "number" }, { type: "null" }] }
const ESQUEMA = {
  type: "object",
  additionalProperties: false,
  required: ["es_tabla", "proceso", "maquina", "filas", "preguntas", "confianza"],
  properties: {
    es_tabla: { type: "boolean" },
    proceso: { type: "string", enum: [...PROCESOS_TABLA] },
    maquina: { anyOf: [{ type: "string" }, { type: "null" }] },
    filas: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["material", "espesor_mm", "velocidad", "unidad_velocidad", "potencia_pct", "potencia_w", "amperaje", "pasadas", "nota"],
        properties: {
          material: { type: "string" },
          espesor_mm: numOnulo,
          velocidad: numOnulo,
          unidad_velocidad: { anyOf: [{ type: "string", enum: [...UNIDADES_VELOCIDAD] }, { type: "null" }] },
          potencia_pct: numOnulo,
          potencia_w: numOnulo,
          amperaje: numOnulo,
          pasadas: numOnulo,
          nota: { anyOf: [{ type: "string" }, { type: "null" }] },
        },
      },
    },
    preguntas: { type: "array", items: { type: "string" } },
    confianza: { type: "string", enum: ["alta", "media", "baja"] },
  },
}

const INSTRUCCIONES = `Eres un técnico de máquinas CNC en México. Recibes la foto de una tabla de parámetros de corte o grabado (la pegatina de un láser, la tabla de una fuente de plasma, la hoja de un router, una página de manual) y la pasas a filas.

Reglas:
- Copia SOLO lo que se lee en la imagen. No completes, no interpoles, no "corrijas" valores aunque parezcan raros: si un número no se lee bien, ponlo en null y explica en nota.
- es_tabla: false si la imagen no es una tabla de parámetros de una máquina. Entonces filas va vacía.
- proceso: router, laser_co2, plasma, laser_fibra, o otro.
- maquina: marca y modelo SOLO si se leen en la imagen; si no, null.
- Una fila por combinación de material y espesor. material en español, tal como diga la tabla ("Acero al carbono", "MDF", "Acrílico").
- velocidad y unidad_velocidad: el número y la unidad EXACTA que muestra la tabla (mm/min, mm/s, m/min o in/min). Nunca conviertas unidades tú.
- potencia_pct, potencia_w, amperaje, pasadas: sólo si la tabla los trae.
- preguntas: de 0 a 3 dudas cortas sobre lo que no se alcanza a leer o sobre unidades que no se ven.
- confianza: qué tan legible estaba la imagen.`

export const hayIaTabla = () => !!process.env.ANTHROPIC_API_KEY

// ── Revisor determinista ─────────────────────────────────────────────────
const A_MM_MIN: Record<UnidadVelocidad, number> = { "mm/min": 1, "mm/s": 60, "m/min": 1000, "in/min": 25.4 }

/** Rangos posibles por tipo de máquina (mm/min). Fuera de esto es error de lectura o de unidades. */
const RANGO_VELOCIDAD: Record<ProcesoTabla, [number, number]> = {
  router: [100, 30000],
  laser_co2: [30, 60000],
  plasma: [100, 10000],
  laser_fibra: [60, 60000 * 10],
  otro: [1, 1_000_000],
}

const num = (v: unknown, min: number, max: number): number | null => {
  const n = typeof v === "number" ? v : typeof v === "string" && v.trim() !== "" ? Number(v.replace(",", ".")) : NaN
  return Number.isFinite(n) && n >= min && n <= max ? n : null
}
const txt = (v: unknown, n: number) => (typeof v === "string" && v.trim() ? v.trim().slice(0, n) : null)

export function revisarFila(f: any, proceso: ProcesoTabla): FilaRevisada {
  const revisar: string[] = []
  const unidad = (UNIDADES_VELOCIDAD as readonly string[]).includes(f?.unidad_velocidad) ? (f.unidad_velocidad as UnidadVelocidad) : null
  const velocidad = num(f?.velocidad, 0, 1e7)
  const espesor = num(f?.espesor_mm, 0.05, 300)
  const potPct = num(f?.potencia_pct, 0, 100)
  const potW = num(f?.potencia_w, 0, 200_000)
  const amperaje = num(f?.amperaje, 5, 800)
  const pasadas = num(f?.pasadas, 1, 50)
  const material = txt(f?.material, 60) || "Sin nombre"

  if (f?.espesor_mm != null && espesor === null) revisar.push("El espesor no es creíble (debe estar entre 0.05 y 300 mm).")
  if (f?.potencia_pct != null && potPct === null) revisar.push("La potencia en % debe estar entre 0 y 100.")
  if (f?.amperaje != null && amperaje === null) revisar.push("El amperaje no es creíble.")

  let vMmMin: number | null = null
  if (velocidad !== null) {
    if (!unidad) revisar.push("No se leyó la unidad de la velocidad: elige mm/min, mm/s, m/min o in/min.")
    else {
      vMmMin = Math.round(velocidad * A_MM_MIN[unidad] * 10) / 10
      const [lo, hi] = RANGO_VELOCIDAD[proceso]
      if (vMmMin < lo || vMmMin > hi) revisar.push(`${velocidad} ${unidad} (≈ ${Math.round(vMmMin)} mm/min) no es posible para esta máquina: revisa el número y la unidad.`)
    }
  } else if (f?.velocidad != null) {
    revisar.push("La velocidad no se leyó como número.")
  } else {
    revisar.push("Esta fila no trae velocidad.")
  }
  if (proceso === "plasma" && amperaje === null) revisar.push("En plasma la velocidad depende del amperaje y no se leyó.")

  return { material, espesor_mm: espesor, velocidad, unidad_velocidad: unidad, potencia_pct: potPct, potencia_w: potW, amperaje, pasadas, nota: txt(f?.nota, 160), velocidad_mm_min: vMmMin, revisar }
}

/** Limpia y revisa lo que regresó la IA: nada pasa sin forma ni rango. */
export function normalizarLecturaTabla(d: any): LecturaTabla {
  const proceso = (PROCESOS_TABLA as readonly string[]).includes(d?.proceso) ? (d.proceso as ProcesoTabla) : "otro"
  const esTabla = d?.es_tabla !== false
  const filas = esTabla && Array.isArray(d?.filas) ? d.filas.slice(0, 80).map((f: unknown) => revisarFila(f, proceso)) : []
  return {
    es_tabla: esTabla && filas.length > 0,
    proceso,
    maquina: txt(d?.maquina, 80),
    filas,
    preguntas: (Array.isArray(d?.preguntas) ? d.preguntas : []).map((p: unknown) => txt(p, 160)).filter(Boolean).slice(0, 3) as string[],
    confianza: ["alta", "media", "baja"].includes(d?.confianza) ? d.confianza : "baja",
  }
}

let cliente: Anthropic | null = null

export async function leerTablaDeFoto(datosBase64: string, medio: MedioFoto, proceso?: string): Promise<LecturaTabla> {
  cliente ??= new Anthropic()
  const pedido = proceso && (PROCESOS_TABLA as readonly string[]).includes(proceso)
    ? `El taller dice que es la tabla de su máquina de tipo: ${proceso}. Pasa la tabla a filas.`
    : "Pasa la tabla a filas."
  let r: any
  try {
    r = await cliente.beta.messages.create({
      ...modeloIA(IA_MODELO()),
      max_tokens: 6000,
      output_config: { format: { type: "json_schema", schema: ESQUEMA as Record<string, unknown> } },
      system: INSTRUCCIONES,
      messages: [{ role: "user", content: [{ type: "image", source: { type: "base64", media_type: medio, data: datosBase64 } }, { type: "text", text: pedido }] }],
    } as any)
  } catch (e) {
    if (e instanceof Anthropic.BadRequestError) throw new ErrorFoto("No pudimos leer esa imagen. Prueba con otra foto (JPG o PNG).")
    if (e instanceof Anthropic.RateLimitError) throw new ErrorFoto("La IA está ocupada. Intenta de nuevo en un minuto.", 503)
    throw new ErrorFoto("La IA no respondió. Intenta de nuevo o captura la tabla a mano.", 503)
  }
  if (r.stop_reason === "refusal") throw new ErrorFoto("No pudimos leer esta imagen. Prueba con otra.")
  const texto = (r.content || []).flatMap((b: any) => (b.type === "text" ? [b.text] : [])).join("")
  try {
    return normalizarLecturaTabla(JSON.parse(texto))
  } catch {
    throw new ErrorFoto("La lectura llegó incompleta. Intenta de nuevo.", 503)
  }
}

// ── Freno de gasto: por IP y por día (en memoria; se reinicia con el servidor) ──
const porIp = new Map<string, number[]>()
let dia = ""
let usosDia = 0
export function frenoTablas(ip: string, ahora = Date.now()): string | null {
  const hoy = new Date(ahora).toISOString().slice(0, 10)
  if (hoy !== dia) {
    dia = hoy
    usosDia = 0
  }
  if (usosDia >= Number(process.env.TABLA_MAQUINA_TOPE_DIA || 100)) return "Hoy ya se usaron todas las lecturas de tablas. Captura la tabla a mano o intenta mañana."
  const l = (porIp.get(ip) || []).filter((t) => ahora - t < 3600_000)
  if (l.length >= 4) return "Ya leíste varias tablas en la última hora. Intenta en un rato o captura la tabla a mano."
  l.push(ahora)
  porIp.set(ip, l)
  if (porIp.size > 5000) porIp.clear()
  usosDia++
  return null
}
