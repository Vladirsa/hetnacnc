// Lo que comparten los diseños 2D del catálogo (disenos2d/): cómo se declaran sus preguntas, las
// uniones (espigas, ranuras, pies) y el acomodo de las piezas. Pura (sin DOM). Medidas en mm.
import { type Maquina, avisoTextoDelgado, r1 } from "../armada"
import { avisoFaltan, revisarLetras, visible, type Zona } from "../adornosApellido"
import { exteriorConAlivios, mortaja } from "../ensamble"
import { fallo } from "../fiestas"
import type { Campo, Ficha, ResultadoFicha, Seccion, Valores } from "../fichas"
import type { FiguraImagen } from "../figuraImagen"
import { type P, type Trazo, dibujo } from "../geo2d"
import type { Fuente } from "../letreros"
import { calar, conHueso, marcar, redondear } from "../marcalugares"
import { conDiagonales, renglones } from "../mesa"
import { area, caja, desplazarC, exteriores, moverC, rect, restarC, unirC, unirTexto } from "../poligonos"
import { slugArchivo } from "../slugArchivo"
import type { MetaDiseno } from "./catalogo"
import { type Lugar, type Solido, type Tono, acostada, deFrente, deLado } from "./solido"

export { r1, redondear }
export type { P, Zona, Valores, Lugar }

// ───────────────────────── Preguntas ─────────────────────────
/** Un campo con su valor de fábrica: de aquí sale el `inicio` de la ficha. */
export type CampoIni = Campo & { ini: string | boolean }
type Si = (v: Valores) => boolean
export const num = (clave: string, etiqueta: string, ini: number, rango: [number, number], x: { sufijo?: string; si?: Si } = {}): CampoIni => ({ tipo: "numero", clave, etiqueta, rango, ini: String(ini), ...x })
export const txt = (clave: string, etiqueta: string, ini: string, largo = 40, si?: Si): CampoIni => ({ tipo: "texto", clave, etiqueta, largo, ini, si })
export const lis = (clave: string, etiqueta: string, ini: string[], largo = 1500, si?: Si): CampoIni => ({ tipo: "lista", clave, etiqueta, largo, ini: ini.join("\n"), si })
export const sw = (clave: string, etiqueta: string, ini: boolean, si?: Si): CampoIni => ({ tipo: "interruptor", clave, etiqueta, ini, si })
export const img = (clave: string, etiqueta: string, si?: Si): CampoIni => ({ tipo: "imagen", clave, etiqueta, ini: "", si })
export const aud = (clave: string, etiqueta: string, si?: Si): CampoIni => ({ tipo: "audio", clave, etiqueta, ini: "", si })
export const op = (clave: string, opciones: [string, string][], x: { ini?: string; columnas?: number; etiqueta?: string; si?: Si; pone?: Record<string, Valores> } = {}): CampoIni => ({
  tipo: "opciones", clave, opciones: opciones.map(([id, nombre]) => ({ id, nombre })), ini: x.ini ?? opciones[0][0], columnas: x.columnas ?? Math.min(3, opciones.length), etiqueta: x.etiqueta, si: x.si, pone: x.pone,
})
export const sec = (titulo: string, campos: CampoIni[], nota?: string, si?: Si) => ({ titulo, campos, nota, si })

// ───────────────────────── Piezas ─────────────────────────
export type Pieza2D = {
  nombre: string
  corte: P[][]
  grabado?: P[][]
  /** líneas abiertas donde se dobla */
  doblez?: P[][]
  /** líneas abiertas que sólo se marcan */
  lineas?: P[][]
  /** cuántas iguales se cortan (por omisión, una por lugar) */
  copias?: number
  /** dónde va en el armado; sin esto, no sale en la vista 3D */
  en?: Lugar[]
  tono?: Tono
}
export type Ajena = { corte: P[][]; grabado?: P[][]; grueso: number; en: Lugar[]; tono: Tono }
export type Salida = { piezas: Pieza2D[]; avisos?: string[]; datos?: [string, string][]; ajenas?: Ajena[] }

/** Se lanza con lo que se le dice a la persona cuando el diseño no puede salir. */
export class NoSale extends Error {}
export const noSale = (e: string): never => { throw new NoSale(e) }

export type Marca = { nombre: string; corte: P[][]; grabado: P[][] }
/** Lo que recibe cada diseño para trabajar. */
export type Ctx = {
  v: Valores
  m: Maquina
  e: number
  h: number
  f: Fuente
  f2: Fuente
  figura: FiguraImagen | null
  n: (k: string) => number
  s: (k: string) => string
  b: (k: string) => boolean
  /** los renglones con algo escrito, a lo más `max` */
  l: (k: string, max: number) => string[]
  avisa: (a: string) => void
  /** texto dentro de una zona ("/" = dos renglones) */
  t: (texto: string, z: Zona, cual?: 1 | 2) => P[][]
  /** varios textos con la misma altura de letra, cada uno centrado (o a la izquierda) en su zona */
  parejos: (textos: string[], zonas: Zona[], cual?: 1 | 2, izquierda?: boolean) => P[][][]
  /** pone texto y adorno en una silueta: grabados, o calados con puentes si la máquina no graba */
  marca: (nombre: string, sil: P[][], textos: P[][][], adorno?: P[][]) => Marca
  /** hueco rectangular al que ya se le sumó la holgura (y el hueso de la fresa) */
  hueco: (x0: number, y0: number, x1: number, y1: number) => P[]
  /** el diámetro pedido, o el más chico que puede hacer la máquina */
  d: (x: number) => number
  /** un texto secundario: si va calado y sus trazos no salen, se quita y se avisa cuál */
  opcional: (que: string, pts: P[][]) => P[][]
}
export type Diseno2D = {
  icono: string
  secciones: ReturnType<typeof sec>[]
  letras?: Ficha["letras"]
  inicioMaquina?: Ficha["inicioMaquina"]
  caladoOpcional?: Ficha["caladoOpcional"]
  plana?: boolean
  /** gruesos de material con los que sale (mm) */
  grueso?: [number, number]
  hacer: (c: Ctx) => Salida
}
export const MOLDE = (inicio = "anton", etiqueta = "Letra"): Ficha["letras"] => [{ etiqueta, inicio, primero: "Molde" }]
export const CURSIVA = (inicio = "lobster", etiqueta = "Letra"): Ficha["letras"] => [{ etiqueta, inicio, primero: "Cursiva" }]
export const DOS_LETRAS: Ficha["letras"] = [{ etiqueta: "Letra del título", inicio: "lobster", primero: "Cursiva" }, { etiqueta: "Letra de los datos", inicio: "anton", primero: "Molde" }]

const numero = (x: string | boolean | undefined) => parseFloat(String(x ?? "").replace(",", "."))

function contexto(v: Valores, m: Maquina, f: Fuente, f2: Fuente, figura: FiguraImagen | null, avisos: string[], perdidos: Set<string>): Ctx {
  const faltan = new Set<string>()
  const cabe = (texto: string, z: Zona, cual: 1 | 2 = 1) => {
    const fu = cual === 2 ? f2 : f, limpio = texto.split("/").map(visible).filter(Boolean).join("/")
    if (!limpio) return { pts: [] as P[][], alto: 0 }
    const rev = revisarLetras(fu, limpio.split("/").map(conDiagonales))
    if (rev.error) noSale(rev.error)
    rev.faltan.filter((x) => !faltan.has(x)).forEach((x) => faltan.add(x))
    if (rev.faltan.length && !avisos.some((a) => a.startsWith("La letra no trae"))) avisos.push(avisoFaltan(rev.faltan))
    const r = renglones(fu, limpio, z)
    return { pts: unirTexto(r.pts), alto: r.alto }
  }
  const c: Ctx = {
    v, m, f, f2, figura, e: m.espesor, h: m.holgura,
    n: (k) => numero(v[k]),
    s: (k) => visible(String(v[k] ?? "")),
    b: (k) => v[k] === true,
    l: (k, max) => {
      const todos = String(v[k] ?? "").split("\n").map(visible).filter(Boolean)
      if (todos.length > max) avisos.push(`Sólo se usan los primeros ${max} renglones.`)
      return todos.slice(0, max)
    },
    avisa: (a) => { if (!avisos.includes(a)) avisos.push(a) },
    t: (texto, z, cual) => cabe(texto, z, cual).pts,
    parejos: (textos, zonas, cual, izquierda = false) => {
      const libres = textos.map((t, i) => cabe(t, zonas[i], cual)), altos = libres.map((x) => x.alto).filter((a) => a > 0)
      const tope = altos.length ? Math.max(Math.min(...altos), Math.max(...altos) * 0.5) : 0
      return libres.map((x, i) => {
        if (!x.pts.length) return []
        const k = Math.min(1, tope / x.alto), z = zonas[i], b = caja(x.pts), cx = (b.x0 + b.x1) / 2, cy = (z.y0 + z.y1) / 2
        const pts = x.pts.map((p) => p.map(([a, q]) => [cx + (a - cx) * k, cy + (q - cy) * k] as P))
        return izquierda ? moverC(pts, z.x0 - caja(pts).x0, 0) : pts
      })
    },
    marca: (nombre, sil, textos, adorno = []) => {
      const r = marcar(nombre, sil, textos, adorno, m, perdidos)
      // las rendijas donde no entra el corte se quedan llenas
      const llena = (q: P[][]) => sinRendijas(q, Math.max(0.1, m.fresa / 2))
      return m.calado ? { ...r, corte: llena(amarrar(llena(r.corte), m.minimo)) } : r
    },
    d: (x) => Math.max(x, m.minimo, m.fresa * 1.02),
    opcional: (que, pts) => {
      if (!m.calado || !pts.length || calar(pts, m.minimo)) return pts
      c.avisa(`${que}: a ese tamaño tu máquina no lo puede cortar y se quitó. Haz la pieza más grande, o ponlo con vinil.`)
      return []
    },
    hueco: (x0, y0, x1, y1) => mortaja(x0 - m.holgura, y0 - m.holgura, x1 + m.holgura, y1 + m.holgura, m.fresa / 2, conHueso(m)),
  }
  return c
}

/** Las lenguas que quedan agarradas de un cuellito (la de adentro de un 3) llevan un puente hacia abajo, como en los esténciles. */
function amarrar(corte: P[][], minimo: number): P[][] {
  const partes = exteriores(desplazarC(corte, -minimo * 0.3)).filter((q) => area(q) > 5 * minimo ** 2).sort((a, b) => area(b) - area(a))
  if (partes.length < 2) return corte
  const w = Math.max(1.2, minimo), huecos = corte.filter((q) => area(q) < 0).map((q) => caja([q]))
  return unirC([...corte, ...partes.slice(1).flatMap((q) => {
    const k = caja([q]), x = (k.x0 + k.x1) / 2, y = (k.y0 + k.y1) / 2, h = huecos.filter((g) => g.x0 < x && g.x1 > x && g.y0 < y && g.y1 > y).sort((a, b) => a.x1 - a.x0 - (b.x1 - b.x0))[0]
    return h ? [rect(x - w / 2, h.y0 - 0.5, x + w / 2, y)] : []
  })])
}
/** Quita los huecos donde no entra el corte. */
export const sinRendijas = (q: P[][], r: number): P[][] => q.filter((p) => area(p) > 0 || desplazarC([[...p].reverse()], -r).length > 0)
/** Mete el contorno `d` mm hacia adentro. */
export const encoger = (p: P[][], d: number): P[][] => desplazarC(p, -d)
/** El mismo lugar visto por atrás: para la segunda cara de una pieza de ancho `W` centrada en x = 0. */
export const alReves = (l: Lugar): Lugar => ({ o: l.o, u: [-l.u[0], -l.u[1], -l.u[2]], v: l.v })

// ───────────────────────── Uniones ─────────────────────────
export type Tramo = [number, number]
/** Dónde van las espigas en una orilla de `L` mm. */
export function espigas(L: number, e: number): Tramo[] {
  const orilla = Math.min(L * 0.2, Math.max(8, 1.5 * e)), util = L - 2 * orilla
  if (util < 70) { const t = Math.min(util, Math.max(12, util * 0.55)); return [[(L - t) / 2, (L + t) / 2]] }
  const k = Math.max(2, Math.round(util / 150) + 1), t = Math.min(util * 0.3, 40, Math.max(16, 4 * e))
  return Array.from({ length: k }, (_, i) => { const a = orilla + (i * (util - t)) / (k - 1); return [a, a + t] as Tramo })
}
type Orillas = { izq?: Tramo[]; der?: Tramo[]; aba?: Tramo[]; arr?: Tramo[] }
/** Tabla de L × A con espigas que salen un grueso en las orillas que se pidan. `r` redondea sus esquinas libres. */
export function tabla(c: Ctx, L: number, A: number, o: Orillas = {}, r = 0): P[][] {
  const e = c.e, m = Math.min(e, L / 4, A / 4), cuerpo = r ? redondear([rect(0, 0, L, A)], r) : [rect(0, 0, L, A)]
  return aliviar(c, unirC([...cuerpo,
    ...(o.izq || []).map(([a, b]) => rect(-e, a, m, b)), ...(o.der || []).map(([a, b]) => rect(L - m, a, L + e, b)),
    ...(o.aba || []).map(([a, b]) => rect(a, -e, b, m)), ...(o.arr || []).map(([a, b]) => rect(a, A - m, b, A + e))]))
}
/** Con fresa redonda, las esquinas de adentro llevan un huesito para que la espiga asiente. */
export const aliviar = (c: Ctx, p: P[][]): P[][] => (c.m.fresa ? unirC(p.map((q) => (area(q) > 0 ? exteriorConAlivios(q, c.m.fresa / 2, "hueso") : q))) : p)
/** Ranuras a lo largo de x para las espigas de una tabla cuyo canto empieza en (x, y). */
export const ranurasX = (c: Ctx, t: Tramo[], x: number, y: number): P[][] => t.map(([a, b]) => c.hueco(x + a, y, x + b, y + c.e))
/** Ranuras a lo largo de y. */
export const ranurasY = (c: Ctx, t: Tramo[], x: number, y: number): P[][] => t.map(([a, b]) => c.hueco(x, y + a, x + c.e, y + b))

/**
 * Pone de pie una silueta con la orilla de abajo recta entre x0 y x1 (en y = 0): le agrega dos
 * patas y hace la base donde entran.
 */
export function conPie(c: Ctx, sil: P[][], x0: number, x1: number, o: { fondo?: number; largo?: number; texto?: string; /** cuántas láminas juntas entran en la ranura */ capas?: number } = {}): { sil: P[][]; base: Pieza2D; lugar: Lugar; /** el lugar de cada lámina, de adelante hacia atrás */ capa: (i: number) => Lugar } {
  const e = c.e, n = o.capas ?? 1, W = x1 - x0, cx = (x0 + x1) / 2, k = caja(sil)
  const pata = Math.max(10, 3 * c.m.minimo, Math.min(45, W * 0.2)), sep = Math.max(pata + Math.max(8, 3 * c.m.minimo), W * 0.52)
  if (sep + pata > W) noSale("Es muy angosto para tu máquina: hazlo más ancho.")
  const D = o.fondo ?? Math.round(Math.max(40, (k.y1 - k.y0) * 0.38, 6 * e)), L = Math.max(sep + pata + 2 * Math.max(8, 2 * c.m.minimo), o.largo ?? W * 0.86)
  const patas: Tramo[] = [-1, 1].map((s) => [L / 2 + (s * sep) / 2 - pata / 2, L / 2 + (s * sep) / 2 + pata / 2])
  // la placa va un poco atrás del centro si la base lleva texto al frente
  const y = o.texto ? D * 0.62 : D / 2 - (n * e) / 2
  const plana = restarC(redondear([rect(0, 0, L, D)], Math.min(6, D * 0.12)), patas.map(([a, b]) => c.hueco(a, y, b, y + n * e)))
  const base = o.texto ? c.marca("Base", plana, [c.t(o.texto, { x0: L * 0.08, x1: L * 0.92, y0: Math.max(5, D * 0.1), y1: y - Math.max(4, D * 0.08) }, 2)]) : { nombre: "Base", corte: plana, grabado: [] }
  const ancla = Math.min(e * 2 + 4, (k.y1 - k.y0) * 0.3)
  return {
    sil: aliviar(c, unirC([...sil, ...patas.map(([a, b]) => rect(cx - L / 2 + a, -e, cx - L / 2 + b, ancla))])),
    base: { ...base, en: [acostada(cx - L / 2, 0, 0)], tono: "madera" },
    lugar: deFrente(0, y + e, e),
    capa: (i) => deFrente(0, y + (i + 1) * e, e),
  }
}

/** Un renglón que sólo trae diagonales no es un nombre. */
export const conLetras = (x: string) => !!x.replace(/[\s/]/g, "")

/** Lo que sobresalen los costados de un cajón, del canto a la ranura: medio milímetro más que el grueso, para que el puente no quede justo en el límite de la revisión. */
export const orillaCajon = (c: Ctx) => Math.max(4, c.e + 0.5, c.m.minimo)
/**
 * Caja abierta por arriba. Los costados abarcan todo y llevan las ranuras; el piso, el frente y la
 * espalda entran en ellos. Medidas de adentro: el hueco va de (0, 0) a (X, Y) y el piso queda en `z0`.
 */
export function cajon(c: Ctx, X: number, Y: number, Z: number, o: { frente?: number; perfil?: (Y: number, Z: number, F: number) => P[][]; orilla?: number } = {}) {
  const e = c.e, F = o.frente ?? Z, a = o.orilla ?? orillaCajon(c), z0 = a + e, prof = Y + 2 * e
  const tY = espigas(prof, e), tZ = espigas(Z, e), tF = espigas(F, e), lateral = prof + 2 * a
  const sil = redondear(o.perfil ? o.perfil(lateral, z0 + Z, z0 + F) : [F < Z ? [[0, 0], [lateral, 0], [lateral, z0 + Z], [a + e + Y * 0.6, z0 + Z], [0, z0 + F]] : rect(0, 0, lateral, z0 + Z)], 3)
  const costado = restarC(sil, [...ranurasX(c, tY, a, a), ...ranurasY(c, tF, a, z0), ...ranurasY(c, tZ, a + e + Y, z0)])
  const y0 = -e - a
  return {
    z0, a,
    fondo: { nombre: "Piso", corte: tabla(c, X, prof, { izq: tY, der: tY }), en: [acostada(0, -e, a)], tono: "fondo" } as Pieza2D,
    frente: { nombre: "Frente", corte: tabla(c, X, F, { izq: tF, der: tF }), en: [deFrente(0, 0, z0)], tono: "frente" } as Pieza2D,
    espalda: { nombre: "Espalda", corte: tabla(c, X, Z, { izq: tZ, der: tZ }), en: [deFrente(0, Y + e, z0)], tono: "frente" } as Pieza2D,
    costados: { nombre: "Costado", corte: costado, en: [deLado(-e, y0, 0), deLado(X, y0, 0)] } as Pieza2D,
  }
}

// ───────────────────────── Ficha ─────────────────────────
/** Renglones de piezas; el ancho crece si hay una pieza grande. */
function acomodo(piezas: Pieza2D[], sep: number): { listas: Marca[]; trazos: Trazo[]; ancho: number; alto: number } {
  const todas = piezas.flatMap((p) => Array.from({ length: p.copias ?? Math.max(1, p.en?.length ?? 1) }, (_, i) => ({ p, i, k: caja(p.corte) })))
  // de más alta a más baja se desperdicia menos; las iguales quedan juntas
  todas.sort((a, b) => b.k.y1 - b.k.y0 - (a.k.y1 - a.k.y0))
  const mayor = Math.max(...todas.map(({ k }) => k.x1 - k.x0)), total = todas.reduce((s, { k }) => s + (k.x1 - k.x0 + sep) * (k.y1 - k.y0 + sep), 0)
  const limite = Math.max(200, mayor, Math.min(1220, Math.sqrt(total * 1.6)))
  const filas: { y: number; alto: number; x: number }[] = [], trazos: Trazo[] = [], listas: Marca[] = []
  let ancho = 0, y = 0
  for (const { p, i, k } of todas) {
    const w = k.x1 - k.x0, a = k.y1 - k.y0
    let fila = filas.find((r) => r.x + w <= limite && a <= r.alto)
    if (!fila) { fila = { y, alto: a, x: 0 }; filas.push(fila); y += a + sep }
    const dx = fila.x - k.x0, dy = fila.y - k.y0
    fila.x += w + sep
    ancho = Math.max(ancho, fila.x - sep)
    const q = { nombre: i ? `${p.nombre} ${i + 1}` : p.nombre, corte: moverC(p.corte, dx, dy), grabado: moverC(p.grabado || [], dx, dy) }
    listas.push(q)
    for (const pts of q.corte) trazos.push({ pts, cerrado: true, capa: "corte" })
    for (const pts of q.grabado) trazos.push({ pts, cerrado: true, capa: "grabado" })
    for (const pts of moverC(p.lineas || [], dx, dy)) trazos.push({ pts, cerrado: false, capa: "grabado" })
    for (const pts of moverC(p.doblez || [], dx, dy)) trazos.push({ pts, cerrado: false, capa: "doblez" })
  }
  return { listas, trazos, ancho, alto: y - sep }
}

/** Con una fresa gruesa: avisa de las piezas con ranuras donde no entra y de las que se partirían. */
function revisarFresa(piezas: Pieza2D[], m: Maquina, avisos: string[]) {
  const r = m.fresa / 2
  if (!r) return
  const angostas: string[] = [], partidas: string[] = [], vistas = new Set<P[][]>()
  for (const p of piezas) {
    if (exteriores(p.corte).length > 1) partidas.push(p.nombre)
    if (vistas.has(p.corte)) continue
    vistas.add(p.corte)
    // un hueco donde no cabe
    let no = p.corte.some((q) => area(q) < 0 && !desplazarC([[...q].reverse()], -r * 0.97).length)
    // y las ranuras de la unión, que miden lo del material: son lo que se cierra al agrandar y encoger
    if (!no && m.fresa > m.espesor + 2 * m.holgura) no = desplazarC(restarC(desplazarC(desplazarC(p.corte, r * 0.98), -r * 0.98), p.corte), -(m.espesor / 2) * 0.8).length > 0
    if (no) angostas.push(p.nombre)
  }
  const cuales = (x: string[]) => { const u = [...new Set(x)]; return u.slice(0, 3).join(", ") + (u.length > 3 ? "…" : "") }
  if (partidas.length) avisos.unshift(`Salen partidas: ${cuales(partidas)}. Haz la pieza más grande o usa una fresa más delgada.`)
  if (angostas.length) avisos.unshift(`La fresa de ${r1(m.fresa)} mm no entra en algunas ranuras o huecos de: ${cuales(angostas)}. Usa una fresa más delgada.`)
}

/** La ficha que dibuja la pantalla, a partir del catálogo y de su motor. */
export function fichaDe(meta: MetaDiseno, d: Diseno2D): Ficha {
  const campos = d.secciones.flatMap((s) => s.campos.map((c) => ({ c, s })))
  const [g0, g1] = d.grueso ?? [0.7, 19]
  return {
    titulo: meta.nombre, subtitulo: meta.texto, icono: d.icono, maquina: () => meta.maquinas, inicioMaquina: d.inicioMaquina,
    inicio: Object.fromEntries(campos.map(({ c }) => [c.clave, c.ini])),
    secciones: d.secciones as Seccion[], caladoOpcional: d.caladoOpcional, letras: d.letras ?? [], plana: d.plana,
    etiquetaVista: meta.nombre, archivo: () => slugArchivo(meta.nombre), pieza: meta.nombre,
    hacer: (v, m, f, f2, figura = null): ResultadoFicha => {
      if (!(m.espesor >= g0 && m.espesor <= g1)) return fallo(`El grueso del material va de ${g0} a ${g1} mm.`)
      for (const { c, s } of campos) {
        if (c.tipo !== "numero" || !c.rango || (s.si && !s.si(v)) || (c.si && !c.si(v))) continue
        const x = numero(v[c.clave]), u = c.sufijo ?? "mm"
        if (!(x >= c.rango[0] && x <= c.rango[1])) return fallo(`${c.etiqueta}: de ${c.rango[0]} a ${c.rango[1]}${u ? ` ${u}` : ""}.`)
      }
      const avisos: string[] = [], perdidos = new Set<string>()
      try {
        const r = d.hacer(contexto(v, m, f, f2, figura, avisos, perdidos)), piezas = r.piezas.filter((p) => p.corte.length)
        if (!piezas.length) return fallo("Ajusta los valores del panel.")
        const { listas, trazos, ancho, alto } = acomodo(piezas, Math.max(6, 2 * m.fresa))
        revisarFresa(piezas, m, avisos)
        if (perdidos.size) avisos.unshift(avisoTextoDelgado(m))
        const solido: Solido = [
          ...piezas.filter((p) => p.en?.length).map((p) => ({ nombre: p.nombre, corte: p.corte, grabado: p.grabado || [], grueso: m.espesor, lugares: p.en!, tono: p.tono ?? "madera" as Tono })),
          ...(r.ajenas || []).map((a) => ({ nombre: "", corte: a.corte, grabado: a.grabado || [], grueso: a.grueso, lugares: a.en, tono: a.tono, ajena: true })),
        ]
        return { piezas: listas, dibujo: dibujo(trazos), ancho, alto, avisos: [...avisos, ...(r.avisos || [])], errores: [], datos: [["Tamaño del corte", `${r1(ancho)} × ${r1(alto)} mm`], ...(r.datos || [])], solido: solido.length ? solido : null }
      } catch (x) {
        if (x instanceof NoSale) return fallo(x.message)
        throw x
      }
    },
  }
}
