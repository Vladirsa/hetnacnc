// HETNA Studio · Muebles: el modelo del diseñador de muebles paramétrico (sin pantalla).
//
// Un mueble es una plantilla (cocina, ropero, cama, mostrador…) más unas cuantas
// medidas y opciones. De ahí sale todo, siempre con los mismos motores del sitio:
//   estado → plantilla (gabinete, cocina o tableros) → muebleCompleto() → vista 3D,
//   lista de corte, hojas y maquila
// Cambiar una medida vuelve a calcular todo: no hay nada dibujado a mano que se pierda.
import { type ReglasTaller, conReglas } from "@/lib/generador/reglasTaller"
import { bloquesDeVeta } from "./vetaContinua"
import { type HojaAcomodada, type Veta, acomodarEnTablero } from "@/lib/generador/acomodoHojas"
import { type PaqueteCotizacion, materialRouterDePiezas } from "@/lib/generador/aCotizador"
import { type Aparato, type CajaAmbiente, type Colocacion, type FormaCocina, HABITACION_INICIO, habitacion } from "@/lib/generador/cocina"
import { type DisenoFrente, type MuebleCompleto, type TableroC, type Tirador, materialDe, muebleCompleto } from "@/lib/generador/componentes"
import { type Frente, GABINETE_INICIO, type OpcionesGabinete, type TipoGabinete, gabinete } from "@/lib/generador/gabinete"
import { type Trazo, dibujo } from "@/lib/generador/geo2d"
import { muebleSinCanto } from "@/lib/generador/descuentoCanto"
import { piezasTendidas } from "@/lib/generador/piezasTendidas"
import { listaCorte, medidasPieza } from "@/lib/generador/planosTaller"
import { TABLEROS_INICIO, type TipoUnion } from "@/lib/generador/tableros"
import { dibujoDXF } from "@/lib/generador/vectores"

import { bancoTrabajo, cama, camaCajones, escritorio, esquinero, litera, vitrinaMostrador, exhibidorEscalonado, gondolaDoble, exhibidorRepisas, exhibidorRopa, kiosko, mampara, mesaCentro, mostrador } from "./plantillas"

export type Limite = { min: number; max: number; paso: number }
export type Param = "ancho" | "alto" | "fondo" | "repisas" | "cajones" | "zoclo"
export type Categoria = "cocina" | "recamara" | "sala" | "negocio" | "taller"
export const CATEGORIAS: { id: Categoria; nombre: string }[] = [
  { id: "cocina", nombre: "Cocina y baño" },
  { id: "recamara", nombre: "Recámara" },
  { id: "sala", nombre: "Sala y estudio" },
  { id: "negocio", nombre: "Negocio" },
  { id: "taller", nombre: "Taller" },
]

// La cocina se ve en su cuarto: cada tramo girado a su pared, con muros y aparatos
export type Escena = { colocacion: Colocacion[]; ambiente: { muros: CajaAmbiente[]; vidrios: CajaAmbiente[]; aparatos: Aparato[] } }
type Generado = { tableros: TableroC[]; avisos: string[]; escena?: Escena; varios?: boolean }

export type Plantilla = {
  id: string
  nombre: string
  nota: string
  categoria: Categoria
  icono: string // trazo de 24 × 24
  material: string
  union: TipoUnion
  tirador: Tirador
  frentes: Frente[] // vacío: el mueble no tiene opciones de frente
  limites: Partial<Record<Param, Limite>> // los parámetros que se muestran
  etiquetas?: Partial<Record<Param, string>>
  inicio: { ancho: number; alto: number; fondo: number; repisas?: number; cajones?: number; zoclo?: number; frente?: Frente; disenoFrente?: DisenoFrente }
  cocina?: boolean
  /** ¿se le pueden poner divisiones verticales por dentro (secciones)? */
  divisiones?: boolean
  generar: (e: EstadoMueble) => Generado
}

export type EstadoMueble = {
  plantilla: string
  nombre: string
  ancho: number
  alto: number
  fondo: number
  repisas: number
  cajones: number
  zoclo: number
  /** Costados recortados adelante, hasta el zoclo, para que quepa la punta del pie. */
  recorteFrente?: boolean
  /** Costados recortados atrás, para arrimar el mueble a una pared con zoclo. */
  recorteAtras?: boolean
  frente: Frente
  grosor: number
  /** Grosor que de verdad mide el tablero (con vernier). Si falta, se usa el nominal. */
  grosorReal?: number
  /** reglas del taller con las que se arma (sin ellas, las de inicio) */
  reglas?: Partial<ReglasTaller>
  /** Divisiones verticales por dentro, repartidas parejo (0 = un solo hueco). Cada sección lleva sus repisas. */
  divisiones?: number
  /** Repisas puestas a mano: cara de abajo de cada una, en mm desde la base. Sólo valen si son tantas como `repisas`; si no, se reparten parejo. */
  repisasEn?: number[]
  /** Divisiones puestas a mano: centro de cada una, en mm desde el costado izquierdo (igual: tantas como `divisiones`). */
  divisionesEn?: number[]
  /** División entrelazada con las repisas, tipo peine: tolerancia de la ranura en mm (sin dato: va con herraje). */
  peine?: number
  material: string
  union: TipoUnion
  tirador: Tirador
  disenoFrente: DisenoFrente
  repisasMovibles: boolean
  // cocina
  conAltos: boolean
  conRefri: boolean
  conColumna: boolean
}

const L = (min: number, max: number, paso = 10): Limite => ({ min, max, paso })
const REPISAS = (max = 8) => L(0, max, 1)
const CAJONES = L(1, 6, 1)
const ZOCLO = L(0, 200, 10)

// Gabinete del asistente (gabinete.ts) con las medidas del estado
// ---------------------------------------------------------------------
// Secciones: divisiones verticales repartidas parejo entre los costados
// ---------------------------------------------------------------------

/** Reglas de las divisiones: cuántas como máximo y el ancho libre mínimo de cada sección (mm). */
export const DIVISIONES = { max: 3, seccionMin: 200 }
const FRENTES_CON_DIVISION: Frente[] = ["puerta", "puertas", "nada"]

/** Tolerancia de la ranura en la división entrelazada (mm): cuánto más ancha que el tablero. */
export const PEINE = { inicio: 0.3, min: 0, max: 1, paso: 0.1 }
export const toleranciaPeine = (v: number) => Math.round(Math.max(PEINE.min, Math.min(PEINE.max, v)) * 10) / 10

/** ¿Este mueble, con el frente que tiene, admite divisiones por dentro? */
export const admiteDivisiones = (e: Pick<EstadoMueble, "plantilla" | "frente">): boolean => !!plantillaDe(e.plantilla).divisiones && FRENTES_CON_DIVISION.includes(e.frente)

/** Cuántas divisiones caben dejando secciones de al menos `seccionMin` (con el grosor con que se arma). */
export function maxDivisiones(e: Pick<EstadoMueble, "plantilla" | "frente" | "ancho" | "grosor" | "grosorReal">): number {
  if (!admiteDivisiones(e)) return 0
  const g = e.grosorReal ?? e.grosor
  const interior = e.ancho - 2 * g
  return Math.max(0, Math.min(DIVISIONES.max, Math.floor((interior + g) / (DIVISIONES.seccionMin + g)) - 1))
}

/** Las divisiones que de verdad lleva el mueble (lo pedido, acotado a lo que cabe). */
export const divisionesDe = (e: Pick<EstadoMueble, "plantilla" | "frente" | "ancho" | "grosor" | "grosorReal" | "divisiones">): number => Math.max(0, Math.min(maxDivisiones(e), Math.round(e.divisiones || 0)))

/** Centro de cada división (mm desde la cara de afuera del costado izquierdo): todas las secciones del mismo ancho. `e.grosor` es el grosor con que se arma. */
export function centrosDivisiones(e: Pick<EstadoMueble, "plantilla" | "frente" | "ancho" | "grosor" | "divisiones" | "divisionesEn">): number[] | undefined {
  const n = divisionesDe({ ...e, grosorReal: undefined })
  if (!n) return undefined
  if (e.divisionesEn?.length === n) return e.divisionesEn
  const g = e.grosor
  const seccion = (e.ancho - 2 * g - n * g) / (n + 1)
  return Array.from({ length: n }, (_, k) => g + (k + 1) * seccion + k * g + g / 2)
}

/** Las alturas puestas a mano, si corresponden a las repisas que lleva el mueble. */
export const repisasAMano = (e: Pick<EstadoMueble, "repisas" | "repisasEn">): number[] | undefined => (e.repisas > 0 && e.repisasEn?.length === e.repisas ? e.repisasEn : undefined)

// plantillas que salen del gabinete paramétrico: en ésas se pueden mover repisas y divisiones
const GABINETES = new WeakSet<Plantilla["generar"]>()
export const admiteInterior = (e: Pick<EstadoMueble, "plantilla">): boolean => GABINETES.has(plantillaDe(e.plantilla).generar)

const deGabinete = (tipo: TipoGabinete, extra: Partial<OpcionesGabinete> = {}): Plantilla["generar"] => {
  const generar = gabineteDe(tipo, extra)
  GABINETES.add(generar)
  return generar
}
const gabineteDe =
  (tipo: TipoGabinete, extra: Partial<OpcionesGabinete> = {}) =>
  (e: EstadoMueble): Generado => {
    const g = gabinete({
      ...GABINETE_INICIO[tipo],
      ...extra,
      tipo,
      ancho: e.ancho,
      alto: e.alto,
      fondo: e.fondo,
      repisas: e.repisas,
      cajones: e.cajones,
      zoclo: tipo === "alto" ? 0 : e.zoclo,
      frente: e.frente,
      grosor: e.grosor,
      gFrente: e.grosor,
      repisasMovibles: e.repisasMovibles,
      divisionesX: centrosDivisiones(e),
      peine: e.peine,
      repisasZ: repisasAMano(e),
      // con espiga, la mortaja del zoclo quedaría abierta en la orilla del recorte: se le deja material
      recorteCostados: { frente: e.recorteFrente, atras: e.recorteAtras, deja: e.union === "espiga" ? 12 : 0 },
    })
    // dos repisas fijas a la misma altura, una a cada lado de la división: el confirmat de una entra por donde apoya la otra
    const chocan = e.peine === undefined && !e.repisasMovibles && e.union === "confirmat" && e.repisas > 0 && divisionesDe({ ...e, grosorReal: undefined }) > 0
    return { tableros: g.tableros, avisos: chocan ? [...g.avisos, "Con divisiones y repisas fijas, el tornillo confirmat de una repisa choca con la repisa del otro lado de la división: usa repisas movibles, o une con minifix o taquete."] : g.avisos }
  }

// Cocina en su cuarto (cocina.ts): recta, en L o en U, con isla, refri y alacena
const deCocina =
  (forma: FormaCocina, conIsla: boolean) =>
  (e: EstadoMueble): Generado => {
    const r = habitacion({
      ...HABITACION_INICIO,
      aberturas: [],
      forma,
      ladoL: "izq",
      largos: [e.ancho, e.fondo, e.fondo],
      conAltos: e.conAltos,
      refri: e.conRefri,
      conColumna: e.conColumna,
      isla: conIsla ? { largo: Math.max(1200, Math.min(2400, Math.round((e.ancho * 0.5) / 100) * 100)), distancia: 1000 } : undefined,
      grosor: e.grosor,
      repisasMovibles: e.repisasMovibles,
    })
    return { tableros: r.tableros, avisos: r.avisos, varios: true, escena: { colocacion: r.colocacion, ambiente: { muros: r.muros, vidrios: r.vidrios, aparatos: r.aparatos } } }
  }

const ICONOS = {
  cocinaRecta: "M3 9h18v9H3zM3 13h18M7.5 9v9M12 9v9M16.5 9v9M3 3h18v4H3z",
  cocinaL: "M3 3h5v18H3zM8 13h13v8H8zM3 7h5M3 11h5M12 13v8M16.5 13v8",
  cocinaU: "M3 3h4v18H3zM17 3h4v18h-4zM7 15h10v6H7zM12 15v6",
  cocinaIsla: "M3 3h4v12H3zM7 3h14v5H7zM8 15h10v5H8zM13 15v5",
  ropero: "M5 3h14v17H5zM12 3v17M10 11v2M14 11v2M6 20v1M18 20v1",
  cama: "M3 18v-7h18v7M3 11V6h5v5M8 11h13M3 18v2M21 18v2M3 15h18",
  comoda: "M4 5h16v14H4zM4 9.7h16M4 14.3h16M11 7.3h2M11 12h2M11 16.7h2",
  buro: "M6 7h12v11H6zM6 12.5h12M11 9.7h2M11 15.2h2M7 18v2M17 18v2",
  zapatera: "M4 4h16v16H4zM4 9h16M4 14h16M7 7h4M7 12h4M7 17h4",
  librero: "M5 3h14v18H5zM5 7.5h14M5 12h14M5 16.5h14",
  tv: "M3 12h18v6H3zM12 12v6M6 4h12v6H6z",
  escritorio: "M3 8h18M4 8v12M15 8v12M20 8v12M15 13h5",
  alacena: "M4 6h16v10H4zM12 6v10M10 12v1.5M14 12v1.5",
  gabinete: "M4 6h16v13H4zM12 6v11M4 17h16M10 11v2M14 11v2",
  mostrador: "M3 9h18M4 9v11h16V9M7 13h10M8 16h8",
  repisas: "M5 3h14v18H5zM5 6h14M5 11h14M5 16h14M8 4.5h8",
  kiosko: "M5 3h14v3H5zM6 6v15M18 6v15M6 13h12v8H6zM9 17h6",
  mampara: "M5 3h14v15H5zM8 18v3M16 18v3M5 21h6M13 21h6",
  bano: "M5 10h14v10H5zM12 10v10M4 10h16M9 6a3 3 0 016 0v4M10 14v2M14 14v2",
  closet: "M3 3h18v18H3zM9 3v18M15 3v18M7 11v2M11 11v2M17 11v2",
  tocador: "M4 12h16v7H4zM4 15.5h16M7 3h10v7H7zM11 13.7h2M11 17.2h2",
  vitrina: "M5 3h14v18H5zM12 3v18M7 5h3v14H7zM14 5h3v14h-3zM5 12h14",
  aparador: "M3 8h18v10H3zM9 8v10M15 8v10M3 12h6M5 18v2M19 18v2",
  mesaCentro: "M3 9h18v2H3zM5 11v8M19 11v8M5 16h14",
  repisa: "M3 9h18v6H3zM3 12h18",
  archivero: "M6 3h12v18H6zM6 9h12M6 15h12M10 6h4M10 12h4M10 18h4",
  escalonado: "M4 20h16M4 20V8h4v12M8 20v-8h4v8M12 20v-4h4v4M16 20v-2h4",
  ropa: "M5 3h14v18H5zM5 6h14M8 6v3M12 6v3M16 6v3M5 14h14M5 17.5h14",
  gondola: "M4 4h16v16H4zM12 4v16M4 9h16M4 14h16",
  litera: "M4 3v18M20 3v18M4 8h16M4 11h16M4 16h16M4 19h16M14 3v5",
  esquinero: "M4 20V4l16 16zM4 9h5M4 14h10",
  vitrinaMostrador: "M3 8h18M4 8v12h16V8M7 11h10v6H7z",
  banco: "M3 8h18v2H3zM5 10v10M19 10v10M5 16h14",
  herramientas: "M4 6h16v13H4zM4 10h16M4 14.5h16M10 8h4M10 12.2h4M10 16.7h4",
  panel: "M4 3h16v14H4zM7 6v2M10 6v2M13 6v2M16 6v2M7 10h10M8 17v4M16 17v4",
}

const COCINA = { categoria: "cocina" as const, cocina: true, material: "melamina-blanca", union: "confirmat" as TipoUnion, tirador: "gola" as Tirador, frentes: [] as Frente[] }
const RECAMARA = { categoria: "recamara" as const, union: "minifix" as TipoUnion, tirador: "jaladera" as Tirador }
const SALA = { categoria: "sala" as const, union: "minifix" as TipoUnion, tirador: "jaladera" as Tirador }
const NEGOCIO = { categoria: "negocio" as const, material: "mdf", union: "espiga" as TipoUnion, tirador: "jaladera" as Tirador, frentes: [] as Frente[] }
const ET_COCINA = { ancho: "Pared del fondo", fondo: "Pared del lado" }

// Medidas y límites: los del motor (gabinete(): ancho 150–1200, alto 200–2600, fondo
// 150–900) y que cada pieza quepa en una hoja de 2440 × 1220.
export const PLANTILLAS: Plantilla[] = [
  // ---- cocina ----
  { ...COCINA, id: "cocina-recta", nombre: "Cocina recta", nota: "En una pared, con altos, refri y alacena", icono: ICONOS.cocinaRecta, limites: { ancho: L(2400, 6000, 50) }, etiquetas: ET_COCINA, inicio: { ancho: 3000, alto: 2170, fondo: 2400 }, generar: deCocina("recta", false) },
  { ...COCINA, id: "cocina-l", nombre: "Cocina en L", nota: "Dos paredes con esquinero", icono: ICONOS.cocinaL, limites: { ancho: L(2400, 5000, 50), fondo: L(1800, 4000, 50) }, etiquetas: ET_COCINA, inicio: { ancho: 3200, alto: 2170, fondo: 2400 }, generar: deCocina("L", false) },
  { ...COCINA, id: "cocina-u", nombre: "Cocina en U", nota: "Tres paredes", icono: ICONOS.cocinaU, limites: { ancho: L(3000, 5000, 50), fondo: L(1800, 4000, 50) }, etiquetas: ET_COCINA, inicio: { ancho: 3600, alto: 2170, fondo: 2400 }, generar: deCocina("U", false) },
  { ...COCINA, id: "cocina-isla", nombre: "Cocina con isla", nota: "En L con isla al centro", icono: ICONOS.cocinaIsla, limites: { ancho: L(3000, 5000, 50), fondo: L(2200, 4000, 50) }, etiquetas: ET_COCINA, inicio: { ancho: 3600, alto: 2170, fondo: 2600 }, generar: deCocina("L", true) },
  { ...COCINA, cocina: false, id: "alacena", nombre: "Alacena", nota: "Gabinete alto de pared", icono: ICONOS.alacena, frentes: ["puertas", "puerta", "abatible", "nada"], limites: { ancho: L(300, 1200), alto: L(300, 1200), fondo: L(250, 450), repisas: REPISAS(4) }, inicio: { ancho: 800, alto: 720, fondo: 320, frente: "puertas", repisas: 1 }, divisiones: true, generar: deGabinete("alto") },
  { ...COCINA, cocina: false, id: "gabinete", nombre: "Gabinete bajo", nota: "Cocina, baño o taller", icono: ICONOS.gabinete, frentes: ["puertas", "puerta", "cajones", "cajon-puertas", "nada"], limites: { ancho: L(300, 1200), alto: L(500, 950), fondo: L(300, 700), repisas: REPISAS(3), cajones: CAJONES, zoclo: ZOCLO }, inicio: { ancho: 800, alto: 720, fondo: 560, frente: "puertas", repisas: 1, zoclo: 100 }, generar: deGabinete("bajo") },
  { ...COCINA, cocina: false, id: "bano", nombre: "Mueble de baño", nota: "Bajo lavabo, con puertas", icono: ICONOS.bano, material: "melamina-blanca", tirador: "jaladera", frentes: ["puertas", "puerta", "cajon-puertas"], limites: { ancho: L(400, 1200), alto: L(600, 900), fondo: L(350, 550), zoclo: ZOCLO }, inicio: { ancho: 800, alto: 800, fondo: 450, frente: "puertas", zoclo: 80 }, generar: deGabinete("bajo", { fondoTipo: "sin", techo: "travesanos", repisas: 0 }) },
  // ---- recámara ----
  { ...RECAMARA, id: "ropero", nombre: "Ropero", nota: "2 puertas, con repisas", icono: ICONOS.ropero, material: "melamina-blanca", frentes: ["puertas", "puerta", "nada"], limites: { ancho: L(400, 1200), alto: L(1200, 2400), fondo: L(350, 700), repisas: REPISAS(), zoclo: ZOCLO }, inicio: { ancho: 1000, alto: 2000, fondo: 580, frente: "puertas", repisas: 3, zoclo: 80 }, divisiones: true, generar: deGabinete("columna") },
  { ...RECAMARA, id: "cama", nombre: "Cama", nota: "Cabecera, piecera y base para colchón", icono: ICONOS.cama, material: "melamina-nogal", frentes: [], limites: { ancho: L(900, 2000), fondo: L(1900, 2100), alto: L(700, 1200) }, etiquetas: { ancho: "Ancho del colchón", fondo: "Largo del colchón", alto: "Alto de la cabecera" }, inicio: { ancho: 1350, alto: 1050, fondo: 1900 }, generar: (e) => ({ tableros: cama({ colchonAncho: e.ancho, colchonLargo: e.fondo, altoCabecera: e.alto, e: e.grosor }), avisos: [] }) },
  { ...RECAMARA, id: "cama-cajones", nombre: "Cama con cajones", nota: "Cajones grandes bajo los pies", icono: ICONOS.cama, material: "melamina-roble", frentes: [], limites: { ancho: L(900, 2000), fondo: L(1900, 2100), alto: L(700, 1200), cajones: L(1, 3, 1) }, etiquetas: { ancho: "Ancho del colchón", fondo: "Largo del colchón", alto: "Alto de la cabecera" }, inicio: { ancho: 1350, alto: 1050, fondo: 1900, cajones: 2 }, generar: (e) => ({ tableros: camaCajones({ colchonAncho: e.ancho, colchonLargo: e.fondo, altoCabecera: e.alto, cajones: e.cajones, e: e.grosor }), avisos: ["Usa correderas de extensión total de 50 cm o más; el cajón pesa con ropa de cama."] }) },
  { ...RECAMARA, id: "litera", nombre: "Litera", nota: "Dos camas, una sobre otra", icono: ICONOS.litera, material: "triplay-pino", frentes: [], limites: { ancho: L(900, 1050), fondo: L(1900, 2000), alto: L(1500, 1800) }, etiquetas: { ancho: "Ancho del colchón", fondo: "Largo del colchón", alto: "Alto total" }, inicio: { ancho: 990, alto: 1650, fondo: 1900 }, generar: (e) => ({ tableros: litera({ colchonAncho: e.ancho, colchonLargo: e.fondo, alto: e.alto, e: e.grosor }), avisos: ["La escalera se hace aparte o se compra; atorníllala a la piecera."] }) },
  { ...RECAMARA, id: "comoda", nombre: "Cómoda", nota: "Cajonera de recámara", icono: ICONOS.comoda, material: "melamina-roble", frentes: ["cajones", "cajon-puertas", "puertas"], limites: { ancho: L(400, 1200), alto: L(500, 1300), fondo: L(300, 600), cajones: CAJONES, repisas: REPISAS(3), zoclo: ZOCLO }, inicio: { ancho: 900, alto: 850, fondo: 450, frente: "cajones", cajones: 4, repisas: 0, zoclo: 80 }, generar: deGabinete("bajo", { techo: "completo" }) },
  { ...RECAMARA, id: "buro", nombre: "Buró", nota: "Mesa de noche con cajones", icono: ICONOS.buro, material: "melamina-nogal", frentes: ["cajones", "cajon-puertas", "puerta"], limites: { ancho: L(300, 700), alto: L(350, 800), fondo: L(300, 550), cajones: CAJONES, repisas: REPISAS(2), zoclo: ZOCLO }, inicio: { ancho: 450, alto: 550, fondo: 400, frente: "cajones", cajones: 2, repisas: 0, zoclo: 60 }, generar: deGabinete("bajo", { techo: "completo" }) },
  { ...RECAMARA, id: "zapatera", nombre: "Zapatera", nota: "Con puertas y repisas", icono: ICONOS.zapatera, material: "melamina-gris", frentes: ["puertas", "puerta", "nada"], limites: { ancho: L(400, 1200), alto: L(600, 1400), fondo: L(250, 450), repisas: REPISAS(6), zoclo: ZOCLO }, inicio: { ancho: 800, alto: 1000, fondo: 350, frente: "puertas", repisas: 3, zoclo: 60 }, divisiones: true, generar: deGabinete("bajo", { techo: "completo" }) },
  { ...RECAMARA, id: "closet", nombre: "Clóset", nota: "Columna ancha con puertas y repisas", icono: ICONOS.closet, material: "melamina-roble", frentes: ["puertas", "nada"], limites: { ancho: L(800, 1200), alto: L(1800, 2400), fondo: L(450, 650), repisas: REPISAS(), zoclo: ZOCLO }, inicio: { ancho: 1200, alto: 2200, fondo: 600, frente: "puertas", repisas: 5, zoclo: 80 }, divisiones: true, generar: deGabinete("columna") },
  { ...RECAMARA, id: "tocador", nombre: "Tocador", nota: "Cajonera baja ancha", icono: ICONOS.tocador, material: "melamina-blanca", frentes: ["cajones", "cajon-puertas"], limites: { ancho: L(700, 1200), alto: L(700, 900), fondo: L(350, 500), cajones: L(2, 4, 1), zoclo: ZOCLO }, inicio: { ancho: 1000, alto: 780, fondo: 420, frente: "cajones", cajones: 3, zoclo: 60 }, generar: deGabinete("bajo", { techo: "completo" }) },
  // ---- sala y estudio ----
  { ...SALA, id: "librero", nombre: "Librero", nota: "Abierto o con puertas", icono: ICONOS.librero, material: "melamina-roble", frentes: ["nada", "puertas"], limites: { ancho: L(300, 1200), alto: L(600, 2400), fondo: L(200, 500), repisas: REPISAS(), zoclo: ZOCLO }, inicio: { ancho: 800, alto: 1800, fondo: 300, frente: "nada", repisas: 4, zoclo: 60 }, divisiones: true, generar: deGabinete("columna") },
  { ...SALA, id: "centro-tv", nombre: "Centro de TV", nota: "Mueble bajo para pantalla", icono: ICONOS.tv, material: "melamina-nogal", frentes: ["puertas", "cajones", "nada"], limites: { ancho: L(800, 1200), alto: L(350, 700), fondo: L(300, 550), repisas: REPISAS(2), cajones: L(1, 3, 1), zoclo: ZOCLO }, inicio: { ancho: 1200, alto: 500, fondo: 420, frente: "puertas", repisas: 1, cajones: 2, zoclo: 60 }, generar: deGabinete("bajo", { techo: "completo" }) },
  { ...SALA, id: "escritorio", nombre: "Escritorio", nota: "Con pedestal y repisa", icono: ICONOS.escritorio, material: "melamina-blanca", frentes: [], limites: { ancho: L(900, 1800), fondo: L(450, 800), alto: L(700, 780) }, inicio: { ancho: 1200, alto: 750, fondo: 600 }, generar: (e) => ({ tableros: escritorio({ ancho: e.ancho, fondo: e.fondo, alto: e.alto, e: e.grosor }), avisos: [] }) },
  { ...SALA, id: "vitrina", nombre: "Vitrina", nota: "Puertas con vidrio y repisas", icono: ICONOS.vitrina, material: "mdf", frentes: ["puertas", "puerta"], limites: { ancho: L(400, 1200), alto: L(1200, 2200), fondo: L(300, 500), repisas: REPISAS(6), zoclo: ZOCLO }, inicio: { ancho: 800, alto: 1800, fondo: 380, frente: "puertas", repisas: 4, zoclo: 80, disenoFrente: "vidrio" }, divisiones: true, generar: deGabinete("columna") },
  { ...SALA, id: "aparador", nombre: "Aparador · bufetero", nota: "Cajón y puertas para el comedor", icono: ICONOS.aparador, material: "melamina-nogal", frentes: ["cajon-puertas", "puertas", "cajones"], limites: { ancho: L(800, 1200), alto: L(700, 950), fondo: L(350, 500), repisas: REPISAS(2), cajones: L(1, 4, 1), zoclo: ZOCLO }, inicio: { ancho: 1200, alto: 850, fondo: 450, frente: "cajon-puertas", repisas: 1, cajones: 2, zoclo: 80 }, generar: deGabinete("bajo", { techo: "completo" }) },
  { ...SALA, id: "esquinero", nombre: "Esquinero", nota: "Repisas para una esquina", icono: ICONOS.esquinero, material: "melamina-roble", frentes: [], limites: { ancho: L(300, 600), alto: L(600, 2200), repisas: L(2, 8, 1) }, etiquetas: { ancho: "Lado" }, inicio: { ancho: 400, alto: 1600, fondo: 400, repisas: 5 }, generar: (e) => ({ tableros: esquinero({ lado: e.ancho, alto: e.alto, repisas: e.repisas, e: e.grosor }), avisos: [] }) },
  { ...SALA, id: "mesa-centro", nombre: "Mesa de centro", nota: "Con repisa baja", icono: ICONOS.mesaCentro, material: "melamina-nogal", frentes: [], limites: { ancho: L(700, 1400), fondo: L(400, 800), alto: L(350, 500) }, inicio: { ancho: 1000, alto: 420, fondo: 550 }, generar: (e) => ({ tableros: mesaCentro({ ancho: e.ancho, fondo: e.fondo, alto: e.alto, e: e.grosor }), avisos: [] }) },
  { ...SALA, id: "repisa", nombre: "Repisa de pared", nota: "Caja abierta para colgar", icono: ICONOS.repisa, material: "melamina-roble", frentes: ["nada", "abatible"], limites: { ancho: L(400, 1200), alto: L(200, 600), fondo: L(150, 350), repisas: REPISAS(2) }, inicio: { ancho: 900, alto: 300, fondo: 250, frente: "nada", repisas: 0 }, generar: deGabinete("alto") },
  { ...SALA, id: "archivero", nombre: "Archivero", nota: "Cajones para oficina", icono: ICONOS.archivero, material: "melamina-gris", frentes: ["cajones"], limites: { ancho: L(400, 600), alto: L(600, 1400), fondo: L(450, 650), cajones: L(2, 5, 1), zoclo: ZOCLO }, inicio: { ancho: 470, alto: 720, fondo: 550, frente: "cajones", cajones: 3, zoclo: 60 }, generar: deGabinete("bajo", { techo: "completo" }) },
  // ---- negocio: stands y mobiliario comercial (desarmables, de caja y espiga) ----
  { ...NEGOCIO, id: "mostrador", nombre: "Mostrador", nota: "Panel al cliente para tu logo; abierto atrás", icono: ICONOS.mostrador, limites: { ancho: L(800, 2300), alto: L(850, 1150), fondo: L(400, 800), repisas: REPISAS(3) }, inicio: { ancho: 1200, alto: 1000, fondo: 550, repisas: 1 }, generar: (e) => ({ tableros: mostrador({ ancho: e.ancho, fondo: e.fondo, alto: e.alto, repisas: e.repisas, e: e.grosor }), avisos: [] }) },
  { ...NEGOCIO, id: "vitrina-mostrador", nombre: "Vitrina mostrador", nota: "Mostrador con ventana al frente para vidrio", icono: ICONOS.vitrinaMostrador, limites: { ancho: L(800, 2000), alto: L(900, 1150), fondo: L(450, 700), repisas: REPISAS(2) }, inicio: { ancho: 1200, alto: 1000, fondo: 550, repisas: 1 }, generar: (e) => {
    const t = vitrinaMostrador({ ancho: e.ancho, fondo: e.fondo, alto: e.alto, repisas: e.repisas, e: e.grosor })
    const ab = t.find((x) => x.aberturas?.length)?.aberturas?.[0]
    return { tableros: t, avisos: ab ? [`El vidrio del frente se compra aparte: ${Math.round(ab.u1 - ab.u0 + 20)} × ${Math.round(ab.v1 - ab.v0 + 20)} mm, de 4 mm, pegado por dentro.`] : [] }
  } },
  { ...NEGOCIO, id: "exhibidor", nombre: "Exhibidor de repisas", nota: "Repisas, respaldo y cenefa para el logo", icono: ICONOS.repisas, limites: { ancho: L(500, 1200), alto: L(1200, 2400), fondo: L(250, 650), repisas: L(2, 8, 1) }, inicio: { ancho: 900, alto: 1800, fondo: 450, repisas: 4 }, generar: (e) => ({ tableros: exhibidorRepisas({ ancho: e.ancho, fondo: e.fondo, alto: e.alto, repisas: e.repisas, e: e.grosor }), avisos: [] }) },
  { ...NEGOCIO, id: "escalonado", nombre: "Exhibidor escalonado", nota: "Escalones para producto chico", icono: ICONOS.escalonado, limites: { ancho: L(500, 1200), alto: L(400, 1400), fondo: L(250, 600), repisas: L(2, 5, 1) }, inicio: { ancho: 900, alto: 700, fondo: 450, repisas: 3 }, generar: (e) => ({ tableros: exhibidorEscalonado({ ancho: e.ancho, fondo: e.fondo, alto: e.alto, repisas: e.repisas, e: e.grosor }), avisos: [] }) },
  { ...NEGOCIO, id: "ropa", nombre: "Exhibidor de ropa", nota: "Para colgar y entrepaños abajo", icono: ICONOS.ropa, limites: { ancho: L(600, 1200), alto: L(1500, 2200), fondo: L(350, 600), repisas: L(1, 4, 1) }, inicio: { ancho: 1000, alto: 2000, fondo: 450, repisas: 3 }, generar: (e) => ({ tableros: exhibidorRopa({ ancho: e.ancho, fondo: e.fondo, alto: e.alto, repisas: e.repisas, e: e.grosor }), avisos: ["La barra para colgar se compra aparte (tubo de 1\" con sus soportes)."] }) },
  { ...NEGOCIO, id: "gondola", nombre: "Góndola central", nota: "Isla de doble cara para pasillo", icono: ICONOS.gondola, limites: { ancho: L(600, 1200), alto: L(900, 1800), fondo: L(250, 500), repisas: L(2, 6, 1) }, etiquetas: { fondo: "Fondo de cada cara" }, inicio: { ancho: 1000, alto: 1500, fondo: 400, repisas: 4 }, generar: (e) => ({ tableros: gondolaDoble({ ancho: e.ancho, fondo: e.fondo, alto: e.alto, repisas: e.repisas, e: e.grosor }), avisos: [] }) },
  { ...NEGOCIO, id: "kiosko", nombre: "Kiosko · demo stand", nota: "Mostrador, mampara y marquesina", icono: ICONOS.kiosko, limites: { ancho: L(600, 1150), alto: L(1700, 2350), fondo: L(350, 600) }, inicio: { ancho: 900, alto: 2100, fondo: 450 }, generar: (e) => ({ tableros: kiosko({ ancho: e.ancho, fondo: e.fondo, alto: e.alto, e: e.grosor }), avisos: [] }) },
  { ...NEGOCIO, id: "mampara", nombre: "Mampara", nota: "Backdrop con pies para vinil o logo", icono: ICONOS.mampara, limites: { ancho: L(600, 1200), alto: L(1500, 2400) }, inicio: { ancho: 1200, alto: 2000, fondo: 518 }, generar: (e) => ({ tableros: mampara({ ancho: e.ancho, alto: e.alto, e: e.grosor }), avisos: [] }) },
  // ---- taller y carpintería ----
  { categoria: "taller", material: "triplay-pino", union: "confirmat", tirador: "jaladera", frentes: [], id: "banco", nombre: "Banco de trabajo", nota: "Mesa de taller con repisa", icono: ICONOS.banco, limites: { ancho: L(1000, 2000), fondo: L(500, 800), alto: L(800, 1000) }, inicio: { ancho: 1500, alto: 900, fondo: 700 }, generar: (e) => ({ tableros: bancoTrabajo({ ancho: e.ancho, fondo: e.fondo, alto: e.alto, e: e.grosor }), avisos: [] }) },
  { categoria: "taller", material: "melamina-gris", union: "confirmat", tirador: "jaladera", id: "herramientas", nombre: "Gabinete de herramientas", nota: "Cajonera de taller", icono: ICONOS.herramientas, frentes: ["cajones", "cajon-puertas", "puertas"], limites: { ancho: L(500, 1200), alto: L(700, 1000), fondo: L(450, 650), cajones: CAJONES, repisas: REPISAS(2), zoclo: ZOCLO }, inicio: { ancho: 800, alto: 900, fondo: 550, frente: "cajones", cajones: 5, zoclo: 80 }, generar: deGabinete("bajo", { techo: "completo" }) },
  { categoria: "taller", material: "triplay-pino", union: "confirmat", tirador: "jaladera", id: "anaquel", nombre: "Anaquel de bodega", nota: "Repisas abiertas para material", icono: ICONOS.librero, frentes: ["nada"], limites: { ancho: L(600, 1200), alto: L(1200, 2400), fondo: L(300, 700), repisas: REPISAS(), zoclo: ZOCLO }, inicio: { ancho: 1200, alto: 2000, fondo: 500, frente: "nada", repisas: 4, zoclo: 60 }, divisiones: true, generar: deGabinete("columna") },
  { categoria: "taller", material: "mdf", union: "espiga", tirador: "jaladera", frentes: [], id: "panel", nombre: "Panel de herramientas", nota: "Tablero de pie para colgar herramienta", icono: ICONOS.panel, limites: { ancho: L(600, 1200), alto: L(1500, 2200) }, inicio: { ancho: 1200, alto: 1800, fondo: 518 }, generar: (e) => ({ tableros: mampara({ ancho: e.ancho, alto: e.alto, e: e.grosor }), avisos: [] }) },
]

export const NOMBRE_FRENTE: Record<Frente, string> = {
  nada: "Abierto",
  puerta: "1 puerta",
  puertas: "2 puertas",
  cajones: "Cajones",
  "cajon-puertas": "Cajón y puertas",
  esquinero: "Esquinero",
  abatible: "Puerta abatible",
}

// Estilos: material, cómo se abren las puertas y el diseño del frente, de un toque
export const ESTILOS: { id: string; nombre: string; nota: string; material: string; tirador: Tirador; disenoFrente: DisenoFrente }[] = [
  { id: "moderno", nombre: "Moderno", nota: "Blanco con perfil Gola, sin jaladeras", material: "melamina-blanca", tirador: "gola", disenoFrente: "liso" },
  { id: "futurista", nombre: "Futurista", nota: "Alto brillo y puertas push", material: "mdf-brillo", tirador: "push", disenoFrente: "liso" },
  { id: "nordico", nombre: "Nórdico", nota: "Roble claro con uñero", material: "melamina-roble", tirador: "unero", disenoFrente: "liso" },
  { id: "industrial", nombre: "Industrial", nota: "Gris grafito y jaladera de barra", material: "melamina-gris", tirador: "jaladera", disenoFrente: "liso" },
  { id: "colonial", nombre: "Colonial", nota: "Puertas shaker en MDF para pintar o entintar", material: "mdf", tirador: "jaladera", disenoFrente: "shaker" },
  { id: "rustico", nombre: "Rústico", nota: "Triplay de pino con su veta", material: "triplay-pino", tirador: "jaladera", disenoFrente: "liso" },
]

/** Desde este fondo (mm) el mueble nuevo nace con espacio para el pie. */
const FONDO_PARA_PIE = 450

export const plantillaDe = (id: string) => PLANTILLAS.find((p) => p.id === id) || PLANTILLAS[0]

export function estadoDe(id: string): EstadoMueble {
  const p = plantillaDe(id)
  return {
    plantilla: p.id,
    nombre: p.nombre,
    ancho: p.inicio.ancho,
    alto: p.inicio.alto,
    fondo: p.inicio.fondo,
    repisas: p.inicio.repisas ?? 0,
    cajones: p.inicio.cajones ?? 3,
    zoclo: p.inicio.zoclo ?? 0,
    // un mueble nuevo con zoclo nace con el espacio de atrás; el de adelante, sólo si es hondo: en
    // uno angosto y alto le quita apoyo y se puede ir de frente
    ...(GABINETES.has(p.generar) && p.inicio.zoclo ? { recorteAtras: true, ...(p.inicio.fondo >= FONDO_PARA_PIE ? { recorteFrente: true } : {}) } : {}),
    frente: p.inicio.frente ?? "nada",
    grosor: 18,
    material: p.material,
    union: p.union,
    tirador: p.tirador,
    disenoFrente: p.inicio.disenoFrente ?? "liso",
    repisasMovibles: true,
    conAltos: true,
    conRefri: true,
    conColumna: true,
  }
}

const acotar = (v: number, l: Limite) => (Number.isFinite(v) ? Math.min(l.max, Math.max(l.min, v)) : l.min)
const UNIONES_VALIDAS: TipoUnion[] = ["minifix", "confirmat", "taquete", "espiga"]
const TIRADORES_VALIDOS: Tirador[] = ["jaladera", "gola", "unero", "push"]
const DISENOS_VALIDOS: DisenoFrente[] = ["liso", "shaker", "estriado", "vidrio"]

// ---------------------------------------------------------------------
// Grosor real: el tablero «de 18» casi nunca mide 18.0. Con el grosor medido,
// pisos, repisas, ranuras y barrenos salen para el tablero que de verdad se corta.
// ---------------------------------------------------------------------

export const GROSORES_NOMINALES = [15, 16, 18]
/** Cuánto se puede apartar el grosor medido del nominal (mm) y con qué paso se captura. */
export const GROSOR_REAL = { tolerancia: 1.5, paso: 0.1 }

/** El grosor con el que se calcula el mueble: el medido si lo hay, si no el nominal. */
export const grosorDe = (e: Pick<EstadoMueble, "grosor" | "grosorReal">): number => e.grosorReal ?? e.grosor

/** Un grosor medido válido para ese nominal (redondeado a décimas), o undefined si no sirve o es igual al nominal. */
export function grosorRealValido(nominal: number, medido: unknown): number | undefined {
  if (typeof medido !== "number" || !Number.isFinite(medido)) return undefined
  const r = Math.round(medido / GROSOR_REAL.paso) * GROSOR_REAL.paso
  const v = Math.round(r * 10) / 10
  if (Math.abs(v - nominal) > GROSOR_REAL.tolerancia + 1e-9 || v === nominal) return undefined
  return v
}

/** Repisas y divisiones puestas a mano que traiga un diseño guardado o una liga (lo que no sirva se ignora: quedan parejas). */
function aMano(e: Partial<EstadoMueble>, repisas: number, alto: number, ancho: number): Pick<EstadoMueble, "repisasEn" | "divisionesEn"> {
  const lista = (v: unknown, n: number, max: number) =>
    n > 0 && Array.isArray(v) && v.length === n && v.every((x) => typeof x === "number" && Number.isFinite(x) && x >= 0 && x <= max) ? [...(v as number[])].sort((a, b) => a - b) : undefined
  const r = lista(e.repisasEn, repisas, alto), d = lista(e.divisionesEn, Math.round(Number(e.divisiones) || 0), ancho)
  return { ...(r ? { repisasEn: r } : {}), ...(d ? { divisionesEn: d } : {}) }
}

/** Deja el estado dentro de los límites de su plantilla (lo que llegue del navegador o de un guardado). */
export function estadoValido(x: unknown): EstadoMueble | null {
  const e = x as Partial<EstadoMueble>
  if (!e || typeof e.plantilla !== "string" || !PLANTILLAS.some((p) => p.id === e.plantilla)) return null
  const p = plantillaDe(e.plantilla)
  const b = estadoDe(p.id)
  const n = (v: unknown, r: number) => (typeof v === "number" && Number.isFinite(v) ? v : r)
  const param = (k: Param, entero = false) => {
    const l = p.limites[k]
    if (!l) return b[k]
    const v = acotar(n(e[k], b[k]), l)
    return entero ? Math.round(v) : v
  }
  return {
    ...b,
    nombre: typeof e.nombre === "string" && e.nombre.trim() ? e.nombre.slice(0, 60) : b.nombre,
    ancho: param("ancho"),
    alto: param("alto"),
    fondo: param("fondo"),
    repisas: param("repisas", true),
    cajones: param("cajones", true),
    zoclo: param("zoclo"),
    // lo guardado antes de que existiera el recorte se queda como se diseñó: costados rectos. Sin
    // recorte no se escribe el dato: así su clave de cobro es la de siempre y no se vuelve a cobrar
    recorteFrente: undefined,
    recorteAtras: undefined,
    ...(GABINETES.has(p.generar) && p.limites.zoclo ? { ...(e.recorteFrente === true ? { recorteFrente: true } : {}), ...(e.recorteAtras === true ? { recorteAtras: true } : {}) } : {}),
    frente: p.frentes.includes(e.frente as Frente) ? (e.frente as Frente) : b.frente,
    grosor: GROSORES_NOMINALES.includes(e.grosor as number) ? (e.grosor as number) : 18,
    divisiones: typeof e.divisiones === "number" && Number.isFinite(e.divisiones) ? Math.max(0, Math.min(DIVISIONES.max, Math.round(e.divisiones))) || undefined : undefined,
    grosorReal: grosorRealValido(GROSORES_NOMINALES.includes(e.grosor as number) ? (e.grosor as number) : 18, e.grosorReal),
    ...(typeof e.peine === "number" && Number.isFinite(e.peine) ? { peine: toleranciaPeine(e.peine) } : {}),
    ...aMano(e, param("repisas", true), param("alto"), param("ancho")),
    material: typeof e.material === "string" && materialDe(e.material).id === e.material ? e.material : b.material,
    union: UNIONES_VALIDAS.includes(e.union as TipoUnion) ? (e.union as TipoUnion) : b.union,
    tirador: TIRADORES_VALIDOS.includes(e.tirador as Tirador) ? (e.tirador as Tirador) : b.tirador,
    disenoFrente: DISENOS_VALIDOS.includes(e.disenoFrente as DisenoFrente) ? (e.disenoFrente as DisenoFrente) : b.disenoFrente,
    repisasMovibles: e.repisasMovibles !== false,
    conAltos: e.conAltos !== false,
    conRefri: e.conRefri !== false,
    conColumna: e.conColumna !== false,
  }
}

export const tieneCajones = (f: Frente) => f === "cajones" || f === "cajon-puertas"

/** ¿El mueble lleva puertas o frentes (para estilo, jaladera y diseño del frente)? */
export const llevaFrentes = (e: EstadoMueble) => {
  const p = plantillaDe(e.plantilla)
  return !!p.cocina || (p.frentes.length > 0 && e.frente !== "nada") || (!p.frentes.length && !!p.limites.cajones)
}

export type MuebleArmado = { mueble: MuebleCompleto; avisos: string[]; escena?: Escena }

const AVISO_SIN_ESPIGA = "Esta cama no se arma con caja y espiga: las espigas chocan con los frentes de los cajones. Se calculó con confirmat."

/** Estado → mueble completo (piezas con uniones, barrenos, canto, herrajes y compras). */
export function armar(e: EstadoMueble): MuebleArmado {
  // todo se calcula con el grosor medido del tablero (si lo hay), no con el nominal
  const grosor = grosorDe(e)
  // en la cama con cajones las espigas pasadas salen al frente y chocan con los cajones: va con confirmat
  const sinEspiga = e.plantilla === "cama-cajones" && e.union === "espiga"
  const union: TipoUnion = sinEspiga ? "confirmat" : e.union
  // las reglas del taller (holguras y orilla de la cazoleta) valen mientras se arma este mueble
  const { g, mueble } = conReglas(e.reglas, () => {
    const g = plantillaDe(e.plantilla).generar(grosor === e.grosor ? e : { ...e, grosor })
    // sin ancho/fondo/alto: las medidas las da la plantilla (ponerlas aquí reescalaría el mueble)
    return { g, mueble: muebleCompleto(g.tableros, { ...TABLEROS_INICIO, grosor, union, material: e.material, tirador: e.tirador, disenoFrente: e.disenoFrente, varios: g.varios }) }
  })
  return { mueble, avisos: [...new Set([...(sinEspiga ? [AVISO_SIN_ESPIGA] : []), ...g.avisos, ...mueble.avisos])], escena: g.escena }
}

// ---------------------------------------------------------------------
// Árbol de componentes: las piezas por grupo (el índice es el de mueble.piezas)
// ---------------------------------------------------------------------

export type GrupoArbol = { id: string; nombre: string; piezas: { indice: number; nombre: string }[] }
const GRUPOS: [string, string, string[]][] = [
  ["estructura", "Estructura", ["estructura"]],
  ["repisas", "Repisas", ["repisa"]],
  ["frentes", "Puertas y frentes", ["puerta", "frente"]],
  ["cajones", "Cajones", ["cajon"]],
  ["fondo", "Fondo y cubierta", ["fondo", "cubierta"]],
]

export function arbol(m: MuebleCompleto): GrupoArbol[] {
  return GRUPOS.map(([id, nombre, roles]) => ({
    id,
    nombre,
    piezas: m.piezas.map((p, indice) => ({ indice, nombre: p.nombre, rol: p.rol as string })).filter((p) => roles.includes(p.rol)).map(({ indice, nombre }) => ({ indice, nombre })),
  })).filter((g) => g.piezas.length)
}

// ---------------------------------------------------------------------
// Hojas: un acomodo por material y grosor (no se mezclan en la misma hoja)
// ---------------------------------------------------------------------

/** Un retazo guardado del taller que se puede usar antes de abrir hoja nueva (`material` = nombre del grupo: «Melamina blanca 18 mm»). */
export type RetazoDisponible = { id: string; material: string; largo: number; ancho: number; /** ¿la veta corre por su lado largo? (sin el dato, no se usa cuando se respeta la veta) */ vetaLargo?: boolean }
/** Las piezas que se cortan en un retazo guardado, acomodadas en él. `largo` va en el sentido de la veta de la hoja (puede ser el lado corto del retazo). */
export type RetazoUsado = { id: string; material: string; largo: number; ancho: number; hoja: HojaAcomodada }
export type OpcionesAcomodo = { largo: number; ancho: number; separacion: number; margen: number; conVeta: boolean; etiquetas: boolean; copias?: number; veta?: (nombre: string) => Veta; /** `false`: no juntar frentes vecinos para seguir la veta */ vetaContinua?: boolean; /** retazos guardados: se llenan primero, del más chico al más grande */ retazos?: RetazoDisponible[]; /** sólo estas piezas (índices de mueble.piezas): para volver a cortar las que se dañaron */ solo?: number[]; /** número que ya lleva cada pieza (índice → número): el recorte la graba igual */ numero?: (indice: number) => number; /** grueso del canto que se descuenta en cada orilla enchapada (0: no se descuenta) */ canto?: number; /** la hoja de compra de cada tablero (material y grosor de la pieza); si no viene o no la da, la de `largo` × `ancho` */ hojaDe?: (material: string, grosor: number) => { id?: string; largo: number; ancho: number } | undefined }
export type GrupoHojas = { nombre: string; hojas: HojaAcomodada[]; aprovechamiento: number; /** «material|grosor»: la clave del grupo en el costo */ clave: string; /** la hoja en la que se acomodó este tablero */ largo: number; ancho: number; /** su medida, si es de la lista ("2440x1830") */ hojaId?: string; /** piezas de este tablero más grandes que su hoja */ noCaben: string[] }
/** `hojas` son sólo las hojas nuevas; lo que va en retazos guardados está en `enRetazos`. */
export type AcomodoMueble = { grupos: GrupoHojas[]; hojas: HojaAcomodada[]; piezas: number; noCaben: string[]; aprovechamiento: number; trazos: Trazo[]; enRetazos: RetazoUsado[]; /** frentes que se cortan juntos para que la veta siga de uno al otro (índices de mueble.piezas) */ vetaContinua: number[][] }

export function acomodarMueble(terminado: MuebleCompleto, o: OpcionesAcomodo): AcomodoMueble {
  // en la hoja van las piezas a su medida de corte
  const m = muebleSinCanto(terminado, o.canto)
  const grupos = new Map<string, { nombre: string; material: string; grosor: number; idx: number[] }>()
  m.piezas.forEach((p, i) => {
    const g = Math.round(p.grosor * 10) / 10
    const k = `${p.material}|${g}`
    if (!grupos.has(k)) grupos.set(k, { nombre: `${materialDe(p.material).nombre} ${g} mm`, material: p.material, grosor: g, idx: [] })
    grupos.get(k)!.idx.push(i)
  })
  const res: GrupoHojas[] = []
  const trazos: Trazo[] = []
  const noCaben: string[] = []
  const enRetazos: RetazoUsado[] = []
  const copias = Math.max(1, o.copias || 1)
  // cada bloque (retazo o grupo de hojas) se dibuja debajo del anterior: `piso` es hasta dónde llegó lo ya dibujado
  let dy = 0, piso = o.ancho, n0 = 0, piezas = 0
  const cajas = m.piezas.map((p) => medidasPieza(p))
  // veta continua: los frentes vecinos van juntos en la hoja (no en recortes ni con varias copias)
  const bloques = o.conVeta && o.vetaContinua !== false && copias === 1 && !o.solo ? bloquesDeVeta(m, o.separacion, o.veta) : []
  const bloqueDe = new Map<number, { id: string; x: number; y: number }>()
  bloques.forEach((b, k) => b.idx.forEach((i, j) => bloqueDe.set(i, { id: `v${k}`, ...b.pos[j] })))
  const vetaContinua: number[][] = []
  const piezaSuelta = (i: number) => ({ id: `p${i}`, nombre: m.piezas[i].nombre, trazos: piezasTendidas([m.piezas[i]], { caraArriba: true }), veta: o.veta ? o.veta(m.piezas[i].nombre) : ("largo" as Veta), cantidad: copias, numero: o.numero?.(i) })
  const piezaHoja = (i: number) => ({ ...piezaSuelta(i), bloque: bloqueDe.get(i) })
  /** ¿quedaron pegadas, en su orden, las piezas de cada bloque? (un bloque que no cupo se deshace) */
  const juntos = (hojas: HojaAcomodada[], idx: number[]) => bloques.filter((b) => b.idx.every((i) => idx.includes(i)) && hojas.some((h) => b.idx.every((i) => h.colocadas.some((c) => c.id === `p${i}`)))).filter((b) => {
    const h = hojas.find((x) => x.colocadas.some((c) => c.id === `p${b.idx[0]}`))!
    const cs = b.idx.map((i) => h.colocadas.find((c) => c.id === `p${i}`)!)
    return cs.every((c, j) => j === 0 || Math.abs(Math.hypot(c.x - cs[0].x, c.y - cs[0].y) - Math.hypot(b.pos[j].x - b.pos[0].x, b.pos[j].y - b.pos[0].y)) < 0.01)
  }).map((b) => b.idx)
  const solo = o.solo ? new Set(o.solo) : null
  const dibuja = (ts: Trazo[]) => {
    for (const t of ts) trazos.push({ ...t, pts: t.pts.map(([x, y]) => [x, y + dy] as [number, number]) })
  }
  for (const [clave, g] of grupos) {
    // cada tablero en su hoja de compra (o todos en la misma, si no se da)
    const suya = o.hojaDe?.(g.material, g.grosor)
    const hoja = { largo: suya?.largo || o.largo, ancho: suya?.ancho || o.ancho }
    const delGrupo = { clave, largo: hoja.largo, ancho: hoja.ancho, ...(suya?.id ? { hojaId: suya.id } : {}) }
    let quedan = solo ? g.idx.filter((i) => solo.has(i)) : g.idx
    // en un recorte, el material que no tiene piezas dañadas no aparece
    if (solo && !quedan.length) continue
    // 1. los retazos guardados de este material, del más chico al más grande (el grande se guarda para lo que no quepa en otro)
    const suyos = copias === 1 ? (o.retazos || []).filter((r) => r.material === g.nombre && (!o.conVeta || r.vetaLargo !== undefined)).sort((a, b) => a.largo * a.ancho - b.largo * b.ancho) : []
    for (const rz of suyos) {
      if (!quedan.length) break
      // con veta, el «largo» que ve el acomodo es el lado por donde corre la veta del retazo
      const alReves = o.conVeta && rz.vetaLargo === false
      const largo = alReves ? rz.ancho : rz.largo, ancho = alReves ? rz.largo : rz.ancho
      // si ninguna pieza cabe por medidas, ni se intenta (ahorra el cálculo con muchos retazos guardados)
      const utilL = Math.max(largo, ancho) - 2 * o.margen, utilA = Math.min(largo, ancho) - 2 * o.margen
      if (!quedan.some((i) => Math.max(cajas[i].largo, cajas[i].ancho) <= utilL && Math.min(cajas[i].largo, cajas[i].ancho) <= utilA)) continue
      const op = { largo, ancho, separacion: o.separacion, margen: o.margen, conVeta: o.conVeta }
      const prueba = acomodarEnTablero(quedan.map(piezaHoja), { ...op, etiquetas: false })
      const caben = new Set((prueba.hojas[0]?.colocadas || []).map((c) => Number(c.id.slice(1))))
      if (!caben.size) continue
      // sólo lo que cupo en el retazo: acomodado solo da la misma colocación, en una sola «hoja»
      const idx = quedan.filter((i) => caben.has(i))
      const r = acomodarEnTablero(idx.map(piezaHoja), { ...op, etiquetas: o.etiquetas, desde: n0, rotulo: `${g.nombre} · retazo ${rz.largo} × ${rz.ancho}` })
      if (r.hojas.length !== 1 || r.noCaben.length) continue
      n0 += r.piezas
      piezas += r.piezas
      dy = piso - ancho
      dibuja(r.trazos)
      piso = dy - 150
      enRetazos.push({ id: rz.id, material: g.nombre, largo, ancho, hoja: r.hojas[0] })
      vetaContinua.push(...juntos(r.hojas, idx))
      quedan = quedan.filter((i) => !caben.has(i))
    }
    if (!quedan.length) {
      // todo cupo en retazos: este material no abre hoja nueva
      res.push({ nombre: g.nombre, hojas: [], aprovechamiento: 0, noCaben: [], ...delGrupo })
      continue
    }
    // 2. lo demás, en hojas nuevas
    const opHoja = { largo: hoja.largo, ancho: hoja.ancho, separacion: o.separacion, margen: o.margen, conVeta: o.conVeta, etiquetas: o.etiquetas, desde: n0, rotulo: g.nombre }
    let r = acomodarEnTablero(quedan.map(piezaHoja), opHoja)
    if (quedan.some((i) => bloqueDe.has(i))) {
      // la veta continua no debe costar otra hoja ni dejar piezas fuera: si pasa, van sueltas
      const suelto = acomodarEnTablero(quedan.map(piezaSuelta), opHoja)
      if (r.hojas.length > suelto.hojas.length || r.noCaben.length > suelto.noCaben.length) r = suelto
      else vetaContinua.push(...juntos(r.hojas, quedan))
    }
    n0 += r.piezas
    piezas += r.piezas
    noCaben.push(...r.noCaben)
    dy = piso - hoja.ancho
    dibuja(r.trazos)
    if (r.hojas.length) piso = dy - (r.hojas.length - 1) * (hoja.ancho + 150) - 400
    res.push({ nombre: g.nombre, hojas: r.hojas, aprovechamiento: r.aprovechamiento, noCaben: r.noCaben, ...delGrupo })
  }
  const hojas = res.flatMap((x) => x.hojas)
  const area = res.reduce((t, x) => t + x.aprovechamiento * x.hojas.length, 0)
  return { grupos: res, hojas, piezas, noCaben, aprovechamiento: hojas.length ? area / hojas.length : 0, trazos, enRetazos, vetaContinua }
}

/**
 * El número de cada pieza (índice de mueble.piezas → número): el que le da el acomodo en hojas
 * nuevas, sin retazos. Pasándolo a `acomodarMueble` como `numero`, la pieza lleva el mismo
 * número con o sin retazos y en un recorte. Las que no caben en la hoja siguen después de la última.
 */
export function numerosDePiezas(m: MuebleCompleto, base: AcomodoMueble | null): (indice: number) => number {
  const n = new Map<number, number>()
  for (const h of base?.hojas || []) for (const c of h.colocadas) n.set(Number(c.id.slice(1)), c.n)
  let ultimo = Math.max(0, ...n.values())
  m.piezas.forEach((_, i) => {
    if (!n.has(i)) n.set(i, ++ultimo)
  })
  return (indice) => n.get(indice) ?? indice + 1
}

/** Metros cuadrados de tablero de las piezas (sin desperdicio). */
export function areaM2(m: MuebleCompleto) {
  return listaCorte(m).reduce((t, f) => t + (f.largo * f.ancho * f.nums.length) / 1e6, 0)
}

// ---------------------------------------------------------------------
// Maquila: el paquete para cotizar con talleres (un DXF por pieza distinta, con su cantidad)
// ---------------------------------------------------------------------

const slug = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "pieza"

export function paqueteMaquila(m: MuebleCompleto, nombre: string, hojasTxt: string[], grosorNominal?: number): PaqueteCotizacion {
  const piezas = listaCorte(m).map((f) => {
    const p = m.piezas[f.nums[0] - 1]
    const dib = dibujo(piezasTendidas([p], { caraArriba: true }).filter((t) => t.capa === "corte"))
    return { nombre: `${slug(f.nombres[0])}-${f.largo}x${f.ancho}x${f.grosor}.dxf`, contenido: dibujoDXF(dib), cantidad: f.nums.length }
  })
  const herr = m.compras.filter((c) => !/^Canto/.test(c.nombre)).slice(0, 6).map((c) => `${c.cantidad} ${c.nombre}`)
  const nota = [
    `${nombre}: ${m.piezas.length} piezas, ${Math.round(m.medidas.ancho)} × ${Math.round(m.medidas.fondo)} × ${Math.round(m.medidas.alto)} mm.`,
    hojasTxt.length ? `Material: ${hojasTxt.join(", ")}.` : "",
    m.cantoMetros ? `Canto: ${m.cantoMetros} m.` : "",
    herr.length ? `Herrajes: ${herr.join(", ")}.` : "",
  ]
    .filter(Boolean)
    .join(" ")
  const material = materialRouterDePiezas(m.piezas, grosorNominal)
  // El Cotizador no tiene melamina: se avisa en vez de inventar un precio (ronda 5)
  // igual con un tablero propio del taller («Mis materiales»): el Cotizador no lo conoce
  const avisoMel = m.piezas.some((p) => /^melamina/.test(p.material))
    ? "Ojo: la lista del Cotizador no tiene melamina; va como MDF del mismo grosor. Ajusta el precio del material en Mi taller. "
    : m.piezas.some((p) => /^propio-/.test(p.material))
      ? "Ojo: la lista del Cotizador no tiene tu tablero; va como MDF del mismo grosor. Ajusta el precio del material en Mi taller. "
      : ""
  return { proyecto: nombre, origen: "muebles", servicio: "router", ...(material ? { material } : {}), nota: (avisoMel + nota).slice(0, 900), piezas }
}

// ---------------------------------------------------------------------
// Diseñar con texto: el catálogo que se le da a la IA y cómo se aplica su respuesta
// ---------------------------------------------------------------------

export function catalogoParaIA() {
  return PLANTILLAS.map((p) => ({
    id: p.id,
    nombre: p.nombre,
    nota: p.nota,
    params: (Object.entries(p.limites) as [Param, Limite][]).map(([k, l]) => `${p.etiquetas?.[k] || k} ${l.min}–${l.max}`).join(", "),
    frentes: p.frentes,
  }))
}

/** Respuesta de la IA → estado del estudio (acotado a la plantilla; el estilo pone material y frentes). */
export function estadoDesdeIA(r: { plantilla: string; nombre: string; ancho: number; alto: number; fondo: number; repisas: number; cajones: number; frente: string; estilo: string }): EstadoMueble | null {
  if (!PLANTILLAS.some((p) => p.id === r.plantilla)) return null
  const base = estadoDe(r.plantilla)
  const p = plantillaDe(r.plantilla)
  const estilo = ESTILOS.find((x) => x.id === r.estilo)
  const medida = (k: Param, v: number) => (p.limites[k] && v > 0 ? v : base[k])
  return estadoValido({
    ...base,
    nombre: r.nombre || base.nombre,
    ancho: medida("ancho", r.ancho),
    alto: medida("alto", r.alto),
    fondo: medida("fondo", r.fondo),
    repisas: p.limites.repisas ? r.repisas : base.repisas,
    cajones: p.limites.cajones && r.cajones > 0 ? r.cajones : base.cajones,
    frente: p.frentes.includes(r.frente as Frente) ? r.frente : base.frente,
    ...(estilo ? { material: estilo.material, tirador: estilo.tirador, disenoFrente: estilo.disenoFrente } : {}),
  })
}

/** Los tableros de la plantilla (sin uniones) para abrirlos en el editor avanzado pieza por pieza. */
export function tablerosDe(e: EstadoMueble) {
  const grosor = grosorDe(e)
  const g = plantillaDe(e.plantilla).generar(grosor === e.grosor ? e : { ...e, grosor })
  return { tableros: g.tableros, varios: !!g.varios }
}
