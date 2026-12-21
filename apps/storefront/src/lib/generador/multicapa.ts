// Imagen multicapa (2D Studio › Imagen): una foto, logo o dibujo se separa en 2
// a 5 tonos y cada tono es una lámina que se corta y se apila, como los
// mandalas por capas.
//
// Cómo se arma: la capa 1 es el fondo, una placa entera. Cada capa de encima
// tiene abiertos los huecos donde la imagen es más profunda, así que lo que se
// ve en el fondo es lo más oscuro (o lo más claro, si se voltea).
//
// Garantía: el material de cada capa queda SIEMPRE sobre material de la de abajo
// (los umbrales suben y la limpieza —abrir y cerrar con el mismo radio— conserva
// ese orden). Por eso las piezas sueltas se pueden pegar: nunca quedan en el aire.
//
// Todo en el navegador: la imagen no sale del equipo.
import { abrir, componentes, dilatar, erosionar, negar, puentesAIslas } from "@/lib/generador/celosiaImagen"
import { type Dibujo, type P, type Trazo, acotar, circulo, curvasATrazos, dibujo, mover, rect } from "@/lib/generador/geo2d"
import { type Imagen, curvasDeMascara, desenfocar, gris, umbralAutomatico } from "@/lib/generador/trazado"

export const CAPAS_MIN = 2
export const CAPAS_MAX = 5
export type FormaMulticapa = "imagen" | "cuadrado" | "circulo"
/** pegar = se cortan sueltas y se pegan sobre la capa de abajo (con su guía grabada) */
export type SueltasMulticapa = "pegar" | "puentes" | "quitar"
/** tonos = una capa por tono (fotos); escalones = la misma figura, cada capa con el hueco más abierto (logos y siluetas) */
export type SepararMulticapa = "auto" | "tonos" | "escalones"
export type DetalleMulticapa = "fino" | "medio" | "simple"

export type OpcionesMulticapa = {
  capas: number // 2–5
  ancho: number // mm
  forma: FormaMulticapa
  separar: SepararMulticapa
  escalon: number // mm que se abre cada capa en modo escalones
  marco: number // mm sin calar alrededor
  /** Qué tono queda hasta el fondo */
  fondo: "oscuro" | "claro"
  /** Cortes entre tonos (0–255), de menor a mayor; null = automáticos */
  umbrales: number[] | null
  /** Efecto mandala: la imagen se repite en espejo alrededor del centro. 0 = no; si no, cuántos gajos */
  gajos: number
  giro: number // grados: qué parte de la imagen toma cada gajo
  detalle: DetalleMulticapa
  minimo: number // mm: hueco o puente más angosto que la máquina corta bien
  sueltas: SueltasMulticapa
  guia: boolean // graba en la capa de abajo dónde va cada pieza suelta
  barrenos: boolean // para alinear las capas con pernos o palillos
  diametro: number // mm del barreno
}

export const MULTICAPA_INICIO: OpcionesMulticapa = {
  capas: 4,
  ancho: 250,
  forma: "imagen",
  separar: "auto",
  escalon: 4,
  marco: 12,
  fondo: "oscuro",
  umbrales: null,
  gajos: 0,
  giro: 0,
  detalle: "medio",
  minimo: 1.5,
  sueltas: "pegar",
  guia: true,
  barrenos: true,
  diametro: 3,
}

/** Una lámina, con su esquina de abajo a la izquierda en (0,0). El primer trazo es el contorno. */
export type CapaMulticapa = { numero: number; trazos: Trazo[]; huecos: number; sueltas: number }
export type ResultadoMulticapa = { capas: CapaMulticapa[]; dibujo: Dibujo; ancho: number; alto: number; umbrales: number[]; modo: "tonos" | "escalones"; avisos: string[] }

const LADO = 800 // px del lado largo del panel (detalle contra rapidez)
const PASADAS: Record<DetalleMulticapa, number> = { fino: 2, medio: 8, simple: 24 }
const SEP = 10 // mm entre láminas en el archivo

/** Cortes que separan los grises en n tonos (k-medias en el histograma). Pueden salir menos si la imagen tiene menos tonos. */
export function umbralesAutomaticos(g: Uint8Array, dentro: Uint8Array | null, n: number): number[] {
  const H = new Float64Array(256)
  let total = 0
  for (let i = 0; i < g.length; i++) if (!dentro || dentro[i]) { H[g[i]]++; total++ }
  if (!total) return []
  // arranque repartido entre el tono más oscuro y el más claro que de verdad se usan
  let min = 0, max = 255
  for (let a = 0; min < 255 && (a += H[min]) < total * 0.005; min++);
  for (let a = 0; max > 0 && (a += H[max]) < total * 0.005; max--);
  if (max - min < 8) return []
  let c = Array.from({ length: n }, (_, i) => min + ((max - min) * (i + 0.5)) / n)
  for (let v = 0; v < 60; v++) {
    const s = new Float64Array(n), k = new Float64Array(n)
    for (let t = 0; t < 256; t++) {
      if (!H[t]) continue
      let j = 0
      for (let i = 1; i < n; i++) if (Math.abs(t - c[i]) < Math.abs(t - c[j])) j = i
      s[j] += t * H[t]
      k[j] += H[t]
    }
    const nuevo = c.map((x, i) => (k[i] ? s[i] / k[i] : x))
    const mov = Math.max(...nuevo.map((x, i) => Math.abs(x - c[i])))
    c = nuevo
    if (mov < 0.1) break
  }
  c.sort((a, b) => a - b)
  const u: number[] = []
  for (let i = 1; i < n; i++) {
    const x = Math.max(1, Math.min(255, Math.round((c[i - 1] + c[i]) / 2)))
    if (!u.length || x > u[u.length - 1]) u.push(x)
  }
  return u
}

/** ¿Dibujo de dos tonos (logo, silueta)? Casi todo está pegado al tono más oscuro o al más claro. */
export function esDeDosTonos(g: Uint8Array, dentro: Uint8Array): boolean {
  let n = 0, medios = 0, min = 255, max = 0
  for (let i = 0; i < g.length; i++) if (dentro[i]) { n++; if (g[i] < min) min = g[i]; if (g[i] > max) max = g[i] }
  const a = min + (max - min) * 0.2, b = max - (max - min) * 0.2
  for (let i = 0; i < g.length; i++) if (dentro[i] && g[i] > a && g[i] < b) medios++
  return max - min > 60 && medios / Math.max(1, n) < 0.05
}

/** Gris del panel w×h: la imagen centrada y recortada para llenarlo, o repetida en gajos. */
export function muestrear(g: Uint8Array, iw: number, ih: number, w: number, h: number, gajos: number, giro: number): Uint8Array {
  const out = new Uint8Array(w * h)
  const esc = Math.min(iw / w, ih / h) // px de imagen por px de panel
  const sector = gajos > 0 ? (Math.PI * 2) / gajos : 0
  const a0 = (giro * Math.PI) / 180
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      let dx = x + 0.5 - w / 2, dy = y + 0.5 - h / 2
      if (sector) {
        const r = Math.hypot(dx, dy)
        const a = Math.atan2(dy, dx)
        const m = ((a % sector) + sector) % sector
        const b = a0 + Math.abs(m - sector / 2) // espejo: los gajos vecinos empatan sin costura
        dx = r * Math.cos(b)
        dy = r * Math.sin(b)
      }
      const u = Math.max(0, Math.min(iw - 1, iw / 2 + dx * esc - 0.5))
      const v = Math.max(0, Math.min(ih - 1, ih / 2 + dy * esc - 0.5))
      const x0 = Math.floor(u), y0 = Math.floor(v)
      const x1 = Math.min(iw - 1, x0 + 1), y1 = Math.min(ih - 1, y0 + 1)
      const fx = u - x0, fy = v - y0
      const p = g[y0 * iw + x0] * (1 - fx) + g[y0 * iw + x1] * fx
      const q = g[y1 * iw + x0] * (1 - fx) + g[y1 * iw + x1] * fx
      out[y * w + x] = Math.round(p * (1 - fy) + q * fy)
    }
  return out
}

/**
 * Contorno liso sin salirse: cada vértice que dobla poco se cambia por dos, a lo más
 * a `corte` px de él. No se usa el modo `suave` del vectorizador porque en los
 * tramos rectos largos (la orilla del marco) la curva se abomba varios milímetros.
 */
export function alisar(pts: P[], corte = 1.6): P[] {
  let p = pts
  for (let v = 0; v < 2; v++) {
    const n = p.length
    const q: P[] = []
    for (let i = 0; i < n; i++) {
      const a = p[(i - 1 + n) % n], b = p[i], c = p[(i + 1) % n]
      const la = Math.hypot(a[0] - b[0], a[1] - b[1]), lc = Math.hypot(c[0] - b[0], c[1] - b[1])
      const cos = la && lc ? ((b[0] - a[0]) * (c[0] - b[0]) + (b[1] - a[1]) * (c[1] - b[1])) / (la * lc) : 1
      if (cos > 0.9998 || cos < 0.5) { q.push(b); continue } // recta, o esquina de más de 60°
      const da = Math.min(la / 4, corte), dc = Math.min(lc / 4, corte)
      q.push([b[0] + ((a[0] - b[0]) * da) / la, b[1] + ((a[1] - b[1]) * da) / la], [b[0] + ((c[0] - b[0]) * dc) / lc, b[1] + ((c[1] - b[1]) * dc) / lc])
    }
    p = q
  }
  return p
}

/** Quita las piezas sueltas con menos de `min` píxeles (o todas, con min = Infinity). */
function quitarSueltas(m: Uint8Array, w: number, h: number, min: number): number {
  const { etiqueta, n } = componentes(m, w, h)
  if (n <= 1) return 0
  const area = new Float64Array(n + 1)
  for (let i = 0; i < etiqueta.length; i++) area[etiqueta[i]]++
  let q = 0
  for (let e = 1; e <= n; e++) if (e !== etiqueta[0] && area[e] < min) q++
  if (q) for (let i = 0; i < m.length; i++) if (m[i] && etiqueta[i] !== etiqueta[0] && area[etiqueta[i]] < min) m[i] = 0
  return q
}

export function hacerMulticapa(im: Imagen, opciones: OpcionesMulticapa, grisImagen: Uint8Array = gris(im), lado = LADO): ResultadoMulticapa {
  const avisos: string[] = []
  const o = opciones
  const N = Math.round(acotar(o.capas, CAPAS_MIN, CAPAS_MAX, 4))
  const W = acotar(o.ancho, 60, 2400, 250)
  const H = o.forma === "imagen" ? acotar((W * im.height) / im.width, 40, 2400, W) : W
  const minimo = acotar(o.minimo, 0.3, 30, 1.5)
  const pedido = acotar(o.marco, 0, 300, 12)
  const m = Math.min(Math.max(pedido, minimo, 3), Math.min(W, H) / 4)
  if (m > pedido + 0.01) avisos.push(`El marco se dejó de ${Math.round(m * 10) / 10} mm: más angosto se rompe.`)
  const gajos = o.gajos > 0 ? Math.round(acotar(o.gajos, 3, 24, 8)) : 0

  const mmpx = Math.max(W, H) / lado
  const w = Math.max(8, Math.round(W / mmpx)), h = Math.max(8, Math.round(H / mmpx))
  const R = W / 2 / mmpx - m / mmpx // radio calado del círculo, en px

  // dentro = zona de la imagen; el marco (y lo de afuera del círculo) siempre es material
  const dentro = new Uint8Array(w * h)
  const mp = m / mmpx
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++)
      dentro[y * w + x] = o.forma === "circulo" ? (Math.hypot(x + 0.5 - w / 2, y + 0.5 - h / 2) <= R ? 1 : 0) : x + 0.5 > mp && x + 0.5 < w - mp && y + 0.5 > mp && y + 0.5 < h - mp ? 1 : 0

  let tono: Uint8Array = muestrear(grisImagen, im.width, im.height, w, h, gajos, acotar(o.giro, -360, 360, 0))
  const modo = o.separar === "auto" ? (!o.umbrales && N > 2 && esDeDosTonos(tono, dentro) ? "escalones" : "tonos") : o.separar
  for (let i = 0; i < PASADAS[o.detalle]; i++) tono = desenfocar(tono, w, h)
  if (o.fondo === "claro") tono = Uint8Array.from(tono, (x) => 255 - x)

  // los umbrales se piden y se devuelven en la escala de la imagen; con el fondo claro se voltean
  const voltear = (u: number[]) => (o.fondo === "claro" ? u.map((x) => 256 - x).reverse() : u)
  const escalones = modo === "escalones"
  const cortes = o.umbrales
    ? voltear([...o.umbrales].sort((a, b) => a - b)).slice(0, escalones ? 1 : N - 1)
    : escalones ? [umbralAutomatico(tono)] : umbralesAutomaticos(tono, dentro, N)
  // máscara de cada capa de encima: huecos donde el tono queda por debajo del corte. En
  // escalones es el mismo hueco, cada vez más abierto (dilatado): también conserva el orden.
  const crudas = (escalones && cortes.length ? Array.from({ length: N - 1 }, (_, i) => i) : cortes.map(() => 0)).map((paso, i) => {
    const u = escalones ? cortes[0] : cortes[i]
    const hueco = Uint8Array.from(tono, (t, j) => (dentro[j] && t < u ? 1 : 0))
    const abierto = paso ? dilatar(hueco, w, h, (paso * acotar(o.escalon, 0.5, 60, 4)) / mmpx) : hueco
    return Uint8Array.from(abierto, (x, j) => (x && dentro[j] ? 0 : 1))
  })

  const r = minimo / 2 / mmpx
  const areaMin = Math.max(9, (2 * minimo) ** 2) / (mmpx * mmpx) // piezas más chicas no se pueden agarrar ni pegar
  const mascaras: { material: Uint8Array; sueltas: number }[] = [{ material: new Uint8Array(w * h).fill(1), sueltas: 0 }]
  let chicas = 0, puestos = 0, quitadas = 0
  for (const cruda of crudas) {
    let mat: Uint8Array = cruda
    // cerrar (quita huecos angostos) y luego abrir (quita tiras delgadas), siempre en ese
    // orden y con el mismo radio: así una capa nunca se sale de la de abajo
    mat = negar(abrir(negar(mat), w, h, r))
    mat = abrir(mat, w, h, r)
    if (o.sueltas === "quitar") quitadas += quitarSueltas(mat, w, h, Infinity)
    else chicas += quitarSueltas(mat, w, h, areaMin)
    if (o.sueltas === "puentes") puestos += puentesAIslas(mat, w, h, Math.max(r, 0.8)).puestos
    let huecos = 0, distinto = 0
    const abajo = mascaras[mascaras.length - 1].material
    for (let i = 0; i < mat.length; i++) { if (!mat[i]) huecos++; if (mat[i] !== abajo[i]) distinto++ }
    // sin huecos, o igual a la de abajo: no aporta nada
    if (!huecos || distinto < mat.length * 0.002) continue
    mascaras.push({ material: mat, sueltas: componentes(mat, w, h).n - 1 })
  }

  const contornos = (mascara: Uint8Array, capa: string): Trazo[] =>
    curvasATrazos(curvasDeMascara(mascara, w, h, { tolerancia: 0.35, manchas: 6, suave: false }), capa).map((t) => ({ ...t, pts: alisar(t.pts).map(([x, y]) => [x * mmpx, H - y * mmpx] as P) }))
  const contorno = () => (o.forma === "circulo" ? circulo(W / 2, H / 2, W / 2) : rect(0, 0, W, H, Math.min(4, m / 2)))

  // barrenos en el mismo lugar en todas las capas
  const d = acotar(o.diametro, 1, 20, 3)
  const guias: Trazo[] = []
  if (o.barrenos) {
    if (m < d + 4) avisos.push(`El marco es muy angosto para los barrenos de ${d} mm: hazlo de ${d + 4} mm o más.`)
    else if (o.forma === "circulo") for (const a of [90, 210, 330]) guias.push(circulo(W / 2 + (W / 2 - m / 2) * Math.cos((a * Math.PI) / 180), H / 2 + (W / 2 - m / 2) * Math.sin((a * Math.PI) / 180), d / 2))
    else for (const [x, y] of [[m / 2, m / 2], [W - m / 2, m / 2], [W - m / 2, H - m / 2], [m / 2, H - m / 2]] as P[]) guias.push(circulo(x, y, d / 2))
  }

  const capas: CapaMulticapa[] = mascaras.map(({ material, sueltas }, k) => {
    const huecos = contornos(negar(material), "corte")
    const trazos = [contorno(), ...guias, ...huecos]
    // Guía: la silueta de cada pieza suelta de la capa de encima, un poco más chica para que la pieza la tape
    const arriba = mascaras[k + 1]
    if (o.guia && o.sueltas === "pegar" && arriba?.sueltas) {
      const { etiqueta } = componentes(arriba.material, w, h)
      const solo = Uint8Array.from(etiqueta, (e) => (e && e !== etiqueta[0] ? 1 : 0))
      trazos.push(...contornos(erosionar(solo, w, h, Math.max(1, 0.8 / mmpx)), "grabado"))
    }
    return { numero: k + 1, trazos, huecos: huecos.length, sueltas }
  })

  if (capas.length === 1) avisos.push("La imagen casi no tiene contraste y no salió ninguna capa calada: usa otra imagen o mueve los tonos a mano.")
  else if (capas.length < N) avisos.push(`Salieron ${capas.length} capas de ${N}: ${escalones ? "los escalones ya llenaron el espacio. Baja el escalón o hazlo más grande." : "la imagen no tiene más tonos distintos a este tamaño. Prueba «Escalones», más detalle o un tamaño más grande."}`)
  if (chicas) avisos.push(`Se quitaron ${chicas} pedacitos muy chicos para cortarlos y pegarlos.`)
  if (quitadas) avisos.push(`Se quitaron ${quitadas} piezas que quedaban sueltas.`)
  if (puestos) avisos.push(`Se pusieron ${puestos} puentes para que cada capa salga de una sola pieza.`)
  const nSueltas = capas.reduce((s, c) => s + c.sueltas, 0)
  if (nSueltas) avisos.push(`${nSueltas} piezas salen sueltas: pégalas sobre la capa de abajo. Si quieres cada capa de una sola pieza, elige «Ponerles puente».`)

  // todas las láminas acomodadas, de la 1 (fondo) a la de enfrente
  const porFila = Math.min(3, capas.length)
  const filas = Math.ceil(capas.length / porFila)
  const trazos = capas.flatMap((c, i) => c.trazos.map((t) => ({ ...t, pts: mover(t.pts, (i % porFila) * (W + SEP), (filas - 1 - Math.floor(i / porFila)) * (H + SEP)) })))
  return { capas, dibujo: dibujo(trazos), ancho: W, alto: H, umbrales: voltear(cortes), modo, avisos }
}
