// Cotización rápida ("Trayectoria corta", dic 2026): con el archivo (o sin él),
// la cantidad y el plazo, una lista de talleres con su precio estimado.
//
// - Taller con tarifas declaradas en su perfil (panel > Perfil del taller >
//   tarifas, lib/hetna/estimado.ts): su precio. Corte: $/m², $/metro y mínimo;
//   maquinado y torno: $/hora, preparación y mínimo; impresión 3D: $/cm³ o $/g.
// - Sin tarifas: el estimado de referencia de HETNA (lib/cotizador/estimador),
//   marcado como "referencia". Nunca se inventa un precio: sin pieza medida no
//   hay número, sólo "Te cotiza".
// También la revisión automática del archivo (tipo DFM) para el cliente.

import type { GeoCad } from "./archivo-cad"
import { descuentoPorCantidad, esTarifa2D, estimar as estimarTarifa, estimarImpresion, estimarPorHora, type Tarifas } from "@/lib/hetna/estimado"
import { MAQUINADO, type MetalRef, metalDeNombre } from "./referencias-dueno"
import { MATERIALES, materialesPara, type MaterialRef, type TipoMaquina } from "./estimador"

export const CANTIDADES = [1, 10, 100, 1000] as const
export const PLAZOS = ["Esta semana", "Este mes", "Sin prisa"] as const
export type Plazo = (typeof PLAZOS)[number]

// Material que elige el cliente (paso 2). "no_se" = que el taller recomiende:
// el cotizador se comporta igual que antes de preguntar el material.
export type MaterialRapido = "no_se" | "mdf" | "acrilico" | "madera" | "aluminio" | "acero" | "plastico"
export const NOMBRE_MATERIAL: Record<MaterialRapido, string> = {
  no_se: "No sé / que el taller recomiende",
  mdf: "MDF",
  acrilico: "Acrílico",
  madera: "Madera / triplay",
  aluminio: "Aluminio",
  acero: "Acero",
  plastico: "Plástico (impresión 3D)",
}

/** Opciones según la pieza: plana (DXF/SVG, foto o texto) o 3D */
export function materialesRapido(es3D: boolean): MaterialRapido[] {
  return es3D ? ["no_se", "aluminio", "acero", "plastico", "madera"] : ["no_se", "mdf", "acrilico", "madera", "aluminio", "acero"]
}

// Máquina y hoja de referencia (lista MATERIALES del estimador) con el espesor más común
const REF_PLANA: Record<Exclude<MaterialRapido, "no_se" | "plastico">, { servicio: TipoMaquina; clave: string; espesor: number }> = {
  mdf: { servicio: "router", clave: "mdf", espesor: 6 },
  acrilico: { servicio: "laser_co2", clave: "acrilico", espesor: 3 },
  madera: { servicio: "router", clave: "triplay", espesor: 12 },
  aluminio: { servicio: "router", clave: "aluminio", espesor: 3 },
  acero: { servicio: "plasma", clave: "acero", espesor: 3.2 },
}

/** Servicio y material de referencia para el estimado de HETNA. null = no hay
 *  referencia para esa combinación (el taller cotiza o usa su tarifa).
 *  "no_se" devuelve lo de siempre: router (2D) o impresión 3D en PLA (3D). */
export function referenciaMaterial(m: MaterialRapido, es3D: boolean): { servicio: TipoMaquina; material: MaterialRef } | null {
  if (m === "no_se" || (es3D && m === "plastico")) {
    const servicio: TipoMaquina = es3D ? "impresora_3d" : "router"
    const material = materialesPara(servicio)[0]
    return material ? { servicio, material } : null
  }
  if (es3D || m === "plastico") return null
  const r = REF_PLANA[m]
  const material = materialesPara(r.servicio).find((x) => x.clave === r.clave && x.espesor === r.espesor) || MATERIALES.find((x) => x.clave === r.clave)
  return material ? { servicio: r.servicio, material } : null
}

/** Metal para la referencia de maquinado (aluminio por defecto) */
export function metalRapido(m: MaterialRapido): MetalRef | undefined {
  return metalDeNombre(NOMBRE_MATERIAL[m]) || undefined
}

/** Qué tarifas del taller aplican al material en pieza 3D */
function procesoPermitido(proceso: string, m: MaterialRapido | undefined, g: GeoCad): boolean {
  if (!m || m === "no_se" || g.tipo !== "3d") return true
  if (m === "plastico") return /impresi[oó]n 3d/i.test(proceso)
  return !/impresi[oó]n 3d/i.test(proceso)
}

// Lo que el cotizador rápido necesita de cada taller (sale de lib/hetna/talleres)
export type TallerRapido = {
  handle: string
  nombre: string
  ciudad?: string
  logo?: string | null
  verificado?: boolean
  tarifas: Tarifas
  procesos: string[]
  calificacion?: number
  resenas?: number
  respuesta_horas?: number | null
}

export type OpcionTaller = {
  taller: TallerRapido
  /** total en MXN; null = sin número (el taller cotiza) */
  precio: number | null
  fuente: "taller" | "referencia" | "sin_precio"
  proceso?: string
  /** % de descuento por volumen que aplicó el taller (sólo si el precio no quedó en el mínimo) */
  descuento?: number
  etiquetas: ("Económico" | "Más rápido" | "Mejor calificado")[]
}

/** Medida para las tarifas del taller (2D: área de la pieza y metros de corte) */
export function medidaTarifa(g: GeoCad | null) {
  if (!g || g.tipo !== "2d" || !(g.largo > 0 && g.ancho > 0)) return null
  return { ancho: g.largo, alto: g.ancho, largo: g.corte_mm }
}

/** Volumen de la pieza 3D en cm³: el real de la malla o, si no se pudo, la caja */
export function volumenPieza(g: GeoCad | null): number {
  if (!g || g.tipo !== "3d") return 0
  if (g.volumen_cm3 > 0) return g.volumen_cm3
  return g.largo > 0 && g.ancho > 0 && g.alto > 0 ? (g.largo * g.ancho * g.alto) / 1000 : 0
}

/** Minutos de máquina por pieza para maquinado/torno, con la referencia de HETNA
 *  (material que se quita del bloque ÷ tasa de remoción, promedio rápido/lento). */
export function minutosMaquinado(g: GeoCad | null, metal: MetalRef = "aluminio"): number {
  if (!g || g.tipo !== "3d" || !(g.largo > 0 && g.ancho > 0 && g.alto > 0)) return 0
  const bloque = (g.largo * g.ancho * g.alto) / 1000 // cm³
  const [f0, f1] = MAQUINADO.fraccionRemovida
  const [r0, r1] = MAQUINADO.remocion[metal]
  return (bloque * (f0 / r0 + f1 / r1)) / 2
}

/** Precio de una tarifa del taller para esta pieza (0 = no aplica o faltan datos) */
function precioDeTarifa(proceso: string, tar: Tarifas[string], g: GeoCad, cantidad: number, metal?: MetalRef): number {
  if (g.tipo === "2d") {
    const m = medidaTarifa(g)
    return m && esTarifa2D(tar) ? estimarTarifa(tar, m, cantidad) : 0
  }
  if (/impresi[oó]n 3d/i.test(proceso)) return estimarImpresion(tar, volumenPieza(g), cantidad)
  if (/maquinado|torno|fresad/i.test(proceso)) return estimarPorHora(tar, minutosMaquinado(g, metal), cantidad)
  return 0
}

/** El precio del taller con la tarifa más baja que tenga (o la del proceso pedido).
 *  2D: tarifas de corte ($/m², $/m). 3D: impresión ($/cm³ o $/g) y maquinado o
 *  torno ($/hora + preparación), con el volumen y las medidas del archivo. */
export function precioTaller(
  t: TallerRapido,
  g: GeoCad | null,
  cantidad: number,
  proceso?: string,
  metal?: MetalRef,
  material?: MaterialRapido,
): { precio: number; proceso: string; descuento?: number } | null {
  if (!g) return null
  const entradas = Object.entries(t.tarifas || {}).filter(([k]) => (!proceso || k === proceso) && procesoPermitido(k, material, g))
  const met = metal ?? (material ? metalRapido(material) : undefined)
  let mejor: { precio: number; proceso: string; descuento?: number } | null = null
  for (const [k, tar] of entradas) {
    const p = precioDeTarifa(k, tar, g, cantidad, met)
    if (p > 0 && (!mejor || p < mejor.precio)) {
      const d = p > tar.minimo ? descuentoPorCantidad(tar, cantidad) : 0
      mejor = { precio: p, proceso: k, ...(d > 0 ? { descuento: d } : {}) }
    }
  }
  return mejor
}

const califica = (t: TallerRapido) => (t.calificacion && (t.resenas || 0) >= 3 ? t.calificacion : null)

/** Lista ordenada: primero con precio (más barato arriba), luego el resto. Etiquetas
 *  sólo cuando hay con qué compararlas (al menos 2 talleres con el dato). */
export function opcionesTalleres(
  talleres: TallerRapido[],
  g: GeoCad | null,
  cantidad: number,
  referencia: number | null,
  proceso?: string,
  material?: MaterialRapido,
): OpcionTaller[] {
  const ops: OpcionTaller[] = talleres.map((t) => {
    const propio = precioTaller(t, g, cantidad, proceso, undefined, material)
    if (propio)
      return { taller: t, precio: propio.precio, fuente: "taller", proceso: propio.proceso, ...(propio.descuento ? { descuento: propio.descuento } : {}), etiquetas: [] }
    if (referencia && referencia > 0) return { taller: t, precio: referencia, fuente: "referencia", etiquetas: [] }
    return { taller: t, precio: null, fuente: "sin_precio", etiquetas: [] }
  })
  const conPrecio = ops.filter((o) => o.fuente === "taller")
  if (conPrecio.length >= 2) {
    const min = Math.min(...conPrecio.map((o) => o.precio!))
    conPrecio.filter((o) => o.precio === min).forEach((o) => o.etiquetas.push("Económico"))
  }
  const rapidos = ops.filter((o) => typeof o.taller.respuesta_horas === "number")
  if (rapidos.length >= 2) {
    const min = Math.min(...rapidos.map((o) => o.taller.respuesta_horas as number))
    rapidos.filter((o) => o.taller.respuesta_horas === min).forEach((o) => o.etiquetas.push("Más rápido"))
  }
  const calif = ops.filter((o) => califica(o.taller) !== null)
  if (calif.length >= 2) {
    const max = Math.max(...calif.map((o) => califica(o.taller)!))
    calif.filter((o) => califica(o.taller) === max).forEach((o) => o.etiquetas.push("Mejor calificado"))
  }
  const orden = { taller: 0, referencia: 1, sin_precio: 2 }
  return ops.sort(
    (a, b) =>
      orden[a.fuente] - orden[b.fuente] ||
      (a.precio ?? 0) - (b.precio ?? 0) ||
      (califica(b.taller) ?? 0) - (califica(a.taller) ?? 0) ||
      a.taller.nombre.localeCompare(b.taller.nombre),
  )
}

export type Revision = { ok: boolean; texto: string }

/** Cama de referencia: router de 1220 × 2440 mm (hoja completa) */
const CAMA = { x: 2440, y: 1220, z: 150 }

/** Revisión automática del archivo, en palabras del cliente */
export function revisarArchivo(g: GeoCad): Revision[] {
  const r: Revision[] = []
  const dims = g.tipo === "3d" ? [g.largo, g.ancho, g.alto] : [g.largo, g.ancho]
  const mayor = Math.max(...dims)
  const menorXY = Math.min(g.largo, g.ancho)
  const tieneGeo = g.tipo === "3d" ? (g.malla?.length || 0) >= 9 : g.contornos > 0 || g.corte_mm > 0
  r.push(tieneGeo ? { ok: true, texto: "El archivo tiene geometría" } : { ok: false, texto: "No encontramos piezas en el archivo" })
  if (!tieneGeo) return r
  if (mayor < 2 || mayor > 3000) r.push({ ok: false, texto: `Mide ${Math.round(mayor * 100) / 100} mm: ¿está en pulgadas o en otra unidad?` })
  else r.push({ ok: true, texto: "Las unidades se ven bien (mm)" })
  const [a, b] = [Math.max(g.largo, g.ancho), Math.min(g.largo, g.ancho)]
  const cabe = a <= CAMA.x && b <= CAMA.y && (g.tipo === "2d" || g.alto <= CAMA.z)
  r.push(cabe ? { ok: true, texto: "Cabe en una cama de 1220 × 2440 mm" } : { ok: false, texto: "Es más grande que una hoja de 1220 × 2440 mm: se hace en partes o en máquina grande" })
  if (menorXY > 0 && menorXY < 3) r.push({ ok: false, texto: "Tiene una medida menor a 3 mm: puede ser frágil de cortar" })
  if (g.tipo === "2d") {
    const rv = g.revision
    const abiertos = (rv?.casi_cerrados ?? 0) + (rv?.lineas_sueltas ?? 0)
    if (abiertos > 0) r.push({ ok: false, texto: `${abiertos} contorno(s) abierto(s) o línea(s) suelta(s): el taller tendrá que revisarlos` })
    else r.push({ ok: true, texto: `${g.contornos} contorno(s) cerrado(s)` })
    if (rv?.duplicados) r.push({ ok: false, texto: `${rv.duplicados} línea(s) duplicada(s): se cortarían dos veces` })
    if (rv?.agujeros_chicos) r.push({ ok: false, texto: `${rv.agujeros_chicos} agujero(s) de menos de 2 mm` })
  }
  return r
}

/** Texto que llega al taller con lo capturado */
export function textoSolicitud(o: { descripcion?: string; cantidad: number; plazo: Plazo; medidas?: string; archivo?: string; material?: MaterialRapido }) {
  return [
    o.descripcion?.trim() || (o.archivo ? `Pieza del archivo ${o.archivo}` : "Pieza a fabricar"),
    `Cantidad: ${o.cantidad.toLocaleString("es-MX")} pieza(s)`,
    !o.material ? "" : o.material === "no_se" ? "Material: que el taller recomiende" : `Material: ${NOMBRE_MATERIAL[o.material]}`,
    `Para: ${o.plazo.toLowerCase()}`,
    o.medidas ? `Medidas del archivo: ${o.medidas}` : "",
  ]
    .filter(Boolean)
    .join("\n")
}

// «Mándalo a cortar» (dic 2026): un diseño digital de la tienda va directo al
// cotizador rápido. El cliente ya tiene el archivo (lo compró o es gratis), así
// que no se le pide subirlo: la solicitud lleva la liga al diseño.
export type DisenoTienda = { handle: string; titulo: string }

const HANDLE_OK = /^[a-z0-9][a-z0-9-]{0,119}$/

export function ligaCortarDiseno(d: DisenoTienda): string {
  const q = new URLSearchParams({ diseno: d.handle, diseno_titulo: d.titulo.slice(0, 120), origen: "tienda-diseno" })
  return `/cotizar?${q.toString()}`
}

/** Lee ?diseno= y ?diseno_titulo= sin confiar en ellos: handle válido o nada. */
export function disenoDeParams(handle?: unknown, titulo?: unknown): DisenoTienda | null {
  const h = typeof handle === "string" ? handle.trim().toLowerCase() : ""
  if (!HANDLE_OK.test(h)) return null
  const t = typeof titulo === "string" ? titulo.replace(/\s+/g, " ").trim().slice(0, 120) : ""
  return { handle: h, titulo: t || h.replace(/-/g, " ") }
}

export const descripcionDiseno = (d: DisenoTienda) =>
  `Cortar el diseño «${d.titulo}» de la tienda HETNA: https://hetnacnc.com/mx/products/${d.handle}`
