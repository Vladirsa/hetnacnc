import { esAccesorio, modeloAccesorio, accesorioDe, hexValido, BASE_DE_DIBUJO, type AccesorioProveedor, type OfertaItem } from "./accesorios"
import { type PuertaFrente } from "./bisagras"
import type { LadoCanto } from "./tableros"
// Escena del Estudio de Muebles: un cuarto con muebles puestos en fila, como en
// un programa de cocinas. Cada mueble es un modelo de la biblioteca
// (bibliotecaCocina) con sus medidas. En cada pared los de piso (bajos,
// columnas, muebles de la casa) van en una fila y los de pared (altos) en otra,
// pegados a la pared. Sobre los bajos de cocina seguidos va una cubierta corrida.
//
// El cuarto puede ser en línea (pared A), en L (A y un lado), en U (A y los dos
// lados) y llevar isla. Cada pared se arma derecha (para fabricar) y el visor la
// gira a su lugar con "colocacion", igual que la cocina en habitación (cocina.ts).
//
// Ejes como el resto del generador (mm): X a lo ancho, Y a lo hondo, Z alto. En el
// cuarto, la pared A corre sobre X de 0 al ancho del cuarto y su cara queda en
// y = W (el fondo del mueble más hondo); el cuarto queda hacia y menor.

import { MODELOS_COCINA, opcionesModelo, type ModeloCocina } from "./bibliotecaCocina"
import type { TableroC } from "./componentes"
import { GABINETE_INICIO, gabinete, type Frente } from "./gabinete"

export type Pared = "A" | "izq" | "der" | "isla"
export type Forma = "recta" | "L" | "U"
export type Fila = "piso" | "pared"

export type ItemEscena = {
  id: string
  modelo: string // id de MODELOS_COCINA o HUECO
  ancho: number
  alto: number
  fondo: number
  frente?: Frente
  repisas?: number
  cajones?: number
  cajonesInt?: number // cajones por dentro (closet), detrás de las puertas
  repisasEn?: number[] // alturas (mm desde el piso del mueble) de cada repisa, puestas a mano; manda sobre `repisas`
  peine?: number // divisiones entrelazadas con las repisas: tolerancia de la ranura (mm)
  divisionesX?: number[] // divisiones verticales: centro de cada una (mm desde el costado izquierdo)
  recorteFrente?: boolean // costados recortados adelante, hasta el zoclo (cabe la punta del pie)
  recorteAtras?: boolean // …y atrás, para arrimarlo a una pared con zoclo
  movibles?: boolean // repisas movibles sobre pines (se acomodan a la altura que se quiera)
  pared?: Pared // en qué pared va (A si no se dice)
  separacion?: number // espacio libre entre él y el anterior de su fila, del lado de donde se acomoda la pared (mm)
  material?: string // color/material de este mueble (si no, el del diseño)
  piezas?: Record<string, AjustePieza> // cambios a piezas sueltas, por su nombre dentro del mueble ("Costado izquierdo")
  herraje?: string // id del herraje de las uniones de este mueble (sin dato: el del proyecto)
  color?: string // sólo accesorios (refri, mesa…): su color en el 3D, "#rrggbb"
  oferta?: OfertaItem // accesorio de un proveedor de HETNA: el producto que se compra
}

/** Un accesorio del diseño a partir del producto de un proveedor (su forma, medidas y color). */
export function itemDeProveedor(a: AccesorioProveedor, pared: Pared = "A"): ItemEscena | null {
  const it = itemNuevo(BASE_DE_DIBUJO[a.dibujo], pared)
  if (!it) return null
  return { ...it, ancho: a.ancho, alto: a.alto, fondo: a.fondo, ...(a.color ? { color: a.color } : {}), oferta: { id: a.ofertaId, titulo: a.titulo, handle: a.handle, ...(a.marca ? { marca: a.marca } : {}) } }
}
/** Lo que se le cambia a una pieza de un mueble: su material o quitarla. */
export type AjustePieza = { material?: string; quitar?: boolean; canto?: LadoCanto[] /* orillas con canto a mano ([] = sin canto) */ }
/** Nombre de la pieza dentro de su mueble ("M2 Bajo 2 puertas: Costado izquierdo" → "Costado izquierdo"). */
export function nombreEnMueble(e: Pick<Escena, "prefijo">, it: Pick<ItemEscena, "id" | "modelo">, nombre: string): string | null {
  const pre = `${e.prefijo[it.id] || ""}${modeloDe(it.modelo)?.nombre || ""}: `
  return e.prefijo[it.id] && nombre.startsWith(pre) ? nombre.slice(pre.length) : null
}

// ventana o puerta en una pared. "desde": en la pared A, desde la esquina izquierda;
// en los lados, desde la pared A (la esquina) hacia afuera
export type Abertura = { id: string; pared: Exclude<Pared, "isla">; tipo: "ventana" | "puerta"; desde: number; ancho: number; alto: number; sobrePiso: number }

// Medidas reales de una pared: los albañiles no las dejan a escuadra ni a plomo.
// Para la pared del fondo, el ancho es de muro a muro; para los lados, de la esquina al final.
export type MedidaReal = {
  abajo?: number // ancho a 10 cm del piso
  medio?: number // ancho a la altura de la cubierta (90 cm)
  arriba?: number // ancho a la altura de los altos (2 m)
  desplome?: number // cuánto se viene la pared hacia el cuarto de abajo a arriba (mm; negativo: se va hacia atrás)
  desnivel?: number // diferencia del piso de un extremo al otro de la pared (mm)
  techo?: number // alto del techo en su punto más bajo, en esa pared
}
export type ParedReal = Exclude<Pared, "isla">
// zoclo (rodapié) en el piso de las paredes: los muebles de piso se separan de la pared lo
// que mide de grueso, o llevan una muesca atrás en los costados para pasar por encima
export type ZocloPared = { alto: number; grueso: number; solucion: "separar" | "muesca" }

export type Cuarto = {
  forma: Forma
  ladoL: "izq" | "der" // en L: de qué lado va la segunda pared
  isla: boolean
  ancho: number // largo de la pared A
  izq: number // largo de la pared izquierda
  der: number // largo de la pared derecha
  alto: number // alto del techo
  pasilloIsla: number // de la cubierta de la pared A al frente de la isla
  aberturas: Abertura[]
  reales?: Partial<Record<ParedReal, MedidaReal>>
  zoclo?: ZocloPared // sin dato (o alto 0): no hay zoclo
}

export const CUARTO_INICIO: Cuarto = { forma: "recta", ladoL: "izq", isla: false, ancho: 3600, izq: 2400, der: 2400, alto: 2500, pasilloIsla: 1000, aberturas: [] }

export type OpcionesEscena = {
  grosor: number
  alturaAltos: number // de dónde salen los altos (su piso), desde el suelo
  cubierta: boolean
  gCubierta: number
  cuarto: Cuarto
  materialFrentes?: string // puertas y frentes de cajón de todo el proyecto; sin dato: como el cuerpo
}

/** Si es de los frentes del proyecto: puertas, frentes de cajón, panel ciego y el frente de los rellenos (va al ras de las puertas). */
export const esDeFrentes = (t: { nombre: string; rol?: string }) => t.rol === "puerta" || t.rol === "frente" || /^R\d+ [^:]+: Frente( \(|$)/.test(t.nombre)

/** Altura de donde empieza una abertura: la puerta, desde el piso. */
export const zAbertura = (a: Pick<Abertura, "tipo" | "sobrePiso">) => (a.tipo === "puerta" ? 0 : Math.max(0, a.sobrePiso))

export const NOMBRE_PARED: Record<Pared, string> = { A: "Pared del fondo", izq: "Pared izquierda", der: "Pared derecha", isla: "Isla" }

// alto de referencia de los altos (los más chicos se alinean arriba con éste)
const ALTO_ALTOS = 720
// entre una pared y la siguiente en la tira que se fabrica (no se ve: el visor las gira a su lugar)
const ENTRE_PAREDES = 2000
/** Hasta dónde llegan, de abajo a arriba, los muebles de piso (cubierta o la columna más alta) y los altos de una pared. */
function topesDe(its: ItemEscena[], zCub: number, alturaAltos = 0): { piso: number; altos: number } {
  const piso = its.filter((it) => filaDe(it) === "piso" && !esHueco(it.modelo))
  const altos = its.filter((it) => filaDe(it) === "pared" && !esHueco(it.modelo))
  return { piso: piso.length ? Math.max(zCub, ...piso.map((it) => it.alto)) : 0, altos: altos.length ? Math.max(...altos.map((it) => alturaAltos + Math.max(0, ALTO_ALTOS - it.alto) + it.alto)) : 0 }
}

export const ESCENA_INICIO: OpcionesEscena = { grosor: 16, alturaAltos: 1450, cubierta: true, gCubierta: 28, cuarto: CUARTO_INICIO }

// espacio vacío (para el refri, la estufa o una ventana): no lleva tableros
export const HUECO = "hueco"
export const MODELO_HUECO: ModeloCocina = { id: HUECO, nombre: "Espacio libre", grupo: "Bajos", base: "bajo", medidas: { ancho: 600, alto: 720, fondo: 560 }, receta: {} }

// hueco de escritorio: espacio para la silla con la cubierta corrida encima (las cajoneras a los lados la cargan)
export const HUECO_ESCRITORIO = "hueco-escritorio"
const MODELO_HUECO_ESCRITORIO: ModeloCocina = { id: HUECO_ESCRITORIO, nombre: "Hueco para la silla", grupo: "Oficina", base: "bajo", medidas: { ancho: 900, alto: 720, fondo: 600 }, receta: {}, cubierta: true }
// espacios sin tableros: un solo registro para saber cuáles son y su modelo
// ---- cocción: estufa y campana de pared son aparatos (no llevan tableros, se ven en el 3D);
// la parrilla y la campana empotrada van dentro de un mueble que lleva su recorte ----
export const ESTUFA = "estufa"
export const CAMPANA = "campana"
export const PARRILLA = "bajo-parrilla"
export const CAMPANA_EMPOTRADA = "alto-campana"
const MODELO_ESTUFA: ModeloCocina = { id: ESTUFA, nombre: "Estufa de piso", grupo: "Bajos", base: "bajo", medidas: { ancho: 760, alto: 720, fondo: 600 }, receta: {} }
const MODELO_CAMPANA: ModeloCocina = { id: CAMPANA, nombre: "Campana de pared", grupo: "Altos", base: "alto", medidas: { ancho: 760, alto: 720, fondo: 500 }, receta: {} }
const COCCION: Record<string, ModeloCocina> = {
  // sin techo ni travesaños (el cuerpo de la parrilla baja por ahí) y sin fondo (paso del gas o la luz)
  [PARRILLA]: { id: PARRILLA, nombre: "Bajo para parrilla", grupo: "Bajos", base: "bajo", medidas: { ancho: 800, alto: 720, fondo: 560 }, receta: { frente: "puertas", repisas: 0, techo: "sin", fondoTipo: "sin" } },
  [CAMPANA_EMPOTRADA]: { id: CAMPANA_EMPOTRADA, nombre: "Alto con campana empotrada", grupo: "Altos", base: "alto", medidas: { ancho: 600, alto: 720, fondo: 320 }, receta: { frente: "puertas", repisas: 0 } },
}
/** Para los botones de la biblioteca: [id, ayuda]. */
export const MODELOS_COCCION: [string, string][] = [
  [ESTUFA, "Hueco para la estufa: corta la cubierta y se ve en el 3D"],
  [PARRILLA, "Gabinete con el recorte de la parrilla en la cubierta"],
  [CAMPANA, "Campana con chimenea, en la fila de los altos"],
  [CAMPANA_EMPOTRADA, "Alto con el recorte abajo para la campana y salida del ducto arriba"],
]
// medidas de cocción (mm). Recortes de referencia: cada marca pide el suyo
const RECORTE_PARRILLA = { ancho: 560, fondo: 490, anchoMin: 450 }
const CAMPANA_DIST = { min: 650, max: 750 } // de los quemadores a la campana
const MARGEN_EMPOTRADA = 25 // del recorte de la campana empotrada a la orilla de su piso
const DUCTO = 170 // salida para un ducto de Ø150
const CENTRO_CAMPANA = 50 // cuánto se puede correr la campana del centro de la estufa
export const esCoccion = (id: string) => id === ESTUFA || id === PARRILLA
export const esCampana = (id: string) => id === CAMPANA || id === CAMPANA_EMPOTRADA
/** Estufa o campana de pared: hueco en la escena, pero se dibuja el aparato. */
export const esAparato = (id: string) => id === ESTUFA || id === CAMPANA

const HUECOS: Record<string, ModeloCocina> = { [HUECO]: MODELO_HUECO, [HUECO_ESCRITORIO]: MODELO_HUECO_ESCRITORIO, [ESTUFA]: MODELO_ESTUFA, [CAMPANA]: MODELO_CAMPANA }
export const esHueco = (id: string) => Object.prototype.hasOwnProperty.call(HUECOS, id) || esAccesorio(id)

// relleno de ajuste: tira de frente entre el último mueble y la pared (con su costilla para
// fijarla). Si va pegado a una pared que varía, se corta más ancho y se rebaja en obra.
export const RELLENO = "relleno"
export const RELLENO_ALTO = "relleno-alto"
const RELLENOS: Record<string, ModeloCocina> = {
  [RELLENO]: { id: RELLENO, nombre: "Relleno de ajuste", grupo: "Bajos", base: "bajo", medidas: { ancho: 50, alto: 720, fondo: 560 }, receta: {} },
  [RELLENO_ALTO]: { id: RELLENO_ALTO, nombre: "Relleno de ajuste alto", grupo: "Altos", base: "alto", medidas: { ancho: 50, alto: 720, fondo: 320 }, receta: {} },
}
export const esRelleno = (id: string) => Object.prototype.hasOwnProperty.call(RELLENOS, id)
/** Sin caja de mueble (no lleva frente, repisas ni cajones): los espacios y los rellenos. */
export const sinCaja = (id: string) => esHueco(id) || esRelleno(id)
export const ANCHO_MIN_RELLENO = 20
export const modeloDe = (id: string) => (esAccesorio(id) ? modeloAccesorio(id) : esHueco(id) ? HUECOS[id] : esRelleno(id) ? RELLENOS[id] : Object.prototype.hasOwnProperty.call(COCCION, id) ? COCCION[id] : MODELOS_COCINA.find((m) => m.id === id))
/** Lleva cubierta corrida encima: los bajos de cocina y los que lo marcan (lavabo, escritorio). */
export const llevaCubierta = (m: ModeloCocina) => m.grupo === "Bajos" || !!m.cubierta
export const filaDe = (it: Pick<ItemEscena, "modelo">): Fila => (modeloDe(it.modelo)?.base === "alto" ? "pared" : "piso")
export const paredDe = (it: Pick<ItemEscena, "pared">): Pared => it.pared || "A"

/** Paredes que tiene el cuarto, en el orden en que se arman. */
export function paredesDe(c: Cuarto): Pared[] {
  const p: Pared[] = ["A"]
  if (c.forma === "L") p.push(c.ladoL)
  if (c.forma === "U") p.push("izq", "der")
  if (c.isla) p.push("isla")
  return p
}

let ultimoId = 0
export const idNuevo = () => `i${Date.now().toString(36)}${(ultimoId++).toString(36)}`

/** Mueble nuevo con las medidas de inicio de su modelo. */
export function itemNuevo(modelo: string, pared: Pared = "A"): ItemEscena | null {
  const m = modeloDe(modelo)
  if (!m) return null
  return { id: idNuevo(), modelo, ...m.medidas, ...(pared !== "A" ? { pared } : {}) }
}

const lista = (pared: Pared, ids: [string, number][]) => ids.map(([id, ancho]) => ({ ...itemNuevo(id, pared)!, ancho }))

/** Cocina de inicio: dos bajos y su par de altos. */
export function escenaInicio(): ItemEscena[] {
  return lista("A", [["cajonera-3", 600], ["fregadero", 800], ["bajo-2p", 800], ["alto-1p", 600], ["alto-2p", 800], ["alto-2p", 800]])
}

export type Plantilla = "recta" | "L" | "U" | "isla" | "closet" | "closetL" | "bano" | "oficina"
export const PLANTILLAS: [Plantilla, string][] = [
  ["recta", "Cocina en línea"],
  ["L", "Cocina en L"],
  ["U", "Cocina en U"],
  ["isla", "Cocina con isla"],
  ["closet", "Closet de pared"],
  ["closetL", "Closet en L (vestidor)"],
  ["bano", "Baño con lavabo"],
  ["oficina", "Escritorio de oficina"],
]
const conSep = (it: ItemEscena, separacion: number): ItemEscena => ({ ...it, separacion })

/** Plantillas: los muebles y la forma del cuarto. */
export function plantilla(cual: Plantilla): { items: ItemEscena[]; cuarto: Partial<Cuarto> } {
  if (cual === "recta") return { items: escenaInicio(), cuarto: { forma: "recta", isla: false } }
  if (cual === "closet")
    return { cuarto: { forma: "recta", isla: false, ancho: 2800 }, items: lista("A", [["closet-colgar", 900], ["closet-repisas", 600], ["closet-colgar-corto", 900]]) }
  if (cual === "closetL")
    return {
      cuarto: { forma: "L", ladoL: "izq", isla: false, ancho: 2800, izq: 2400 },
      items: [
        ...lista("A", [["closet-esquinero", 1200], ["closet-colgar", 900], ["closet-cajones-int", 600]]),
        ...lista("izq", [["closet-colgar-corto", 900], ["closet-zapatos", 600]]),
      ],
    }
  if (cual === "bano") {
    const [lav, wc, torre, botiquin, repisa] = lista("A", [["lavabo-puertas", 800], [HUECO, 700], ["torre-bano", 400], ["botiquin", 600], ["repisa-wc", 600]])
    return { cuarto: { forma: "recta", isla: false, ancho: 2200 }, items: [lav, wc, torre, conSep(botiquin, 100), conSep(repisa, 150)] }
  }
  if (cual === "oficina") {
    const [caj, hueco, arch, rep1, rep2] = lista("A", [["oficina-cajonera", 450], [HUECO_ESCRITORIO, 1000], ["oficina-archivero", 500], ["oficina-repisa", 900], ["oficina-repisa", 900]])
    return { cuarto: { forma: "recta", isla: false, ancho: 2600 }, items: [caj, hueco, arch, conSep(rep1, 500), rep2] }
  }
  const esq: [string, number][] = [["esquinero", 1000]]
  if (cual === "L")
    return {
      cuarto: { forma: "L", ladoL: "izq", isla: false, ancho: 3400, izq: 2600 },
      items: [
        ...lista("A", [...esq, ["fregadero", 800], ["cajonera-3", 600], ["alacena", 600], ["alto-2p", 800], ["alto-2p", 800], ["alto-1p", 600]]),
        ...lista("izq", [["bajo-2p", 800], ["bajo-1p", 450], ["alto-2p", 800], ["alto-1p", 450]]),
      ],
    }
  if (cual === "U")
    return {
      cuarto: { forma: "U", isla: false, ancho: 3400, izq: 2400, der: 2400 },
      items: [
        ...lista("A", [...esq, ["fregadero", 800], ["bajo-1p", 600], ["esquinero", 1000], ["alto-2p", 800], ["alto-2p", 800], ["alto-2p", 800]]),
        ...lista("izq", [["bajo-2p", 800], ["cajonera-3", 600], ["alto-2p", 800], ["alto-1p", 600]]),
        ...lista("der", [["bajo-2p", 800], ["bajo-1p", 600], ["alto-2p", 800], ["alto-1p", 600]]),
      ],
    }
  return {
    cuarto: { forma: "recta", isla: true, ancho: 3600, pasilloIsla: 1000 },
    items: [
      ...lista("A", [["alacena", 600], ["cajonera-3", 600], ["fregadero", 800], ["bajo-2p", 800], ["bajo-1p", 600], ["alto-2p", 800], ["alto-2p", 800], ["alto-1p", 600]]),
      ...lista("isla", [["bajo-2p", 800], ["cajonera-3", 600], ["bajo-2p", 800]]),
    ],
  }
}

// caja de muro o vidrio; eje: el lado delgado (de qué lado queda el cuarto, para esconderlo en el 3D)
export type CajaMuro = { lo: [number, number, number]; hi: [number, number, number]; eje?: "x" | "y" }
export type Colocacion = { x0: number; x1: number; origen: number; giro: number; dx: number; dy: number }
type Pt2 = [number, number]
export type Lugar = {
  pared: Pared
  fila: Fila
  s0: number // a lo largo de la pared, como "desde" de las aberturas
  s1: number
  z0: number
  z1: number
  huella: Pt2[] // las 4 esquinas en el piso del cuarto (planta)
  frente: Pt2[] // [esquina izq, esquina der] del frente, para las cotas de la planta
}

export type Escena = {
  tableros: TableroC[]
  avisos: string[]
  lugar: Record<string, Lugar> // por id del mueble
  puertas: Record<string, PuertaFrente[]> // por id: las puertas de cada mueble vistas de frente (x desde su izquierda, z desde su base)
  prefijo: Record<string, string> // por id: con qué empiezan los nombres de sus tableros
  largo: Record<Pared, number> // lo que ocupan los muebles en cada pared
  paredes: Pared[]
  colocacion: Colocacion[]
  muros: CajaMuro[]
  vidrios: CajaMuro[]
  W: number // y de la cara de la pared A
  inicioLado: number // de la pared A a donde empiezan los muebles de los lados
  islaY: [number, number] | null // de dónde a dónde va la isla en Y (planta)
  frenteA: number // y del frente de la cubierta de la pared A (de ahí se mide el pasillo)
  cubiertas: { pared: Pared; s0: number; s1: number; z0: number; z1: number; huella: Pt2[] }[]
  aparatos: Aparato3D[] // estufa, parrilla y campanas, en coordenadas del cuarto (sólo para verlos)
}
export type Aparato3D = { tipo: string; lo: [number, number, number]; hi: [number, number, number]; frente?: "x-" | "x+" | "y-" | "y+"; color?: string }

const r1 = (v: number) => Math.round(v * 10) / 10
/** Ancho máximo de un mueble: los accesorios (sofá, mesa de comedor) pasan de 1200. */
export const maxAncho = (id: string) => (esAccesorio(id) ? 3000 : 1200)
/** Ocupa fondo en el piso (se dibuja): lo que lleva tableros, la estufa y los accesorios; un espacio libre no. */
const ocupaFondo = (id: string) => !esHueco(id) || esAparato(id) || esAccesorio(id)
const anchoDe = (it: ItemEscena, m: ModeloCocina) => Math.max(esRelleno(m.id) ? ANCHO_MIN_RELLENO : 150, Math.min(maxAncho(it.modelo), it.ancho || m.medidas.ancho))
const sepDe = (it: ItemEscena) => Math.max(0, Math.min(3000, Math.round(it.separacion || 0)))
// punto de la tira (x, y) a su lugar en el cuarto (la misma cuenta que hace el visor)
export function aCuarto(c: Colocacion, x: number, y: number): Pt2 {
  const a = x - c.origen, co = Math.round(Math.cos(c.giro)), si = Math.round(Math.sin(c.giro))
  return [r1(c.dx + a * co - y * si), r1(c.dy + a * si + y * co)]
}

/** Las medidas reales de una pared que sí se dieron. */
const anchosReales = (m?: MedidaReal) => (m ? [m.abajo, m.medio, m.arriba].filter((v): v is number => typeof v === "number" && v > 0) : [])
/** Cuánto varía el ancho de una pared entre sus medidas reales (0 si no hay dos). */
export function variacionPared(m?: MedidaReal) {
  const a = anchosReales(m)
  return a.length > 1 ? Math.max(...a) - Math.min(...a) : 0
}
const zonaDe = (m: MedidaReal | undefined, fila: Fila, sube = false) =>
  (m ? (fila === "piso" ? (sube ? [m.abajo, m.medio, m.arriba] : [m.abajo, m.medio]) : [m.medio, m.arriba]) : []).filter((v): v is number => typeof v === "number" && v > 0)
/** Cuánto varía la pared en la zona de una fila (lo que hay que rebajar a su relleno). */
export function variacionZona(m: MedidaReal | undefined, fila: Fila, sube = false) {
  const a = zonaDe(m, fila, sube)
  return a.length > 1 ? Math.max(...a) - Math.min(...a) : 0
}
/**
 * Lo que cabe en una pared para cada fila: la medida más chica entre la de diseño y las
 * reales de esa zona (abajo y a media altura para los de piso; media y arriba para los altos).
 */
// sube: en la fila de piso hay columnas que llegan a la altura de los altos (cuenta también arriba)
export function anchoUtil(nominal: number, m: MedidaReal | undefined, fila: Fila, sube = false) {
  return Math.min(nominal, ...zonaDe(m, fila, sube))
}
/** Zoclo de pared que sí cuenta (con alto y grueso). */
export const HOLGURA_MUESCA = 3
export const zocloDe = (c: Cuarto): ZocloPared | null => (c.zoclo && c.zoclo.alto > 0 && c.zoclo.grueso > 0 ? c.zoclo : null)
// la muesca del costado: el grueso, sin llegar al zoclo trasero del mueble (a 40 mm de atrás);
// el alto, por debajo del piso del mueble (su propio zoclo)
const MUESCA_MAX_GRUESO = 30

export function armarEscena(items: ItemEscena[], o: OpcionesEscena = ESCENA_INICIO): Escena {
  const c = o.cuarto
  const avisos: string[] = []
  const tableros: TableroC[] = []
  const lugar: Record<string, Lugar> = {}
  const puertas: Record<string, PuertaFrente[]> = {}
  const prefijo: Record<string, string> = {}
  const paredes = paredesDe(c)
  const largo: Record<Pared, number> = { A: 0, izq: 0, der: 0, isla: 0 }
  const colocacion: Colocacion[] = []
  const cubiertas: Escena["cubiertas"] = []
  // todas las paredes tienen la cara en y = W de su tira
  const W = Math.max(300, ...items.map((it) => it.fondo || 0))
  const LA = Math.max(1200, Math.min(12000, c.ancho))
  let n = 0
  let nR = 0 // rellenos
  let offset = 0
  let inicioLado = 0
  let islaY: [number, number] | null = null

  // zoclo de la pared: separa los muebles de piso (o lleva muesca en sus costados)
  const zp = zocloDe(c)
  let muesca = zp?.solucion === "muesca"
  if (zp && muesca) {
    // el zoclo más bajo de los muebles de piso pegados a la pared: la muesca tiene que quedar abajo de su piso
    const zoclos = items
      .filter((it) => paredDe(it) !== "isla" && filaDe(it) === "piso" && !sinCaja(it.modelo) && modeloDe(it.modelo))
      .map((it) => opcionesModelo(modeloDe(it.modelo)!, { ancho: it.ancho, alto: it.alto, fondo: it.fondo }, o.grosor).zoclo)
    const zMin = zoclos.length ? Math.min(...zoclos) : Infinity
    if (zp.grueso > MUESCA_MAX_GRUESO || zp.alto + HOLGURA_MUESCA >= zMin) {
      muesca = false
      avisos.push(
        zp.grueso > MUESCA_MAX_GRUESO
          ? `El zoclo de la pared mide ${zp.grueso} mm de grueso: con muesca se toparía con el zoclo de atrás de los muebles (hasta ${MUESCA_MAX_GRUESO} mm). Los muebles de piso se separan ${zp.grueso} mm de la pared.`
          : `El zoclo de la pared mide ${zp.alto} mm de alto y el piso de los muebles está a ${zMin} mm: la muesca chocaría con su piso. Los muebles de piso se separan ${zp.grueso} mm de la pared.`,
      )
    }
  }
  const sepZ = zp && !muesca ? zp.grueso : 0
  // fondo de los bajos de la pared A: de ahí salen su cubierta, los lados y el pasillo a la isla
  const fondoPisoA = Math.max(0, ...items.filter((it) => paredDe(it) === "A" && filaDe(it) === "piso" && ocupaFondo(it.modelo)).map((it) => it.fondo + sepZ))
  // cuánto entran al cuarto los muebles de piso de cada lado (con su puerta): tapan esa parte de la pared A
  const tapaLado = (l: "izq" | "der") => {
    if (!paredes.includes(l)) return 0
    const f = items.filter((it) => paredDe(it) === l && filaDe(it) === "piso" && ocupaFondo(it.modelo)).map((it) => it.fondo)
    return f.length ? Math.max(...f) + sepZ + o.grosor : 0
  }
  const tapa = { izq: tapaLado("izq"), der: tapaLado("der") }
  const frenteA = W - (fondoPisoA ? fondoPisoA + o.grosor + 20 : 0)
  // muebles en paredes que el cuarto ya no tiene
  const fuera = items.filter((it) => !paredes.includes(paredDe(it)))
  if (fuera.length) avisos.push(`${fuera.length} mueble(s) están en una pared que el cuarto ya no tiene (${[...new Set(fuera.map((it) => NOMBRE_PARED[paredDe(it)]))].join(", ")}): cámbialos de pared o cambia la forma del cuarto.`)

  // ¿cabe cada fila en lo que de verdad mide la pared? (con las medidas reales, la más chica de su zona)
  let topes = { piso: 0, altos: 0 } // hasta qué altura llegan los muebles de piso y los altos de la pared que se revisa (mm)
  function revisarFilas(p: Exclude<Pared, "isla">, nominal: number, base: number, largoPiso: number, largoAltos: number, real: MedidaReal | undefined, sube: boolean, conRelleno: boolean) {
    const nombreP = NOMBRE_PARED[p].toLowerCase()
    const hayAltos = largoAltos > 0
    const filas: [Fila, number][] = [["piso", largoPiso], ...(hayAltos ? ([["pared", largoAltos]] as [Fila, number][]) : [])]
    for (const [fila, largoF] of filas) {
      if (largoF <= 0) continue
      const util = anchoUtil(nominal, real, fila, fila === "piso" && sube)
      const ocupa = base + largoF
      const quien = fila === "piso" ? "los muebles de piso" : "los altos"
      if (ocupa > util + 0.5) {
        if (util < nominal - 0.5) avisos.push(`No cabe: ${quien} de la ${nombreP} ${p === "A" ? "miden" : "llegan a"} ${Math.round(ocupa)} mm${p === "A" ? "" : " de la esquina"} y en su punto más angosto la pared mide ${Math.round(util)} mm.`)
        else avisos.push(p === "A" ? `No cabe: ${quien} de la pared del fondo miden ${Math.round(ocupa)} mm y la pared mide ${Math.round(util)} mm.` : `No cabe: ${quien} de la ${nombreP} llegan a ${Math.round(ocupa)} mm de la esquina y la pared mide ${Math.round(util)} mm.`)
      } else if (anchosReales(real).length) {
        // con medidas reales: holgura para meterlos y lo que sobra, para un relleno
        const sobra = util - ocupa
        if (sobra < 5) avisos.push(`En la ${nombreP} ${quien} quedan a ${Math.round(sobra)} mm de la pared: deja al menos 5 mm de holgura para poder meterlos.`)
        else if (sobra - 3 < ANCHO_MIN_RELLENO) avisos.push(`En la ${nombreP} sobran ${Math.round(sobra)} mm junto a ${quien}: déjalos como holgura (es muy poco para un relleno).`)
        else if (sobra <= 150) avisos.push(`En la ${nombreP} sobran ${Math.round(sobra)} mm junto a ${quien}: pon un «Relleno de ajuste» de ${Math.round(sobra) - 3} mm (deja 3 mm de holgura).`)
      }
    }
    // sin muebles en esa pared no hay nada que avisar
    if (!real || largoPiso + largoAltos <= 0) return
    const v = variacionPared(real)
    if (v >= 5)
      avisos.push(`La ${nombreP} varía ${Math.round(v)} mm de abajo a arriba: se diseña con la medida más chica${conRelleno ? " y el relleno junto a la pared se corta más ancho para rebajarlo en obra" : "; pon un «Relleno de ajuste» junto a la pared para rebajarlo en obra"}.`)
    const d = real.desplome || 0
    if (Math.abs(d) >= 3) {
      // el muro se inclina parejo en todo el alto del cuarto: a cada altura, cuánto se corre (mm)
      const corre = (z: number) => Math.round((Math.abs(d) * Math.min(z, c.alto)) / Math.max(1000, c.alto))
      const sP = corre(topes.piso), sA = topes.altos ? corre(topes.altos) : 0
      const cifras = `${topes.piso ? `los muebles de piso (hasta ${Math.round(topes.piso)} mm de alto): ${sP} mm` : ""}${topes.piso && topes.altos ? " y " : ""}${topes.altos ? `los altos (hasta ${Math.round(topes.altos)} mm de alto): ${sA} mm` : ""}`
      avisos.push(
        d > 0
          ? `La ${nombreP} se viene ${Math.round(d)} mm hacia el cuarto arriba (en todo el cuarto): para fijar a plomo, ${cifras || "los muebles"} se separan de la pared (calza abajo o rebaja el fondo).${p === "A" && c.isla && sP > 0 ? ` El pasillo a la isla pierde ${sP} mm.` : ""}`
          : `La ${nombreP} se va ${Math.round(-d)} mm hacia atrás arriba: quedan huecos detrás de ${cifras || "los muebles"}; fíjalos a plomo y calza atrás antes de atornillar.`,
      )
    }
    const dn = real.desnivel || 0
    if (Math.abs(dn) >= 3) avisos.push(`El piso de la ${nombreP} tiene ${Math.round(Math.abs(dn))} mm de desnivel: usa patas niveladoras (con al menos ${Math.round(Math.abs(dn)) + 10} mm de ajuste) o calza los muebles, y recorta el zoclo del frente en obra.`)
  }

  // cocción: lo que se revisa al final (estufa/parrilla contra campana) y lo que se dibuja
  const aparatos: Aparato3D[] = []
  const tiraX: Record<string, number> = {} // x0 de cada mueble en su tira
  const colDe: Partial<Record<Pared, Colocacion>> = {}
  const zCubDe: Partial<Record<Pared, number>> = {} // a qué altura queda la cubierta de cada pared (arriba)
  // caja de la tira a caja del cuarto (las paredes giran de 90 en 90: sigue alineada)
  const aCajaCuarto = (col: Colocacion, tipo: string, lo: [number, number, number], hi: [number, number, number], color?: string) => {
    const a = aCuarto(col, lo[0], lo[1]), b = aCuarto(col, hi[0], hi[1])
    // el frente de la tira mira a -y; girado, a dónde mira en el cuarto
    const fx = Math.round(Math.sin(col.giro)), fy = -Math.round(Math.cos(col.giro))
    const frente = fx > 0 ? "x+" : fx < 0 ? "x-" : fy > 0 ? "y+" : "y-"
    aparatos.push({ tipo, lo: [Math.min(a[0], b[0]), Math.min(a[1], b[1]), lo[2]], hi: [Math.max(a[0], b[0]), Math.max(a[1], b[1]), hi[2]], frente, ...(color ? { color } : {}) })
  }

  for (const p of paredes) {
    let its = items.filter((it) => paredDe(it) === p && modeloDe(it.modelo))
    if (p === "isla") {
      const altos = its.filter((it) => filaDe(it) === "pared")
      if (altos.length) avisos.push("La isla no lleva muebles de pared: los altos que pusiste ahí no se arman.")
      its = its.filter((it) => filaDe(it) === "piso")
    }
    // en la pared izquierda la lista va de afuera hacia la esquina (como se ve de frente):
    // se acomoda desde la esquina con la lista al revés
    const orden = p === "izq" ? [...its].reverse() : its
    // posiciones "s" desde la esquina (o el inicio) de cada fila
    const pos = new Map<string, { s0: number; s1: number }>()
    const altas: [number, number][] = []
    let s = 0
    for (const it of orden) {
      if (filaDe(it) !== "piso") continue
      const m = modeloDe(it.modelo)!
      // la separación queda del lado de donde arranca la pared (la esquina en los lados)
      s += sepDe(it)
      const a = anchoDe(it, m)
      pos.set(it.id, { s0: s, s1: s + a })
      if ((!esHueco(it.modelo) || esAccesorio(it.modelo)) && it.alto > o.alturaAltos) altas.push([s, s + a])
      s += a
    }
    const largoPiso = s
    const saltarColumnas = (xa: number, ancho: number) => {
      let x1 = xa
      for (let k = 0; k < 20; k++) {
        const col = altas.find(([a, b]) => x1 < b - 0.5 && x1 + ancho > a + 0.5)
        if (!col) break
        x1 = col[1]
      }
      return x1
    }
    s = 0
    for (const it of orden) {
      if (filaDe(it) !== "pared") continue
      const m = modeloDe(it.modelo)!
      const a = anchoDe(it, m)
      s += sepDe(it)
      // un alto no se cuelga donde hay una columna (alacena, ropero…) que sube hasta su altura
      s = saltarColumnas(s, a)
      pos.set(it.id, { s0: s, s1: s + a })
      s += a
    }
    const largoAltos = s
    const L = Math.max(largoPiso, s, 1)
    largo[p] = Math.max(largoPiso, s)
    // de "s" a X de la tira (la izquierda va al revés: su esquina queda al final)
    const xDe = (q: { s0: number; s1: number }) => (p === "izq" ? { x0: offset + L - q.s1, x1: offset + L - q.s0 } : { x0: offset + q.s0, x1: offset + q.s1 })
    const sDe = (x: number) => (p === "izq" ? offset + L - x : x - offset)

    // dónde va la pared en el cuarto
    let col: Colocacion
    if (p === "A") col = { x0: offset - 600, x1: offset + L + 600, origen: offset, giro: 0, dx: 0, dy: 0 }
    else if (p === "izq") col = { x0: offset - 600, x1: offset + L + 600, origen: offset + L, giro: Math.PI / 2, dx: W, dy: W - inicioLado }
    else if (p === "der") col = { x0: offset - 600, x1: offset + L + 600, origen: offset, giro: -Math.PI / 2, dx: LA - W, dy: W - inicioLado }
    else {
      const fondoIsla = Math.max(300, ...its.filter((it) => ocupaFondo(it.modelo) && !esAparato(it.modelo)).map((it) => it.fondo))
      const yFrenteIsla = frenteA - Math.max(700, c.pasilloIsla)
      const dy = yFrenteIsla + W - fondoIsla - o.grosor
      col = { x0: offset - 600, x1: offset + L + 600, origen: offset, giro: Math.PI, dx: LA / 2 + L / 2, dy }
      islaY = [r1(dy - W), r1(yFrenteIsla)]
    }
    colocacion.push(col)
    colDe[p] = col
    const parrillas: { id: string; c: number; ancho: number; yc: number }[] = []

    // ---- armar los muebles de esta pared ----
    const bajos: { x0: number; x1: number; alto: number; fondo: number; corrido: boolean; hueco?: boolean }[] = []
    for (const it of its) {
      const m = modeloDe(it.modelo)!
      const fila = filaDe(it)
      const q = pos.get(it.id)!
      const { x0 } = xDe(q)
      tiraX[it.id] = x0
      const a = anchoDe(it, m)
      const z0 = fila === "pared" ? o.alturaAltos + Math.max(0, ALTO_ALTOS - it.alto) : 0
      const huellaDe = (fondo: number, frente: number) => {
        const y0 = W - fondo - frente
        return { huella: [aCuarto(col, x0, y0), aCuarto(col, x0 + a, y0), aCuarto(col, x0 + a, W), aCuarto(col, x0, W)], frente: [aCuarto(col, x0, y0), aCuarto(col, x0 + a, y0)] }
      }
      // en la isla no hay pared ni zoclo
      const sep = fila === "piso" && p !== "isla" ? sepZ : 0
      if (esRelleno(it.modelo)) {
        // si es el primero o el último de su fila y la pared varía, se corta más ancho del lado de la pared
        const fila_ = orden.filter((x) => filaDe(x) === fila)
        const k = fila_.findIndex((x) => x.id === it.id)
        // en los lados, el inicio es la esquina sólo si la pared del fondo no tiene bajos (si no, ahí está su cubierta, no la pared)
        const conParedInicio = p === "A" || inicioLado === 0
        const extremo = k === 0 && conParedInicio ? "inicio" : k === fila_.length - 1 ? "fin" : null
        const subeFila = fila === "piso" && fila_.some((x) => (!esHueco(x.modelo) || esAccesorio(x.modelo)) && x.alto > o.alturaAltos)
        const extra = p !== "isla" && extremo ? Math.round(variacionZona(c.reales?.[p as ParedReal], fila, subeFila)) : 0
        // el fondo y el zoclo los toma del mueble de junto (para quedar al ras de sus puertas)
        const vecino = [fila_[k - 1], fila_[k + 1]].find((x) => x && !sinCaja(x.modelo))
        const fondoR = vecino?.fondo ?? it.fondo
        const zocloR = fila === "piso" ? (vecino && modeloDe(vecino.modelo) ? opcionesModelo(modeloDe(vecino.modelo)!, { ancho: vecino.ancho, alto: vecino.alto, fondo: vecino.fondo }, o.grosor) : GABINETE_INICIO.bajo) : null
        // "inicio" es s0 (la esquina en los lados); en X de la tira la izquierda va al revés
        const haciaX0 = (extremo === "inicio") !== (p === "izq")
        const fx0 = extra && haciaX0 ? x0 - extra : x0
        const fx1 = extra && !haciaX0 ? x0 + a + extra : x0 + a
        const zr = fila === "pared" ? z0 : 0
        // el frente al ras de las puertas (salen un grueso delante de la caja); en los de piso, de su zoclo para arriba
        const yCaja = W - sep - fondoR
        const yF = yCaja - o.grosor
        const zF = zocloR ? zocloR.zoclo : zr
        const pre = `R${++nR}`
        prefijo[it.id] = `${pre} `
        const nombre = `${pre} ${m.nombre}`
        tableros.push({ nombre: `${nombre}: Frente${extra ? ` (+${extra} mm para rebajar en obra)` : ""}`, plano: "frontal", rol: "estructura", ...(o.materialFrentes ? { material: o.materialFrentes } : {}), x0: r1(fx0), x1: r1(fx1), y0: r1(yF), y1: r1(yF + o.grosor), z0: r1(zF), z1: r1(zr + it.alto) })
        // zoclo del relleno: metido como el de los muebles de junto, para no cortar el hueco de los pies
        if (zocloR && zocloR.zoclo > 0)
          tableros.push({ nombre: `${nombre}: Zoclo`, plano: "frontal", rol: "estructura", x0: r1(fx0), x1: r1(fx1), y0: r1(yCaja + zocloR.zocloRemetido), y1: r1(yCaja + zocloR.zocloRemetido + o.grosor), z0: 0, z1: r1(zocloR.zoclo) })
        // costilla para atornillar el frente al mueble vecino
        const xc = haciaX0 ? x0 + a - o.grosor : x0
        tableros.push({ nombre: `${nombre}: Costilla`, plano: "lateral", rol: "estructura", x0: r1(xc), x1: r1(xc + o.grosor), y0: r1(yF + o.grosor), y1: r1(Math.min(W - sep, yF + o.grosor + 80)), z0: r1(zF), z1: r1(zr + it.alto) })
        if (extra) avisos.push(`${nombre}: córtalo ${extra} mm más ancho (la pared varía) y rebájalo en obra hasta que asiente contra la pared.`)
        lugar[it.id] = { pared: p, fila, s0: q.s0, s1: q.s1, z0: zr, z1: zr + it.alto, ...huellaDe(fondoR + sep, o.grosor) }
        if (fila === "piso") bajos.push({ x0, x1: x0 + a, alto: it.alto, fondo: fondoR + sep, corrido: true })
        continue
      }
      if (esHueco(it.modelo)) {
        lugar[it.id] = { pared: p, fila, s0: q.s0, s1: q.s1, z0, z1: z0 + it.alto, ...huellaDe(it.fondo, 0) }
        // el libre corta la cubierta; el de escritorio la deja pasar si un vecino la carga (se ve abajo)
        if (fila === "piso") bajos.push({ x0, x1: x0 + a, alto: 0, fondo: 0, corrido: !!m.cubierta, hueco: true })
        continue
      }
      n++
      const op = opcionesModelo(m, { ancho: a, alto: it.alto, fondo: it.fondo }, o.grosor)
      if (it.frente) op.frente = it.frente
      if (it.repisas !== undefined) op.repisas = it.repisas
      if (it.cajones !== undefined) op.cajones = it.cajones
      if (it.cajonesInt !== undefined) op.cajonesInternos = it.cajonesInt
      if (it.movibles !== undefined) op.repisasMovibles = it.movibles
      if (it.repisasEn) op.repisasZ = it.repisasEn
      if (it.recorteFrente || it.recorteAtras) op.recorteCostados = { frente: it.recorteFrente, atras: it.recorteAtras }
      if (it.divisionesX) op.divisionesX = it.divisionesX
      if (it.divisionesX && it.peine !== undefined) op.peine = it.peine
      // esquinero en la pared del fondo: el panel ciego va del lado donde llega el otro tramo
      // (si no, la puerta queda tapada por los muebles de esa pared) y mide lo que ellos entran + 30 mm
      if (op.frente === "esquinero" && p === "A" && fila === "piso") {
        const sIzq = tapa.izq - q.s0, sDer = q.s0 + a - (LA - tapa.der)
        if (sIzq > 0) Object.assign(op, { ciegoLado: "izq", ciego: sIzq + 30 })
        else if (sDer > 0) Object.assign(op, { ciegoLado: "der", ciego: sDer + 30 })
      }
      // zoclo de la pared con muesca: los costados de los de piso la llevan atrás, abajo
      if (fila === "piso" && p !== "isla" && zp && muesca) op.muescaZoclo = { atras: zp.grueso + HOLGURA_MUESCA, abajo: zp.alto + HOLGURA_MUESCA }
      const g = gabinete(op)
      // las puertas que se quitaron a mano ya no se dibujan ni llevan bisagras
      puertas[it.id] = g.tableros.flatMap((b) => (b.rol === "puerta" && !it.piezas?.[b.nombre]?.quitar ? [{ x0: r1(b.x0), x1: r1(b.x1), z0: r1(b.z0), z1: r1(b.z1), bisagra: (b.bisagra || "izq") as PuertaFrente["bisagra"] }] : []))
      const pre = `M${n}`
      // campana empotrada: recorte en el piso del mueble y salida del ducto en el techo, hacia atrás
      let pisoCampana: (typeof g.tableros)[number] | undefined
      if (it.modelo === CAMPANA_EMPOTRADA) {
        const M = MARGEN_EMPOTRADA
        g.tableros = g.tableros.map((b) => {
          const w = b.x1 - b.x0, d = b.y1 - b.y0
          if (b.nombre === "Piso" && w > 120 && d > 120) return (pisoCampana = { ...b, aberturas: [{ u0: M, v0: M, u1: r1(w - M), v1: r1(d - M) }] })
          if (b.nombre === "Techo" && w > DUCTO + 50 && d > DUCTO + 50) return { ...b, aberturas: [{ u0: r1(w / 2 - DUCTO / 2), v0: r1(d - 40 - DUCTO), u1: r1(w / 2 + DUCTO / 2), v1: r1(d - 40) }] }
          return b
        })
        if (!pisoCampana) avisos.push(`${pre} ${m.nombre}: no tiene piso donde hacer el recorte de la campana.`)
        else avisos.push(`${pre} ${m.nombre}: confirma la medida del recorte con el manual de tu campana (aquí deja ${Math.round(pisoCampana.x1 - pisoCampana.x0 - 2 * M)} × ${Math.round(pisoCampana.y1 - pisoCampana.y0 - 2 * M)} mm y salida de ${DUCTO} × ${DUCTO} mm arriba para el ducto).`)
      }
      prefijo[it.id] = `${pre} `
      for (const av of g.avisos) avisos.push(`${pre} ${m.nombre}: ${av}`)
      // los altos chicos (abatible, sobre el refri) se alinean arriba con los de 720
      const dz = fila === "pared" ? o.alturaAltos + Math.max(0, ALTO_ALTOS - op.alto) : 0
      const dy = W - sep - op.fondo
      for (const b0 of g.tableros) {
        // piezas que se cambiaron a mano: material propio o quitada
        const aj = it.piezas?.[b0.nombre]
        if (aj?.quitar) continue
        // de lo más particular a lo general: la pieza, el mueble, los frentes del proyecto
        const mat = aj?.material || b0.material || it.material || (esDeFrentes(b0) ? o.materialFrentes : undefined)
        const b = { ...b0, ...(mat ? { material: mat } : {}), ...(it.herraje ? { herraje: it.herraje } : {}), ...(aj?.canto ? { canto: aj.canto } : {}) }
        tableros.push({ ...b, nombre: `${pre} ${m.nombre}: ${b.nombre}`, x0: r1(b.x0 + x0), x1: r1(b.x1 + x0), y0: r1(b.y0 + dy), y1: r1(b.y1 + dy), z0: r1(b.z0 + dz), z1: r1(b.z1 + dz) })
      }
      lugar[it.id] = { pared: p, fila, s0: q.s0, s1: q.s0 + op.ancho, z0: dz, z1: dz + op.alto, ...huellaDe(op.fondo + sep, op.gFrente) }
      // fondo + separación: la cubierta llega hasta la pared y tapa el hueco del zoclo
      if (fila === "piso") bajos.push({ x0, x1: x0 + op.ancho, alto: op.alto, fondo: op.fondo + sep, corrido: llevaCubierta(m) })
      if (it.modelo === PARRILLA) parrillas.push({ id: it.id, c: x0 + op.ancho / 2, ancho: op.ancho, yc: W - sep - op.fondo / 2 })
      if (pisoCampana) {
        const b = pisoCampana, M = MARGEN_EMPOTRADA
        aCajaCuarto(col, "campana", [b.x0 + x0 + M, b.y0 + dy + M, b.z0 + dz - 12], [b.x1 + x0 - M, b.y1 + dy - M, b.z0 + dz])
      }
    }
    // hueco de escritorio: la cubierta pasa a la altura y el fondo del mueble que lo carga a un lado;
    // sin cajonera o gabinete pegado no hay quién la sostenga
    for (const h of bajos) {
      if (!h.hueco || !h.corrido || !o.cubierta) continue
      const vecino = bajos.find((b) => !b.hueco && b.corrido && (Math.abs(b.x1 - h.x0) < 1 || Math.abs(b.x0 - h.x1) < 1))
      if (vecino) {
        h.alto = vecino.alto
        h.fondo = vecino.fondo
      } else {
        h.corrido = false
        avisos.push(`El hueco para la silla${paredes.length > 1 ? ` (${NOMBRE_PARED[p].toLowerCase()})` : ""} necesita una cajonera o gabinete de escritorio pegado a un lado que cargue la cubierta.`)
      }
    }

    // cubierta corrida sobre bajos de cocina seguidos y de la misma altura
    if (o.cubierta) {
      const tramos: { a: number; b: number; alto: number; fondo: number; cortes: number[] }[] = []
      for (const b of [...bajos].sort((u, v) => u.x0 - v.x0)) {
        const ult = tramos[tramos.length - 1]
        if (!b.corrido) continue
        if (ult && Math.abs(ult.b - b.x0) < 0.5 && ult.alto === b.alto) {
          ult.cortes.push(ult.b)
          ult.b = b.x1
          ult.fondo = Math.max(ult.fondo, b.fondo)
        } else tramos.push({ a: b.x0, b: b.x1, alto: b.alto, fondo: b.fondo, cortes: [] })
      }
      const partes: { a: number; b: number; alto: number; fondo: number }[] = []
      const partir = (t: (typeof tramos)[number], a: number, b: number) => {
        if (b - a <= 2440) return partes.push({ a, b, alto: t.alto, fondo: t.fondo })
        const posibles = t.cortes.filter((x) => x > a + 1 && x < b - 1 && x - a <= 2440)
        if (!posibles.length) return partes.push({ a, b, alto: t.alto, fondo: t.fondo })
        const x = posibles.sort((u, v) => Math.abs(u - (a + b) / 2) - Math.abs(v - (a + b) / 2))[0]
        partir(t, a, x)
        partir(t, x, b)
      }
      for (const t of tramos) partir(t, t.a, t.b)
      const etiqueta = paredes.length > 1 ? ` (${NOMBRE_PARED[p].toLowerCase()})` : ""
      if (partes.length > tramos.length) avisos.push(`La cubierta${etiqueta} se parte en ${partes.length} piezas en la unión de los muebles: se juntan con tornillo de unión para cubierta y silicón.`)
      partes.forEach((q, k) => {
        if (q.b - q.a > 2440) avisos.push(`Una cubierta${etiqueta} mide ${Math.round(q.b - q.a)} mm y no cabe en un tablero de 2440: pide una de 3050 mm.`)
        // sale 20 mm al frente de las puertas
        const y0 = W - q.fondo - o.grosor - 20
        const nombre = `Cubierta${paredes.length > 1 ? ` ${NOMBRE_PARED[p].toLowerCase()}` : ""}${partes.length > 1 ? ` ${k + 1}` : ""}`
        // recorte de cada parrilla que cae en esta pieza: al centro del gabinete, sin pasar sus costados
        const aberturas: NonNullable<TableroC["aberturas"]> = []
        for (const pr of parrillas) {
          if (pr.c <= q.a || pr.c >= q.b) continue
          const R = RECORTE_PARRILLA
          const mitad = Math.min(R.ancho / 2, (pr.ancho - 2 * o.grosor - 20) / 2, pr.c - q.a - 15, q.b - pr.c - 15)
          const nombreP = `${prefijo[pr.id]?.trim() || ""} ${modeloDe(PARRILLA)!.nombre}`.trim()
          if (mitad < R.anchoMin / 2) {
            avisos.push(`${nombreP}: la parrilla no cabe (el recorte quedaría de ${Math.max(0, Math.round(mitad * 2))} mm y se necesitan ${R.anchoMin}). Haz ese gabinete de ${Math.ceil((R.anchoMin + 2 * o.grosor + 20) / 10)} cm o más.`)
            continue
          }
          // a lo hondo: centrado en la caja y a 10 mm o más de las orillas de la cubierta
          const v0 = pr.yc - R.fondo / 2 - y0, v1 = v0 + R.fondo
          if (v0 < 10 || v1 > W - y0 - 10) {
            avisos.push(`${nombreP}: la parrilla no cabe a lo hondo (su recorte mide ${R.fondo} mm y la cubierta ${Math.round(W - y0)} mm). Hazlo de 560 mm de fondo o más.`)
            continue
          }
          aberturas.push({ u0: r1(pr.c - mitad - q.a), v0: r1(v0), u1: r1(pr.c + mitad - q.a), v1: r1(v1) })
          avisos.push(`${nombreP}: confirma el recorte con el manual de tu parrilla (aquí queda de ${Math.round(mitad * 2)} × ${R.fondo} mm, al centro del gabinete).`)
          aCajaCuarto(col, "parrilla", [pr.c - mitad - 15, pr.yc - R.fondo / 2 - 15, q.alto + o.gCubierta], [pr.c + mitad + 15, pr.yc + R.fondo / 2 + 15, q.alto + o.gCubierta + 8])
        }
        tableros.push({ nombre, plano: "horizontal", rol: "cubierta", material: "encino", x0: r1(q.a), x1: r1(q.b), y0: r1(y0), y1: W, z0: q.alto, z1: q.alto + o.gCubierta, ...(aberturas.length ? { aberturas } : {}) })
        const sa = sDe(q.a), sb = sDe(q.b)
        cubiertas.push({ pared: p, s0: r1(Math.min(sa, sb)), s1: r1(Math.max(sa, sb)), z0: q.alto, z1: q.alto + o.gCubierta, huella: [aCuarto(col, q.a, y0), aCuarto(col, q.b, y0), aCuarto(col, q.b, W), aCuarto(col, q.a, W)] })
      })
    }
    const altoBajos = Math.max(0, ...bajos.filter((b) => b.corrido).map((b) => b.alto))
    const zCub = altoBajos + (o.cubierta ? o.gCubierta : 0)
    // la estufa sola (sin bajos junto) queda a la altura de una cubierta de cocina
    zCubDe[p] = (altoBajos || ALTO_ALTOS) + (o.cubierta ? o.gCubierta : 0)
    if (parrillas.length && !o.cubierta) avisos.push("La parrilla necesita cubierta para su recorte: activa la cubierta.")
    if (its.some((it) => filaDe(it) === "pared") && bajos.some((b) => b.corrido) && o.alturaAltos < zCub + 450)
      avisos.push(`Los altos${paredes.length > 1 ? ` (${NOMBRE_PARED[p].toLowerCase()})` : ""} quedan muy cerca de la cubierta: súbelos (lo común es dejar 600 mm).`)

    // ---- ¿cabe en la pared? ----
    const real = p !== "isla" ? c.reales?.[p] : undefined
    if (p === "A") {
      // los lados empiezan pasando la cubierta de la pared A
      inicioLado = fondoPisoA ? fondoPisoA + o.grosor + 20 + 20 : 0
      topes = topesDe(its, zCub, o.alturaAltos)
      revisarFilas(p, LA, 0, largoPiso, largoAltos, real, altas.length > 0, its.some((x) => esRelleno(x.modelo)))
      // en L y U, la esquina se aprovecha con un esquinero ciego
      const pisoA = its.filter((it) => filaDe(it) === "piso")
      const lados: ("izq" | "der")[] = c.forma === "L" ? [c.ladoL] : c.forma === "U" ? ["izq", "der"] : []
      for (const l of lados) {
        const enEsquina = l === "izq" ? pisoA[0] : pisoA[pisoA.length - 1]
        if (enEsquina && (enEsquina.frente || modeloDe(enEsquina.modelo)?.receta.frente) !== "esquinero" && !sinCaja(enEsquina.modelo))
          avisos.push(`Consejo: en la esquina ${l === "izq" ? "izquierda" : "derecha"} de la pared del fondo va mejor un «${modeloDe(enEsquina.modelo)?.grupo === "Closet" ? "Closet esquinero" : "Esquinero ciego"}» (aprovecha el rincón).`)
      }
    } else if (p === "izq" || p === "der") {
      const Lp = Math.max(600, Math.min(12000, c[p]))
      topes = topesDe(its, zCub, o.alturaAltos)
      revisarFilas(p, Lp, inicioLado, largoPiso, largoAltos, real, altas.length > 0, its.some((x) => esRelleno(x.modelo)))
    } else if (largo.isla > LA - 1600) avisos.push(`La isla mide ${Math.round(largo.isla)} mm: deja al menos 800 mm de paso a cada lado (el cuarto mide ${Math.round(LA)} mm).`)
    offset += L + ENTRE_PAREDES
  }

  // ---- cocción: se dibujan la estufa y la campana; cada estufa o parrilla con su campana encima ----
  const nombreDe = (it: ItemEscena) => `${prefijo[it.id]?.trim() || ""} ${modeloDe(it.modelo)!.nombre}`.trim()
  const techoDe = (p: Pared) => Math.min(c.alto, (p !== "isla" && c.reales?.[p as ParedReal]?.techo) || Infinity)
  for (const it of items) {
    const l = lugar[it.id], col = l && colDe[l.pared]
    if (!l || !col || !(esAparato(it.modelo) || esAccesorio(it.modelo))) continue
    const x0 = tiraX[it.id], x1 = x0 + (l.s1 - l.s0)
    const sep = l.pared !== "isla" ? sepZ : 0
    const acc = accesorioDe(it.modelo)
    if (acc) {
      // pegado a la pared, sin zoclo; el color es el que se le puso (o el de inicio)
      aCajaCuarto(col, `acc-${acc.dibujo}`, [x0, W - it.fondo, 0], [x1, W, it.alto], hexValido(it.color) || acc.color)
      continue
    }
    if (it.modelo === ESTUFA) aCajaCuarto(col, "estufa", [x0 + 3, W - sep - it.fondo, 0], [x1 - 3, W - sep - 20, zCubDe[l.pared] ?? ALTO_ALTOS])
    else {
      // campana: la "caja" abajo (de lo que pide su fondo) y la chimenea hasta el techo
      const zc = l.z0, cx = (x0 + x1) / 2
      aCajaCuarto(col, "campana", [x0, W - Math.min(550, Math.max(300, it.fondo)), zc], [x1, W, zc + 120])
      aCajaCuarto(col, "chimenea", [cx - 140, W - 260, zc + 120], [cx + 140, W, Math.max(zc + 400, techoDe(l.pared))])
    }
  }
  const encima = (a: Lugar, b: Lugar) => a.pared === b.pared && Math.min(a.s1, b.s1) - Math.max(a.s0, b.s0) > 50
  for (const it of items) {
    const l = lugar[it.id]
    if (!l || !esCoccion(it.modelo)) continue
    const que = it.modelo === ESTUFA ? "la estufa" : "la parrilla"
    // a qué altura quedan los quemadores
    const zQ = it.modelo === ESTUFA ? zCubDe[l.pared] ?? ALTO_ALTOS : l.z1 + (o.cubierta ? o.gCubierta : 0)
    const arriba = items.filter((x) => x.id !== it.id && lugar[x.id]?.fila === "pared" && encima(lugar[x.id], l))
    const camp = arriba.find((x) => esCampana(x.modelo))
    const nombreC = it.modelo === ESTUFA ? `Estufa (${NOMBRE_PARED[l.pared].toLowerCase()})` : nombreDe(it)
    const alto = arriba.find((x) => !sinCaja(x.modelo) && x.id !== camp?.id)
    if (camp && alto) avisos.push(`${nombreDe(alto)} queda en parte arriba de ${que}: el vapor y la grasa lo dañan. Recórrelo para que sólo la campana quede encima.`)
    if (!camp) {
      if (l.pared === "isla") avisos.push(`Consejo: ${que} de la isla necesita campana de isla (va colgada del techo): pídela aparte, aquí no se diseña.`)
      else if (alto) avisos.push(`${nombreDe(alto)} queda justo arriba de ${que} sin campana: el vapor y la grasa lo dañan. Cámbialo por «Campana de pared» o «Alto con campana empotrada».`)
      else avisos.push(`Consejo: ${nombreC} no tiene campana arriba: agrégala desde «Cocción».`)
      continue
    }
    const lc = lugar[camp.id]
    const corrida = Math.round((lc.s0 + lc.s1) / 2 - (l.s0 + l.s1) / 2)
    if (Math.abs(corrida) > CENTRO_CAMPANA) avisos.push(`${nombreDe(camp)} está ${Math.abs(corrida)} mm corrida del centro de ${que}: céntrala sobre ella.`)
    if (lc.s1 - lc.s0 < l.s1 - l.s0 - 5) avisos.push(`${nombreDe(camp)} mide ${Math.round(lc.s1 - lc.s0)} mm y ${que} ${Math.round(l.s1 - l.s0)} mm: lo común es que la campana sea igual o más ancha.`)
    const d = Math.round(lc.z0 - zQ)
    if (d < CAMPANA_DIST.min || d > CAMPANA_DIST.max) avisos.push(`${nombreDe(camp)} queda a ${d} mm de ${que}: lo común es de ${CAMPANA_DIST.min} a ${CAMPANA_DIST.max} mm (confírmalo con el manual de tu campana). Muévela con la altura de los altos o con su alto.`)
  }
  for (const it of items) {
    const l = lugar[it.id]
    if (!l || !esCampana(it.modelo)) continue
    if (!items.some((x) => esCoccion(x.modelo) && lugar[x.id] && encima(l, lugar[x.id]))) avisos.push(`${nombreDe(it)} no tiene estufa ni parrilla abajo: ponla sobre «Estufa de piso» o «Bajo para parrilla».`)
  }

  // ---- techo: los muebles altos caben parados y se pueden levantar (se paran girándolos) ----
  for (const it of items) {
    const l = lugar[it.id]
    if (!l || (esHueco(it.modelo) && !esAccesorio(it.modelo)) || l.pared === "isla") continue
    const techo = Math.min(c.alto, c.reales?.[l.pared as ParedReal]?.techo || Infinity)
    const nombreM = nombreDe(it)
    if (l.z1 > techo - 0.5) avisos.push(`${nombreM} mide hasta ${Math.round(l.z1)} mm y el techo ${techo < c.alto ? "en su punto más bajo " : ""}está a ${Math.round(techo)} mm: no cabe.`)
    else if (l.fila === "piso" && Math.hypot(l.z1 - l.z0, it.fondo) > techo - 5)
      avisos.push(`${nombreM}: acostado no se puede parar (su diagonal mide ${Math.round(Math.hypot(l.z1 - l.z0, it.fondo))} mm y el techo está a ${Math.round(techo)} mm). Ármalo en su lugar o bájale ${Math.ceil(Math.hypot(l.z1 - l.z0, it.fondo) - techo + 10)} mm.`)
  }

  // ---- ventanas y puertas: los muebles no las tapan ----
  for (const ab of c.aberturas) {
    if (!paredes.includes(ab.pared)) continue
    const base = ab.pared === "A" ? 0 : inicioLado
    const z0 = zAbertura(ab), z1 = z0 + ab.alto
    for (const it of items) {
      const l = lugar[it.id]
      if (!l || l.pared !== ab.pared || (esHueco(it.modelo) && !esAparato(it.modelo) && !esAccesorio(it.modelo))) continue
      const a0 = base + l.s0, a1 = base + l.s1
      // la chimenea de la campana sube hasta el techo
      const lz1 = it.modelo === CAMPANA ? techoDe(l.pared) : l.z1
      if (a0 < ab.desde + ab.ancho - 5 && a1 > ab.desde + 5 && l.z0 < z1 - 5 && lz1 > z0 + 5)
        avisos.push(`${prefijo[it.id]?.trim() || ""} ${modeloDe(it.modelo)!.nombre} tapa ${ab.tipo === "puerta" ? "la puerta" : "la ventana"} de la ${NOMBRE_PARED[ab.pared].toLowerCase()}.`.trim())
    }
  }

  // ---- muros con sus huecos y vidrios (sólo para verlos) ----
  const muros: Escena["muros"] = [], vidrios: Escena["vidrios"] = []
  const e = 100, H = Math.max(2100, c.alto)
  const muro = (pared: Exclude<Pared, "isla">, L: number, aCaja: (s0: number, s1: number, z0: number, z1: number) => CajaMuro) => {
    const hs = c.aberturas
      .filter((a) => a.pared === pared && a.ancho > 0)
      .map((a) => ({ ...a, d: Math.max(0, a.desde), f: Math.min(L, a.desde + a.ancho), z0: Math.min(H, zAbertura(a)), z1: Math.min(H, zAbertura(a) + a.alto) }))
      .filter((a) => a.f > a.d && a.z1 > a.z0)
      .sort((a, b) => a.d - b.d)
    // dos huecos encimados se tapan entre sí en el 3D: se avisa
    for (let i = 1; i < hs.length; i++)
      if (hs[i].d < hs[i - 1].f - 1) avisos.push(`En la ${NOMBRE_PARED[pared].toLowerCase()} una ${hs[i].tipo} se encima con una ${hs[i - 1].tipo}: sepáralas.`)
    let s = 0
    for (const h of hs) {
      if (h.d > s) muros.push(aCaja(s, h.d, 0, H))
      if (h.z0 > 0) muros.push(aCaja(h.d, h.f, 0, h.z0))
      if (h.z1 < H) muros.push(aCaja(h.d, h.f, h.z1, H))
      if (h.tipo === "ventana") vidrios.push(aCaja(h.d, h.f, h.z0, h.z1))
      s = Math.max(s, h.f)
    }
    if (s < L) muros.push(aCaja(s, L, 0, H))
  }
  const enLado = (l: "izq" | "der") => paredes.includes(l)
  muro("A", LA, (s0, s1, z0, z1) => ({ lo: [s0, W, z0], hi: [s1, W + e, z1], eje: "y" }))
  if (enLado("izq")) muro("izq", c.izq, (s0, s1, z0, z1) => ({ lo: [-e, W - s1, z0], hi: [0, W - s0, z1], eje: "x" }))
  if (enLado("der")) muro("der", c.der, (s0, s1, z0, z1) => ({ lo: [LA, W - s1, z0], hi: [LA + e, W - s0, z1], eje: "x" }))
  // esquinas del muro (para que no quede un hueco)
  if (enLado("izq")) muros.push({ lo: [-e, W, 0], hi: [0, W + e, H], eje: "y" })
  if (enLado("der")) muros.push({ lo: [LA, W, 0], hi: [LA + e, W + e, H], eje: "y" })

  return { tableros, avisos, lugar, prefijo, largo, paredes, colocacion, muros, vidrios, W, inicioLado, islaY, cubiertas, frenteA, aparatos, puertas }
}

/** Mueble (id) al que pertenece un tablero, por el prefijo de su nombre. */
export function itemDeNombre(e: Escena, nombre: string): string | null {
  for (const [id, p] of Object.entries(e.prefijo)) if (nombre.startsWith(p)) return id
  return null
}

/** Largo de una pared del cuarto (la isla: lo que miden sus muebles). */
export function largoPared(e: Escena, c: Cuarto, p: Pared) {
  if (p === "A") return c.ancho
  if (p === "isla") return Math.max(600, e.largo.isla)
  return c[p]
}

/**
 * De "s" (a lo largo de la pared) a "x" viendo la pared de frente, de izquierda a derecha.
 * Los muebles de los lados cuentan desde donde empiezan (base = inicioLado); las ventanas
 * y puertas, desde la pared A (base = 0).
 */
export function xDeFrente(p: Pared, largo: number, base: number, s0: number, s1: number): [number, number] {
  if (p === "izq") return [largo - base - s1, largo - base - s0]
  if (p === "der") return [base + s0, base + s1]
  return [s0, s1]
}

/** Hacia dónde crece "s" viendo la pared de frente: +1 a la derecha, -1 a la izquierda. */
export const sentidoS = (p: Pared) => (p === "izq" ? -1 : 1)
/** Hacia dónde va la derecha (viendo de frente) de cada pared, en la planta del cuarto. */
export const DERECHA_PLANTA: Record<Pared, [number, number]> = { A: [1, 0], izq: [0, 1], der: [0, -1], isla: [-1, 0] }

// ---- mover y estirar a lo largo de la pared (lo usan la planta, el frente y el 3D) ----
type ConLugar = Pick<Escena, "lugar">
/** El que le sigue en su fila: se queda en su lugar (su separación absorbe el movimiento). */
export function siguienteEnFila(e: ConLugar, items: ItemEscena[], id: string): ItemEscena | null {
  const l = e.lugar[id]
  if (!l) return null
  let mejor: ItemEscena | null = null
  for (const o of items) {
    const lo = e.lugar[o.id]
    if (o.id === id || !lo || lo.pared !== l.pared || lo.fila !== l.fila || lo.s0 < l.s1 - 1) continue
    if (!mejor || lo.s0 < e.lugar[mejor.id].s0) mejor = o
  }
  return mejor
}
/**
 * Cuánto se recorre "s" un mueble que se arrastra dsLibre mm: se pega a las orillas de los demás
 * de su pared (o a la esquina) si queda a menos de "iman" mm; si no, de 10 en 10 mm.
 */
export function deslizar(e: ConLugar, items: ItemEscena[], id: string, dsLibre: number, iman: number): { ds: number; pego: boolean } {
  const l = e.lugar[id]
  const it = items.find((x) => x.id === id)
  if (!l || !it) return { ds: 0, pego: false }
  const sep0 = Math.max(0, it.separacion || 0)
  let ds = Math.max(-sep0, dsLibre)
  const orillas = [0]
  for (const o of items) {
    const lo = e.lugar[o.id]
    if (o.id === id || !lo || lo.pared !== l.pared) continue
    orillas.push(lo.s0, lo.s1)
  }
  let mejor: number | null = null
  for (const o of orillas)
    for (const borde of [l.s0, l.s1]) {
      const d = o - (borde + ds)
      if (Math.abs(d) < iman && (mejor === null || Math.abs(d) < Math.abs(mejor))) mejor = d
    }
  if (sep0 + ds < iman) mejor = -(sep0 + ds) // pegado al anterior
  const pego = mejor !== null && sep0 + ds + mejor >= 0
  if (pego) ds += mejor!
  else ds = Math.round(ds / 10) * 10
  return { ds: Math.max(-sep0, ds) || 0, pego }
}
/** Separaciones nuevas al recorrer un mueble ds mm (el siguiente se queda donde estaba). */
export function cambiosDeslizar(e: ConLugar, items: ItemEscena[], id: string, ds: number): Record<string, number> {
  const it = items.find((x) => x.id === id)
  if (!it || !ds) return {}
  const cambios: Record<string, number> = { [id]: Math.max(0, Math.round((it.separacion || 0) + ds)) }
  const sig = siguienteEnFila(e, items, id)
  if (sig) cambios[sig.id] = Math.max(0, Math.round((sig.separacion || 0) - ds))
  return cambios
}
/**
 * Estirar un mueble desde una orilla: "fin" (s1) cambia su ancho; "inicio" (s0) cambia su ancho y su
 * separación (la orilla de enfrente no se mueve). El siguiente de la fila se queda en su lugar si hay
 * espacio. Regresa cuánto se movió de verdad la orilla y los cambios por mueble.
 */
export function estirar(e: ConLugar, items: ItemEscena[], id: string, orilla: "inicio" | "fin", dsLibre: number): { ds: number; cambios: Record<string, Partial<ItemEscena>> } {
  const it = items.find((x) => x.id === id)
  const m = it && modeloDe(it.modelo)
  if (!it || !m || !e.lugar[id]) return { ds: 0, cambios: {} }
  const min = esRelleno(it.modelo) ? ANCHO_MIN_RELLENO : 150
  const a0 = anchoDe(it, m)
  let ds = Math.round(dsLibre / 10) * 10
  if (orilla === "fin") ds = Math.max(min - a0, Math.min(maxAncho(it.modelo) - a0, ds))
  else ds = Math.max(-(it.separacion || 0), Math.max(a0 - maxAncho(it.modelo), Math.min(a0 - min, ds)))
  if (!ds) return { ds: 0, cambios: {} }
  const cambios: Record<string, Partial<ItemEscena>> = {}
  if (orilla === "fin") {
    cambios[id] = { ancho: a0 + ds }
    const sig = siguienteEnFila(e, items, id)
    if (sig && (sig.separacion || 0) > 0) cambios[sig.id] = { separacion: Math.max(0, (sig.separacion || 0) - ds) || undefined }
  } else cambios[id] = { ancho: a0 - ds, separacion: Math.max(0, (it.separacion || 0) + ds) || undefined }
  return { ds, cambios }
}
