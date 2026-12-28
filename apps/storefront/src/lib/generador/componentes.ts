// Componentes y materiales de un mueble, encima del motor de uniones (tableros.ts).
//
// Los tableros de estructura (costados, repisas, divisiones, techo, piso…) pasan
// por el motor: uniones, espigas o herrajes. Los demás son componentes que se
// sobreponen o se atornillan y no llevan espigas:
//  - puerta: frente abatible con bisagras de cazoleta (barreno de 35 mm en la
//    puerta y base de la bisagra en el costado) y jaladera opcional.
//  - frente: frente de cajón (se atornilla a la caja del cajón) con jaladera.
//  - cajon: piezas de la caja del cajón (lados, trasera, fondo), que se arman
//    con tornillo y van sobre correderas.
//  - fondo: tapa trasera delgada (3 a 6 mm) clavada o atornillada por detrás.
//  - cubierta: tapa de arriba sobrepuesta, fijada con escuadras por abajo.
//  - tubo: tubo de closet para colgar (de catálogo: no es pieza de corte).
// Cada tablero puede tener su material (y grosor); la estructura usa el
// material del mueble. Patas y jaladeras son de catálogo: se compran, se ven en
// el 3D y salen en la lista de compra.

import { herrajesDeInstalar } from "./herrajesInstalar"
import { orillaCazoleta, posicionesBisagras } from "./bisagras"
import { type ReglasTaller, conReglas, reglasTaller } from "./reglasTaller"
import { aMueble, esquinasExteriores, type P } from "./ensamble"
import { type DefSoporte, SOPORTE_BASE } from "./herrajes"
import { type Barreno, type MuebleTableros, type OpcionesTableros, type PiezaTablero, type Tablero, muebleDeTableros, type LadoCanto } from "./tableros"

export type Rol = "estructura" | "puerta" | "frente" | "cajon" | "fondo" | "cubierta" | "repisa" | "tubo"
export type Bisagra = "izq" | "der" | "arriba"
// muesca: esquina de atrás y abajo que se quita a un costado para pasar sobre el zoclo de la pared (mm)
// muescaFrente: lo mismo en la esquina de adelante, para que quepa la punta del pie
export type TableroC = Tablero & { rol?: Rol; material?: string; bisagra?: Bisagra; jaladera?: number; enRanura?: boolean; muesca?: { atras: number; abajo: number }; muescaFrente?: { frente: number; abajo: number }; /** las reglas del taller con las que se armó (sólo si no son las de fábrica): así los barrenos salen igual en otra pantalla */ reglas?: ReglasTaller }

export type Material = { id: string; nombre: string; color: string; veta: boolean; grosores: number[]; canto: boolean; /** sólo los tableros propios del taller: el grosor que midieron */ grosorReal?: number; /** sólo los propios: el taller dijo que es melamina */ melamina?: boolean }
export const MATERIALES: Material[] = [
  { id: "melamina-blanca", nombre: "Melamina blanca", color: "#F2F1EC", veta: false, grosores: [15, 16, 18], canto: true },
  { id: "melamina-gris", nombre: "Melamina gris grafito", color: "#5B6068", veta: false, grosores: [15, 16, 18], canto: true },
  { id: "melamina-roble", nombre: "Melamina roble", color: "#C9A26E", veta: true, grosores: [15, 16, 18], canto: true },
  { id: "melamina-nogal", nombre: "Melamina nogal", color: "#7A5236", veta: true, grosores: [15, 16, 18], canto: true },
  { id: "melamina-negra", nombre: "Melamina negra mate", color: "#26272A", veta: false, grosores: [15, 16, 18], canto: true },
  { id: "melamina-gris-claro", nombre: "Melamina gris claro", color: "#B9BCBF", veta: false, grosores: [15, 16, 18], canto: true },
  { id: "melamina-concreto", nombre: "Melamina gris concreto", color: "#8E8B86", veta: false, grosores: [15, 16, 18], canto: true },
  { id: "melamina-arena", nombre: "Melamina arena", color: "#D8C8AE", veta: false, grosores: [15, 16, 18], canto: true },
  { id: "melamina-capuchino", nombre: "Melamina capuchino", color: "#9C7F66", veta: false, grosores: [15, 16, 18], canto: true },
  { id: "melamina-verde-salvia", nombre: "Melamina verde salvia", color: "#8E9F88", veta: false, grosores: [15, 16, 18], canto: true },
  { id: "melamina-azul-marino", nombre: "Melamina azul marino", color: "#2E3C55", veta: false, grosores: [15, 16, 18], canto: true },
  { id: "melamina-terracota", nombre: "Melamina terracota", color: "#B0654A", veta: false, grosores: [15, 16, 18], canto: true },
  { id: "melamina-fresno-blanco", nombre: "Melamina fresno blanco", color: "#E4DCCD", veta: true, grosores: [15, 16, 18], canto: true },
  { id: "melamina-roble-claro", nombre: "Melamina roble claro", color: "#D9BC8C", veta: true, grosores: [15, 16, 18], canto: true },
  { id: "melamina-pino-nordico", nombre: "Melamina pino nórdico", color: "#E0C49A", veta: true, grosores: [15, 16, 18], canto: true },
  { id: "melamina-cerezo", nombre: "Melamina cerezo", color: "#A85D3B", veta: true, grosores: [15, 16, 18], canto: true },
  { id: "melamina-teca", nombre: "Melamina teca", color: "#9A6B3F", veta: true, grosores: [15, 16, 18], canto: true },
  { id: "melamina-wengue", nombre: "Melamina wengué", color: "#3E2C22", veta: true, grosores: [15, 16, 18], canto: true },
  { id: "mdf", nombre: "MDF crudo", color: "#C8A27A", veta: false, grosores: [3, 6, 9, 12, 15, 18, 25], canto: false },
  { id: "mdf-brillo", nombre: "MDF alto brillo blanco", color: "#FFFFFF", veta: false, grosores: [16, 18], canto: true },
  { id: "triplay-pino", nombre: "Triplay de pino", color: "#E2C38F", veta: true, grosores: [6, 9, 12, 15, 18], canto: false },
  { id: "hdf", nombre: "HDF / fibracel", color: "#8B6A4A", veta: false, grosores: [3, 4, 6], canto: false },
  { id: "encino", nombre: "Madera de encino", color: "#B5834E", veta: true, grosores: [19, 25, 32], canto: false },
]
// Tableros que da de alta el taller («Mis materiales», lib/muebles/misMateriales.ts). Se registran
// aquí para que el 3D, el acomodo, las etiquetas y el costo los conozcan igual que a los de la lista.
export const esIdPropio = (id: unknown): id is string => typeof id === "string" && /^propio-[a-z0-9]{4,24}$/.test(id)
let PROPIOS = new Map<string, Material>()
let versionPropios = 0
const alCambiarPropios = new Set<() => void>()
/** Pone los tableros propios del taller (todos, cada vez): lo llama quien los lee del navegador o de la cuenta. */
export function registrarMaterialesPropios(lista: Material[]) {
  PROPIOS = new Map(lista.filter((m) => esIdPropio(m.id)).map((m) => [m.id, m]))
  versionPropios++
  alCambiarPropios.forEach((f) => f())
}
export const materialesPropios = (): Material[] => [...PROPIOS.values()]
/** Cambia cada vez que se registran: sirve de dependencia para volver a armar lo que usa materialDe. */
export const versionMateriales = () => versionPropios
export function alCambiarMateriales(f: () => void): () => void {
  alCambiarPropios.add(f)
  return () => void alCambiarPropios.delete(f)
}
/**
 * ¿Ese grosor es el de ese tablero? Sólo los propios del taller lo limitan: vienen en un grosor,
 * el que midieron (Un mueble arma con él) o su cerrado más cercano (el cuarto completo).
 */
export function vieneEnGrosor(id: string, grosor: number): boolean {
  const m = PROPIOS.get(id)
  return !m?.grosorReal || Math.abs(grosor - m.grosorReal) <= 0.6 || m.grosores.includes(Math.round(grosor))
}
/** Las cajas de los cajones (15 mm) de un mueble con tablero propio de otro grosor: la melamina de siempre. */
export const MATERIAL_CAJA_CAJON = "melamina-blanca"
const AVISO_CAJAS = "Las cajas de los cajones van en "
/** El aviso de arriba entre los del mueble: Material lo enseña junto al tablero. */
export const esAvisoCajas = (aviso: string) => aviso.startsWith(AVISO_CAJAS)
/** Un tablero propio que ya no está (se quitó, o es de otra cuenta): se dice, no se cambia por otro sin avisar. */
const QUITADO = "Tablero que ya no está en Mis materiales"
export const esMaterialQuitado = (m: Material) => m.nombre === QUITADO
export const materialDe = (id?: string): Material => MATERIALES.find((m) => m.id === id) || (id ? PROPIOS.get(id) : undefined) || (esIdPropio(id) ? { id, nombre: QUITADO, color: "#B8B2A7", veta: false, grosores: [], canto: true } : MATERIALES[0])
// material y grosor de inicio de cada componente
export const PREDETERMINADO: Record<Exclude<Rol, "estructura">, { material?: string; grosor?: number }> = {
  puerta: {},
  frente: {},
  cajon: { grosor: 15 },
  fondo: { material: "hdf", grosor: 3 },
  cubierta: { material: "encino", grosor: 25 },
  repisa: {},
  tubo: {},
}
// tubo de closet de 1 in (25 mm): gabinete lo pone como tablero con rol "tubo" y aquí sale como compra
export const DIAM_TUBO = 25

export const ROLES: { id: Rol; nombre: string }[] = [
  { id: "estructura", nombre: "Estructura" },
  { id: "puerta", nombre: "Puerta" },
  { id: "frente", nombre: "Frente de cajón" },
  { id: "cajon", nombre: "Caja de cajón" },
  { id: "fondo", nombre: "Fondo" },
  { id: "cubierta", nombre: "Cubierta" },
  { id: "repisa", nombre: "Repisa movible" },
  { id: "tubo", nombre: "Tubo de colgar (se compra)" },
]

// tirador: cómo se abren puertas y cajones; disenoFrente: rebajes que la router hace en puertas (y frentes)
export type Tirador = "jaladera" | "gola" | "unero" | "push"
export type DisenoFrente = "liso" | "shaker" | "estriado" | "vidrio"
export const TIRADORES: { id: Tirador; nombre: string; nota: string }[] = [
  { id: "jaladera", nombre: "Jaladera", nota: "De barra, con 2 tornillos" },
  { id: "gola", nombre: "Perfil Gola", nota: "Aluminio corrido, sin jaladeras" },
  { id: "unero", nombre: "Uñero fresado", nota: "Rebaje en la orilla: lo hace la CNC" },
  { id: "push", nombre: "Push", nota: "Se abren al empujar" },
]
export const DISENOS_FRENTE: { id: DisenoFrente; nombre: string; nota: string }[] = [
  { id: "liso", nombre: "Liso", nota: "Sin rebajes" },
  { id: "shaker", nombre: "Shaker", nota: "Tablero rebajado con marco" },
  { id: "estriado", nombre: "Estriado", nota: "Canales verticales" },
  { id: "vidrio", nombre: "Con vidrio", nota: "Hueco y rebaje para vidrio (sólo puertas)" },
]
export type OpcionesMueble = OpcionesTableros & { material?: string; patas?: number; soporte?: DefSoporte; tirador?: Tirador; disenoFrente?: DisenoFrente }
// ranura: canal (para el fondo) en una cara de la pieza, de u0..u1 × v0..v1 y prof de hondo
// decor: rebaje de diseño (shaker, estriado, uñero), no un canal de ensamble
export type Ranura = { u0: number; v0: number; u1: number; v1: number; prof: number; cara: 0 | 1; decor?: boolean }
// cantoLados: orillas con canto (u0 = la del u menor, etc.)
export type PiezaMueble = PiezaTablero & { rol: Rol; material: string; ranuras: Ranura[]; cantoLados?: LadoCanto[] }
// accesorios para el 3D (en mm del mueble)
export type Accesorio =
  | { tipo: "pata"; x: number; y: number; z0: number; z1: number; d: number }
  | { tipo: "jaladera"; a: [number, number, number]; b: [number, number, number]; sale: [number, number, number] }
  | { tipo: "tubo"; a: [number, number, number]; b: [number, number, number]; d: number }
export type MuebleCompleto = Omit<MuebleTableros, "piezas" | "tablerosFinales"> & { piezas: PiezaMueble[]; tablerosFinales: TableroC[]; accesorios: Accesorio[]; cantoMetros: number }

type Eje = 0 | 1 | 2
const LO = ["x0", "y0", "z0"] as const
const HI = ["x1", "y1", "z1"] as const
const ejeDelgado = (t: Tablero): Eje => {
  const ext = [t.x1 - t.x0, t.y1 - t.y0, t.z1 - t.z0]
  return ext.indexOf(Math.min(...ext)) as Eje
}
const EJE_U: Record<Eje, Eje> = { 0: 1, 1: 0, 2: 0 }
const EJE_V: Record<Eje, Eje> = { 0: 2, 1: 2, 2: 1 }
const PLANO = { 0: "lateral", 1: "frontal", 2: "horizontal" } as const
const circulo = (cu: number, cv: number, r: number, n = 20): P[] => Array.from({ length: n }, (_, i) => [cu + r * Math.cos((2 * Math.PI * i) / n), cv + r * Math.sin((2 * Math.PI * i) / n)] as P)
const r1 = (v: number) => Math.round(v * 10) / 10
export const esEstructura = (t: TableroC) => !t.rol || t.rol === "estructura"

/**
 * Quita a un costado rectangular la esquina de abajo de atrás (para que pase sobre el zoclo de la
 * pared) o de adelante (para la punta del pie): prof × abajo mm. El costado puede traer ya
 * recortada la otra esquina. Devuelve cuántos barrenos quedaron dentro de la muesca (se quitan),
 * o null si el contorno no es un rectángulo (con espigas o esquinas) y no se toca.
 */
export function muescaEnContorno(p: PiezaMueble, prof: number, abajo: number, lado: "atras" | "frente" = "atras"): number | null {
  const c = p.contorno, n = c.length
  if (n !== 4 && n !== 6) return null
  const us = c.map((q) => q[0]), vs = c.map((q) => q[1])
  const u0 = Math.min(...us), u1 = Math.max(...us), v0 = Math.min(...vs), v1 = Math.max(...vs)
  const igual = (a: number, b: number) => Math.abs(a - b) < 0.01
  if (n === 4 && !c.every(([u, v]) => (igual(u, u0) || igual(u, u1)) && (igual(v, v0) || igual(v, v1)))) return null
  if (!c.every(([u, v], k) => igual(u, c[(k + 1) % n][0]) || igual(v, c[(k + 1) % n][1]))) return null
  const uEsq = lado === "atras" ? u1 : u0, s = lado === "atras" ? -1 : 1
  const i = c.findIndex(([u, v]) => igual(u, uEsq) && igual(v, v0))
  if (i < 0) return null
  const C = c[i], prev = c[(i + n - 1) % n], next = c[(i + 1) % n]
  // lo que mide cada orilla que sale de la esquina: tiene que sobrar material después del corte
  const largo = (eje: 0 | 1) => Math.max(Math.abs(prev[eje] - C[eje]), Math.abs(next[eje] - C[eje]))
  if (prof <= 0 || abajo <= 0 || prof >= largo(0) - 20 || abajo >= largo(1) - 20) return null
  // de la esquina hacia cada vecino: el que va a lo largo de u se corta "prof"; el que va en v, "abajo"
  const hacia = (q: P): P => (Math.abs(q[1] - C[1]) < 0.01 ? [C[0] + s * prof, C[1]] : [C[0], C[1] + abajo])
  const a = hacia(prev), b = hacia(next)
  const dentro: P = [C[0] + s * prof, C[1] + abajo]
  p.contorno = [...c.slice(0, i), a, dentro, b, ...c.slice(i + 1)]
  const antes = p.barrenos.length
  p.barrenos = p.barrenos.filter((bz) => !(s * (bz.u - uEsq) < prof + bz.d / 2 && bz.v < v0 + abajo + bz.d / 2))
  return antes - p.barrenos.length
}

export function muebleCompleto(todos: TableroC[], o: OpcionesMueble): MuebleCompleto {
  const reglas = todos.find((t) => t.reglas)?.reglas
  return reglas ? conReglas(reglas, () => armarCompleto(todos, o)) : armarCompleto(todos, o)
}

function armarCompleto(todos: TableroC[], o: OpcionesMueble): MuebleCompleto {
  const idxE: number[] = [], idxX: number[] = []
  todos.forEach((t, i) => (esEstructura(t) ? idxE : idxX).push(i))
  const estructura = idxE.map((i) => todos[i])
  // en su lugar: las puertas y la cubierta no se mueven, así que la caja tampoco (si no, con el primer mueble
  // separado de la esquina las bisagras no encontraban su costado y salía sin barrenos)
  const m = muebleDeTableros(estructura, { ...o, enSuLugar: true })
  const matE = materialDe(o.material).id
  const avisos = [...m.avisos]
  const compras = [...m.compras]

  // los componentes siguen la escala de la estructura (de la lectura a lo armado)
  const cajaDe = (ts: Tablero[]) => [0, 1, 2].map((i) => [Math.min(...ts.map((t) => t[LO[i]])), Math.max(...ts.map((t) => t[HI[i]]))])
  const antes = estructura.length ? cajaDe(estructura) : null
  const despues = m.tablerosFinales.length ? cajaDe(m.tablerosFinales) : null
  // sólo cuando se piden medidas totales: si no, los componentes se quedan donde están
  // (que la estructura crezca unos milímetros por el margen de las mortajas no los mueve)
  const escalado = [o.ancho, o.fondo, o.alto].some((v) => v && Number.isFinite(v))
  const llevar = (i: number, v: number) => {
    if (!antes || !despues || !escalado) return v
    const [a0, a1] = antes[i], [b0, b1] = despues[i]
    return a1 - a0 < 1 ? v - a0 + b0 : b0 + ((v - a0) * (b1 - b0)) / (a1 - a0)
  }
  const extras: TableroC[] = idxX.map((i) => {
    const t = todos[i]
    const k = ejeDelgado(t)
    const g = t[HI[k]] - t[LO[k]]
    const n: TableroC = { ...t }
    for (const ax of [0, 1, 2] as Eje[]) {
      if (ax === k) {
        // el grosor no se escala: se mueve su centro
        const c = llevar(ax, (t[LO[ax]] + t[HI[ax]]) / 2)
        n[LO[ax]] = r1(c - g / 2)
        n[HI[ax]] = n[LO[ax]] + g
      } else {
        n[LO[ax]] = r1(llevar(ax, t[LO[ax]]))
        n[HI[ax]] = r1(llevar(ax, t[HI[ax]]))
      }
    }
    return n
  })

  // la cubierta se asienta sobre lo más alto de la estructura que tiene debajo
  // (con caja y espiga los costados pueden subir unos milímetros sobre los travesaños)
  for (const t of extras) {
    if (t.rol !== "cubierta") continue
    const g = t.z1 - t.z0
    let tope = -Infinity
    for (const f of m.tablerosFinales) {
      const sobre = f.x1 > t.x0 + 1 && f.x0 < t.x1 - 1 && f.y1 > t.y0 + 1 && f.y0 < t.y1 - 1
      if (sobre && f.z1 <= t.z0 + 60 && f.z1 >= t.z0 - 60) tope = Math.max(tope, f.z1)
    }
    if (Number.isFinite(tope) && tope > t.z0) {
      t.z0 = r1(tope)
      t.z1 = t.z0 + g
    }
  }

  // piezas de estructura: con su material y el índice en la lista completa
  const piezas: PiezaMueble[] = m.piezas.map((p) => ({ ...p, origen: idxE[p.origen] ?? p.origen, rol: "estructura" as Rol, material: materialDe(todos[idxE[p.origen] ?? p.origen]?.material || matE).id, barrenos: [...p.barrenos], ranuras: [] }))
  // muesca para el zoclo de la pared: esquina de atrás (u mayor = Y) y abajo (v menor = Z) del costado
  // (y la de adelante, u menor, si se pidió hueco para el pie)
  let sinMuesca = 0, barrenosQuitados = 0
  for (const p of piezas) {
    const t = todos[p.origen]
    if (p.plano !== "lateral" || (!t?.muesca && !t?.muescaFrente)) continue
    const cortes = [t.muesca ? muescaEnContorno(p, t.muesca.atras, t.muesca.abajo) : 0, t.muescaFrente ? muescaEnContorno(p, t.muescaFrente.frente, t.muescaFrente.abajo, "frente") : 0]
    if (cortes.includes(null)) sinMuesca++
    for (const r of cortes) barrenosQuitados += r ?? 0
  }
  if (sinMuesca) avisos.push(`${sinMuesca} costado(s) no se pudieron recortar en el zoclo: hazles la muesca a mano.`)
  if (barrenosQuitados) avisos.push(`La muesca del zoclo quitó ${barrenosQuitados} barreno(s) de los costados: revisa la unión de abajo.`)
  const accesorios: Accesorio[] = []
  let bisagras = 0, jaladeras = 0, golaMm = 0, pushes = 0
  const vidrios: string[] = []
  const correderas: number[] = []
  let paresCorredera = 0

  const tubos: number[] = []
  // tableros propios del taller que no vienen en el grosor de las cajas de cajón
  const cajasDeOtro = new Set<string>()
  extras.forEach((t, j) => {
    // tubo de closet: se compra; sólo se ve en el 3D y sale en la lista de compra
    if (t.rol === "tubo") {
      const yc = r1((t.y0 + t.y1) / 2), zc = r1((t.z0 + t.z1) / 2)
      accesorios.push({ tipo: "tubo", a: [t.x0, yc, zc], b: [t.x1, yc, zc], d: DIAM_TUBO })
      tubos.push(Math.round(t.x1 - t.x0))
      return
    }
    const k = ejeDelgado(t)
    const U = EJE_U[k], V = EJE_V[k]
    const lo = [t.x0, t.y0, t.z0], hi = [t.x1, t.y1, t.z1]
    const g = hi[k] - lo[k]
    const u0 = lo[U], u1 = hi[U], v0 = lo[V], v1 = hi[V]
    const rectC: P[] = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]
    // puertas, frentes y cubierta también llevan las esquinas redondeadas o con chaflán si se pidió
    const contorno: P[] = o.esquinas && (t.rol === "puerta" || t.rol === "frente" || t.rol === "cubierta") ? esquinasExteriores(rectC, o.esquinas.tipo, o.esquinas.medida) : rectC
    const huecos: P[][] = []
    const barrenos: Barreno[] = []
    for (const a of t.aberturas || []) {
      const a0 = u0 + Math.min(a.u0, a.u1), a1 = u0 + Math.max(a.u0, a.u1), b0 = v0 + Math.min(a.v0, a.v1), b1 = v0 + Math.max(a.v0, a.v1)
      if (a0 >= u0 + 10 && a1 <= u1 - 10 && b0 >= v0 + 10 && b1 <= v1 - 10) huecos.push([[a0, b0], [a1, b0], [a1, b1], [a0, b1]])
    }
    // un tablero propio viene en un solo grosor: las cajas de los cajones (15 mm) no salen de él
    let materialPz = materialDe(t.material || PREDETERMINADO[(t.rol || "puerta") as Exclude<Rol, "estructura">]?.material || matE).id
    if (t.rol === "cajon" && !vieneEnGrosor(materialPz, g)) {
      cajasDeOtro.add(materialPz)
      materialPz = MATERIAL_CAJA_CAJON
    }
    const pz: PiezaMueble = {
      nombre: t.nombre,
      plano: PLANO[k],
      contorno,
      huecos,
      desfase: lo[k],
      grosor: g,
      origen: idxX[j],
      // su lugar en la lista de piezas (y en tablerosFinales): la vista 3D resalta y devuelve
      // este número. Antes era piezas.length + j, que contaba dos veces a los componentes
      // (6, 8, 10…) y al elegir una puerta se resaltaba otra pieza o ninguna.
      indice: piezas.length,
      barrenos,
      cantos: [],
      ranuras: [],
      rol: t.rol || "puerta",
      material: materialPz,
    }
    const enMueble = (u: number, v: number, w: number) => aMueble(pz, u, v, w)
    // ---- puerta: bisagras ----
    if (t.rol === "puerta" && k === 1) {
      const lado = t.bisagra || "izq"
      const vertical = lado !== "arriba"
      const largo = vertical ? v1 - v0 : u1 - u0
      const pos = posicionesBisagras(largo)
      // la cara de atrás de la puerta (hacia el mueble) es la de w = grosor
      const atras: 0 | 1 = 1
      for (const s of pos) {
        const cu = vertical ? (lado === "izq" ? u0 + orillaCazoleta() : u1 - orillaCazoleta()) : u0 + s
        const cv = vertical ? v0 + s : v1 - orillaCazoleta()
        barrenos.push({ u: cu, v: cv, d: 35, prof: Math.min(12.5, g - 3), cara: atras, tipo: "cazoleta" })
        bisagras++
        // base de la bisagra en el costado de ese lado: dos barrenos de 5 mm a 37 mm de la orilla del frente
        if (vertical) {
          const xBorde = lado === "izq" ? u0 : u1
          const zc = cv
          const yFrente = hi[1]
          let mejor: { p: PiezaMueble; d: number } | null = null
          for (const p of piezas) {
            if (p.plano !== "lateral") continue
            const us = p.contorno.map((q) => q[0]), vs = p.contorno.map((q) => q[1])
            if (zc < Math.min(...vs) + 30 || zc > Math.max(...vs) - 30 || Math.min(...us) > yFrente + 5) continue
            const xc = p.desfase + p.grosor / 2
            const d = Math.abs(xc - xBorde)
            if (d < 30 && (!mejor || d < mejor.d)) mejor = { p, d }
          }
          if (mejor) {
            const p = mejor.p
            // la base va en la cara de adentro del costado (hacia el hueco que cierra la puerta)
            const centroPuerta = (u0 + u1) / 2
            const cara: 0 | 1 = centroPuerta > p.desfase + p.grosor / 2 ? 1 : 0
            const yMin = Math.min(...p.contorno.map((q) => q[0]))
            for (const dz of [-16, 16]) p.barrenos.push({ u: yMin + 37, v: zc + dz, d: 5, prof: 12, cara, tipo: "base-bisagra" })
          }
        }
      }
    }
    // ---- jaladera (puerta o frente): dos barrenos pasados de 5 mm ----
    const tirador = o.tirador || "jaladera"
    if ((t.rol === "puerta" || t.rol === "frente") && t.jaladera && t.jaladera > 0 && k === 1 && tirador === "jaladera") {
      const sep = t.jaladera
      const lado = t.bisagra || "izq"
      let a: [number, number], b: [number, number]
      if (t.rol === "frente" || lado === "arriba") {
        const cu = (u0 + u1) / 2, cv = t.rol === "frente" ? (v0 + v1) / 2 : v0 + 50
        a = [cu - sep / 2, cv]
        b = [cu + sep / 2, cv]
      } else {
        const cu = lado === "izq" ? u1 - 40 : u0 + 40
        const cv = (v0 + v1) / 2
        a = [cu, cv - sep / 2]
        b = [cu, cv + sep / 2]
      }
      if (Math.max(a[0], b[0]) < u1 - 10 && Math.min(a[0], b[0]) > u0 + 10 && Math.max(a[1], b[1]) < v1 - 10 && Math.min(a[1], b[1]) > v0 + 10) {
        huecos.push(circulo(a[0], a[1], 2.5), circulo(b[0], b[1], 2.5))
        jaladeras++
        const pa = enMueble(a[0], a[1], 0), pb = enMueble(b[0], b[1], 0)
        accesorios.push({ tipo: "jaladera", a: pa, b: pb, sale: [0, -32, 0] })
      }
    }
    // ---- sin jaladera: Gola, uñero o push ----
    if ((t.rol === "puerta" || t.rol === "frente") && k === 1 && t.jaladera && t.jaladera > 0 && tirador !== "jaladera") {
      // en los altos (arriba de 1300 mm) se abre por abajo; en los bajos, por arriba
      const arriba = (lo[2] + hi[2]) / 2 < 1300
      if (tirador === "gola") golaMm += u1 - u0
      if (tirador === "push") pushes++
      if (tirador === "unero" && g >= 12) pz.ranuras.push({ u0, u1, v0: arriba ? v1 - 25 : v0, v1: arriba ? v1 : v0 + 25, prof: Math.round(g * 0.55 * 10) / 10, cara: 1, decor: true })
    }
    // ---- diseño del frente: rebajes en la cara de afuera (cara 0) ----
    const diseno = o.disenoFrente || "liso"
    if (diseno !== "liso" && k === 1 && (t.rol === "puerta" || (t.rol === "frente" && diseno !== "vidrio")) && g >= 13.5) {
      const w = u1 - u0, h = v1 - v0
      const marco = Math.max(50, Math.min(75, Math.min(w, h) * 0.12))
      if (diseno === "shaker" && w - 2 * marco >= 80 && h - 2 * marco >= 60) pz.ranuras.push({ u0: u0 + marco, u1: u1 - marco, v0: v0 + marco, v1: v1 - marco, prof: 5, cara: 0, decor: true })
      if (diseno === "estriado") {
        const paso = 25, ancho = 8
        const n = Math.floor((w - 30) / paso)
        const ini = u0 + (w - (n - 1) * paso) / 2
        for (let i = 0; i < n; i++) pz.ranuras.push({ u0: ini + i * paso - ancho / 2, u1: ini + i * paso + ancho / 2, v0, v1, prof: 4, cara: 0, decor: true })
      }
      if (diseno === "vidrio" && w - 140 >= 120 && h - 140 >= 120) {
        const m0 = 70
        huecos.push([[u0 + m0, v0 + m0], [u1 - m0, v0 + m0], [u1 - m0, v1 - m0], [u0 + m0, v1 - m0]])
        // rebaje de 10 mm alrededor del hueco, por atrás, donde se asienta el vidrio
        pz.ranuras.push({ u0: u0 + m0 - 10, u1: u1 - m0 + 10, v0: v0 + m0 - 10, v1: v1 - m0 + 10, prof: 6, cara: 1, decor: true })
        vidrios.push(`${Math.round(w - 2 * m0 + 18)} × ${Math.round(h - 2 * m0 + 18)}`)
      }
    }
    if (t.rol === "cajon" && k === 0) correderas.push(Math.round(hi[1] - lo[1]))
    // fondo en ranura: canal de 4 mm × 8 mm en cada pieza de estructura donde entra
    if (t.rol === "fondo" && t.enRanura) {
      const anchoR = 4, profR = 8
      const c = (lo[k] + hi[k]) / 2
      const f0 = [...lo], f1 = [...hi]
      f0[k] = c - anchoR / 2
      f1[k] = c + anchoR / 2
      m.tablerosFinales.forEach((tf, i) => {
        const p = piezas[i]
        if (!p || p.rol !== "estructura") return
        const kp = ejeDelgado(tf)
        if (kp === k) return
        const plo = [tf.x0, tf.y0, tf.z0], phi = [tf.x1, tf.y1, tf.z1]
        const o0 = [0, 1, 2].map((a) => Math.max(f0[a], plo[a])), o1 = [0, 1, 2].map((a) => Math.min(f1[a], phi[a]))
        if (o0.some((v, a) => o1[a] - v <= 0.2)) return
        const U = EJE_U[kp], V = EJE_V[kp]
        const cara: 0 | 1 = (lo[kp] + hi[kp]) / 2 > (plo[kp] + phi[kp]) / 2 ? 1 : 0
        p.ranuras.push({ u0: o0[U], v0: o0[V], u1: o1[U], v1: o1[V], prof: profR, cara })
      })
    }
    piezas.push(pz)
  })

  // ---- repisas movibles (sistema 32): dos filas de barrenos en la cara de cada costado que las sostiene ----
  const sop = o.soporte || SOPORTE_BASE
  const filasPuestas = new Set<string>()
  let pines = 0
  // costado (o división) de la estructura cuya cara toca ese extremo de la repisa
  const soporteDe = (t: TableroC, lado: 0 | 1): PiezaMueble | null => {
    const xBorde = lado === 0 ? t.x0 : t.x1
    let mejor: { p: PiezaMueble; d: number } | null = null
    for (const p of piezas) {
      if (p.rol !== "estructura" || p.plano !== "lateral") continue
      const cara = lado === 0 ? p.desfase + p.grosor : p.desfase
      const d = Math.abs(cara - xBorde)
      const vs = p.contorno.map((q) => q[1])
      if (d < 6 && t.z0 > Math.min(...vs) && t.z1 < Math.max(...vs) && (!mejor || d < mejor.d)) mejor = { p, d }
    }
    return mejor ? mejor.p : null
  }
  const repisasMov = extras.filter((t) => t.rol === "repisa" && ejeDelgado(t) === 2)
  // Las piezas que comparten una repisa (costado · división · costado) usan la misma retícula de 32 mm,
  // la de la que empieza más abajo: así los pines de los dos extremos de una repisa quedan a la misma altura.
  const grupoDe = new Map<number, number>()
  const raiz = (i: number): number => {
    const g = grupoDe.get(i)
    return g === undefined || g === i ? i : raiz(g)
  }
  for (const t of repisasMov) {
    const a = soporteDe(t, 0), b = soporteDe(t, 1)
    for (const x of [a, b]) if (x && !grupoDe.has(x.indice)) grupoDe.set(x.indice, x.indice)
    if (a && b && raiz(a.indice) !== raiz(b.indice)) grupoDe.set(raiz(a.indice), raiz(b.indice))
  }
  const baseDe = new Map<number, number>()
  for (const p of piezas) {
    if (!grupoDe.has(p.indice)) continue
    const v0 = Math.min(...p.contorno.map((q) => q[1])), r = raiz(p.indice)
    baseDe.set(r, Math.min(baseDe.get(r) ?? Infinity, v0))
  }
  repisasMov.forEach((t) => {
    pines += 4
    for (const lado of [0, 1] as const) {
      const p = soporteDe(t, lado)
      if (!p) continue
      const clave = `${p.indice}:${lado}`
      if (filasPuestas.has(clave)) continue
      filasPuestas.add(clave)
      const us = p.contorno.map((q) => q[0]), vs = p.contorno.map((q) => q[1])
      const u0 = Math.min(...us), u1 = Math.max(...us), v0 = Math.min(...vs), v1 = Math.max(...vs)
      const cara: 0 | 1 = lado === 0 ? 1 : 0 // la repisa está del lado de la cara mayor del costado izquierdo
      const prof = Math.min(sop.prof, p.grosor - 3)
      // primer punto de la retícula común que queda dentro de esta pieza
      const inicio = (baseDe.get(raiz(p.indice)) ?? v0) + sop.margen
      const v00 = inicio + Math.max(0, Math.ceil((v0 + sop.margen - inicio) / sop.paso - 1e-9)) * sop.paso
      for (const u of [u0 + sop.delFrente, u1 - sop.deAtras]) {
        for (let v = v00; v <= v1 - sop.margen + 1e-9; v += sop.paso) {
          // una división sostiene repisas por sus dos caras: si del otro lado ya está el barreno de ese pin,
          // se hace pasado (uno solo sirve a las dos secciones; dos ciegos no caben en el grosor)
          const gemelo = p.barrenos.find((b) => b.tipo === "soporte-repisa" && b.cara !== cara && Math.abs(b.u - u) < 0.5 && Math.abs(b.v - v) < 0.5)
          if (gemelo) {
            gemelo.prof = p.grosor
            gemelo.cara = 1 // pasado: se barrena desde arriba, sin voltear la pieza
            continue
          }
          // no encima de otro barreno ni de una mortaja
          const libre = p.barrenos.every((b) => Math.hypot(b.u - u, b.v - v) > (b.d + sop.d) / 2 + 2) && p.huecos.every((h) => {
            const hu = h.map((q) => q[0]), hv = h.map((q) => q[1])
            return u + sop.d < Math.min(...hu) || u - sop.d > Math.max(...hu) || v + sop.d < Math.min(...hv) || v - sop.d > Math.max(...hv)
          })
          if (libre) p.barrenos.push({ u, v, d: sop.d, prof, cara, tipo: "soporte-repisa" })
        }
      }
    }
  })
  if (pines) compras.push({ nombre: sop.compra, cantidad: pines, nota: `Filas de barrenos Ø${sop.d} cada ${sop.paso} mm (sistema 32).`, precio: sop.precio || undefined })

  // ---- patas: 4 (o 6) bajo la huella del mueble ----
  const patas = Math.max(0, o.patas || 0)
  let patasPuestas = 0
  if (patas > 0 && piezas.length) {
    const xs = piezas.flatMap((p) => p.contorno.map(([u, v]) => aMueble(p, u, v, 0)))
    const est = piezas.filter((p) => p.rol === "estructura")
    const base = (est.length ? est : piezas).flatMap((p) => p.contorno.flatMap(([u, v]) => [aMueble(p, u, v, 0), aMueble(p, u, v, p.grosor)]))
    const x0 = Math.min(...base.map((q) => q[0])), x1 = Math.max(...base.map((q) => q[0]))
    const y0 = Math.min(...base.map((q) => q[1])), y1 = Math.max(...base.map((q) => q[1]))
    const z0 = Math.min(...xs.map((q) => q[2]), ...base.map((q) => q[2]))
    const dentro = 50
    const columnas = x1 - x0 > 1200 ? [x0 + dentro, (x0 + x1) / 2, x1 - dentro] : [x0 + dentro, x1 - dentro]
    for (const x of columnas) for (const y of [y0 + dentro, y1 - dentro]) accesorios.push({ tipo: "pata", x, y, z0: z0 - patas, z1: z0, d: 32 })
    patasPuestas = columnas.length * 2
    compras.push({ nombre: `Pata niveladora de ${patas} mm`, cantidad: patasPuestas, nota: "Se atornilla bajo el piso del mueble; las pijas van en la lista (4 por pata)." })
  }
  if (tubos.length)
    compras.push({ nombre: "Tubo de closet de 1 in con 2 soportes", cantidad: tubos.length, nota: `Largos: ${[...new Set(tubos)].join(", ")} mm; se corta a la medida.` })
  if (bisagras) compras.push({ nombre: "Bisagra de cazoleta 35 mm (sobrepuesta)", cantidad: bisagras, nota: "Con su base; las pijas van en la lista (4 por bisagra)." })
  if (golaMm) compras.push({ nombre: "Perfil Gola de aluminio (de sobreponer)", cantidad: Math.ceil((golaMm / 1000) * 1.1), nota: "Metros, con 10 % extra; se corta a la medida de cada frente." })
  if (pushes) compras.push({ nombre: "Pulsador push para puerta", cantidad: pushes, nota: "Uno por puerta; en cajones usa corredera push." })
  if (vidrios.length) compras.push({ nombre: "Vidrio de 4 mm", cantidad: vidrios.length, nota: `Medidas: ${[...new Set(vidrios)].join(", ")} mm; se fija con silicón o junquillo.` })
  for (const id of cajasDeOtro) avisos.push(`${AVISO_CAJAS}${materialDe(MATERIAL_CAJA_CAJON).nombre.toLowerCase()} de ${PREDETERMINADO.cajon.grosor} mm: «${materialDe(id).nombre}» sólo viene en ${materialDe(id).grosorReal} mm.`)
  if ((o.disenoFrente || "liso") !== "liso" && piezas.some((p) => (p.rol === "puerta" || p.rol === "frente") && (/^melamina/.test(p.material) || materialDe(p.material).melamina))) avisos.push("Los rebajes del frente dejan ver el aglomerado en la melamina: para shaker, estriado o vidrio usa MDF y píntalo.")
  const grosorFrente = Math.round(Math.max(0, ...piezas.filter((p) => p.rol === "puerta" || p.rol === "frente").map((p) => p.grosor)) || 16)
  // M4 de largo comercial que pase el frente y entre ~8 mm en la jaladera
  const tornilloJaladera = [22, 25, 30, 35, 40].find((l) => l >= grosorFrente + 8) ?? 45
  if (jaladeras) compras.push({ nombre: "Jaladera", cantidad: jaladeras, nota: `Con 2 tornillos M4 × ${tornilloJaladera} mm (pasan el frente de ${grosorFrente} mm; casi siempre vienen con ella)${extras.some((t) => t.jaladera) ? `, centros a ${[...new Set(extras.filter((t) => t.jaladera).map((t) => t.jaladera))].join(" / ")} mm` : ""}.` })
  // correderas: un par por cajón (cada caja tiene dos lados)
  if (correderas.length) {
    const porLargo = new Map<number, number>()
    for (const l of correderas) {
      const std = [250, 300, 350, 400, 450, 500, 550].reduce((b, s) => (s <= l + 5 ? s : b), 250)
      porLargo.set(std, (porLargo.get(std) || 0) + 1)
    }
    for (const [l, n] of porLargo) {
      const pares = Math.max(1, Math.round(n / 2))
      paresCorredera += pares
      compras.push({ nombre: `Corredera telescópica de ${l} mm (par)`, cantidad: pares, nota: `Holgura de ${reglasTaller().holguraCorredera} mm por lado; las pijas van en la lista (12 por par).` })
    }
  }
  if (extras.some((t) => t.rol === "fondo" && !t.enRanura)) compras.push({ nombre: "Clavo o grapa para fondo", cantidad: 1, nota: "Una caja: clavo de 1 in (25 mm) o grapa de 1/2 in, cada 15 cm. También se puede atornillar con pija de 3.5 × 16 mm." })
  const escuadras = extras.some((t) => t.rol === "cubierta") ? 4 + 2 * Math.max(0, Math.floor((m.medidas.ancho - 600) / 600)) : 0
  if (escuadras) compras.push({ nombre: "Escuadra de fijación para cubierta", cantidad: escuadras, nota: "Se atornilla por abajo; las pijas van en la lista (4 por escuadra)." })
  if (extras.some((t) => t.rol === "cajon")) compras.push({ nombre: "Tornillo para madera 4 × 40", cantidad: 1, nota: "Una caja: armado de los cajones y frentes." })
  // colgarlo, unirlo al de junto y que no se voltee
  const instalar = herrajesDeInstalar(todos)
  compras.push(...instalar.compras)
  // sólo los tableros donde se atornillan herrajes (no el fondo ni el HDF)
  const pija = pijaHerrajes(piezas.filter((p) => p.rol !== "fondo" && p.material !== "hdf").map((p) => p.grosor), { bisagras, paresCorredera, escuadras, patas: patas > 0 ? patasPuestas : 0, soportesTubo: tubos.length * 2, contraVolteo: instalar.escuadras })
  if (pija) compras.push(pija)

  // canto: orillas del frente de la estructura y todo el contorno de puertas y frentes (en materiales que se cantean)
  let canto = 0
  const yFrente = Math.min(...piezas.filter((p) => p.rol === "estructura").flatMap((p) => p.contorno.map(([u, v]) => aMueble(p, u, v, 0)[1])), Infinity)
  for (const p of piezas) {
    if (!materialDe(p.material).canto) continue
    const us = p.contorno.map((q) => q[0]), vs = p.contorno.map((q) => q[1])
    const a = Math.max(...us) - Math.min(...us), b = Math.max(...vs) - Math.min(...vs)
    // orillas escogidas a mano para esta pieza (puede ser ninguna)
    const am = todos[p.origen]?.canto
    const aMano = Array.isArray(am) ? am : undefined // de un borrador o archivo puede venir cualquier cosa
    if (aMano) {
      p.cantoLados = LADOS_CANTO.filter((l) => aMano.includes(l))
      for (const l of p.cantoLados) canto += l[0] === "u" ? b : a
      continue
    }
    if (p.rol === "puerta" || p.rol === "frente" || p.rol === "cubierta") {
      canto += 2 * (a + b)
      p.cantoLados = ["u0", "u1", "v0", "v1"]
    } else if (p.rol === "repisa" && p.plano === "horizontal") {
      // la orilla del frente de la repisa se ve (sobre todo sin puertas)
      canto += a
      p.cantoLados = ["v0"]
    } else if (p.rol === "estructura") {
      // la orilla del frente: lateral (u = Y) y horizontal (v = Y) tocan el frente con su lado de largo b o a
      if (p.plano === "lateral" && Math.abs(Math.min(...us) - yFrente) < 25) {
        canto += b
        p.cantoLados = ["u0"]
      }
      if (p.plano === "horizontal" && Math.abs(Math.min(...vs) - yFrente) < 25) {
        canto += a
        p.cantoLados = ["v0"]
      }
    }
  }
  if (canto > 0) compras.push({ nombre: "Canto de PVC (enchapado)", cantidad: Math.ceil((canto / 1000) * 1.1), nota: "Metros, con 10 % extra. Del color del material." })

  // medidas totales con componentes y patas
  const pts = piezas.flatMap((p) => p.contorno.flatMap(([u, v]) => [aMueble(p, u, v, 0), aMueble(p, u, v, p.grosor)]))
  const lo3 = [0, 1, 2].map((i) => Math.min(...pts.map((q) => q[i]))), hi3 = [0, 1, 2].map((i) => Math.max(...pts.map((q) => q[i])))
  if (patas > 0) lo3[2] -= patas
  const medidas = pts.length ? { ancho: Math.round(hi3[0] - lo3[0]), fondo: Math.round(hi3[1] - lo3[1]), alto: Math.round(hi3[2] - lo3[2]) } : m.medidas

  return {
    ...m,
    piezas,
    compras,
    avisos,
    medidas,
    accesorios,
    cantoMetros: Math.round(canto / 100) / 10,
    tablerosFinales: [...m.tablerosFinales.map((t) => ({ ...t, rol: "estructura" as Rol })), ...extras],
  }
}

export const LADOS_CANTO: LadoCanto[] = ["u0", "u1", "v0", "v1"]

/** Medidas de la pieza tendida: a = a lo largo de u, b = a lo largo de v. */
export function ladosPieza(p: { contorno: [number, number][] }) {
  const us = p.contorno.map((q) => q[0]), vs = p.contorno.map((q) => q[1])
  return { a: Math.max(...us) - Math.min(...us), b: Math.max(...vs) - Math.min(...vs) }
}
/** Largo de una orilla: u0/u1 miden b; v0/v1 miden a. */
export const largoOrilla = (p: { contorno: [number, number][] }, l: LadoCanto) => (l[0] === "u" ? ladosPieza(p).b : ladosPieza(p).a)
/** Dónde queda la orilla en el mueble, según el plano de la pieza (lateral: u = fondo, v = alto; frontal: u = ancho, v = alto; horizontal: u = ancho, v = fondo). */
export function nombreOrilla(plano: string, l: LadoCanto) {
  const n: Record<string, Record<LadoCanto, string>> = {
    lateral: { u0: "frente", u1: "atrás", v0: "abajo", v1: "arriba" },
    frontal: { u0: "izquierda", u1: "derecha", v0: "abajo", v1: "arriba" },
    horizontal: { u0: "izquierda", u1: "derecha", v0: "frente", v1: "atrás" },
  }
  return (n[plano] || n.frontal)[l]
}
/** Canto de la pieza para la lista de corte: "1L (frente)", "2L 2C (todo)" o "" sin canto. */
export function textoCantoPieza(p: PiezaMueble) {
  const lados = p.cantoLados || []
  if (!lados.length) return ""
  const { a, b } = ladosPieza(p)
  let L = 0, C = 0
  for (const l of lados) (l[0] === "u" ? b : a) >= Math.max(a, b) - 0.01 ? L++ : C++
  const cuenta = [L ? `${L}L` : "", C ? `${C}C` : ""].filter(Boolean).join(" ")
  return `${cuenta} (${lados.length === 4 ? "todo" : lados.map((l) => nombreOrilla(p.plano, l)).join(", ")})`
}

// ---------- generadores de componentes para el editor ----------
type Pt = [number, number, number]
const lo = (t: Tablero, i: Eje) => t[LO[i]]
const hi = (t: Tablero, i: Eje) => t[HI[i]]

// El hueco de la estructura alrededor de un punto: caras de los tableros que lo
// encierran y si cada lado es una orilla del mueble (para sobreponer la puerta completa o a media).
export function huecoEn(ts: TableroC[], p: Pt | null) {
  const est = ts.filter(esEstructura)
  const todo = est.length ? est : ts
  const caja = [0, 1, 2].map((i) => [Math.min(...todo.map((t) => lo(t, i as Eje))), Math.max(...todo.map((t) => hi(t, i as Eje)))])
  const q: Pt = p || [(caja[0][0] + caja[0][1]) / 2, (caja[1][0] + caja[1][1]) / 2, (caja[2][0] + caja[2][1]) / 2]
  const tope = (k: Eje, hacia: -1 | 1) => {
    let val = hacia < 0 ? caja[k][0] : caja[k][1]
    let grosor = 0
    let orilla = true
    for (const t of est) {
      if (ejeDelgado(t) !== k) continue
      const otros = ([0, 1, 2] as Eje[]).filter((i) => i !== k)
      if (!otros.every((i) => lo(t, i) - 1 <= q[i] && q[i] <= hi(t, i) + 1)) continue
      if (hacia < 0 && hi(t, k) <= q[k] + 0.5 && hi(t, k) >= val - 0.5) {
        val = hi(t, k)
        grosor = hi(t, k) - lo(t, k)
        orilla = lo(t, k) <= caja[k][0] + 1
      }
      if (hacia > 0 && lo(t, k) >= q[k] - 0.5 && lo(t, k) <= val + 0.5) {
        val = lo(t, k)
        grosor = hi(t, k) - lo(t, k)
        orilla = hi(t, k) >= caja[k][1] - 1
      }
    }
    return { val, grosor, orilla }
  }
  return { x0: tope(0, -1), x1: tope(0, 1), y0: caja[1][0], y1: tope(1, 1).val, z0: tope(2, -1), z1: tope(2, 1), caja }
}

const nombreLibre = (ts: Tablero[], base: string) => {
  const usados = new Set(ts.map((t) => t.nombre))
  if (!usados.has(base)) return base
  for (let n = 2; ; n++) if (!usados.has(`${base} ${n}`)) return `${base} ${n}`
}

export type TipoComponente = "puerta" | "puertas" | "cajon" | "fondo" | "cubierta" | "repisa-movil"
export function agregarComponente(ts: TableroC[], tipo: TipoComponente, punto: Pt | null, gEstructura: number): { tableros: TableroC[]; indice: number } {
  const h = huecoEn(ts, punto)
  const holgura = reglasTaller().holguraFrentes // entre puertas y orillas
  // cuánto se sobrepone la puerta: completa en las orillas del mueble, a media en divisiones
  const sobre = (b: { grosor: number; orilla: boolean }) => (b.grosor ? (b.orilla ? b.grosor - holgura / 2 : b.grosor / 2 - holgura / 2) : 0)
  const nuevos: TableroC[] = []
  const gPuerta = gEstructura
  if (tipo === "puerta" || tipo === "puertas") {
    const x0 = h.x0.val - sobre(h.x0), x1 = h.x1.val + sobre(h.x1)
    const z0 = h.z0.val - sobre(h.z0), z1 = h.z1.val + sobre(h.z1)
    const y1 = h.y0, y0 = y1 - gPuerta
    if (tipo === "puertas" || x1 - x0 > 600) {
      const medio = (x0 + x1) / 2
      nuevos.push({ nombre: nombreLibre(ts, "Puerta izquierda"), plano: "frontal", rol: "puerta", bisagra: "izq", jaladera: 128, x0, x1: medio - holgura / 2, y0, y1, z0, z1 })
      nuevos.push({ nombre: nombreLibre(ts, "Puerta derecha"), plano: "frontal", rol: "puerta", bisagra: "der", jaladera: 128, x0: medio + holgura / 2, x1, y0, y1, z0, z1 })
    } else nuevos.push({ nombre: nombreLibre(ts, "Puerta"), plano: "frontal", rol: "puerta", bisagra: "izq", jaladera: 128, x0, x1, y0, y1, z0, z1 })
  } else if (tipo === "cajon") {
    const x0 = h.x0.val, x1 = h.x1.val, z0 = h.z0.val, z1 = h.z1.val
    const fondoHueco = h.y1 - h.y0
    // frente sobrepuesto
    nuevos.push({ nombre: nombreLibre(ts, "Frente de cajón"), plano: "frontal", rol: "frente", jaladera: 128, x0: x0 - sobre(h.x0), x1: x1 + sobre(h.x1), y0: h.y0 - gPuerta, y1: h.y0, z0: z0 - sobre(h.z0), z1: z1 + sobre(h.z1) })
    // caja: 12.7 mm de holgura por lado para la corredera
    const g = PREDETERMINADO.cajon.grosor || 15
    const largo = [550, 500, 450, 400, 350, 300, 250].find((l) => l <= fondoHueco - 20) || Math.max(150, fondoHueco - 20)
    const bx0 = x0 + reglasTaller().holguraCorredera, bx1 = x1 - reglasTaller().holguraCorredera
    const bz0 = z0 + 15, bz1 = Math.max(bz0 + 60, z1 - 25)
    const by0 = h.y0, by1 = h.y0 + largo
    const base = nombreLibre(ts, "Cajón")
    nuevos.push({ nombre: `${base}: lado izquierdo`, plano: "lateral", rol: "cajon", x0: bx0, x1: bx0 + g, y0: by0, y1: by1, z0: bz0, z1: bz1 })
    nuevos.push({ nombre: `${base}: lado derecho`, plano: "lateral", rol: "cajon", x0: bx1 - g, x1: bx1, y0: by0, y1: by1, z0: bz0, z1: bz1 })
    nuevos.push({ nombre: `${base}: frente interior`, plano: "frontal", rol: "cajon", x0: bx0 + g, x1: bx1 - g, y0: by0, y1: by0 + g, z0: bz0, z1: bz1 })
    nuevos.push({ nombre: `${base}: trasera`, plano: "frontal", rol: "cajon", x0: bx0 + g, x1: bx1 - g, y0: by1 - g, y1: by1, z0: bz0, z1: bz1 })
    nuevos.push({ nombre: `${base}: fondo`, plano: "horizontal", rol: "cajon", material: "hdf", x0: bx0, x1: bx1, y0: by0, y1: by1, z0: bz0 - 3, z1: bz0 })
  } else if (tipo === "repisa-movil") {
    // repisa sobre pines: 1 mm de holgura por lado y 5 mm menos de fondo
    const z = Math.max(h.z0.val + 30, Math.min(h.z1.val - 30, (punto ? punto[2] : (h.z0.val + h.z1.val) / 2) - gEstructura / 2))
    nuevos.push({ nombre: nombreLibre(ts, "Repisa movible"), plano: "horizontal", rol: "repisa", x0: h.x0.val + reglasTaller().holguraRepisa, x1: h.x1.val - reglasTaller().holguraRepisa, y0: h.y0, y1: h.y1 - 5, z0: z, z1: z + gEstructura })
  } else if (tipo === "fondo") {
    const [cx, , cz] = h.caja
    const g = PREDETERMINADO.fondo.grosor || 3
    nuevos.push({ nombre: nombreLibre(ts, "Fondo"), plano: "frontal", rol: "fondo", material: PREDETERMINADO.fondo.material, x0: cx[0], x1: cx[1], y0: h.caja[1][1], y1: h.caja[1][1] + g, z0: cz[0], z1: cz[1] })
  } else {
    const [cx, cy, cz] = h.caja
    const g = PREDETERMINADO.cubierta.grosor || 25
    nuevos.push({ nombre: nombreLibre(ts, "Cubierta"), plano: "horizontal", rol: "cubierta", material: PREDETERMINADO.cubierta.material, x0: cx[0] - 15, x1: cx[1] + 15, y0: cy[0] - 25, y1: cy[1], z0: cz[1], z1: cz[1] + g })
  }
  return { tableros: [...ts, ...nuevos], indice: ts.length }
}

/** Pijas para fijar los herrajes (bisagras, correderas, escuadras, patas, soportes de tubo).
 *  El largo es el comercial que no traspasa el tablero más delgado donde se atornilla
 *  (deja unos 2 mm, más el grueso de la placa del herraje): 18 mm o más, 3.5 × 16
 *  (#6 × 5/8 in); 15–17 mm, 3.5 × 13 (#6 × 1/2 in); 12–14 mm, 3.5 × 10 (#6 × 3/8 in).
 *  Más delgado que 12 mm avisa que se revise.
 *  Se pide 10 % extra porque se pierden o se barren. null si no hay herrajes que atornillar. */
export function pijaHerrajes(grosores: number[], n: { bisagras: number; paresCorredera: number; escuadras: number; patas: number; soportesTubo: number; contraVolteo?: number }): { nombre: string; cantidad: number; nota: string } | null {
  const partes = [
    [n.bisagras * 4, `${n.bisagras} ${n.bisagras === 1 ? "bisagra" : "bisagras"} × 4`],
    [n.paresCorredera * 12, `${n.paresCorredera} ${n.paresCorredera === 1 ? "par de correderas" : "pares de correderas"} × 12`],
    [n.escuadras * 4, `${n.escuadras} ${n.escuadras === 1 ? "escuadra" : "escuadras"} × 4`],
    [n.patas * 4, `${n.patas} ${n.patas === 1 ? "pata" : "patas"} × 4`],
    [n.soportesTubo * 3, `${n.soportesTubo} ${n.soportesTubo === 1 ? "soporte de tubo" : "soportes de tubo"} × 3`],
    [(n.contraVolteo || 0) * 2, `${n.contraVolteo} escuadras contra volteo × 2`],
  ] as const
  const usadas = partes.filter(([c]) => c > 0)
  const total = usadas.reduce((a, [c]) => a + c, 0)
  if (!total) return null
  const validos = grosores.filter((g) => g > 0)
  const delgado = validos.length ? Math.min(...validos) : 16
  const [largo, medida] = delgado >= 17 ? [16, "3.5 × 16 mm (#6 × 5/8 in)"] : delgado >= 14 ? [13, "3.5 × 13 mm (#6 × 1/2 in)"] : [10, "3.5 × 10 mm (#6 × 3/8 in)"]
  const g = Math.round(delgado * 10) / 10
  return {
    nombre: `Pija para madera ${medida}, cabeza plana`,
    cantidad: Math.ceil(total * 1.1),
    nota: `Para fijar los herrajes: ${usadas.map(([, t]) => t).join(", ")}, más 10 % extra. ${delgado < 12 ? `Ojo: hay tableros de ${g} mm; revisa que la pija de ${largo} mm no los traspase.` : `Mide ${largo} mm para no traspasar el tablero de ${g} mm.`}`,
  }
}
