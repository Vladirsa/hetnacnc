// «Un mueble» y «Cuarto completo» usan el mismo mueble: aquí se traduce un mueble de «Un mueble»
// (plantilla + medidas + frente) al mueble equivalente de la biblioteca del cuarto, para meterlo
// ahí y seguirlo editando con todo (piezas, colores, herrajes, paso 2, exportación).
import { type EstadoMueble, PLANTILLAS, centrosDivisiones, divisionesDe, estadoDe, estadoValido, repisasAMano } from "@/lib/muebles/estudio"
import { type ItemEscena, idNuevo, modeloDe } from "./escenaMuebles"

/** Plantilla de «Un mueble» → modelo de la biblioteca del cuarto. Lo que no está aquí no tiene equivalente todavía. */
export const MODELO_DE_PLANTILLA: Record<string, string> = {
  gabinete: "bajo-2p",
  bano: "lavabo-puertas",
  ropero: "ropero-2p",
  comoda: "comoda-4",
  buro: "buro-2",
  zapatera: "zapatera",
  closet: "closet-colgar",
  tocador: "comoda-4",
  librero: "librero-abierto",
  "centro-tv": "centro-tv",
  repisa: "repisa-pared",
  archivero: "oficina-archivero",
  aparador: "comoda-4", // cajón y puertas (o cajones) para el comedor; su frente se respeta
  herramientas: "bajo-cajon-puertas", // gabinete de taller
  anaquel: "librero-abierto", // repisas abiertas para bodega
  vitrina: "librero-puertas", // las puertas salen de madera: el vidrio no se dibuja en el cuarto
}

/** Lo que cambia al meter el mueble al cuarto (se avisa junto al botón). */
export const NOTA_EQUIVALENCIA: Record<string, string> = {
  vitrina: "En el Cuarto completo las puertas de la vitrina salen de madera (el vidrio no se dibuja ahí) y el zoclo es de 60 mm.",
  aparador: "En el Cuarto completo el zoclo es de 60 mm.",
  herramientas: "En el Cuarto completo se arma como gabinete bajo de cocina: lleva cubierta encima (28 mm más de alto), zoclo de 100 mm y travesaños en vez de techo.",
}

const ALTO_POR_FRENTE: Record<string, string> = { puerta: "alto-1p", puertas: "alto-2p", abatible: "alto-abatible", nada: "alto-abierto" }

export const tieneEquivalenteEnCuarto = (plantilla: string) => plantilla === "alacena" || !!MODELO_DE_PLANTILLA[plantilla]

/** El mueble de «Un mueble» como mueble del cuarto (con sus medidas, frente, repisas, cajones y material). */
export function itemDesdeMueble(e: EstadoMueble, materialProyecto?: string): ItemEscena | null {
  let modelo: string | undefined = MODELO_DE_PLANTILLA[e.plantilla]
  // la alacena de «Un mueble» es un gabinete alto de pared: se va a los altos del cuarto, según su frente
  if (e.plantilla === "alacena") modelo = ALTO_POR_FRENTE[e.frente] || "alto-2p"
  // el librero con puertas tiene su propio modelo
  if (e.plantilla === "librero" && e.frente !== "nada") modelo = "librero-puertas"
  // el clóset con divisiones (o repisas puestas a mano) va al de repisas: el de colgar lleva tubo y ahí no caben
  if (e.plantilla === "closet" && (centrosDivisiones(e)?.length || repisasAMano(e))) modelo = "closet-repisas"
  const base = modelo ? modeloDe(modelo) : undefined
  if (!modelo || !base) return null
  const llevaCajones = e.frente === "cajones" || e.frente === "cajon-puertas"
  // las divisiones y las repisas puestas a mano viajan con su lugar; el cuarto las acomoda con el grosor de su proyecto
  const divisiones = centrosDivisiones(e)?.map((x) => Math.round(x))
  return {
    id: idNuevo(),
    modelo,
    ancho: Math.round(e.ancho),
    alto: Math.round(e.alto),
    fondo: Math.round(e.fondo),
    frente: e.frente,
    repisas: Math.max(0, Math.round(e.repisas)),
    ...(llevaCajones && e.cajones > 0 ? { cajones: Math.round(e.cajones) } : {}),
    ...(repisasAMano(e) ? { repisasEn: repisasAMano(e)!.map((z) => Math.round(z)) } : {}),
    ...(e.repisasMovibles ? { movibles: true } : {}),
    ...(e.recorteFrente ? { recorteFrente: true } : {}),
    ...(e.recorteAtras ? { recorteAtras: true } : {}),
    ...(divisiones?.length ? { divisionesX: divisiones, ...(e.peine !== undefined ? { peine: e.peine } : {}) } : {}),
    ...(e.material && e.material !== materialProyecto ? { material: e.material } : {}),
  }
}

/** ¿La lista de muebles es todavía exactamente la cocina de muestra que viene de inicio (sin tocar nada)? */
export function esCocinaDeMuestra(items: ItemEscena[], muestra: ItemEscena[]) {
  const sinId = (x: ItemEscena) => JSON.stringify({ ...x, id: undefined })
  return items.length === muestra.length && items.every((x, i) => sinId(x) === sinId(muestra[i]))
}

/** Modelo del cuarto → plantilla de «Un mueble» (sólo los que vuelven sin ambigüedad: los de cocina y los accesorios no). */
const PLANTILLA_DE_MODELO: Record<string, string> = {
  "closet-repisas": "closet", // el clóset con divisiones viaja a este modelo y debe poder volver
  "bajo-2p": "gabinete",
  "lavabo-puertas": "bano",
  "ropero-2p": "ropero",
  "comoda-4": "comoda",
  "buro-2": "buro",
  zapatera: "zapatera",
  "closet-colgar": "closet",
  "librero-abierto": "librero",
  "librero-puertas": "librero",
  "centro-tv": "centro-tv",
  "repisa-pared": "repisa",
  "oficina-archivero": "archivero",
  "alto-1p": "alacena",
  "alto-2p": "alacena",
  "alto-abatible": "alacena",
  "alto-abierto": "alacena",
}

export const puedeEditarSolo = (it: Pick<ItemEscena, "modelo">) => !!PLANTILLA_DE_MODELO[it.modelo]

/** Lo que «Un mueble» no guarda de una pieza del cuarto (se avisa antes de llevarla). */
export function perdidasAlEditarSolo(it: ItemEscena): string[] {
  const x: string[] = []
  const e = estadoDesdeItem(it)
  if (it.repisasEn?.length && !e?.repisasEn) x.push("las alturas de repisa a mano")
  if (it.divisionesX?.length && !e?.divisionesEn) x.push(e?.divisiones ? "el lugar exacto de las divisiones (quedan repartidas parejo)" : "las divisiones verticales")
  if (it.piezas && Object.keys(it.piezas).length) x.push("los cambios a piezas sueltas")
  if (it.cajonesInt) x.push("los cajones interiores")
  if (it.herraje) x.push("el herraje propio")
  return x
}

/** La pieza del cuarto como mueble de «Un mueble» (medidas, frente, repisas, cajones y material; el resto no viaja). */
export function estadoDesdeItem(it: ItemEscena, materialProyecto?: string): EstadoMueble | null {
  const plantilla = PLANTILLA_DE_MODELO[it.modelo]
  if (!plantilla || !PLANTILLAS.some((p) => p.id === plantilla)) return null
  const base = estadoDe(plantilla)
  // la pieza nueva del cuarto no trae frente, repisas ni cajones: son los de la receta de su modelo
  const r = modeloDe(it.modelo)?.receta
  const frente = it.frente ?? r?.frente
  const repisas = it.repisasEn?.length ?? it.repisas ?? r?.repisas
  const cajones = it.cajones ?? r?.cajones
  const e = estadoValido({
    ...base,
    ancho: it.ancho,
    alto: it.alto,
    fondo: it.fondo,
    ...(frente ? { frente } : {}),
    ...(repisas !== undefined ? { repisas } : {}),
    ...(cajones ? { cajones } : {}),
    repisasMovibles: !!it.movibles,
    // en el cuarto un mueble sin este dato lleva los costados rectos: así regresa
    recorteFrente: it.recorteFrente,
    recorteAtras: it.recorteAtras,
    ...(it.repisasEn?.length ? { repisasEn: it.repisasEn } : {}),
    ...(it.divisionesX?.length ? { divisiones: it.divisionesX.length, divisionesEn: it.divisionesX, ...(it.peine !== undefined ? { peine: it.peine } : {}) } : {}),
    material: it.material || materialProyecto || base.material,
  })
  // sólo se queda con las divisiones que este mueble sí puede llevar
  if (e) {
    e.divisiones = divisionesDe(e) || undefined
    if (e.divisionesEn?.length !== e.divisiones) delete e.divisionesEn
  }
  return e
}
