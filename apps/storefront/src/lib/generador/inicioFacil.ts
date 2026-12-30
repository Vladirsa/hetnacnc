// «Tres preguntas y listo»: del tipo de mueble y las medidas de las paredes salen propuestas ya
// armadas con los muebles de la biblioteca. La cocina en línea usa «Llenar la pared»; aquí van las
// demás. Todo se revisa armando el cuarto: lo que no cabe no se propone. Sin pantalla.
import { CAMPANA, CUARTO_INICIO, type Cuarto, ESCENA_INICIO, ESTUFA, HUECO, HUECO_ESCRITORIO, type ItemEscena, type Pared, type Plantilla, armarEscena, itemNuevo } from "./escenaMuebles"
import { propuestasPared } from "./llenarPared"

export type MedidaInicio = "ancho" | "izq" | "der"
export type PropuestaInicio = { id: string; nombre: string; items: ItemEscena[]; cuarto: Cuarto }
type Tipo = {
  id: Plantilla
  nombre: string
  nota: string
  /** qué paredes se preguntan; min y max en mm, `ini` es lo que trae puesto */
  medidas: { k: MedidaInicio; nombre: string; min: number; max: number; ini: number }[]
}
export const TIPOS_INICIO: Tipo[] = [
  { id: "recta", nombre: "Cocina en línea", nota: "En una sola pared", medidas: [{ k: "ancho", nombre: "¿Cuánto mide tu pared?", min: 1410, max: 6000, ini: 3000 }] },
  { id: "L", nombre: "Cocina en L", nota: "En dos paredes", medidas: [{ k: "ancho", nombre: "Pared del fondo", min: 2400, max: 6000, ini: 3000 }, { k: "izq", nombre: "Pared de la izquierda", min: 1300, max: 6000, ini: 2400 }] },
  { id: "U", nombre: "Cocina en U", nota: "En tres paredes", medidas: [{ k: "ancho", nombre: "Pared del fondo", min: 2800, max: 6000, ini: 3400 }, { k: "izq", nombre: "Pared de la izquierda", min: 1300, max: 6000, ini: 2400 }, { k: "der", nombre: "Pared de la derecha", min: 1300, max: 6000, ini: 2400 }] },
  { id: "isla", nombre: "Cocina con isla", nota: "Una pared y mueble al centro", medidas: [{ k: "ancho", nombre: "¿Cuánto mide tu pared?", min: 2600, max: 6000, ini: 3600 }] },
  { id: "closet", nombre: "Clóset", nota: "En una pared", medidas: [{ k: "ancho", nombre: "¿Cuánto mide tu pared?", min: 600, max: 6000, ini: 2400 }] },
  { id: "closetL", nombre: "Vestidor en L", nota: "En dos paredes", medidas: [{ k: "ancho", nombre: "Pared del fondo", min: 1700, max: 6000, ini: 2700 }, { k: "izq", nombre: "Pared de la izquierda", min: 1200, max: 6000, ini: 2400 }] },
  { id: "bano", nombre: "Baño", nota: "Lavabo, repisas y torre", medidas: [{ k: "ancho", nombre: "¿Cuánto mide tu pared?", min: 1300, max: 3000, ini: 2000 }] },
  { id: "oficina", nombre: "Oficina", nota: "Escritorio y repisas", medidas: [{ k: "ancho", nombre: "¿Cuánto mide tu pared?", min: 1510, max: 4500, ini: 2300 }] },
]
export const tipoInicio = (id: Plantilla) => TIPOS_INICIO.find((t) => t.id === id)!

/** Lo que se deja libre en cada pared para poder meter los muebles. */
export const HOLGURA = 5
const PASILLO = 1000 // de la cocina a la isla
const LADO_ISLA = 800 // paso libre a cada lado de la isla
const WC = 700
type M = [modelo: string, ancho: number]

/** Anchos parejos de `min` a `max`, en múltiplos de 10; el último se queda con los milímetros que sobran. */
function parejo(w: number, min: number, max: number): number[] {
  if (w < min) return []
  const n = Math.ceil(w / max), a = Math.floor(w / n / 10) * 10
  return Array.from({ length: n }, (_, i) => (i === n - 1 ? w - a * (n - 1) : a))
}
const bajos = (w: number): M[] => parejo(w, 300, 900).map((a) => [a >= 600 ? "bajo-2p" : "bajo-1p", a])
const altos = (w: number): M[] => parejo(w, 300, 900).map((a) => [a >= 600 ? "alto-2p" : "alto-1p", a])

/** Los altos sobre una fila de bajos: parejos entre lo que los corta (la campana va sobre la estufa; la alacena llega hasta arriba). */
function altosSobre(piso: M[]): { m: M; sep: number }[] {
  const r: { m: M; sep: number }[] = []
  let tramo = 0, hueco = 0
  const cerrar = () => {
    const xs = altos(tramo)
    xs.forEach((m, i) => r.push({ m, sep: i ? 0 : hueco }))
    hueco = xs.length ? 0 : hueco + tramo
    tramo = 0
  }
  for (const [modelo, ancho] of piso) {
    if (modelo === ESTUFA) { cerrar(); r.push({ m: [CAMPANA, ancho], sep: hueco }); hueco = 0 }
    else if (modelo === "alacena") { cerrar(); hueco += ancho }
    else tramo += ancho
  }
  cerrar()
  return r
}
const poner = (pared: Pared, m: M, separacion = 0): ItemEscena => ({ ...itemNuevo(m[0], pared)!, ancho: m[1], ...(separacion ? { separacion } : {}) })
const fila = (pared: Pared, piso: M[], conAltos = true) => [...piso.map((m) => poner(pared, m)), ...(conAltos ? altosSobre(piso).map((x) => poner(pared, x.m, x.sep)) : [])]

/** Lo que va en la pared de al lado de una cocina: con estufa, con cajones o con alacena al final. */
function lado(w: number, que: "estufa" | "cajones" | "alacena" | "puertas"): M[] | null {
  if (que === "estufa") {
    const resto = w - 760
    if (resto < 300) return null
    // la estufa no va en la esquina ni en la orilla si hay lugar para un mueble a cada lado
    const antes = resto >= 600 ? Math.floor(resto / 20) * 10 : resto
    return [...bajos(antes), [ESTUFA, 760], ...bajos(resto - antes)]
  }
  if (que === "alacena") return w - 600 >= 300 ? [...bajos(w - 600), ["alacena", 600]] : w >= 400 && w <= 900 ? [["alacena", w]] : null
  if (que === "cajones") return w - 600 >= 300 ? [["cajonera-3", 600], ...bajos(w - 600)] : w <= 900 ? [["cajonera-3", w]] : bajos(w)
  return bajos(w)
}

const CLOSETS: [string, string, string[]][] = [
  ["repisas", "Colgar y repisas", ["closet-colgar", "closet-repisas", "closet-colgar-corto"]],
  ["cajones", "Con cajones adentro", ["closet-cajones-int", "closet-colgar", "closet-colgar-corto"]],
  ["abierto", "Abierto, sin puertas", ["closet-abierto", "closet-zapatos"]],
]
const closet = (w: number, modelos: string[]): M[] => parejo(w, 400, 900).map((a, i) => [modelos[i % modelos.length], a])

type Cand = { id: string; nombre: string; items: ItemEscena[] | null; cuarto?: Partial<Cuarto> }

function candidatas(tipo: Plantilla, med: Record<MedidaInicio, number>, cuarto: Cuarto, desdeLado: (its: ItemEscena[]) => number): Cand[] {
  const W = med.ancho
  const cocinas = [["estufa", "Con estufa y campana"], ["cajones", "Con más cajones"], ["alacena", "Con alacena"]] as const
  if (tipo === "L" || tipo === "U")
    return cocinas.map(([id, nombre]): Cand => {
      const medio = W - (tipo === "U" ? 2000 : 1000) // cada esquinero ciego mide 1 m
      const caj = id === "cajones" && medio - 800 >= 400 ? Math.min(600, medio - 800) : 0
      const sobra = medio - 800 - caj
      // un sobrante que no alcanza para un mueble ensancha el fregadero
      const A: M[] = [["esquinero", 1000], ["fregadero", sobra < 300 ? 800 + sobra : 800], ...(caj ? [["cajonera-3", caj] as M] : []), ...bajos(sobra), ...(tipo === "U" ? [["esquinero", 1000] as M] : [])]
      const fondo = fila("A", A), ini = desdeLado(fondo)
      const izq = lado(Math.floor(med.izq - ini), id)
      const der = tipo === "U" ? lado(Math.floor(med.der - ini), "puertas") : []
      return { id, nombre, items: izq?.length && der && (tipo === "L" || der.length) ? [...fondo, ...fila("izq", izq), ...fila("der", der)] : null }
    })
  if (tipo === "isla") {
    const w = Math.min(2400, W - 2 * LADO_ISLA)
    const isla: M[] = w >= 1400 ? [["cajonera-3", 600], ...bajos(w - 600)] : bajos(w)
    return propuestasPared({ ...cuarto, isla: false }, ESCENA_INICIO.alturaAltos).map((p) => ({ id: p.id, nombre: p.nombre, items: [...p.items, ...fila("isla", isla, false)] }))
  }
  if (tipo === "closet") return CLOSETS.map(([id, nombre, ms]) => ({ id, nombre, items: fila("A", closet(W, ms), false) }))
  if (tipo === "closetL")
    return CLOSETS.map(([id, nombre, ms]): Cand => {
      const A = fila("A", [["closet-esquinero", 1200], ...closet(W - 1200, ms)], false)
      const izq = closet(Math.floor(med.izq - desdeLado(A)), ms)
      return { id, nombre, items: izq.length ? [...A, ...fila("izq", izq, false)] : null }
    })
  if (tipo === "bano") {
    const arma = (modelo: string, torre: boolean): ItemEscena[] | null => {
      const lav = Math.min(modelo === "lavabo-cajones" ? 900 : 1200, W - WC - (torre ? 400 : 0))
      if (lav < 500) return null
      const bot = Math.min(600, Math.floor(lav / 10) * 10), sep = Math.round((lav - bot) / 2)
      return [poner("A", [modelo, lav]), poner("A", [HUECO, WC]), ...(torre ? [poner("A", ["torre-bano", 400])] : []), poner("A", ["botiquin", bot], sep), poner("A", ["repisa-wc", 600], lav - bot - sep + 50)]
    }
    return [
      { id: "torre", nombre: "Con torre para toallas", items: arma("lavabo-puertas", true) },
      { id: "cajones", nombre: "Lavabo con cajones", items: arma("lavabo-cajones", W - WC - 400 >= 500) },
      { id: "sencillo", nombre: "Lavabo amplio", items: arma("lavabo-puertas", false) },
    ]
  }
  // oficina: la silla entre dos muebles que cargan la cubierta
  const arma = (a: string, b: string, conLibrero: boolean): ItemEscena[] | null => {
    const lib = conLibrero ? Math.min(800, W - 1700) : 0
    if (conLibrero && lib < 400) return null
    const D = Math.min(2300, W - lib), pa = 450, pb = 450, silla = Math.min(1200, D - pa - pb)
    if (silla < 600) return null
    const extra = D - pa - pb - silla // lo que sobra ensancha los dos muebles
    const e1 = Math.floor(extra / 2)
    const desk = pa + pb + silla + extra
    return [poner("A", [a, pa + e1]), poner("A", [HUECO_ESCRITORIO, silla]), poner("A", [b, pb + extra - e1]), ...(lib ? [poner("A", ["librero-abierto", lib])] : []), ...parejo(Math.min(1800, desk), 400, 900).map((x, i) => poner("A", ["oficina-repisa", x], i ? 0 : Math.round((desk - Math.min(1800, desk)) / 2)))]
  }
  return [
    { id: "cajoneras", nombre: "Con dos cajoneras", items: arma("oficina-cajonera", "oficina-archivero", false) },
    { id: "gabinete", nombre: "Cajonera y gabinete", items: arma("oficina-cajonera", "oficina-puerta", false) },
    { id: "librero", nombre: "Con librero a un lado", items: arma("oficina-cajonera", "oficina-archivero", true) },
  ]
}

/** Las propuestas que sí caben (de ninguna a tres) para ese mueble y esas paredes. */
export function propuestasInicio(tipo: Plantilla, medidas: Partial<Record<MedidaInicio, number>>): PropuestaInicio[] {
  const t = tipoInicio(tipo)
  const med = { ancho: 3000, izq: 2400, der: 2400 } as Record<MedidaInicio, number>
  for (const m of t.medidas) med[m.k] = Math.max(m.min, Math.min(m.max, Math.round(Number.isFinite(medidas[m.k]) ? medidas[m.k]! : m.ini)))
  const forma = tipo === "L" || tipo === "closetL" ? "L" : tipo === "U" ? "U" : "recta"
  const cuarto: Cuarto = { ...CUARTO_INICIO, forma, ladoL: "izq", isla: tipo === "isla", ancho: med.ancho, izq: med.izq, der: med.der, aberturas: [], ...(tipo === "isla" ? { pasilloIsla: PASILLO } : {}) }
  const libre = Object.fromEntries(Object.entries(med).map(([k, v]) => [k, v - HOLGURA])) as Record<MedidaInicio, number>
  if (tipo === "recta") return propuestasPared({ ...cuarto, ancho: libre.ancho }, ESCENA_INICIO.alturaAltos).map((p) => ({ ...p, cuarto }))
  const armar = (items: ItemEscena[]) => armarEscena(items, { ...ESCENA_INICIO, cuarto })
  return candidatas(tipo, libre, { ...cuarto, ancho: libre.ancho }, (its) => armar(its).inicioLado).flatMap((c): PropuestaInicio[] => (c.items && !armar(c.items).avisos.some((a) => /No cabe|no cabe:/.test(a)) ? [{ id: c.id, nombre: c.nombre, items: c.items, cuarto }] : []))
}
