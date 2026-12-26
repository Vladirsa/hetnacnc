// Los sólidos de los bloques para armar (disenar/stl-a-bloques), uno por tipo, con cinco uniones:
//   · botones  — botones arriba y tubos por dentro: entran a presión, como los bloques de juguete
//   · espiga   — bloque macizo con espigas cuadradas arriba y su caja abajo: más fácil de imprimir
//   · pernos   — agujeros en las dos caras y pernos sueltos
//   · imanes   — cajas para imanes redondos en las dos caras
//   · liso     — para pegar
// Todos se imprimen como salen, sin soportes. Medidas en mm.
import { type AltoBloque, type Armado, type Union, ALTOS, amarres, amarresPlaca, listaDePiezas } from "./bloques3d"
import { aMalla, cargarManifold } from "./partir3d"
import type { Malla } from "./vectores"

export type MedidasUnion = {
  union: Union
  paso: number
  alto: AltoBloque
  /** juego por lado entre lo que entra y su hueco */
  holgura: number
  imanD: number
  imanH: number
}
const SEG = 28
const r2 = (x: number) => Math.round(x * 100) / 100

/** Las medidas que salen del paso. Con 8 mm son las del bloque estándar. */
export function medidasBloque(m: MedidasUnion) {
  const P = m.paso, H = P * ALTOS[m.alto]
  const boton = 0.6 * P, botonAlto = 0.225 * P, juego = Math.min(0.2, 0.0125 * P)
  const perno = 0.45 * P, hondoPerno = Math.min(H * 0.4, 0.6 * P)
  return {
    P, H: r2(H), juego, boton, botonAlto,
    techo: Math.max(1, 0.125 * P),
    pared: P / 2 - boton / 2 - juego - m.holgura,
    tubo: (P * Math.SQRT2 - boton) / 2 - m.holgura,
    clavo: (P - boton) / 2 - m.holgura,
    espiga: 0.5 * P, espigaAlto: 0.3 * P,
    perno, hondoPerno, pernoLargo: r2(2 * hondoPerno - 0.4),
  }
}
/** Qué impide esa unión con esas medidas; "" si sale. */
export function revisarUnion(m: MedidasUnion): string {
  const q = medidasBloque(m)
  if (!(m.paso >= 6 && m.paso <= 40)) return "El tamaño del botón va de 6 a 40 mm."
  if (!(m.holgura >= 0 && m.holgura <= 0.6)) return "La holgura va de 0 a 0.6 mm."
  if (m.alto === "bajo" && (m.union === "espiga" || m.union === "pernos" || m.union === "imanes")) return "El bloque bajo sólo sale con botones o liso: para esta unión usa el normal o el cubo."
  if (m.union === "botones" && q.pared < 0.8) return "Con esa holgura la pared del bloque queda muy delgada: bájala o usa un bloque más grande."
  if (m.union === "imanes") {
    if (!(m.imanD >= 2 && m.imanH >= 0.8)) return "Escribe la medida del imán."
    if (m.imanD + 2 * m.holgura + 2.4 > m.paso) return `Ese imán no cabe en un botón de ${m.paso} mm: usa uno más chico o un bloque más grande.`
    if (2 * (m.imanH + 0.3) + 1.2 > q.H) return "El bloque es muy bajo para dos imanes de ese grueso."
  }
  return ""
}

/** Fabrica los sólidos; los que se piden dos veces salen de la memoria. */
export async function taller(m: MedidasUnion) {
  const w = await cargarManifold(), { Manifold } = w, q = medidasBloque(m), { P, H } = q
  const basura: any[] = [], g = <T,>(x: T): T => { basura.push(x); return x }
  const caja = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) => g(g(Manifold.cube([x1 - x0, y1 - y0, z1 - z0], false)).translate([x0, y0, z0]))
  const cil = (x: number, y: number, z0: number, z1: number, r: number, r1 = r) => g(g(Manifold.cylinder(z1 - z0, r, r1, SEG, false)).translate([x, y, z0]))
  const suma = (l: any[]) => g(Manifold.union(l))
  const centros = (a: number, b: number) => Array.from({ length: a * b }, (_, i): [number, number] => [(i % a + 0.5) * P, (Math.floor(i / a) + 0.5) * P])
  // la orilla de abajo va metida un poco: la primera capa siempre se aplasta y estorbaría
  const cuerpo = (a: number, b: number, alto = H) => suma([caja(q.juego, q.juego, 0.4, a * P - q.juego, b * P - q.juego, alto), caja(q.juego + 0.25, q.juego + 0.25, 0, a * P - q.juego - 0.25, b * P - q.juego - 0.25, 0.41)])
  const piramide = (x: number, y: number, z0: number, z1: number, lado: number, punta: number) => g(g(Manifold.cylinder(z1 - z0, lado / Math.SQRT2, punta / Math.SQRT2, 4, false)).rotate([0, 0, 45])).translate([x, y, z0])

  /** lo que lleva arriba para recibir al de encima */
  const deArriba = (a: number, b: number, z: number): { mas: any[]; menos: any[] } => {
    // uno solo y sus copias: no se tocan entre sí, y en una placa grande unirlos de uno en uno tarda muchísimo
    const copias = (l: any[]) => { const uno = suma(l); return [g(Manifold.compose(centros(a, b).map(([x, y]) => g(uno.translate([x, y, 0])))))] }
    if (m.union === "botones") return { mas: copias([cil(0, 0, z - 0.2, z + q.botonAlto - 0.3, q.boton / 2), cil(0, 0, z + q.botonAlto - 0.31, z + q.botonAlto, q.boton / 2, q.boton / 2 - 0.3)]), menos: [] }
    if (m.union === "espiga") return { mas: copias([g(piramide(0, 0, z - 0.2, z + q.espigaAlto * 0.6, q.espiga, q.espiga)), g(piramide(0, 0, z + q.espigaAlto * 0.6 - 0.01, z + q.espigaAlto, q.espiga, q.espiga * 0.8))]), menos: [] }
    if (m.union === "pernos") return { mas: [], menos: copias([cil(0, 0, z - q.hondoPerno, z + 1, q.perno / 2 + m.holgura)]) }
    if (m.union === "imanes") return { mas: [], menos: copias([cil(0, 0, z - m.imanH - 0.3, z + 1, m.imanD / 2 + m.holgura)]) }
    return { mas: [], menos: [] }
  }
  const deAbajo = (a: number, b: number): any[] => {
    const c = centros(a, b)
    if (m.union === "espiga") { const l = q.espiga + 2 * m.holgura; return c.flatMap(([x, y]) => [g(piramide(x, y, -1, q.espigaAlto + 0.4, l, l)), g(piramide(x, y, -0.01, 0.4, l + 0.5, l))]) }
    if (m.union === "pernos") return c.map(([x, y]) => cil(x, y, -1, q.hondoPerno, q.perno / 2 + m.holgura))
    if (m.union === "imanes") return c.map(([x, y]) => cil(x, y, -1, m.imanH + 0.3, m.imanD / 2 + m.holgura))
    return []
  }
  /** Bloque de a × b botones, con la esquina en el origen. */
  const bloque = (a: number, b: number, tapa: boolean) => {
    let s = cuerpo(a, b)
    if (m.union === "botones") {
      const p = q.juego + q.pared, z = H - q.techo
      s = g(s.subtract(suma([caja(p, p, -1, a * P - p, b * P - p, z), caja(p - 0.25, p - 0.25, -1, a * P - p + 0.25, b * P - p + 0.25, 0.4)])))
      const dentro: any[] = []
      if (a > 1 && b > 1) for (let i = 1; i < a; i++) for (let j = 1; j < b; j++) dentro.push(g(cil(i * P, j * P, 0, z + 0.2, q.tubo).subtract(cil(i * P, j * P, -1, z - 0.4, Math.min(q.boton / 2 + m.holgura, q.tubo - 0.8)))))
      else for (let i = 1; i < Math.max(a, b); i++) dentro.push(cil(a > 1 ? i * P : P / 2, b > 1 ? i * P : P / 2, 0, z + 0.2, q.clavo))
      if (dentro.length) s = suma([s, ...dentro])
    }
    const ab = deAbajo(a, b)
    if (ab.length) s = g(s.subtract(suma(ab)))
    if (!tapa) { const u = deArriba(a, b, H); if (u.mas.length) s = suma([s, ...u.mas]); if (u.menos.length) s = g(s.subtract(suma(u.menos))) }
    return s
  }
  return {
    q,
    bloque,
    /** Placa de una pieza para poner el modelo encima. */
    placa: (a: number, b: number) => {
      const alto = m.union === "botones" ? Math.max(1.6, 0.2 * P) : m.union === "imanes" ? m.imanH + 1.5 : m.union === "pernos" ? q.hondoPerno + 1.2 : Math.max(1.6, 0.2 * P)
      const u = deArriba(a, b, alto)
      let s = cuerpo(a, b, alto)
      if (u.mas.length) s = suma([s, ...u.mas])
      if (u.menos.length) s = g(s.subtract(suma(u.menos)))
      return s
    },
    perno: () => { const r = q.perno / 2, L = q.pernoLargo; return suma([cil(0, 0, 0, 0.5, r - 0.4, r), cil(0, 0, 0.49, L - 0.49, r), cil(0, 0, L - 0.5, L, r, r - 0.4)]) },
    malla: (s: any): Malla => aMalla(s),
    limpiar: () => { for (const x of basura) { try { x?.delete?.() } catch {} } basura.length = 0 },
  }
}

export type Solido = { malla: Malla; /** cm³ de una */ volumen: number; tam: [number, number, number] }
export type Juego = { /** por clave de bloque: "2x4", "2x4-liso"… y "base" */ solidos: Record<string, Solido>; perno: (Solido & { cuantos: number; largo: number; d: number }) | null; /** cuántos imanes */ imanes: number; gramos: number }
/** Los sólidos de todas las piezas del juego: uno por tipo, sin importar el color. */
export async function piezasDelJuego(a: Armado, tapas: boolean, m: MedidasUnion, placa: { a: number; b: number } | null): Promise<Juego> {
  const t = await taller(m)
  try {
    const solidos: Record<string, Solido> = {}
    const hacer = (s: any): Solido => { const k = s.boundingBox(); return { malla: t.malla(s), volumen: s.volume() / 1000, tam: [0, 1, 2].map((e) => r2(k.max[e] - k.min[e])) as [number, number, number] } }
    const lista = listaDePiezas(a.bloques, tapas)
    for (const p of lista) solidos[p.id] ??= hacer(t.bloque(p.b, p.a, p.tapa))
    if (placa) solidos.base = hacer(t.placa(placa.a, placa.b))
    // con placa, la primera capa también se amarra a ella
    const uniones = m.union === "pernos" || m.union === "imanes" ? amarres(a).length + (placa ? amarresPlaca(a).length : 0) : 0
    const perno = m.union === "pernos" && uniones ? { ...hacer(t.perno()), cuantos: uniones, largo: t.q.pernoLargo, d: r2(t.q.perno) } : null
    const cm3 = lista.reduce((s, p) => s + solidos[p.id].volumen * p.cuantos, 0) + (solidos.base?.volumen ?? 0) + (perno ? perno.volumen * perno.cuantos : 0)
    return { solidos, perno, imanes: m.union === "imanes" ? uniones * 2 : 0, gramos: cm3 * 1.24 }
  } finally { t.limpiar() }
}
/** Tres parejas de 2 × 2 con distinta holgura, para saber cuál le queda a la impresora antes de imprimir todo. */
export async function pruebaDeAjuste(m: MedidasUnion): Promise<{ holgura: number; malla: Malla }[]> {
  const out: { holgura: number; malla: Malla }[] = [], base = Math.max(0.05, m.holgura)
  for (const d of [-0.05, 0, 0.05]) {
    const holgura = r2(Math.max(0, base + d)), t = await taller({ ...m, holgura })
    try { out.push({ holgura, malla: t.malla(t.bloque(2, 2, false)) }) } finally { t.limpiar() }
  }
  return out
}
