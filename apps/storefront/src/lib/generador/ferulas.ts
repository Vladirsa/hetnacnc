// Férulas a la medida para impresión 3D (HETNA 3D Studio), para persona, perro o gato.
//
// Cada tipo (TIPOS) es una lista de estaciones de medida: una circunferencia por
// estación y el largo entre ellas. De ahí salen dos formas de fabricarla:
//   - PLANA (tipos rectos): se imprime plana y se moldea con calor. El contorno sale
//     de "desenrollar" el miembro: el ancho en cada punto es la circunferencia (más
//     la holgura del acolchado) por la parte que cubre.
//   - CON FORMA: la pieza plana se dobla sobre secciones ovaladas a lo largo de un eje
//     que puede llevar un doblez (codo, talón, corvejón). Sale en 2 o 3 piezas.
// Las dos llevan ventilación dentro de un margen sólido, ranuras para correas de
// velcro y, en antebrazo y muñeca, el hueco del pulgar del lado elegido.
// Uso bajo indicación de un profesional de la salud o veterinario: no es tratamiento.
import { extruir } from "./extruir"
import { type Dibujo, type Malla, type P, type Trazo } from "./vectores"

export type TipoFerula = "antebrazo" | "dedo" | "brazo" | "codo" | "pierna" | "rodilla" | "tobillo" | "pata" | "corvejon"
export type Ventilacion = "hexagonos" | "circulos" | "ovalos" | "ninguna"

export type OpcionesFerula = {
  tipo: TipoFerula
  lado: "derecho" | "izquierdo" // sólo antebrazo (dónde va el hueco del pulgar)
  // Medidas del paciente (mm), de arriba (cerca del cuerpo) hacia abajo: una
  // circunferencia por estación y el largo de cada tramo entre estaciones (ver TIPOS)
  circunferencias: number[]
  largos: number[]
  cobertura: number // sólo plana: parte de la circunferencia que cubre (0.3 a 0.85): abierta para ponerla y quitarla
  holgura: number // mm que se suman a la circunferencia por el acolchado o la venda
  grosor: number // mm (3 es lo común en PLA)
  margen: number // mm de borde sólido
  ventilacion: Ventilacion
  hueco: number // tamaño de cada hueco (mm)
  puente: number // mm entre huecos
  correas: number // cuántas correas
  anchoCorrea: number // mm (velcro de 20 o 25 mm)
  /** Con forma: ancho medido en cada estación (mm); 0 o vacío = la forma de partida del tipo */
  anchos?: number[]
  /** Tipos con articulación: ángulo entre los dos tramos (180 = recto, 90 = en escuadra) */
  angulo?: number
}

export type GrupoFerula = "brazo" | "pierna" | "animal"
export const GRUPOS_FERULA: { id: GrupoFerula; nombre: string }[] = [
  { id: "brazo", nombre: "Brazo y mano" },
  { id: "pierna", nombre: "Pierna" },
  { id: "animal", nombre: "Perro o gato" },
]

/**
 * Cada tipo de férula, como datos: sus estaciones de medida (de arriba hacia
 * abajo), los tramos entre ellas y sus valores de partida. Los valores son un
 * punto de arranque razonable: el profesional los cambia por los del paciente.
 */
export type DefFerula = {
  id: TipoFerula
  grupo: GrupoFerula
  nombre: string
  detalle: string
  /** forma: ancho ÷ fondo de la sección en esa estación (1 = redonda; la palma y el pie son más anchos que gruesos) */
  circ: { nombre: string; valor: number; forma?: number }[]
  largos: { nombre: string; valor: number }[] // uno menos que circ
  pulgar?: boolean // hueco del pulgar en el último tramo
  /** Codo, talón o corvejón: la estación que se mide en diagonal por la punta y el pliegue, y el ángulo de partida */
  /** piezas: [la de atrás, la de adelante antes de la articulación, la de adelante después] */
  articulacion?: { estacion: number; angulo: number; min: number; max: number; nombre: string; piezas: [string, string, string] }
  esquina: number // radio máximo de las esquinas (mm)
  circMin: number
  circMax: number
  largoMax: number
  cobertura: number
  hueco: number
  correas: number
  anchoCorrea: number
  margen: number
}

export const TIPOS: DefFerula[] = [
  {
    id: "antebrazo", grupo: "brazo", nombre: "Antebrazo y muñeca", detalle: "Con hueco para el pulgar", pulgar: true, esquina: 15, circMin: 40, circMax: 600, largoMax: 500,
    circ: [{ nombre: "Circunferencia del antebrazo (donde termina la férula)", valor: 240, forma: 1.15 }, { nombre: "Circunferencia de la muñeca", valor: 165, forma: 1.5 }, { nombre: "Circunferencia de la palma (sin el pulgar)", valor: 200, forma: 2.6 }],
    largos: [{ nombre: "Largo del antebrazo (de la muñeca a donde termina)", valor: 170 }, { nombre: "Largo de la mano (de la muñeca a los nudillos)", valor: 70 }],
    cobertura: 0.6, hueco: 16, correas: 3, anchoCorrea: 25, margen: 8,
  },
  {
    id: "dedo", grupo: "brazo", nombre: "Dedo", detalle: "Para un dedo de la mano", esquina: 6, circMin: 25, circMax: 150, largoMax: 500,
    circ: [{ nombre: "Circunferencia en la base del dedo", valor: 65 }, { nombre: "Circunferencia cerca de la punta", valor: 55 }],
    largos: [{ nombre: "Largo del dedo a cubrir", valor: 60 }],
    cobertura: 0.6, hueco: 6, correas: 2, anchoCorrea: 12, margen: 3.5,
  },
  {
    id: "brazo", grupo: "brazo", nombre: "Brazo (arriba del codo)", detalle: "Tramo recto entre el hombro y el codo", esquina: 15, circMin: 40, circMax: 600, largoMax: 500,
    circ: [{ nombre: "Circunferencia arriba (cerca de la axila)", valor: 300 }, { nombre: "Circunferencia abajo (arriba del codo)", valor: 270 }],
    largos: [{ nombre: "Largo del tramo a cubrir", valor: 160 }],
    cobertura: 0.6, hueco: 16, correas: 3, anchoCorrea: 25, margen: 8,
  },
  {
    id: "codo", grupo: "brazo", nombre: "Brazo con codo", detalle: "Del brazo a la muñeca, con el codo doblado", esquina: 15, circMin: 40, circMax: 600, largoMax: 600,
    articulacion: { estacion: 1, angulo: 90, min: 60, max: 170, nombre: "codo", piezas: ["Pieza de atrás (pasa por el codo)", "Pieza de adelante del brazo", "Pieza de adelante del antebrazo"] },
    circ: [{ nombre: "Circunferencia del brazo (donde termina la férula)", valor: 290 }, { nombre: "Circunferencia del codo (en diagonal, por la punta y el pliegue)", valor: 300, forma: 0.7 }, { nombre: "Circunferencia del antebrazo (lo más grueso)", valor: 250, forma: 1.15 }, { nombre: "Circunferencia de la muñeca", valor: 170, forma: 1.5 }],
    largos: [{ nombre: "Largo por atrás: de arriba a la punta del codo", valor: 170 }, { nombre: "Largo por atrás: del codo a lo más grueso del antebrazo", valor: 75 }, { nombre: "Largo del antebrazo a la muñeca", valor: 165 }],
    cobertura: 0.6, hueco: 16, correas: 3, anchoCorrea: 25, margen: 8,
  },
  {
    id: "pierna", grupo: "pierna", nombre: "Pierna (espinilla)", detalle: "De abajo de la rodilla a arriba del tobillo", esquina: 15, circMin: 40, circMax: 700, largoMax: 500,
    circ: [{ nombre: "Circunferencia abajo de la rodilla (donde termina la férula)", valor: 340 }, { nombre: "Circunferencia de la pantorrilla (lo más ancho)", valor: 370, forma: 0.95 }, { nombre: "Circunferencia arriba del tobillo", valor: 230, forma: 0.85 }],
    largos: [{ nombre: "Largo de arriba a lo más ancho de la pantorrilla", valor: 90 }, { nombre: "Largo de la pantorrilla a arriba del tobillo", valor: 190 }],
    cobertura: 0.6, hueco: 18, correas: 3, anchoCorrea: 25, margen: 8,
  },
  {
    id: "rodilla", grupo: "pierna", nombre: "Rodilla", detalle: "Del muslo a la pantorrilla, con la pierna estirada", esquina: 15, circMin: 40, circMax: 900, largoMax: 600,
    circ: [{ nombre: "Circunferencia del muslo (donde termina la férula)", valor: 470 }, { nombre: "Circunferencia de la rodilla", valor: 380 }, { nombre: "Circunferencia de la pantorrilla (donde termina)", valor: 360 }],
    largos: [{ nombre: "Largo del muslo a la rodilla", valor: 180 }, { nombre: "Largo de la rodilla a la pantorrilla", valor: 170 }],
    cobertura: 0.6, hueco: 18, correas: 4, anchoCorrea: 25, margen: 8,
  },
  {
    id: "tobillo", grupo: "pierna", nombre: "Tobillo y pie", detalle: "De la pantorrilla a la base de los dedos, con el pie en escuadra", esquina: 15, circMin: 40, circMax: 700, largoMax: 650,
    articulacion: { estacion: 2, angulo: 90, min: 75, max: 130, nombre: "talón", piezas: ["Pieza de atrás (pantorrilla, talón y planta)", "Pieza de la espinilla", "Pieza del empeine"] },
    circ: [{ nombre: "Circunferencia de la pantorrilla (donde termina la férula)", valor: 350, forma: 0.95 }, { nombre: "Circunferencia del tobillo (lo más delgado)", valor: 230, forma: 0.85 }, { nombre: "Circunferencia talón–empeine (en diagonal, por la punta del talón)", valor: 330, forma: 0.62 }, { nombre: "Circunferencia del empeine (a medio pie)", valor: 250, forma: 1.3 }, { nombre: "Circunferencia en la base de los dedos (donde termina)", valor: 240, forma: 2.3 }],
    largos: [{ nombre: "Largo por atrás: de arriba al tobillo", valor: 190 }, { nombre: "Largo por atrás: del tobillo a la punta del talón", valor: 75 }, { nombre: "Largo por la planta: del talón al empeine", valor: 95 }, { nombre: "Largo por la planta: del empeine a donde termina", valor: 85 }],
    cobertura: 0.6, hueco: 16, correas: 4, anchoCorrea: 25, margen: 8,
  },
  {
    id: "pata", grupo: "animal", nombre: "Pata recta (delantera)", detalle: "Tramo recto de la pata de perro o gato", esquina: 15, circMin: 40, circMax: 600, largoMax: 500,
    circ: [{ nombre: "Circunferencia arriba (cerca del cuerpo)", valor: 110 }, { nombre: "Circunferencia abajo", valor: 85 }],
    largos: [{ nombre: "Largo del tramo a cubrir", valor: 120 }],
    cobertura: 0.55, hueco: 10, correas: 2, anchoCorrea: 20, margen: 5,
  },
  {
    id: "corvejon", grupo: "animal", nombre: "Pata trasera con corvejón", detalle: "Pasa por el corvejón (el «talón» del perro o gato)", esquina: 10, circMin: 40, circMax: 600, largoMax: 500,
    articulacion: { estacion: 1, angulo: 135, min: 95, max: 170, nombre: "corvejón", piezas: ["Pieza de atrás (pasa por el corvejón)", "Pieza de adelante, arriba", "Pieza de adelante, abajo"] },
    circ: [{ nombre: "Circunferencia arriba del corvejón (donde termina la férula)", valor: 120, forma: 0.8 }, { nombre: "Circunferencia del corvejón (en diagonal, por la punta)", valor: 140, forma: 0.6 }, { nombre: "Circunferencia abajo (donde termina)", valor: 85, forma: 1.1 }],
    largos: [{ nombre: "Largo por atrás: de arriba a la punta del corvejón", valor: 90 }, { nombre: "Largo por atrás: del corvejón a donde termina", valor: 100 }],
    cobertura: 0.55, hueco: 10, correas: 2, anchoCorrea: 20, margen: 5,
  },
]
export const tipoFerula = (id: TipoFerula): DefFerula => TIPOS.find((t) => t.id === id) || TIPOS[0]

export const FERULAS: { id: TipoFerula; nombre: string; detalle: string; grupo: GrupoFerula }[] = TIPOS.map(({ id, nombre, detalle, grupo }) => ({ id, nombre, detalle, grupo }))

/** Tallas de partida: multiplican las medidas de arranque del tipo (sólo para empezar; se mide al paciente). */
export const TALLAS: Record<"persona" | "animal", { id: string; nombre: string; factor: number }[]> = {
  persona: [{ id: "nino", nombre: "Niño", factor: 0.7 }, { id: "ch", nombre: "Adulto chico", factor: 0.9 }, { id: "m", nombre: "Adulto mediano", factor: 1 }, { id: "g", nombre: "Adulto grande", factor: 1.12 }],
  animal: [{ id: "gato", nombre: "Gato", factor: 0.5 }, { id: "perro-ch", nombre: "Perro chico", factor: 0.65 }, { id: "perro-m", nombre: "Perro mediano", factor: 1 }, { id: "perro-g", nombre: "Perro grande", factor: 1.3 }],
}
/** Medidas de arranque de un tipo en una talla (redondeadas a 5 mm). En tallas chicas también se achican
 *  los huecos, el borde y el velcro, para que quepan. */
export function medidasDeTalla(tipo: TipoFerula, factor: number): { circunferencias: number[]; largos: number[]; hueco: number; margen: number; anchoCorrea: number } {
  const def = tipoFerula(tipo)
  const r5 = (v: number) => Math.max(5, Math.round((v * factor) / 5) * 5)
  const f = Math.min(1, factor)
  const velcro = [10, 12, 16, 20, 25].filter((v) => v <= Math.max(10, def.anchoCorrea * f + 1)).pop()!
  return {
    circunferencias: def.circ.map((c) => Math.max(def.circMin, r5(c.valor))),
    largos: def.largos.map((l) => r5(l.valor)),
    hueco: Math.max(4, Math.round(def.hueco * f)),
    margen: Math.max(3, Math.round(def.margen * f * 2) / 2),
    anchoCorrea: velcro,
  }
}

/** Valores de partida razonables de cada tipo (el profesional los cambia por los del paciente). */
export const MEDIDAS_INICIALES = Object.fromEntries(
  TIPOS.map((t) => [t.id, { circunferencias: t.circ.map((c) => c.valor), largos: t.largos.map((l) => l.valor), cobertura: t.cobertura, hueco: t.hueco, correas: t.correas, anchoCorrea: t.anchoCorrea, margen: t.margen }]),
) as Record<TipoFerula, { circunferencias: number[]; largos: number[]; cobertura: number; hueco: number; correas: number; anchoCorrea: number; margen: number }>

export type ResultadoFerula = {
  dibujo: Dibujo
  malla: Malla
  largo: number // mm (largo de la pieza plana)
  ancho: number // mm (lo más ancho)
  huecos: number
  correas: number
  errores: string[]
  avisos: string[]
}

const PASO = 2 // mm entre puntos del contorno

/** Ancho de la pieza plana en la posición y (interpola entre las estaciones de medida). Pura. */
export function anchoEn(y: number, estaciones: [number, number][]): number {
  if (y <= estaciones[0][0]) return estaciones[0][1]
  for (let i = 1; i < estaciones.length; i++) {
    const [y0, w0] = estaciones[i - 1]
    const [y1, w1] = estaciones[i]
    if (y <= y1) {
      const t = (y - y0) / Math.max(1e-6, y1 - y0)
      const s = t * t * (3 - 2 * t) // curva suave: sin quiebre en la muñeca
      return w0 + (w1 - w0) * s
    }
  }
  return estaciones[estaciones.length - 1][1]
}

function validar(o: OpcionesFerula, plana: boolean): string[] {
  const e: string[] = []
  const def = tipoFerula(o.tipo)
  const nC = def.circ.length, nL = def.largos.length
  if (o.circunferencias.length < nC || o.circunferencias.slice(0, nC).some((c) => !(c > 0))) e.push("Faltan circunferencias.")
  if (o.largos.length < nL || o.largos.slice(0, nL).some((l) => !(l > 0))) e.push("Faltan largos.")
  const circ = o.circunferencias.slice(0, nC)
  if (circ.some((c) => c > def.circMax)) e.push(`Una circunferencia es muy grande para este tipo (máximo ${def.circMax} mm).`)
  if (circ.some((c) => c > 0 && c < def.circMin)) e.push(o.tipo === "dedo" ? "Las circunferencias del dedo deben ser de 25 mm o más." : `Las circunferencias deben ser de ${def.circMin} mm o más.`)
  const largo = o.largos.slice(0, nL).reduce((a, b) => a + b, 0)
  if (largo > def.largoMax) e.push(`La férula sale de más de ${def.largoMax / 10} cm: revisa los largos.`)
  if (largo > 0 && largo < 25) e.push("La férula es muy corta: revisa los largos.")
  // la cobertura sólo cuenta en la pieza plana (con forma, cada pieza cubre media vuelta)
  if (plana && !(o.cobertura >= 0.3 && o.cobertura <= 0.85)) e.push("La cobertura debe estar entre 30 % y 85 % de la circunferencia.")
  if (!(o.grosor >= 1.5 && o.grosor <= 6)) e.push("El grosor debe estar entre 1.5 y 6 mm.")
  // lo demás, acotado: un valor a medio teclear o negativo no debe dar una pieza rota ni trabar la pantalla
  if (!(o.holgura >= 0 && o.holgura <= 40)) e.push("La holgura debe estar entre 0 y 40 mm.")
  if (!(o.margen >= 3 && o.margen <= 40)) e.push("El borde sólido debe estar entre 3 y 40 mm.")
  if (!(o.correas >= 0 && o.correas <= 6)) e.push("Las correas van de 0 a 6.")
  if (o.correas > 0 && !(o.anchoCorrea >= 8 && o.anchoCorrea <= 50)) e.push("El ancho del velcro debe estar entre 8 y 50 mm.")
  if (o.ventilacion !== "ninguna") {
    if (!(o.hueco >= 3 && o.hueco <= 60)) e.push("El tamaño del hueco debe estar entre 3 y 60 mm.")
    if (!(o.puente >= 1 && o.puente <= 60)) e.push("La separación entre huecos debe estar entre 1 y 60 mm.")
  }
  return e
}

/** Estaciones (y, valor) a lo largo de la pieza: y = 0 en el extremo cercano al cuerpo. */
export function estacionesDe(o: OpcionesFerula, valor: (c: number) => number): [number, number][] {
  const n = tipoFerula(o.tipo).circ.length
  let y = 0
  return o.circunferencias.slice(0, n).map((c, i) => {
    if (i > 0) y += o.largos[i - 1]
    return [y, valor(c)] as [number, number]
  })
}

/** Una pieza plana: de y0 a y1 a lo largo, con su medio ancho en cada y. */
type Franja = {
  y0: number
  y1: number
  mitad: (y: number) => number // medio ancho en y (antes de la muesca del pulgar)
  anchoMax: number // lo más ancho (para la rejilla de huecos)
  esquina: number
  pulgar: { yc: number; a: number; b: number } | null
  ladoPulgar: 1 | -1 // +1 = borde derecho de la pieza plana
  correas: number[] // posiciones (y) de las correas
  sinHuecos?: [number, number] | null // tramo de y sin ventilación (codo, talón)
}

function franja(o: OpcionesFerula, f: Franja): { dibujo: Dibujo; malla: Malla; huecos: number; errores: string[] } {
  const { y0, y1, esquina: R, pulgar, ladoPulgar } = f
  const muesca = (y: number) => (pulgar && Math.abs(y - pulgar.yc) < pulgar.a ? pulgar.b * Math.sqrt(1 - ((y - pulgar.yc) / pulgar.a) ** 2) : 0)
  const xDer = (y: number) => f.mitad(y) - (ladoPulgar === 1 ? muesca(y) : 0)
  const xIzq = (y: number) => -f.mitad(y) + (ladoPulgar === -1 ? muesca(y) : 0)

  // Contorno (sentido antihorario): borde derecho hacia arriba, arco, borde superior, arco, borde izquierdo hacia abajo…
  const ptsY = (a: number, b: number) => {
    const n = Math.max(2, Math.ceil(Math.abs(b - a) / PASO))
    return Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n)
  }
  const arco = (cx: number, cy: number, a0: number, a1: number): P[] => {
    const n = 10
    return Array.from({ length: n + 1 }, (_, i) => {
      const a = a0 + ((a1 - a0) * i) / n
      return [cx + R * Math.cos(a), cy + R * Math.sin(a)] as P
    })
  }
  const contorno: P[] = [
    ...ptsY(y0 + R, y1 - R).map((y) => [xDer(y), y] as P),
    ...arco(xDer(y1 - R) - R, y1 - R, 0, Math.PI / 2).slice(1),
    ...arco(xIzq(y1 - R) + R, y1 - R, Math.PI / 2, Math.PI).slice(1),
    ...ptsY(y1 - R, y0 + R).map((y) => [xIzq(y), y] as P).slice(1),
    ...arco(xIzq(y0 + R) + R, y0 + R, Math.PI, (3 * Math.PI) / 2).slice(1),
    ...arco(xDer(y0 + R) - R, y0 + R, (3 * Math.PI) / 2, 2 * Math.PI).slice(1, -1),
  ]

  const ranura = 4 // mm de ancho de la ranura
  const largoRanura = o.anchoCorrea + 2
  const rectRedondo = (cx: number, cy: number, wx: number, hy: number): P[] => {
    const r = Math.min(wx, hy) / 2
    const pts: P[] = []
    const esquinas: [number, number, number][] = [
      [cx + wx / 2 - r, cy + hy / 2 - r, 0],
      [cx - wx / 2 + r, cy + hy / 2 - r, Math.PI / 2],
      [cx - wx / 2 + r, cy - hy / 2 + r, Math.PI],
      [cx + wx / 2 - r, cy - hy / 2 + r, (3 * Math.PI) / 2],
    ]
    for (const [x, y, a0] of esquinas) for (let i = 0; i <= 6; i++) pts.push([x + r * Math.cos(a0 + (i / 6) * (Math.PI / 2)), y + r * Math.sin(a0 + (i / 6) * (Math.PI / 2))])
    return pts
  }
  const ranuras: P[][] = []
  const cajas: { cx: number; cy: number; w: number; h: number }[] = []
  for (const y of f.correas) {
    const sep = ranura / 2 + Math.max(4, o.margen * 0.6)
    // la ranura es larga: se mide el borde en todo su tramo, no sólo en el centro, para que no se salga
    const tramo = [-1, -0.5, 0, 0.5, 1].map((q) => Math.min(y1, Math.max(y0, y + (q * largoRanura) / 2)))
    for (const cx of [Math.min(...tramo.map(xDer)) - sep, Math.max(...tramo.map(xIzq)) + sep]) {
      ranuras.push(rectRedondo(cx, y, ranura, largoRanura))
      cajas.push({ cx, cy: y, w: ranura, h: largoRanura })
    }
  }

  // Ventilación: cada hueco debe quedar completo dentro del margen y fuera de las franjas de las correas
  const huecos: P[][] = []
  if (o.ventilacion !== "ninguna" && o.hueco > 0) {
    const h = o.hueco
    const forma = (cx: number, cy: number): P[] => {
      if (o.ventilacion === "hexagonos") return Array.from({ length: 6 }, (_, i) => [cx + (h / 2) * Math.cos((i * Math.PI) / 3 + Math.PI / 6), cy + (h / 2) * Math.sin((i * Math.PI) / 3 + Math.PI / 6)] as P)
      const rx = h / 2
      const ry = o.ventilacion === "ovalos" ? h * 0.9 : h / 2
      return Array.from({ length: 16 }, (_, i) => [cx + rx * Math.cos((i * 2 * Math.PI) / 16), cy + ry * Math.sin((i * 2 * Math.PI) / 16)] as P)
    }
    const dx = h + o.puente
    const dy = (o.ventilacion === "ovalos" ? h * 1.8 : h * 0.87) + o.puente
    const libre = Math.max(2.5, o.puente) // material alrededor de cada ranura
    const cercaDeRanura = ([x, y]: P) => cajas.some((c) => Math.abs(x - c.cx) < c.w / 2 + libre && Math.abs(y - c.cy) < c.h / 2 + libre)
    const z = f.sinHuecos
    const valido = ([x, y]: P) =>
      y > y0 + o.margen && y < y1 - o.margen && x < xDer(y) - o.margen && x > xIzq(y) + o.margen && !cercaDeRanura([x, y]) && !(z && y > z[0] && y < z[1])
    if (((y1 - y0) / dy) * (f.anchoMax / dx) > 6000) return { dibujo: { trazos: [], avisos: [], unidades: "mm" }, malla: { tris: [], avisos: [] }, huecos: 0, errores: ["Salen demasiados huecos: sube el tamaño del hueco o la separación."] }
    let fila = 0
    for (let y = y0 + o.margen + h / 2; y < y1; y += dy, fila++) {
      const desfase = fila % 2 ? dx / 2 : 0
      for (let x = -f.anchoMax / 2 + desfase; x < f.anchoMax / 2; x += dx) {
        const p = forma(x, y)
        if (p.every(valido)) huecos.push(p)
      }
    }
  }

  // La pieza se arma con el lado del pulgar del lado correcto: se ve desde el lado que toca la piel
  const trazos: Trazo[] = [
    { pts: contorno, cerrado: true, capa: "CORTE" },
    ...ranuras.map((pts) => ({ pts, cerrado: true, capa: "CORTE" })),
    ...huecos.map((pts) => ({ pts, cerrado: true, capa: "CORTE" })),
  ]
  const dibujo: Dibujo = { trazos, avisos: [], unidades: "mm" }
  // Para la malla, cada punto se corre unas diezmilésimas de mm sin patrón. Con puntos exactamente
  // alineados (filas de huecos iguales, un borde recto) la triangulación deja triángulos sin área
  // y, al partirlos para doblar la pieza, la malla queda abierta. No cambia la pieza ni el dibujo.
  const ruido = (k: number) => {
    let h = Math.imul(k + 1, 0x9e3779b1)
    h = Math.imul(h ^ (h >>> 15), 0x85ebca6b)
    return ((((h ^ (h >>> 13)) >>> 0) % 2001) - 1000) * 4e-7
  }
  const paraMalla: Dibujo = { ...dibujo, trazos: trazos.map((t, k) => ({ ...t, pts: t.pts.map(([x, y], i) => [x + ruido(k * 4099 + i * 2), y + ruido(k * 4099 + i * 2 + 1)] as P) })) }
  const ex = extruir(paraMalla, { alto: o.grosor, base: 0, margenBase: 0, redondearBase: 0, espejo: false })
  if (!ex.errores.length && ladosAbiertos(ex.malla.tris)) return { dibujo, malla: { tris: [], avisos: [] }, huecos: 0, errores: ["Con estas medidas una ranura o un hueco se encima con otro o se sale del borde: usa menos correas, un velcro más angosto o un borde sólido más ancho."] }
  return { dibujo, malla: ex.malla, huecos: huecos.length, errores: ex.errores }
}

/** Lados que no comparten exactamente dos triángulos, uno en cada sentido (0 = malla cerrada). */
export function ladosAbiertos(t: number[]): number {
  const m = new Map<string, number>()
  const k = (i: number) => `${t[i]},${t[i + 1]},${t[i + 2]}`
  for (let i = 0; i < t.length; i += 9) for (let e = 0; e < 3; e++) { const c = k(i + e * 3) + "|" + k(i + ((e + 1) % 3) * 3); m.set(c, (m.get(c) || 0) + 1) }
  let mal = 0
  for (const [c, n] of m) { const [a, b] = c.split("|"); if (n !== 1 || m.get(b + "|" + a) !== 1) mal++ }
  return mal
}

/** Correas de una férula recta: repartidas a lo largo, sin pegarse a los extremos ni al pulgar y sin encimarse. */
function correasRectas(n: number, L: number, R: number, largoRanura: number, pulgar: { yc: number; a: number } | null | undefined): number[] {
  const pos: number[] = []
  for (let k = 0; k < n; k++) {
    let y = L * ((k + 0.5) / n)
    y = Math.min(L - R - largoRanura / 2 - 2, Math.max(R + largoRanura / 2 + 2, y))
    if (pulgar && Math.abs(y - pulgar.yc) < pulgar.a + largoRanura / 2) y = pulgar.yc - pulgar.a - largoRanura / 2 - 4
    // en una férula corta dos correas caerían en el mismo sitio: se queda una
    if (y > R && pos.every((q) => Math.abs(q - y) >= largoRanura + 4)) pos.push(y)
  }
  return pos
}

/** Hueco del pulgar (antebrazo): media elipse en el borde, empieza poco antes de la muñeca. */
const pulgarDe = (o: OpcionesFerula, def: DefFerula, est: [number, number][]) =>
  def.pulgar ? { yc: o.largos[0] + Math.min(38, o.largos[1] * 0.45), a: Math.min(26, o.largos[1] * 0.4), b: Math.min(est[1][1] * 0.22, 22) } : null

export function hacerFerula(o: OpcionesFerula): ResultadoFerula {
  const errores = validar(o, true)
  const vacio: ResultadoFerula = { dibujo: { trazos: [], avisos: [], unidades: "mm" }, malla: { tris: [], avisos: [] }, largo: 0, ancho: 0, huecos: 0, correas: 0, errores, avisos: [] }
  if (errores.length) return vacio
  const avisos: string[] = []
  const w = (c: number) => (c + o.holgura) * o.cobertura
  const def = tipoFerula(o.tipo)
  const est = estacionesDe(o, w)
  const L = est[est.length - 1][0]
  const ancho = Math.max(...est.map((e) => e[1]))
  const R = Math.min(def.esquina, L / 4, Math.min(...est.map((e) => e[1])) / 4) // esquinas redondas
  const pulgar = pulgarDe(o, def, est)

  // Correas: repartidas a lo largo (sin pegarse a los extremos ni al pulgar)
  const largoRanura = o.anchoCorrea + 2
  const posCorreas = correasRectas(o.correas, L, R, largoRanura, pulgar)
  if (posCorreas.length < o.correas) avisos.push(`Con estos largos sólo caben ${posCorreas.length} correas de las ${o.correas} pedidas.`)
  const p = franja(o, { y0: 0, y1: L, mitad: (y) => anchoEn(y, est) / 2, anchoMax: ancho, esquina: R, pulgar, ladoPulgar: o.lado === "derecho" ? 1 : -1, correas: posCorreas })
  if (p.errores.length) return { ...vacio, errores: p.errores }
  if (o.ventilacion !== "ninguna" && o.hueco > 0 && !p.huecos) avisos.push("Con estas medidas no caben huecos de ventilación: baja el tamaño del hueco o el margen.")

  const mayor = Math.max(L, ancho)
  if (mayor > 250) avisos.push(`La pieza mide ${Math.round(mayor)} mm: necesitas una cama de impresión de ese tamaño (o acomódala en diagonal).`)
  if (o.cobertura > 0.75) avisos.push("Con más de 75 % de cobertura puede costar trabajo ponerla y quitarla.")
  return { dibujo: p.dibujo, malla: p.malla, largo: L, ancho, huecos: p.huecos, correas: posCorreas.length, errores: [], avisos }
}

// ── Con forma (28 nov 2026, Vlado) ──────────────────────────────────────────
// En vez de imprimirla plana y moldearla con calor, sale ya con la forma del
// brazo, la pierna o la pata. Cada pieza es la misma pieza plana (huecos,
// ranuras, pulgar) doblada sobre la sección de cada punto:
//  · la sección es un óvalo con la circunferencia medida y la forma de esa
//    parte del cuerpo (la palma y el pie son más anchos que gruesos);
//  · los tipos rectos salen en 2 mitades (arriba y abajo);
//  · los que pasan por el codo, el talón o el corvejón llevan una pieza de
//    atrás que rodea la articulación y dos de adelante, una por tramo.
// El largo de la pieza plana (y) es el largo medido POR ATRÁS (por fuera del
// doblez): así los largos que mide el profesional se respetan.

/** Mide un lado para decidir si se parte: > 1 = hay que partirlo. Sólo depende de sus dos puntas. */
type Medida = (ax: number, ay: number, bx: number, by: number) => number

/** Parte los lados por la mitad mientras `medida` > 1. Como la regla depende sólo de las puntas de cada
 *  lado, los triángulos vecinos lo parten igual y la malla sigue cerrada. Pura. */
export function subdividirCon(t: number[], medida: Medida): number[] {
  const out: number[] = []
  const pila: number[][] = []
  for (let i = 0; i < t.length; i += 9) pila.push(t.slice(i, i + 9))
  while (pila.length) {
    const s = pila.pop()!
    const l = [medida(s[0], s[1], s[3], s[4]), medida(s[3], s[4], s[6], s[7]), medida(s[6], s[7], s[0], s[1])]
    const k = l.indexOf(Math.max(...l))
    if (!(l[k] > 1)) {
      out.push(...s)
      continue
    }
    const A = s.slice(0, 3), B = s.slice(3, 6), C = s.slice(6, 9)
    const [P, Q, R] = k === 0 ? [A, B, C] : k === 1 ? [B, C, A] : [C, A, B]
    const M = [(P[0] + Q[0]) / 2, (P[1] + Q[1]) / 2, (P[2] + Q[2]) / 2]
    pila.push([...P, ...M, ...R], [...M, ...Q, ...R])
  }
  return out
}

// Óvalo de forma k (ancho ÷ fondo): tabla del largo de arco desde arriba (t = 0) hasta abajo (t = π),
// con fondo = 1. Punto: (k·sen t, cos t).
const N_ARCO = 180
const tablas = new Map<number, Float64Array>()
function tablaArco(k: number): Float64Array {
  const q = Math.round(k * 256) / 256
  let t = tablas.get(q)
  if (!t) {
    t = new Float64Array(N_ARCO + 1)
    const v = (x: number) => Math.hypot(q * Math.cos(x), Math.sin(x))
    const h = Math.PI / N_ARCO
    for (let i = 0; i < N_ARCO; i++) t[i + 1] = t[i] + (h / 6) * (v(i * h) + 4 * v((i + 0.5) * h) + v((i + 1) * h))
    if (tablas.size > 2000) tablas.clear()
    tablas.set(q, t)
  }
  return t
}
const formaQ = (k: number) => Math.round(k * 256) / 256

/** Sección en un punto: circunferencia interior P, semiejes (a = medio ancho, b = medio fondo). */
export type Seccion = { P: number; k: number; a: number; b: number }
function seccion(P: number, k: number): Seccion {
  // los semiejes cambian sin escalones a lo largo de la férula: el medio perímetro se interpola
  // entre las dos tablas vecinas (la tabla redondeada sólo reparte el arco)
  const kk = Math.min(4, Math.max(0.35, k))
  const k0 = Math.floor(kk * 256) / 256, k1 = Math.min(4, k0 + 1 / 256)
  const f = (kk - k0) * 256
  const medio = tablaArco(k0)[N_ARCO] * (1 - f) + tablaArco(k1)[N_ARCO] * f
  const fondo = P / (2 * medio)
  return { P, k: formaQ(kk), a: kk * fondo, b: fondo }
}
/** Forma (ancho ÷ fondo) de un óvalo de circunferencia P y ancho dado. */
export function formaDeAncho(P: number, ancho: number): number {
  let lo = 0.35, hi = 4
  for (let i = 0; i < 40; i++) {
    const k = (lo + hi) / 2
    if (2 * seccion(P, k).a < ancho) lo = k
    else hi = k
  }
  return (lo + hi) / 2
}
/** Punto del óvalo a `u` mm de arco desde arriba (con signo), `z` mm hacia afuera: [x, h, t]. */
function puntoSeccion(sec: Seccion, u: number, z: number): [number, number, number] {
  const tab = tablaArco(sec.k)
  const f = Math.min(1, (Math.abs(u) / (sec.P / 2))) * tab[N_ARCO]
  let lo = 0, hi = N_ARCO
  while (hi - lo > 1) {
    const m = (lo + hi) >> 1
    if (tab[m] <= f) lo = m
    else hi = m
  }
  const t = ((lo + (f - tab[lo]) / (tab[hi] - tab[lo] || 1)) * Math.PI) / N_ARCO * Math.sign(u || 1)
  const st = Math.sin(t), ct = Math.cos(t)
  // normal hacia afuera del óvalo
  const nx = sec.b * st, nh = sec.a * ct, n = Math.hypot(nx, nh) || 1
  return [sec.a * st + (z * nx) / n, sec.b * ct + (z * nh) / n, t]
}

export type ResultadoFerula3D = {
  malla: Malla
  largo: number
  /** ángulo de la articulación con el que se hizo (0 = recta) */
  angulo: number
  huecos: number
  correas: number
  /** ranuras de correa que lleva cada pieza, en el orden de `malla.partes` */
  correasPorPieza: number[]
  piezas: number
  /** caja de las piezas armadas (mm) */
  medidas: { ancho: number; fondo: number; alto: number }
  errores: string[]
  avisos: string[]
}

/** Lo que define la forma: secciones a lo largo y el eje (recto o con un doblez). */
export type FormaFerula = {
  L: number
  seccionEn: (y: number) => Seccion
  /** ángulo del doblez en radianes (0 = recta), su tramo [ya, yb] a lo largo y su radio */
  doblez: number
  /** ángulo usado en grados (0 = recta) y si hubo que recortar el pedido al rango del tipo */
  angulo: number
  recortado: boolean
  zona: [number, number] | null
  radio: number
  /** centro (Y, Z) de la sección en y y su giro */
  marco: (y: number) => { cy: number; cz: number; giro: number }
  errores: string[]
}

const PASO_EJE = 0.5

/** Secciones y eje de la férula con forma. Pura. */
export function formaFerula(o: OpcionesFerula): FormaFerula {
  const def = tipoFerula(o.tipo)
  const estP = estacionesDe(o, (c) => c + o.holgura)
  const L = estP[estP.length - 1][0]
  const estK: [number, number][] = estP.map(([y, P], i) => {
    const ancho = o.anchos?.[i]
    return [y, ancho && ancho > 0 ? formaDeAncho(P, Math.min(ancho + o.holgura / Math.PI, P / 2.05)) : def.circ[i].forma ?? 1]
  })
  const seccionEn = (y: number) => seccion(anchoEn(y, estP), anchoEn(y, estK))
  const recta: FormaFerula = { L, seccionEn, doblez: 0, angulo: 0, recortado: false, zona: null, radio: 0, marco: (y) => ({ cy: y, cz: 0, giro: 0 }), errores: [] }
  const art = def.articulacion
  if (!art) return recta
  const pedido = o.angulo !== undefined && Number.isFinite(o.angulo) && o.angulo !== 0 ? o.angulo : art.angulo
  const angulo = Math.min(art.max, Math.max(art.min, pedido))
  const recortado = angulo !== pedido
  const theta = ((180 - angulo) * Math.PI) / 180
  if (theta < 0.03) return recta
  // El doblez: el eje gira con radio chico alrededor de la articulación; por atrás (por fuera) el
  // largo se conserva, así que en cada paso de y el giro avanza dy ÷ (radio + medio fondo)
  const yj = estP[art.estacion][0]
  const radio = Math.min(15, Math.max(4, 0.25 * seccionEn(yj).b))
  const n = Math.ceil(L / PASO_EJE)
  const dy = L / n
  const giroPaso = new Float64Array(n) // giro en cada paso (sólo dentro de la zona)
  const j = Math.min(n - 1, Math.max(0, Math.round(yj / dy)))
  let ia = j, ib = j
  for (const dir of [-1, 1]) {
    let acum = 0
    for (let k = dir < 0 ? j - 1 : j; k >= 0 && k < n; k += dir) {
      const g = dy / (radio + seccionEn((k + 0.5) * dy).b)
      if (acum + g >= theta / 2) {
        giroPaso[k] = theta / 2 - acum
        acum = theta / 2
        if (dir < 0) ia = k
        else ib = k + 1
        break
      }
      giroPaso[k] = g
      acum += g
    }
    if (acum < theta / 2 - 1e-9) return { ...recta, errores: [`Los largos son muy cortos para doblar el ${art.nombre} a ese ángulo: alarga el tramo o abre el ángulo.`] }
  }
  // giro y centro en cada punto de la rejilla (el tramo de abajo queda acostado a lo largo de Y)
  const giro = new Float64Array(n + 1), cy = new Float64Array(n + 1), cz = new Float64Array(n + 1)
  giro[0] = theta
  for (let k = 0; k < n; k++) giro[k + 1] = giro[k] - giroPaso[k]
  for (let k = 0; k < n; k++) {
    const g = (giro[k] + giro[k + 1]) / 2
    const ds = giroPaso[k] > 0 ? Math.min(dy, radio * giroPaso[k]) : dy
    cy[k + 1] = cy[k] + ds * Math.cos(g)
    cz[k + 1] = cz[k] - ds * Math.sin(g)
  }
  const marco = (y: number) => {
    const u = Math.min(n, Math.max(0, y / dy)), k = Math.min(n - 1, Math.floor(u)), f = u - k
    return { cy: cy[k] + (cy[k + 1] - cy[k]) * f, cz: cz[k] + (cz[k + 1] - cz[k]) * f, giro: giro[k] + (giro[k + 1] - giro[k]) * f }
  }
  return { L, seccionEn, doblez: theta, angulo, recortado, zona: [ia * dy, ib * dy], radio, marco, errores: [] }
}

/** Dobla una pieza plana (x a lo ancho, y a lo largo, z = grosor) sobre la forma; `abajo` = la mitad de afuera o de abajo. */
function doblar(t: number[], F: FormaFerula, abajo: boolean, fino: number): number[] {
  const rj = F.zona ? F.radio + F.seccionEn((F.zona[0] + F.zona[1]) / 2).b : 0
  const pasoZona = Math.min(10, Math.max(3, Math.sqrt(8 * rj * 0.25))) * fino
  const medida: Medida = (ax, ay, bx, by) => {
    // a lo ancho: según qué tan cerrada es la curva de la sección en ese punto (la cuerda se aparta ~0.2 mm)
    const sec = F.seccionEn((ay + by) / 2)
    const [, , tt] = puntoSeccion(sec, (ax + bx) / 2, 0)
    const rho = Math.hypot(sec.a * Math.cos(tt), sec.b * Math.sin(tt)) ** 3 / (sec.a * sec.b)
    const mx = Math.abs(ax - bx) / (Math.min(10, Math.max(2.5, Math.sqrt(8 * rho * 0.2))) * fino)
    // a lo largo: fino sólo donde el eje se dobla
    const enZona = F.zona && Math.max(ay, by) > F.zona[0] - 2 && Math.min(ay, by) < F.zona[1] + 2
    return Math.max(mx, Math.abs(ay - by) / (enZona ? pasoZona : 30 * fino))
  }
  const fina = subdividirCon(t, medida)
  const r: number[] = new Array(fina.length)
  for (let i = 0; i < fina.length; i += 3) {
    const y = fina[i + 1]
    let [x, h] = puntoSeccion(F.seccionEn(y), fina[i], fina[i + 2])
    if (abajo) (x = -x), (h = -h) // media vuelta alrededor del eje
    const m = F.marco(y)
    r[i] = x
    r[i + 1] = m.cy + h * Math.sin(m.giro)
    r[i + 2] = m.cz + h * Math.cos(m.giro)
  }
  return r
}

/**
 * La férula con forma. Rectas: dos mitades (arriba y abajo) con una abertura de
 * `abertura` mm entre ellas a cada lado. Con articulación: la pieza de atrás
 * entera y, por adelante, una pieza en cada tramo (el pliegue queda libre).
 */
/** Tope de triángulos de la férula con forma (más que esto traba la vista en un teléfono). */
export const MAX_TRIANGULOS = 140_000

export function hacerFerula3D(o: OpcionesFerula, abertura = 4): ResultadoFerula3D {
  const vacio = (e: string[]): ResultadoFerula3D => ({ malla: { tris: [], avisos: [] }, largo: 0, angulo: 0, huecos: 0, correas: 0, correasPorPieza: [], piezas: 0, medidas: { ancho: 0, fondo: 0, alto: 0 }, errores: e, avisos: [] })
  const errores = validar(o, false)
  if (errores.length) return vacio(errores)
  const def = tipoFerula(o.tipo)
  const F = formaFerula(o)
  if (F.errores.length) return vacio(F.errores)
  const { L } = F
  // cada mitad cubre media circunferencia menos la abertura de los lados (en lo más delgado)
  const estP = estacionesDe(o, (c) => c + o.holgura)
  const Pmin = Math.min(...estP.map((e) => e[1]))
  const cob = Math.max(0.3, (Pmin / 2 - abertura) / Pmin)
  const est = estP.map(([y, P]) => [y, P * cob] as [number, number])
  const mitad = (y: number) => anchoEn(y, est) / 2
  const anchoMax = Math.max(...est.map((e) => e[1]))
  const R = Math.min(def.esquina, L / 4, Math.min(...est.map((e) => e[1])) / 4)
  const pulgar = pulgarDe(o, def, est)
  const largoRanura = o.anchoCorrea + 2

  type Pieza = { nombre: string; abajo: boolean; y0: number; y1: number; correas: number[]; ladoPulgar: 1 | -1; sinHuecos: [number, number] | null }
  const piezas: Pieza[] = []
  let posCorreas: number[] = []
  let sinPieza = false
  const lado: 1 | -1 = o.lado === "derecho" ? 1 : -1
  if (!F.zona) {
    posCorreas = correasRectas(o.correas, L, R, largoRanura, pulgar)
    const nombres = ["Mitad de arriba", "Mitad de abajo"]
    // la de abajo lleva el hueco del pulgar del otro lado: al darle media vuelta los dos medios huecos coinciden
    piezas.push({ nombre: nombres[0], abajo: false, y0: 0, y1: L, correas: posCorreas, ladoPulgar: lado, sinHuecos: null })
    piezas.push({ nombre: nombres[1], abajo: true, y0: 0, y1: L, correas: posCorreas, ladoPulgar: lado === 1 ? -1 : 1, sinHuecos: null })
  } else {
    const [ya, yb] = F.zona
    const libre = 4 // mm sin huecos ni correas a cada lado del doblez
    // las de adelante se quedan de su lado de la bisectriz del pliegue (más 6 mm) para no encimarse
    const tg = Math.tan(F.doblez / 2)
    const fin1 = ya - Math.max(0, F.seccionEn(ya).b + o.grosor - F.radio) * tg - 6
    const ini2 = yb + Math.max(0, F.seccionEn(yb).b + o.grosor - F.radio) * tg + 6
    // correas: repartidas entre los dos tramos según su largo. En cada tramo van donde quepan en la
    // pieza de adelante (o, si ese tramo no lleva pieza de adelante, en la de atrás); al menos una.
    const sitio = R + largoRanura / 2 + 2
    // una pieza de adelante sólo sale si le cabe su ranura
    const minimo = Math.max(2 * R + 12, 2 * sitio + 2)
    const hay1 = fin1 >= minimo, hay2 = L - ini2 >= minimo
    const tramos: [number, number][] = [
      [sitio, (hay1 ? fin1 : ya - libre) - sitio],
      [(hay2 ? ini2 : yb + libre) + sitio, L - sitio],
    ]
    const largoT = [ya, L - yb]
    const n1 = o.correas <= 0 ? 0 : o.correas === 1 ? (largoT[0] >= largoT[1] ? 1 : 0) : Math.min(o.correas - 1, Math.max(1, Math.round((o.correas * largoT[0]) / (largoT[0] + largoT[1]))))
    const porTramo = [n1, Math.max(0, o.correas - n1)]
    tramos.forEach(([a, b], i) => {
      if (b < a) return
      // las que caben sin encimarse (cada ranura ocupa su largo más 6 mm)
      const n = Math.min(porTramo[i], 1 + Math.floor((b - a) / (largoRanura + 6)))
      for (let k = 0; k < n; k++) posCorreas.push(n === 1 ? (a + b) / 2 : a + ((b - a) * k) / (n - 1))
    })
    const nombres = def.articulacion!.piezas
    piezas.push({ nombre: nombres[0], abajo: true, y0: 0, y1: L, correas: posCorreas, ladoPulgar: 1, sinHuecos: [ya - libre, yb + libre] })
    if (hay1) piezas.push({ nombre: nombres[1], abajo: false, y0: 0, y1: fin1, correas: posCorreas.filter((y) => y < fin1), ladoPulgar: 1, sinHuecos: null })
    if (hay2) piezas.push({ nombre: nombres[2], abajo: false, y0: ini2, y1: L, correas: posCorreas.filter((y) => y > ini2), ladoPulgar: 1, sinHuecos: null })
    if (!hay1 || !hay2) sinPieza = true
  }

  const planas: { nombre: string; abajo: boolean; tris: number[]; huecos: number }[] = []
  for (const p of piezas) {
    const f = franja(o, { y0: p.y0, y1: p.y1, mitad, anchoMax, esquina: R, pulgar, ladoPulgar: p.ladoPulgar, correas: p.correas, sinHuecos: p.sinHuecos })
    if (f.errores.length) return vacio(f.errores)
    planas.push({ nombre: p.nombre, abajo: p.abajo, tris: f.malla.tris, huecos: f.huecos })
  }
  // se dobla; si salen demasiados triángulos se repite con pasos más abiertos (la malla sigue cerrada)
  let dobladas: number[][] = []
  // las piezas grandes empiezan con pasos más abiertos: así casi nunca hay que repetir
  const area = 2 * L * (est.reduce((s, e) => s + e[1], 0) / est.length)
  const f0 = Math.min(2, Math.max(1, area / 100_000))
  let cabe = false
  for (const fino of [f0, f0 * 1.6, f0 * 2.6, f0 * 4]) {
    dobladas = planas.map((p) => doblar(p.tris, F, p.abajo, fino))
    if ((cabe = dobladas.reduce((s, t) => s + t.length, 0) / 9 <= MAX_TRIANGULOS)) break
  }
  if (!cabe) return vacio(["La pieza sale con demasiado detalle para la vista: sube el tamaño del hueco o la separación."])
  // sobre la mesa: lo más bajo en z = 0
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity]
  for (const t of dobladas) for (let i = 0; i < t.length; i++) { const e = i % 3; if (t[i] < min[e]) min[e] = t[i]; if (t[i] > max[e]) max[e] = t[i] }
  for (const t of dobladas) for (let i = 2; i < t.length; i += 3) t[i] -= min[2]
  const malla: Malla = { tris: ([] as number[]).concat(...dobladas), avisos: [], partes: planas.map((p, i) => ({ nombre: p.nombre, triangulos: dobladas[i].length / 9 })) }
  const avisos: string[] = []
  if (o.ventilacion !== "ninguna" && o.hueco > 0 && planas.every((p) => !p.huecos)) avisos.push("Con estas medidas no caben huecos de ventilación: baja el tamaño del hueco o el margen.")
  avisos.push(planas.length === 1 ? "Es 1 pieza: imprímela con soportes." : `Son ${planas.length} piezas: imprime cada una por separado (con soportes)${o.correas > 0 ? " y ciérralas con las correas" : ""}.`)
  if (posCorreas.length < o.correas) avisos.push(`Con estos largos sólo caben ${posCorreas.length} correas de las ${o.correas} pedidas.`)
  if (o.correas > 0 && piezas.some((p) => !p.correas.length)) avisos.push("Una pieza quedó sin ranura para correa: alarga ese tramo o usa un velcro más angosto, o sujétala con venda.")
  if (sinPieza) avisos.push("Con este ángulo un tramo de adelante queda muy corto y no lleva pieza: ahí la férula se sujeta sólo con la correa.")
  if (F.recortado) avisos.push(`El ${def.articulacion!.nombre} va de ${def.articulacion!.min}° a ${def.articulacion!.max}°: se hizo a ${F.angulo}°.`)
  if (F.zona) avisos.push(`La forma del ${def.articulacion!.nombre} sale de las medidas: pruébala sobre el acolchado antes de usarla y ajústala con calor si hace falta.`)
  const mayor = Math.max(max[0] - min[0], max[1] - min[1], max[2] - min[2])
  if (mayor > 250) avisos.push(`Armada mide ${Math.round(mayor)} mm de largo: necesitas una cama de ese tamaño (o partirla con «Partir modelo»).`)
  return {
    malla, largo: L, angulo: F.angulo, huecos: planas.reduce((s, p) => s + p.huecos, 0), correas: posCorreas.length, correasPorPieza: piezas.map((p) => p.correas.length), piezas: planas.length,
    medidas: { ancho: max[0] - min[0], fondo: max[1] - min[1], alto: max[2] - min[2] }, errores: [], avisos,
  }
}
