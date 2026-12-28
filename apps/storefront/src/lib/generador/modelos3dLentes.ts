// Armazones de lentes (25 dic 2026, pedido de Vlado): frente y dos varillas que se
// doblan, con tornillo M2, más accesorios. Mismo contrato que modelos3d.ts.
//  · Las medidas van como las marca una óptica: ancho del lente, puente y largo de
//    varilla (p. ej. 50-18-140, lo que viene grabado por dentro de cualquier armazón).
//  · El frente se imprime boca abajo y la varilla acostada: todo sin soportes.
//  · El lente entra por atrás, contra un labio de 1 mm, y lo detiene una ceja a presión.
import type { Kit, Modelo3D, ParamModelo } from "./modelos3d"

type S = any // un sólido de manifold
type P2 = [number, number]

/** Contorno convexo de un juego de círculos [x, y, radio], a la medida exacta `ancho` × `alto` y centrado. */
function contorno(circulos: [number, number, number][], ancho: number, alto: number): P2[] {
  const N = 72
  const pts = circulos.flatMap(([x, y, r]) => Array.from({ length: N }, (_, i): P2 => [x + r * Math.cos((2 * Math.PI * i) / N), y + r * Math.sin((2 * Math.PI * i) / N)]))
  pts.sort((a, b) => a[0] - b[0] || a[1] - b[1])
  const cruza = (o: P2, a: P2, b: P2) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])
  const mitad = (ps: P2[]) => {
    const h: P2[] = []
    for (const p of ps) {
      while (h.length > 1 && cruza(h[h.length - 2], h[h.length - 1], p) <= 1e-9) h.pop()
      h.push(p)
    }
    return h.slice(0, -1)
  }
  const h = [...mitad(pts), ...mitad([...pts].reverse())]
  const xs = h.map((p) => p[0]), ys = h.map((p) => p[1])
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys)
  return h.map(([x, y]) => [((x - (x0 + x1) / 2) * ancho) / (x1 - x0), ((y - (y0 + y1) / 2) * alto) / (y1 - y0)])
}

/** El mismo contorno (convexo, contra las manecillas) corrido `d` mm hacia afuera; negativo, hacia adentro. */
const correr = (c: P2[], d: number): P2[] =>
  c.map((p, i) => {
    const a = c[(i + c.length - 1) % c.length], b = c[(i + 1) % c.length]
    const u = Math.hypot(p[0] - a[0], p[1] - a[1]), v = Math.hypot(b[0] - p[0], b[1] - p[1])
    const n1: P2 = [(p[1] - a[1]) / u, (a[0] - p[0]) / u], n2: P2 = [(b[1] - p[1]) / v, (p[0] - b[0]) / v]
    const k = d / Math.max(0.5, 1 + n1[0] * n2[0] + n1[1] * n2[1])
    return [p[0] + (n1[0] + n2[0]) * k, p[1] + (n1[1] + n2[1]) * k]
  })

/** x de la orilla del contorno a la altura `y`, del lado de la nariz (−1) o de la sien (1). */
function orilla(c: P2[], y: number, lado: -1 | 1): number {
  let x = 0
  c.forEach((a, i) => {
    const b = c[(i + 1) % c.length]
    if (a[1] <= y !== b[1] <= y) {
      const q = a[0] + ((y - a[1]) / (b[1] - a[1])) * (b[0] - a[0])
      if (q * lado > x * lado) x = q
    }
  })
  return x
}

type Estilo = {
  /** Círculos cuyo contorno es el lente derecho (la nariz queda a la izquierda) */
  forma: (a: number, b: number) => [number, number, number][]
  /** Altura del puente y de la varilla, en fracción del alto del lente (0 = al centro) */
  puente: number
  varilla: number
  doble?: boolean
}

const LABIO = 1.2 // grueso del labio de enfrente
const ENTRA = 1 // cuánto tapa el labio al lente
const LENGUA = 3.2 // alto de la lengüeta de la varilla
const OREJA = 2.4 // grueso de cada oreja de la bisagra
const LIBRE = 0.2 // aire entre la varilla y el frente
const ALTO_BISAGRA = LENGUA + 0.3 + 2 * OREJA

/** Cadena de discos unidos: tiras curvas de grueso parejo. Cada punto es [x, y, diámetro]. */
const tira = (k: Kit, puntos: number[][], h: number, z0 = 0) =>
  k.unir(...puntos.slice(1).map((b, i) => k.envolver(k.cil(puntos[i][2], h, puntos[i][0], puntos[i][1], z0, 28), k.cil(b[2], h, b[0], b[1], z0, 28))))
/** Cilindro acostado a lo largo de Y, de y0 a y0 + largo. */
const acostado = (k: Kit, d: number, largo: number, x: number, y0: number, z: number) => k.mover(k.girar(k.cil(d, largo), 90, 0, 0), x, y0 + largo, z)

const gruesoBisagra = (tornillo: number) => Math.max(4.4, tornillo + 2.4)

function frente(k: Kit, p: Record<string, number>, e: Estilo): S {
  const A = p.lente, B = p.alto, aro = p.aro
  const lente = contorno(e.forma(A, B), A, B)
  const g = Math.max(p.grueso, LABIO + p.mica + 1.3)
  const t = gruesoBisagra(p.tornillo)
  const cx = p.puente / 2 + A / 2
  const tope = B / 2 + aro - ALTO_BISAGRA / 2
  const yv = Math.min(e.varilla * B, tope)
  const xh = cx + A / 2 + aro + p.talon + t / 2, zh = g + t / 2 + LIBRE
  const yp = e.puente * B
  const suma: S[] = [], resta: S[] = []
  for (const s of [1, -1] as const) {
    // el lente izquierdo es el espejo del derecho
    const pon = (c: P2[]): P2[] => (s === 1 ? c.map(([x, y]) => [x + cx, y]) : c.map(([x, y]): P2 => [-x - cx, y]).reverse())
    const placa = (d: number, h: number, z0: number) => k.extruir(pon(correr(lente, d)), h, 0, 1, z0)
    const paso = (d0: number, d1: number, h: number, z0: number) => k.envolver(placa(d0, 0.01, z0), placa(d1, 0.01, z0 + h))
    suma.push(placa(aro, g, 0))
    // descanso de la nariz: el aro crece hacia la cara y se va abriendo
    const borde = correr(lente, aro / 2), punta = correr(lente, 1.2)
    // y termina debajo de la varilla, para que no estorbe al doblarla
    const techo = Math.min(0.04 * B, yv - ALTO_BISAGRA / 2 - aro / 2 - 0.6)
    // por alturas, no por vértices: los lentes de lados rectos no tienen vértices en medio
    const piso = Math.max(-0.42 * B, Math.min(-0.3 * B, techo - 0.2 * B))
    const alturas = Array.from({ length: 7 }, (_, i) => techo + ((piso - techo) * i) / 6)
    if (p.nariz > 0.2 && techo - piso > 2)
      for (let i = 1; i < alturas.length; i++)
        suma.push(k.envolver(...[alturas[i - 1], alturas[i]].flatMap((y) => [k.cil(aro, g, s * (orilla(borde, y, -1) + cx), y, 0, 20), k.cil(1.4, 0.2, s * (orilla(punta, y, -1) + cx), y, g + p.nariz - 0.2, 12)])))
    // talón y orejas de la bisagra
    const xa = cx + orilla(lente, yv, 1) + aro / 2
    const caja = (x: number, y: number, z: number, x0: number, y0: number, z0: number) => k.bloque(x, y, z, s === 1 ? x0 : -x0 - x, y0, z0)
    suma.push(k.envolver(caja(1, ALTO_BISAGRA, g, xa, yv - ALTO_BISAGRA / 2, 0), caja(t, ALTO_BISAGRA, g, xh - t / 2, yv - ALTO_BISAGRA / 2, 0)))
    for (const y0 of [yv - ALTO_BISAGRA / 2, yv + ALTO_BISAGRA / 2 - OREJA]) suma.push(k.envolver(caja(t, OREJA, 0.5, xh - t / 2, y0, g - 0.5), acostado(k, t, OREJA, s * xh, y0, zh)))
    resta.push(
      acostado(k, p.tornillo, ALTO_BISAGRA + 2, s * xh, yv - ALTO_BISAGRA / 2 - 1, zh),
      placa(-ENTRA, LABIO + 1.01, -1),
      placa(0.15, p.mica + 0.2, LABIO),
      paso(0.15, -p.clic, 0.5, LABIO + p.mica + 0.19),
      paso(-p.clic, 0.3, 0.6, LABIO + p.mica + 0.69),
      placa(0.3, g + 30, LABIO + p.mica + 1.29)
    )
  }
  const arco = (y: number, flecha: number, d: number) => {
    const x = cx + orilla(lente, y, -1) - aro / 2
    return tira(k, Array.from({ length: 13 }, (_, i) => { const u = i / 6 - 1; return [u * x, y + flecha * (1 - u * u), d] }), g)
  }
  suma.push(arco(yp, e.doble ? 0 : p.puente * 0.16, p.anchoPuente))
  if (e.doble) suma.push(arco(Math.min(yp + 0.24 * B, 0.44 * B), 1.5, Math.max(3, p.anchoPuente * 0.7)))
  return k.restar(k.unir(...suma), ...resta)
}

/** Varilla acostada con la cara de afuera en la cama; bisagra en x = 0. `s`: hacia dónde baja la punta. */
function varilla(k: Kit, p: Record<string, number>, s: 1 | -1): S {
  const t = gruesoBisagra(p.tornillo), g = p.gruesoVarilla, H = ALTO_BISAGRA, x0 = t / 2 + 0.4
  const L = p.varilla, baja = Math.min(42, L * 0.32), recto = L - baja
  const punta: number[][] = []
  for (let i = 0, x = recto, y = 0; i <= 8; i++) {
    punta.push([x, s * y, 5.5 + Math.sin((i / 8) * Math.PI * 0.75) * 1.2])
    const a = (Math.min(1, (i + 1) / 4) * 42 * Math.PI) / 180
    x += (baja / 8) * Math.cos(a)
    y -= (baja / 8) * Math.sin(a)
  }
  return k.restar(
    k.unir(
      acostado(k, t, LENGUA, 0, -LENGUA / 2, t / 2),
      // la esquina de afuera va cuadrada: pega con el frente y es el tope al abrir
      k.bloque(t / 2, LENGUA, t / 2, -t / 2, -LENGUA / 2, 0),
      k.bloque(x0 + 1, LENGUA, t, 0, -LENGUA / 2, 0),
      k.envolver(k.bloque(3, H, t, x0, -H / 2, 0), k.cil(H * 0.94, g, x0 + 20, 0, 0)),
      tira(k, [[x0 + 20, 0, H * 0.94], ...punta], g)
    ),
    acostado(k, p.tornillo, H + 2, 0, -H / 2 - 1, t / 2)
  )
}

/** Dónde queda el eje de la bisagra derecha en el frente armado; para comprobar que la varilla abre y dobla sin chocar. */
export const ejeBisagra = (p: Record<string, number>) => {
  const t = gruesoBisagra(p.tornillo), g = Math.max(p.grueso, LABIO + p.mica + 1.3)
  return { x: p.puente / 2 + p.lente + p.aro + p.talon + t / 2, z: g + t / 2 + LIBRE, grueso: t }
}

const armar = (e: Estilo) => (p: Record<string, number>, k: Kit) => {
  const medio = ALTO_BISAGRA / 2, abajo = -p.alto / 2 - p.aro - 5, caida = Math.min(42, p.varilla * 0.32) * 0.62 + 4
  const x = -p.varilla / 2 + 5
  const piezas = [
    frente(k, p, e),
    // las dos varillas debajo del frente; la izquierda va girada media vuelta
    k.mover(varilla(k, p, 1), x, abajo - medio - 1, 0),
    k.mover(k.girar(varilla(k, p, -1), 0, 0, 180), -x, abajo - medio - 1 - ALTO_BISAGRA - caida - 2, 0),
  ]
  // lente de muestra: para que la óptica corte el bueno, o para calcarlo
  if (p.muestra >= 0.5) piezas.push(k.extruir(contorno(e.forma(p.lente, p.alto), p.lente, p.alto).map(([a, b]): P2 => [a, b + p.alto + 2 * p.aro + 8]), p.mica))
  return k.unir(...piezas)
}

/** Medidas de un armazón: las tres de óptica primero. */
const medidas = (lente: number, alto: number, puente: number, extra: Partial<Record<string, number>> = {}): ParamModelo[] =>
  [
    { k: "lente", nombre: "Ancho del lente", def: lente, min: 36, max: 64 },
    { k: "puente", nombre: "Puente (entre lentes)", def: puente, min: 12, max: 28 },
    { k: "varilla", nombre: "Largo de la varilla", def: 140, min: 100, max: 155 },
    { k: "alto", nombre: "Alto del lente", def: alto, min: 24, max: 60 },
    { k: "talon", nombre: "Talón (más grande = más ancho de sienes)", def: 2, min: 0, max: 12, paso: 0.5 },
    { k: "aro", nombre: "Ancho del aro", def: 3, min: 2.4, max: 7, paso: 0.1 },
    { k: "grueso", nombre: "Grueso del frente", def: 4.6, min: 3.8, max: 8, paso: 0.1 },
    { k: "mica", nombre: "Grueso del lente en la orilla", def: 2, min: 1, max: 4, paso: 0.1 },
    { k: "clic", nombre: "Ceja que detiene el lente", def: 0.3, min: 0, max: 0.6, paso: 0.05 },
    { k: "nariz", nombre: "Descanso de la nariz", def: 4, min: 0, max: 8, paso: 0.5 },
    { k: "anchoPuente", nombre: "Alto del puente", def: 5, min: 3.5, max: 10, paso: 0.5 },
    { k: "gruesoVarilla", nombre: "Grueso de la varilla", def: 3.4, min: 2.6, max: 4.4, paso: 0.1 },
    { k: "tornillo", nombre: "Barreno del tornillo (M2)", def: 2.2, min: 1.6, max: 3.2, paso: 0.1 },
    { k: "muestra", nombre: "Lente de muestra para la óptica (1 = sí)", def: 0, min: 0, max: 1, paso: 1, unidad: "" },
  ].map((q) => (extra[q.k] === undefined ? q : { ...q, def: extra[q.k]! }))

const claves = "lentes gafas anteojos armazon montura marco optica sol graduados glasses eyewear frame"

export const MODELOS_LENTES: Modelo3D[] = [
  {
    id: "armazon-redondo",
    nombre: "Armazón de lentes redondo",
    texto: "Frente redondo con dos varillas que se doblan. Las medidas son las de óptica: las encuentras grabadas por dentro de tus lentes (por ejemplo 48-20-140). Lleva dos tornillos M2 de 10 a 12 mm con tuerca.",
    categoria: "lentes",
    claves: `${claves} round circular`,
    params: medidas(47, 45, 20),
    construir: armar({ forma: () => [[0, 0, 1]], puente: 0.14, varilla: 0.16 }),
  },
  {
    id: "armazon-rectangular",
    nombre: "Armazón de lentes rectangular",
    texto: "Frente rectangular de esquinas redondeadas, el más usado para lentes graduados. Dos varillas que se doblan con tornillo M2 de 10 a 12 mm y tuerca.",
    categoria: "lentes",
    claves: `${claves} cuadrado rectangle square lectura`,
    params: medidas(52, 34, 18),
    construir: armar({ forma: (a, b) => { const r = 0.24 * b; return [[a / 2 - r, b / 2 - r, r], [-a / 2 + r, b / 2 - r, r], [a / 2 - r, -b / 2 + r, r], [-a / 2 + 1.2 * r, -b / 2 + r, r]] }, puente: 0.12, varilla: 0.2 }),
  },
  {
    id: "armazon-clasico",
    nombre: "Armazón de lentes clásico",
    texto: "Frente ancho arriba y más angosto abajo, de aro grueso: el corte clásico para sol o graduados. Dos varillas que se doblan con tornillo M2 de 10 a 12 mm y tuerca.",
    categoria: "lentes",
    claves: `${claves} trapecio retro grueso sunglasses`,
    params: medidas(51, 40, 19, { aro: 4.2, anchoPuente: 6 }),
    construir: armar({ forma: (a, b) => [[a / 2 - 0.16 * b, 0.34 * b, 0.16 * b], [-a / 2 + 0.2 * b, 0.3 * b, 0.2 * b], [0.4 * a - 0.34 * b, -0.16 * b, 0.34 * b], [-0.38 * a + 0.34 * b, -0.16 * b, 0.34 * b]], puente: 0.2, varilla: 0.3 }),
  },
  {
    id: "armazon-aviador",
    nombre: "Armazón de lentes aviador",
    texto: "Lentes en forma de gota y doble puente. Dos varillas que se doblan con tornillo M2 de 10 a 12 mm y tuerca. Para sol, ponle micas con filtro UV400.",
    categoria: "lentes",
    claves: `${claves} aviator piloto gota doble puente sunglasses`,
    params: medidas(57, 48, 15, { aro: 2.8, anchoPuente: 4 }),
    construir: armar({ forma: (a, b) => [[-0.26 * a, 0.24 * b, 0.24 * b], [0.27 * a, 0.22 * b, 0.27 * b], [0.09 * a, -0.14 * b, 0.36 * b]], puente: 0.1, varilla: 0.3, doble: true }),
  },
  {
    id: "armazon-ojo-de-gato",
    nombre: "Armazón de lentes ojo de gato",
    texto: "Frente con la esquina de afuera levantada. Dos varillas que se doblan con tornillo M2 de 10 a 12 mm y tuerca.",
    categoria: "lentes",
    claves: `${claves} cat eye felino retro`,
    params: medidas(53, 40, 17, { aro: 3.8, anchoPuente: 5.5 }),
    construir: armar({ forma: (a, b) => [[0.43 * a, 0.42 * b, 0.07 * b], [-0.3 * a, 0.14 * b, 0.25 * b], [0.03 * a, -0.08 * b, 0.4 * b], [0.2 * a, -0.02 * b, 0.32 * b]], puente: 0.12, varilla: 0.36 }),
  },
  {
    id: "armazon-hexagonal",
    nombre: "Armazón de lentes hexagonal",
    texto: "Frente de seis lados con las esquinas suavizadas. Dos varillas que se doblan con tornillo M2 de 10 a 12 mm y tuerca.",
    categoria: "lentes",
    claves: `${claves} hexagono geometrico hexagon`,
    params: medidas(50, 44, 19),
    construir: armar({ forma: (a, b) => { const r = 5; return [[a / 2 - r, 0, r], [-a / 2 + r, 0, r], [0.25 * a, b / 2 - r, r], [-0.25 * a, b / 2 - r, r], [0.25 * a, -b / 2 + r, r], [-0.25 * a, -b / 2 + r, r]] }, puente: 0.12, varilla: 0.2 }),
  },
  {
    id: "armazon-ovalado",
    nombre: "Armazón de lentes ovalado",
    texto: "Frente ovalado y ligero, fácil de achicar para caras pequeñas. Dos varillas que se doblan con tornillo M2 de 10 a 12 mm y tuerca.",
    categoria: "lentes",
    claves: `${claves} oval pequeno lectura`,
    params: medidas(49, 34, 18),
    construir: armar({ forma: () => [[0, 0, 1]], puente: 0.14, varilla: 0.2 }),
  },
  {
    id: "topes-oreja-lentes",
    nombre: "Topes de oreja para lentes",
    texto: "Par de ganchitos flexibles que se meten en la punta de las varillas para que los lentes no se resbalen. Mide el alto y el grueso de tu varilla en la punta.",
    categoria: "lentes",
    flexible: true,
    claves: `${claves} antideslizante gancho oreja deporte resbalan`,
    params: [
      { k: "alto", nombre: "Alto de la varilla", def: 5.5, min: 3, max: 12, paso: 0.1 },
      { k: "grueso", nombre: "Grueso de la varilla", def: 3.4, min: 1.4, max: 6, paso: 0.1 },
      { k: "largo", nombre: "Largo que abraza", def: 14, min: 8, max: 30 },
      { k: "gancho", nombre: "Largo del gancho", def: 14, min: 6, max: 25 },
      { k: "pared", nombre: "Pared", def: 1.4, min: 1, max: 3, paso: 0.1 },
    ],
    construir: (p, k) => {
      const L = p.largo + 2, H = p.alto + 2 * p.pared, T = p.grueso + 2 * p.pared, d = Math.min(H, 7)
      const uno = (y0: number) => {
        const curva = Array.from({ length: 7 }, (_, i) => { const a = (i / 6) * 1.25; return [L - d / 2 + p.gancho * Math.sin(a) * 0.75, H / 2 - p.gancho * (1 - Math.cos(a)) * 1.3, d * (1 - i * 0.05)] })
        return k.mover(k.restar(k.unir(k.bloque(L, H, T, 0, 0, 0, Math.min(1.5, H / 4)), tira(k, curva, T)), k.bloque(p.largo + 1, p.alto, p.grueso, -1, p.pared, p.pared)), 0, y0, 0)
      }
      return k.unir(uno(0), uno(-H - p.gancho * 1.3 - 6))
    },
  },
  {
    id: "estuche-lentes",
    nombre: "Estuche rígido para lentes",
    texto: "Funda rígida abierta por arriba, con muesca para sacar los lentes. Mide tus lentes doblados: ancho, alto y fondo. Fórrala por dentro con fieltro para no rayar las micas.",
    categoria: "lentes",
    consejo: "Imprímelo en PETG, con 3 perímetros: el PLA se deforma dentro del coche o al sol.",
    claves: `${claves} estuche funda caja guardar case`,
    params: [
      { k: "ancho", nombre: "Ancho por dentro", def: 148, min: 90, max: 190 },
      { k: "fondo", nombre: "Fondo por dentro", def: 36, min: 18, max: 70 },
      { k: "alto", nombre: "Alto por dentro", def: 52, min: 30, max: 90 },
      { k: "pared", nombre: "Pared", def: 1.8, min: 1.2, max: 4, paso: 0.1 },
    ],
    construir: (p, k) => {
      const W = p.ancho + 2 * p.pared, D = p.fondo + 2 * p.pared, r = Math.min(12, p.fondo / 2 - 1)
      return k.restar(
        k.bloque(W, D, p.alto + p.pared, 0, 0, 0, r + p.pared),
        k.bloque(p.ancho, p.fondo, p.alto + 1, p.pared, p.pared, p.pared, r),
        // muesca para el pulgar, en las dos caras
        k.mover(k.girar(k.cil(Math.min(34, p.ancho * 0.3), D + 2), 90, 0, 0), W / 2, D + 1, p.alto + p.pared)
      )
    },
  },
  {
    id: "soporte-lentes",
    nombre: "Soporte de escritorio para lentes",
    texto: "Base con una nariz donde descansan los lentes, para el escritorio o el buró. La nariz es angosta arriba y ancha abajo: le queda a casi cualquier puente.",
    categoria: "lentes",
    consejo: "Imprímelo en PETG, con 3 perímetros: el PLA se deforma dentro del coche o al sol.",
    claves: `${claves} soporte exhibidor escritorio nariz stand buro`,
    params: [
      { k: "alto", nombre: "Alto de la nariz", def: 70, min: 45, max: 120 },
      { k: "arriba", nombre: "Ancho arriba", def: 13, min: 8, max: 20 },
      { k: "abajo", nombre: "Ancho abajo", def: 32, min: 22, max: 50 },
      { k: "base", nombre: "Diámetro de la base", def: 85, min: 60, max: 140 },
      { k: "grueso", nombre: "Grueso de la base", def: 4, min: 2.4, max: 10, paso: 0.2 },
    ],
    construir: (p, k) => {
      const a = p.arriba, z = p.grueso + p.alto
      return k.unir(
        k.cil(p.base, p.grueso, 0, 0, 0),
        k.envolver(k.cil(p.abajo, 1, 0, 0, p.grueso - 0.5), k.cil(a, 0.5, 0, p.abajo * 0.2, z - a * 0.35), k.cil(a * 0.5, 0.5, 0, p.abajo * 0.2, z - 0.5))
      )
    },
  },
]
