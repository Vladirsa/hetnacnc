"use server"

// CAM Studio, fase C: las máquinas y fresas del cliente, guardadas en su
// cuenta (metadata del cliente, llave "cam_estudio") para no capturarlas cada
// vez. Sin sesión, la pantalla las guarda en el navegador.
import { limpiarMateriales } from "@/lib/cam/materiales-cam"
import { revalidateTag } from "next/cache"

import { sdk } from "../client"
import { getAuthHeaders, getCacheTag } from "./cookies"

export type MaquinaCam = {
  id: string
  nombre: string
  tipo: "router" | "laser" | "plasma"
  post: "mach3" | "grbl" | "linuxcnc" | "laser_grbl" | "ncstudio" | "richauto" | "syntec" | "fanuc" | "haas" | "centroid" | "siemens" | "mach3_pulg" | "fanuc_pulg" | "haas_pulg" | "centroid_pulg" | "plasma_codigos_m" | "shopbot" | "shopbot_pulg" | "hpgl"
  tarifa: number // MXN por hora de máquina
  smax: number // S máximo del láser (GRBL: 1000)
  // Ficha de la máquina (fase 2A). Todo es opcional: 0 o ausente = sin capturar.
  clase?: ClaseMaquina
  ejes?: number // 3 a 6
  cinematica?: CinematicaId
  rotativos?: EjeRotativo[] // los ejes que giran: letra, límites y sentido
  mesaX?: number // recorrido útil en mm
  mesaY?: number
  mesaZ?: number
  rpmMin?: number
  rpmMax?: number
  avanceMax?: number // mm/min
  rapido?: number // mm/min
  /** segundos que espera el husillo tras encender, antes de bajar a cortar (0 = sin espera; sin dato = 3) */
  esperaHusillo?: number
  /** altura de seguridad en mm: arranque, cambio de herramienta y fin (sin dato = 5) */
  zSeguro?: number
  /** altura para pasar de una figura a otra, menor que la de seguridad (sin dato = la de seguridad) */
  zTransicion?: number
  /** qué hace la máquina al terminar el programa (sin dato = volver al origen) */
  alTerminar?: "origen" | "quedarse" | "estacion"
  estacionX?: number
  estacionY?: number
  atc?: boolean // cambiador automático de herramientas
  posicionesAtc?: number
}

export type ClaseMaquina = "aficionado" | "semi" | "industrial"
export type CinematicaId = "xyz" | "xyza" | "xyzb" | "xyzc" | "ab_mixed" | "ac_table" | "bc_table" | "bc_head" | "seis"
/** Un eje que gira. La letra dice alrededor de qué eje gira (A = X, B = Y, C = Z). */
export type EjeRotativo = { letra: "A" | "B" | "C"; giroLibre: boolean; min: number; max: number; invertido: boolean }

export type FresaCam = {
  id: string
  nombre: string
  tipo: "recta" | "upcut" | "downcut" | "compresion" | "un_filo" | "bola" | "v" | "planeadora" | "desbaste" | "toroidal" | "conica_bola" | "broca"
  diametro: number // diámetro de corte
  angulo: number // sólo fresa en V
  // Ficha técnica; 0 o ausente = sin capturar
  zanco?: number // diámetro del zanco, el que entra al collet
  largoCorte?: number // largo de los filos
  largoTotal?: number
  voladizo?: number // cuánto sale del collet ya montada
  filos?: number
  materialFresa?: "carburo" | "carburo_rec" | "hss"
  numero?: number // posición T en la máquina
  notas?: string
  grupo?: string // carpeta de la base: "Madera", "Aluminio", "Grabado"…
  // Sólo las usa el CAM de 3, 4 y 5 ejes
  radio?: number // radio de esquina (toroidal)
  puntaD?: number // diámetro de la punta (cónica de bola)
  conicidad?: number // grados por lado (cónica de bola)
  hombro?: number // largo del hombro: de la punta al inicio del zanco grueso (fresas de cuello)
  refrigerante?: Refrigerante // M7 / M8 en el programa
  registroAjuste?: number // número H del largo de herramienta (G43 H), con cambiador automático
  portaD?: number // portaherramienta: diámetro y largo, para colisiones
  portaLargo?: number
  // Parámetros de corte propios de la fresa; 0 o ausente = los del material
  pasada?: number // profundidad por pasada (mm)
  traslape?: number // % del diámetro que se encima en el cajeado
  rpm?: number
  avance?: number // mm/min
  penetracion?: number // mm/min
}

export type Refrigerante = "ninguno" | "m7" | "m8"

/** Una fila de la tabla de corte de un material: lo que se usa con una fresa de ese diámetro. */
export type RecetaCorte = {
  diametro: number // mm de la fresa
  avance: number // mm/min en el plano
  penetracion: number // mm/min al bajar en Z
  pasada: number // mm por vuelta
  rpm: number
}

/** Material de la biblioteca del cliente, con su tabla de corte por diámetro de fresa. */
export type MaterialCam = {
  id: string
  nombre: string
  densidad: number // g/cm³ (0 = sin dato)
  notas: string
  tabla: RecetaCorte[]
}

export type DatosCam = { maquinas: MaquinaCam[]; fresas: FresaCam[]; materiales: MaterialCam[] }

const LLAVE = "cam_estudio"
const POSTS = ["mach3", "grbl", "linuxcnc", "laser_grbl", "ncstudio", "richauto", "syntec", "fanuc", "haas", "centroid", "siemens", "mach3_pulg", "fanuc_pulg", "haas_pulg", "centroid_pulg", "plasma_codigos_m", "shopbot", "shopbot_pulg", "hpgl"]
const REFRIGERANTES = ["ninguno", "m7", "m8"]
const CLASES = ["aficionado", "semi", "industrial"]
const CINEMATICAS = ["xyz", "xyza", "xyzb", "xyzc", "ab_mixed", "ac_table", "bc_table", "bc_head", "seis"]
const LETRAS = ["A", "B", "C"]
const TIPOS_FRESA = ["recta", "upcut", "downcut", "compresion", "un_filo", "bola", "v", "planeadora", "desbaste", "toroidal", "conica_bola", "broca"]
const MATERIALES_FRESA = ["carburo", "carburo_rec", "hss"]

const texto = (v: unknown, max = 40) => String(v ?? "").replace(/[<>]/g, "").trim().slice(0, max)
const num = (v: unknown, min: number, max: number, def: number) => {
  const n = Number(v)
  return Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : def
}

/** La ficha de la máquina (fase 2A): lo que no venga o no sea válido se omite, nunca se inventa. */
function limpiarFicha(m: any): Partial<MaquinaCam> {
  const f: Partial<MaquinaCam> = {}
  if (CLASES.includes(m?.clase)) f.clase = m.clase
  const ejes = Math.round(Number(m?.ejes))
  if (ejes >= 3 && ejes <= 6) f.ejes = ejes
  if (CINEMATICAS.includes(m?.cinematica)) f.cinematica = m.cinematica
  if (Array.isArray(m?.rotativos)) {
    const letras = new Set<string>()
    f.rotativos = m.rotativos
      .slice(0, 3)
      .filter((r: any) => LETRAS.includes(r?.letra) && !letras.has(r.letra) && letras.add(r.letra))
      .map((r: any) => ({ letra: r.letra, giroLibre: !!r.giroLibre, min: num(r.min, -360, 360, -360), max: num(r.max, -360, 360, 360), invertido: !!r.invertido }))
  }
  for (const k of ["mesaX", "mesaY", "mesaZ", "rpmMin", "rpmMax", "avanceMax", "rapido"] as const) {
    const v = num(m?.[k], 0, 1000000, 0)
    if (v > 0) f[k] = v
  }
  // la espera del husillo sí guarda el 0 (alguien que no quiere pausa); sin dato se queda con la de fábrica
  if (m?.esperaHusillo !== undefined && m?.esperaHusillo !== null && m?.esperaHusillo !== "" && Number.isFinite(Number(m.esperaHusillo))) f.esperaHusillo = num(m.esperaHusillo, 0, 30, 3)
  const zs = Number(m?.zSeguro)
  if (Number.isFinite(zs) && zs >= 1 && zs <= 100) f.zSeguro = zs
  const zt = Number(m?.zTransicion)
  if (Number.isFinite(zt) && zt >= 1 && zt <= 100) f.zTransicion = zt
  if (m?.alTerminar === "quedarse" || m?.alTerminar === "estacion") {
    f.alTerminar = m.alTerminar
    if (m.alTerminar === "estacion") {
      f.estacionX = num(m?.estacionX, -10000, 10000, 0)
      f.estacionY = num(m?.estacionY, -10000, 10000, 0)
    }
  }
  if (m?.atc === true) f.atc = true
  const pos = Math.round(Number(m?.posicionesAtc))
  if (pos >= 1 && pos <= 99) f.posicionesAtc = pos
  return f
}

function limpiar(d: unknown): DatosCam {
  const o = (d && typeof d === "object" ? d : {}) as Record<string, unknown>
  const maquinas = (Array.isArray(o.maquinas) ? o.maquinas : []).slice(0, 10).map((m: any, i: number) => ({
    id: texto(m?.id, 24) || `m${i}`,
    nombre: texto(m?.nombre) || `Máquina ${i + 1}`,
    tipo: m?.tipo === "laser" ? ("laser" as const) : m?.tipo === "plasma" ? ("plasma" as const) : ("router" as const),
    post: (POSTS.includes(m?.post) ? m.post : "mach3") as MaquinaCam["post"],
    tarifa: num(m?.tarifa, 0, 100000, 0),
    smax: num(m?.smax, 1, 100000, 1000),
    ...limpiarFicha(m),
  }))
  const fresas = (Array.isArray(o.fresas) ? o.fresas : []).slice(0, 80).map((f: any, i: number) => ({
    id: texto(f?.id, 24) || `f${i}`,
    nombre: texto(f?.nombre) || `Fresa ${i + 1}`,
    tipo: (TIPOS_FRESA.includes(f?.tipo) ? f.tipo : "recta") as FresaCam["tipo"],
    diametro: num(f?.diametro, 0.1, 30, 6),
    angulo: num(f?.angulo, 10, 150, 90),
    zanco: num(f?.zanco, 0, 50, 0),
    largoCorte: num(f?.largoCorte, 0, 300, 0),
    largoTotal: num(f?.largoTotal, 0, 500, 0),
    voladizo: num(f?.voladizo, 0, 500, 0),
    filos: Math.round(num(f?.filos, 0, 12, 0)),
    materialFresa: (MATERIALES_FRESA.includes(f?.materialFresa) ? f.materialFresa : "carburo") as FresaCam["materialFresa"],
    numero: Math.round(num(f?.numero, 0, 999, 0)),
    notas: texto(f?.notas, 200),
    grupo: texto(f?.grupo, 30),
    radio: num(f?.radio, 0, 100, 0),
    puntaD: num(f?.puntaD, 0, 100, 0),
    conicidad: num(f?.conicidad, 0, 45, 0),
    hombro: num(f?.hombro, 0, 500, 0),
    refrigerante: (REFRIGERANTES.includes(f?.refrigerante) ? f.refrigerante : "ninguno") as Refrigerante,
    registroAjuste: Math.round(num(f?.registroAjuste, 0, 99, 0)),
    portaD: num(f?.portaD, 0, 400, 0),
    portaLargo: num(f?.portaLargo, 0, 400, 0),
    pasada: num(f?.pasada, 0, 50, 0),
    traslape: num(f?.traslape, 0, 95, 0),
    rpm: num(f?.rpm, 0, 60000, 0),
    avance: num(f?.avance, 0, 30000, 0),
    penetracion: num(f?.penetracion, 0, 10000, 0),
  }))
  const materiales = limpiarMateriales(o.materiales)
  return { maquinas, fresas, materiales }
}

async function leerMetadata(): Promise<Record<string, unknown> | null> {
  const headers = await getAuthHeaders()
  if (!headers || !Object.keys(headers).length) return null
  return ((sdk.store as any).customers.me.query({ fields: "id,metadata", fetchOptions: { headers, cache: "no-store" } } as never) as unknown as Promise<{
    customer: { metadata?: Record<string, unknown> | null }
  }>)
    .then(({ customer }) => customer?.metadata ?? {})
    .catch(() => null)
}

/** Máquinas y fresas guardadas; sesion=false si no hay cuenta abierta. */
export async function leerMaquinasCam(): Promise<{ sesion: boolean; datos: DatosCam }> {
  const metadata = await leerMetadata()
  if (!metadata) return { sesion: false, datos: { maquinas: [], fresas: [], materiales: [] } }
  return { sesion: true, datos: limpiar(metadata[LLAVE]) }
}

export async function guardarMaquinasCam(datos: DatosCam): Promise<{ ok: boolean; error?: string }> {
  const metadata = await leerMetadata()
  if (!metadata) return { ok: false, error: "Inicia sesión para guardar en tu cuenta." }
  const headers = await getAuthHeaders()
  try {
    await (sdk.store as any).customers.me.mutate({ metadata: { ...metadata, [LLAVE]: limpiar(datos) }, fetchOptions: { headers } } as never)
    revalidateTag(await getCacheTag("customers"))
    return { ok: true }
  } catch {
    return { ok: false, error: "No se pudo guardar. Intenta otra vez." }
  }
}
