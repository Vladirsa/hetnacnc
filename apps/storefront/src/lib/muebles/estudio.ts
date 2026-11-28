// HETNA Studio · Muebles: el modelo del diseñador de muebles paramétrico (sin pantalla).
//
// Un mueble es una plantilla (ropero, cómoda, librero…) más unas cuantas medidas
// y opciones. De ahí sale todo, siempre con los mismos motores del sitio:
//   estado → gabinete() → muebleCompleto() → vista 3D, lista de corte, hojas y maquila
// Cambiar una medida vuelve a calcular todo: no hay nada dibujado a mano que se pierda.
import { type HojaAcomodada, type Veta, acomodarEnTablero } from "@/lib/generador/acomodoHojas"
import type { PaqueteCotizacion } from "@/lib/generador/aCotizador"
import { type MuebleCompleto, type Tirador, materialDe, muebleCompleto } from "@/lib/generador/componentes"
import { type Frente, GABINETE_INICIO, type OpcionesGabinete, type TipoGabinete, gabinete } from "@/lib/generador/gabinete"
import { type Trazo, dibujo } from "@/lib/generador/geo2d"
import { piezasTendidas } from "@/lib/generador/piezasTendidas"
import { listaCorte } from "@/lib/generador/planosTaller"
import { TABLEROS_INICIO, type TipoUnion } from "@/lib/generador/tableros"
import { dibujoDXF } from "@/lib/generador/vectores"

export type Limite = { min: number; max: number; paso: number }
export type Plantilla = {
  id: string
  nombre: string
  nota: string
  tipo: TipoGabinete
  inicio: Partial<OpcionesGabinete> & { ancho: number; alto: number; fondo: number }
  frentes: Frente[]
  material: string
  limites: { ancho: Limite; alto: Limite; fondo: Limite }
}

const L = (min: number, max: number, paso = 10): Limite => ({ min, max, paso })

// Los límites no pasan de los del motor (gabinete(): 150–1200, 200–2600, 150–900) y el alto
// se queda en 2400 para que los costados quepan en una hoja de 2440
export const PLANTILLAS: Plantilla[] = [
  { id: "ropero", nombre: "Ropero", nota: "2 puertas, con repisas", tipo: "columna", inicio: { ancho: 1000, alto: 2000, fondo: 580, zoclo: 80, frente: "puertas", repisas: 3 }, frentes: ["puertas", "puerta", "nada"], material: "melamina-blanca", limites: { ancho: L(400, 1200), alto: L(1200, 2400), fondo: L(350, 700) } },
  { id: "comoda", nombre: "Cómoda", nota: "Cajonera de recámara", tipo: "bajo", inicio: { ancho: 900, alto: 850, fondo: 450, zoclo: 80, techo: "completo", frente: "cajones", cajones: 4, repisas: 0 }, frentes: ["cajones", "cajon-puertas", "puertas"], material: "melamina-roble", limites: { ancho: L(400, 1200), alto: L(500, 1300), fondo: L(300, 600) } },
  { id: "librero", nombre: "Librero", nota: "Abierto, con repisas", tipo: "columna", inicio: { ancho: 800, alto: 1800, fondo: 300, zoclo: 60, frente: "nada", repisas: 4 }, frentes: ["nada", "puertas"], material: "melamina-roble", limites: { ancho: L(300, 1200), alto: L(600, 2400), fondo: L(200, 500) } },
  { id: "alacena", nombre: "Alacena", nota: "Gabinete alto de pared", tipo: "alto", inicio: { ancho: 800, alto: 720, fondo: 320, frente: "puertas", repisas: 1 }, frentes: ["puertas", "puerta", "abatible", "nada"], material: "melamina-blanca", limites: { ancho: L(300, 1200), alto: L(300, 1200), fondo: L(250, 450) } },
  { id: "gabinete", nombre: "Gabinete bajo", nota: "Cocina, baño o taller", tipo: "bajo", inicio: { ancho: 800, alto: 720, fondo: 560, frente: "puertas", repisas: 1 }, frentes: ["puertas", "puerta", "cajones", "cajon-puertas", "nada"], material: "melamina-blanca", limites: { ancho: L(300, 1200), alto: L(500, 950), fondo: L(300, 700) } },
  { id: "buro", nombre: "Buró", nota: "Mesa de noche con cajones", tipo: "bajo", inicio: { ancho: 450, alto: 550, fondo: 400, zoclo: 60, techo: "completo", frente: "cajones", cajones: 2, repisas: 0 }, frentes: ["cajones", "cajon-puertas", "puerta"], material: "melamina-nogal", limites: { ancho: L(300, 700), alto: L(350, 800), fondo: L(300, 550) } },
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

export type EstadoMueble = {
  plantilla: string
  nombre: string
  ancho: number
  alto: number
  fondo: number
  repisas: number
  cajones: number
  zoclo: number
  frente: Frente
  grosor: number
  material: string
  union: TipoUnion
  tirador: Tirador
  repisasMovibles: boolean
}

export const plantillaDe = (id: string) => PLANTILLAS.find((p) => p.id === id) || PLANTILLAS[0]

export function estadoDe(id: string): EstadoMueble {
  const p = plantillaDe(id)
  const base = { ...GABINETE_INICIO[p.tipo], ...p.inicio }
  return {
    plantilla: p.id,
    nombre: p.nombre,
    ancho: base.ancho,
    alto: base.alto,
    fondo: base.fondo,
    repisas: base.repisas,
    cajones: base.cajones,
    zoclo: base.zoclo,
    frente: base.frente,
    grosor: 18,
    material: p.material,
    union: "minifix",
    tirador: "jaladera",
    repisasMovibles: true,
  }
}

const acotar = (v: number, l: Limite) => (Number.isFinite(v) ? Math.min(l.max, Math.max(l.min, v)) : l.min)

/** Deja el estado dentro de los límites de su plantilla (lo que llegue del navegador o de un guardado). */
export function estadoValido(x: unknown): EstadoMueble | null {
  const e = x as Partial<EstadoMueble>
  if (!e || typeof e.plantilla !== "string" || !PLANTILLAS.some((p) => p.id === e.plantilla)) return null
  const p = plantillaDe(e.plantilla)
  const b = estadoDe(p.id)
  const n = (v: unknown, r: number) => (typeof v === "number" && Number.isFinite(v) ? v : r)
  return {
    ...b,
    nombre: typeof e.nombre === "string" && e.nombre.trim() ? e.nombre.slice(0, 60) : b.nombre,
    ancho: acotar(n(e.ancho, b.ancho), p.limites.ancho),
    alto: acotar(n(e.alto, b.alto), p.limites.alto),
    fondo: acotar(n(e.fondo, b.fondo), p.limites.fondo),
    repisas: Math.round(acotar(n(e.repisas, b.repisas), L(0, 8, 1))),
    cajones: Math.round(acotar(n(e.cajones, b.cajones), L(1, 6, 1))),
    zoclo: p.tipo === "alto" ? 0 : acotar(n(e.zoclo, b.zoclo), L(0, 200)),
    frente: p.frentes.includes(e.frente as Frente) ? (e.frente as Frente) : b.frente,
    grosor: [15, 16, 18].includes(e.grosor as number) ? (e.grosor as number) : 18,
    material: typeof e.material === "string" && materialDe(e.material).id === e.material ? e.material : b.material,
    union: e.union === "confirmat" || e.union === "minifix" || e.union === "taquete" ? e.union : "minifix",
    tirador: e.tirador === "gola" || e.tirador === "unero" || e.tirador === "push" || e.tirador === "jaladera" ? e.tirador : "jaladera",
    repisasMovibles: e.repisasMovibles !== false,
  }
}

export const tieneCajones = (f: Frente) => f === "cajones" || f === "cajon-puertas"

export function opcionesGabinete(e: EstadoMueble): OpcionesGabinete {
  const p = plantillaDe(e.plantilla)
  return {
    ...GABINETE_INICIO[p.tipo],
    ...p.inicio,
    tipo: p.tipo,
    ancho: e.ancho,
    alto: e.alto,
    fondo: e.fondo,
    repisas: e.repisas,
    cajones: e.cajones,
    zoclo: p.tipo === "alto" ? 0 : e.zoclo,
    frente: e.frente,
    grosor: e.grosor,
    gFrente: e.grosor,
    repisasMovibles: e.repisasMovibles,
  }
}

export type MuebleArmado = { mueble: MuebleCompleto; avisos: string[] }

/** Estado → mueble completo (piezas con uniones, barrenos, canto, herrajes y compras). */
export function armar(e: EstadoMueble): MuebleArmado {
  const g = gabinete(opcionesGabinete(e))
  // sin ancho/fondo/alto: las medidas las da el gabinete (ponerlas aquí reescalaría el mueble)
  const mueble = muebleCompleto(g.tableros, { ...TABLEROS_INICIO, grosor: e.grosor, union: e.union, material: e.material, tirador: e.tirador })
  return { mueble, avisos: [...g.avisos, ...mueble.avisos] }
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

export type OpcionesAcomodo = { largo: number; ancho: number; separacion: number; margen: number; conVeta: boolean; etiquetas: boolean; copias?: number; veta?: (nombre: string) => Veta }
export type GrupoHojas = { nombre: string; hojas: HojaAcomodada[]; aprovechamiento: number }
export type AcomodoMueble = { grupos: GrupoHojas[]; hojas: HojaAcomodada[]; piezas: number; noCaben: string[]; aprovechamiento: number; trazos: Trazo[] }

export function acomodarMueble(m: MuebleCompleto, o: OpcionesAcomodo): AcomodoMueble {
  const grupos = new Map<string, { nombre: string; idx: number[] }>()
  m.piezas.forEach((p, i) => {
    const g = Math.round(p.grosor * 10) / 10
    const k = `${p.material}|${g}`
    if (!grupos.has(k)) grupos.set(k, { nombre: `${materialDe(p.material).nombre} ${g} mm`, idx: [] })
    grupos.get(k)!.idx.push(i)
  })
  const res: GrupoHojas[] = []
  const trazos: Trazo[] = []
  const noCaben: string[] = []
  let dy = 0, n0 = 0, piezas = 0
  for (const g of grupos.values()) {
    const r = acomodarEnTablero(
      g.idx.map((i) => ({ id: `p${i}`, nombre: m.piezas[i].nombre, trazos: piezasTendidas([m.piezas[i]]), veta: o.veta ? o.veta(m.piezas[i].nombre) : "largo", cantidad: Math.max(1, o.copias || 1) })),
      { largo: o.largo, ancho: o.ancho, separacion: o.separacion, margen: o.margen, conVeta: o.conVeta, etiquetas: o.etiquetas, desde: n0 }
    )
    n0 += r.piezas
    piezas += r.piezas
    noCaben.push(...r.noCaben)
    for (const t of r.trazos) trazos.push({ ...t, pts: t.pts.map(([x, y]) => [x, y + dy] as [number, number]) })
    dy -= r.hojas.length * (o.ancho + 150) + (r.hojas.length ? 250 : 0)
    res.push({ nombre: g.nombre, hojas: r.hojas, aprovechamiento: r.aprovechamiento })
  }
  const hojas = res.flatMap((x) => x.hojas)
  const area = res.reduce((t, x) => t + x.aprovechamiento * x.hojas.length, 0)
  return { grupos: res, hojas, piezas, noCaben, aprovechamiento: hojas.length ? area / hojas.length : 0, trazos }
}

/** Metros cuadrados de tablero de las piezas (sin desperdicio). */
export function areaM2(m: MuebleCompleto) {
  return listaCorte(m).reduce((t, f) => t + (f.largo * f.ancho * f.nums.length) / 1e6, 0)
}

// ---------------------------------------------------------------------
// Maquila: el paquete para cotizar con talleres (un DXF por pieza distinta, con su cantidad)
// ---------------------------------------------------------------------

const slug = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "pieza"

export function paqueteMaquila(m: MuebleCompleto, nombre: string, hojasTxt: string[]): PaqueteCotizacion {
  const piezas = listaCorte(m).map((f) => {
    const p = m.piezas[f.nums[0] - 1]
    const dib = dibujo(piezasTendidas([p]).filter((t) => t.capa === "corte"))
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
  return { proyecto: nombre, origen: "muebles", servicio: "router", nota: nota.slice(0, 900), piezas }
}
