// De temporada (2D Studio): lo que se arma y se para solo.
//   calavera   — calavera o catrina de pie en su base, o dos que se cruzan a media madera
//   altar      — altar de Muertos en miniatura, con escalones que entran en los costados
//   adviento   — 24 cajoncitos en su cajonera, o árbol con 24 fichas que se cuelgan
//   nacimiento — portal de una pieza o figuras sueltas con su base
// Pura (sin DOM). Medidas en mm. Los dibujos son propios.
import { textoEnCaja, visible } from "./adornosApellido"
import { type Maquina, type PiezaArmada, type ResultadoArmado, MAQUINA_INICIO, avisoTextoDelgado, huecosQueCaben, noSale, r1, revisarArmada, vistaDe } from "./armada"
import { generarCaja } from "./caja"
import { type FiguraVista, acomodar } from "./calendario"
import { mortaja } from "./ensamble"
import { florecita } from "./fiestas"
import type { P } from "./geo2d"
import type { Fuente } from "./letreros"
import { baseDosPatas, conHueso, marcar, redondear } from "./marcalugares"
import { bez, caja, ccw, circulo, corazon, desplazarC, estrella, exteriores, girar, moverC, rect, restarC, unirC, unirFiguras, unirTexto } from "./poligonos"

/** Contorno simétrico: se da el lado derecho, de abajo hacia arriba. */
const simetrico = (der: P[]): P[] => ccw([...der, ...[...der].reverse().filter(([x]) => x > 1e-6).map(([x, y]) => [-x, y] as P)])
const escala = (c: P[][], k: number): P[][] => c.map((p) => p.map(([x, y]) => [x * k, y * k] as P))
const elipse = (cx: number, cy: number, rx: number, ry: number, n = 48): P[] => Array.from({ length: n }, (_, i) => { const a = (i / n) * 2 * Math.PI; return [cx + rx * Math.cos(a), cy + ry * Math.sin(a)] as P })
/** Gota con la punta en (x, y), de largo L, hacia el ángulo `a`. */
const gota = (x: number, y: number, L: number, a: number): P[] => girar([[0, 0], ...bez([0, 0], [L * 0.35, L * 0.4], [L * 0.32, L], [0, L], 10).slice(1), ...bez([0, L], [-L * 0.32, L], [-L * 0.35, L * 0.4], [0, 0], 10).slice(1, -1)], a - Math.PI / 2).map(([u, v]) => [x + u, y + v] as P)
const conDosPatas = (c: P[][], o: Maquina, sep: number, pata: number, sube: number) => unirC([...c, ...[-1, 1].map((s) => rect((s * sep) / 2 - pata / 2, -o.espesor, (s * sep) / 2 + pata / 2, sube))])
/** Tira de la base vista de frente. */
const canto = (L: number, e: number) => [rect(-L / 2, -e, L / 2, 0)]

// ───────────────────────── Calavera o catrina ─────────────────────────
export type TocadoCalavera = "ninguno" | "flores" | "sombrero"
export type OpcionesCalavera = Maquina & { modelo: "pie" | "cruzada"; tocado: TocadoCalavera; alto: number; nombre: string }
export const CALAVERA_INICIO: OpcionesCalavera = { ...MAQUINA_INICIO, calado: true, modelo: "pie", tocado: "flores", alto: 200, nombre: "Lupita" }

const CRANEO: P[] = simetrico([
  [0, 0], [22, 0], ...bez([22, 0], [30, 0], [31, 8], [31, 22], 10).slice(1), ...bez([31, 22], [32, 32], [47, 34], [47, 52], 12).slice(1), ...bez([47, 52], [47, 58], [54, 66], [54, 84], 12).slice(1), ...bez([54, 84], [54, 114], [30, 130], [0, 130], 20).slice(1),
])

export function hacerCalavera(f: Fuente, o: OpcionesCalavera): ResultadoArmado {
  const nombre = o.modelo === "pie" ? visible(o.nombre) : ""
  const { error, avisos } = revisarArmada(f, o, [nombre], [["Alto", o.alto, 80, 900]])
  if (error) return noSale(error)
  const tope = o.tocado === "flores" ? 146.8 : o.tocado === "sombrero" ? 168 : 130, k = o.alto / tope
  let solido: P[][] = [CRANEO]
  const extra: P[][][] = [] // calados del tocado
  if (o.tocado === "flores") {
    const flores = [[-46, 104, 30], [-25, 122, 34], [0, 128, 38], [25, 122, 34], [46, 104, 30]]
    solido = unirFiguras([CRANEO, ...flores.map(([x, y, w]) => florecita(x, y, w))])
    extra.push(flores.filter(([x]) => o.modelo === "pie" || x).map(([x, y, w]) => circulo(x, y, w * 0.13, 32)))
  } else if (o.tocado === "sombrero") {
    // ala ancha, copa y tres flores de un lado
    const ala = [...bez([-78, 106], [-50, 88], [50, 88], [78, 106], 24), ...bez([78, 106], [74, 124], [-74, 124], [-78, 106], 24).slice(1, -1)]
    const copa = simetrico([[0, 110], [36, 110], ...bez([36, 110], [40, 140], [34, 168], [0, 168], 16).slice(1)])
    const flores = [[-30, 122, 26], [-10, 126, 28], [12, 122, 24]]
    solido = unirFiguras([CRANEO, ala, copa, ...flores.map(([x, y, w]) => florecita(x, y, w))])
    extra.push(flores.filter(([x]) => o.modelo === "pie" || Math.abs(x) > 12).map(([x, y, w]) => circulo(x, y, w * 0.13, 32)))
    if (o.modelo === "pie") extra.push([ccw([...bez([-26, 143], [-12, 138], [12, 138], [26, 143], 14), ...bez([25, 149], [12, 144], [-12, 144], [-25, 149], 14)])])
  }
  const sil = escala(unirC(solido), k)
  const par = (g: (s: 1 | -1) => P[][]) => [...g(1), ...g(-1)].map(ccw)
  const ojo = (s: 1 | -1) => [florecita(s * 21, 66, 31)]
  const grupos: P[][][] = [
    par(ojo),
    [ccw(corazon(0, 45, 13).map(([x, y]) => [x, 90 - y] as P))],
    [-2, -1, 0, 1, 2].map((i) => redondear([rect(i * 8.4 - 2.7, 10, i * 8.4 + 2.7, 23)], 2.2)[0]),
    [estrella(0, 99, 11, 5, 8)],
    par((s) => [gota(s * 13, 92, 17, Math.PI / 2 - s * 0.95)]),
    par((s) => [gota(s * 41, 82, 14, Math.PI / 2 + s * 0.25)]),
    par((s) => [circulo(s * 38, 44, 2.6, 24)]),
    ...(o.tocado === "flores" ? [] : [[gota(0, 113, 11, Math.PI / 2)]]),
    par((s) => [circulo(s * 12, 86, 1.9, 24), circulo(s * 24, 90, 1.9, 24)]),
    ...extra,
  ]
  const e = o.espesor, ranura = e + 2 * o.holgura
  if (o.modelo === "cruzada") {
    // dos iguales que se cruzan: una se abre desde abajo y la otra desde arriba; el centro va libre
    const alma = rect(-ranura / 2, -1, ranura / 2, o.alto + 1), Y = caja(sil).y1
    const { huecos } = huecosQueCaben(sil, escalaGrupos(grupos, k), o.minimo, [alma])
    const abre = (y0: number, y1: number, abajo: boolean): P[] => mortaja(-ranura / 2, abajo ? y0 - 20 : y0, ranura / 2, abajo ? y1 : y1 + 20, o.fresa / 2, conHueso(o))
    const cuerpo = o.calado ? restarC(sil, huecos) : sil, grabado = o.calado ? [] : huecos
    const piezas: PiezaArmada[] = [
      { nombre: "Calavera, ranura abajo", corte: restarC(cuerpo, [abre(0, Y / 2 + o.holgura, true)]), grabado },
      { nombre: "Calavera, ranura arriba", corte: restarC(cuerpo, [abre(Y / 2 - o.holgura, Y, false)]), grabado },
    ]
    if (piezas.some((p) => exteriores(p.corte).length !== 1)) return noSale("Con ese tamaño la calavera queda en partes: hazla más alta.")
    avisos.push(`Las dos se cruzan a media madera por su ranura y se paran solas. Si tu material no mide ${r1(e)} mm, cámbialo arriba para que entren justas.`)
    if (o.fresa > ranura) avisos.push(`La fresa de ${r1(o.fresa)} mm no cabe en la ranura de ${r1(ranura)} mm: usa una más delgada.`)
    return { ...acomodar(piezas, avisos), vista: vistaDe([{ tono: "frente", pts: cuerpo }, { tono: "tinta", pts: grabado }, { tono: "madera", pts: [rect(-e / 2, 0, e / 2, Y)] }]) }
  }
  const { huecos, fuera } = huecosQueCaben(sil, escalaGrupos(grupos, k), o.minimo)
  if (fuera && o.calado) avisos.push("Los detalles más chicos no los puede cortar tu máquina a este tamaño y se quitaron. Más alta salen todos.")
  const pata = Math.max(10, 2.5 * o.minimo, 11 * k), sep = Math.max(pata * 1.7, 30 * k)
  const cuerpo = conDosPatas(o.calado ? restarC(sil, huecos) : sil, o, Math.min(sep, 44 * k - pata), pata, 3 * k)
  const s = Math.min(sep, 44 * k - pata)
  if (s < pata + 2 * o.minimo) return noSale("Con ese tamaño no caben las dos patas: hazla más alta.")
  const L = Math.round(Math.max(110 * k, s + pata + 24)), D = Math.round(Math.max(60, 62 * k)), perdidos = new Set<string>()
  // el nombre va en la base, delante de la calavera
  const m = Math.max(5, o.minimo * 1.5), tx = nombre ? unirTexto(textoEnCaja(f, nombre, { x0: -L / 2 + 2 * m, x1: L / 2 - 2 * m, y0: m, y1: D / 2 - e / 2 - m }).pts) : []
  const base = marcar("Base", baseDosPatas(L, D, s, pata, e, o.holgura, o), [tx], [], o, perdidos)
  if (perdidos.size) avisos.push(avisoTextoDelgado(o))
  avisos.push(`Las dos patas entran en las ranuras de la base. Si tu material no mide ${r1(e)} mm, cámbialo arriba para que entren justas.`)
  const frente: PiezaArmada = { nombre: "Calavera", corte: cuerpo, grabado: o.calado ? [] : huecos }
  if (exteriores(frente.corte).length !== 1) return noSale("Con ese tamaño la calavera queda en partes: hazla más alta.")
  return { ...acomodar([frente, base], avisos), vista: vistaDe([{ tono: "frente", pts: frente.corte }, { tono: "tinta", pts: frente.grabado }, { tono: "madera", pts: canto(L, e) }]) }
}
const escalaGrupos = (g: P[][][], k: number) => g.map((x) => escala(x, k))

// ───────────────────────── Altar de Muertos ─────────────────────────
export type OpcionesAltar = Maquina & { niveles: number; ancho: number; /** alto y fondo de cada escalón */ alto: number; fondo: number; nombre: string; motivo: "calaveras" | "flores" | "rombos" }
export const ALTAR_INICIO: OpcionesAltar = { ...MAQUINA_INICIO, calado: true, niveles: 3, ancho: 240, alto: 45, fondo: 55, nombre: "Abuela Carmen", motivo: "calaveras" }

export function medidasAltar(o: OpcionesAltar) {
  const e = o.espesor, n = Math.round(o.niveles), orilla = Math.max(4, e * 1.2) // lo que sobresale el costado
  return { e, n, orilla, dentro: o.ancho - 2 * e, F: n * o.fondo, H: n * o.alto }
}

export function hacerAltar(f: Fuente, o: OpcionesAltar): ResultadoArmado {
  const nombre = visible(o.nombre)
  const { error, avisos } = revisarArmada(f, o, [nombre], [["Ancho", o.ancho, 120, 900], ["Alto del escalón", o.alto, 25, 200], ["Fondo del escalón", o.fondo, 25, 250]], [2, 12])
  if (error) return noSale(error)
  if (!(o.niveles >= 2 && o.niveles <= 7)) return noSale("El altar lleva de 2 a 7 niveles.")
  const { e, n, orilla, dentro: W, F, H } = medidasAltar(o), h = o.holgura
  if (o.alto < 4 * e + 2 * orilla || o.fondo < 5 * e + 2 * orilla) return noSale(`Con material de ${r1(e)} mm el escalón pide al menos ${Math.ceil(4 * e + 2 * orilla)} mm de alto y ${Math.ceil(5 * e + 2 * orilla)} de fondo.`)
  // costado: x = fondo (0 al frente), y = alto
  const escalera: P[] = [[0, 0], [F, 0], [F, H]]
  for (let i = n; i >= 1; i--) { escalera.push([(i - 1) * o.fondo, i * o.alto]); if (i > 1) escalera.push([(i - 1) * o.fondo, (i - 1) * o.alto]) }
  const caja_ = (x0: number, y0: number, x1: number, y1: number) => mortaja(x0 - h, y0 - h, x1 + h, y1 + h, o.fresa / 2, conHueso(o))
  const mortajas: P[][] = [], repisas: PiezaArmada[] = [], frentes: PiezaArmada[] = []
  const lengua = Math.min(30, o.fondo * 0.45), lenguaF = Math.min(24, (o.alto - e) * 0.45)
  // la repisa del nivel i, y su frente que la sostiene
  const vistaF: P[][] = [], vistaR: P[][] = []
  const muestra = frenteDecorado(o, W, o.alto - e)
  for (let i = 1; i <= n; i++) {
    const y = i * o.alto - orilla, x0 = (i - 1) * o.fondo + orilla, fondo = i < n ? o.fondo : o.fondo - 2 * orilla
    const xm = x0 + fondo / 2
    mortajas.push(caja_(xm - lengua / 2, y - e, xm + lengua / 2, y))
    const Dr = fondo
    const repisa = unirC([rect(0, 0, W, Dr), rect(-e, Dr / 2 - lengua / 2, W + e, Dr / 2 + lengua / 2)])
    // la de arriba lleva dos ranuras para el arco
    const sepA = W * 0.55, pataA = Math.max(14, W * 0.12)
    const arcoY = Dr - Math.max(3, e) - e
    repisas.push({ nombre: `Repisa ${i}`, corte: i < n ? repisa : restarC(repisa, [-1, 1].map((s) => caja_(W / 2 + (s * sepA) / 2 - pataA / 2, arcoY, W / 2 + (s * sepA) / 2 + pataA / 2, arcoY + e))), grabado: [] })
    const y0 = i === 1 ? 0 : (i - 1) * o.alto - orilla, alto = y - e - y0, ym = y0 + alto / 2
    mortajas.push(caja_(x0, ym - lenguaF / 2, x0 + e, ym + lenguaF / 2))
    const m = i === 1 ? frenteDecorado(o, W, alto) : muestra
    const cuerpo = unirC([...m.corte, rect(-e, alto / 2 - lenguaF / 2, 0.5, alto / 2 + lenguaF / 2), rect(W - 0.5, alto / 2 - lenguaF / 2, W + e, alto / 2 + lenguaF / 2)])
    frentes.push({ nombre: `Frente ${i}`, corte: cuerpo, grabado: m.grabado })
    vistaF.push(...moverC(m.corte, 0, y0)); vistaR.push(rect(0, y - e, W, y))
  }
  // el arco de arriba, con cempasúchil alrededor
  const Wa = W * 0.86, Ha = Math.max(o.alto * 1.7, Wa * 0.62), ra = Wa / 2, fl = Math.max(14, Wa * 0.13)
  const medio = Array.from({ length: 41 }, (_, i) => { const a = (i / 40) * Math.PI; return [ra * 0.9 * Math.cos(a), Ha * 0.42 + Ha * 0.5 * Math.sin(a)] as P })
  const panel = [[-ra * 0.9, 0], [ra * 0.9, 0], ...medio] as P[]
  const centros = Array.from({ length: 9 }, (_, i) => { const a = ((i + 0.5) / 9) * Math.PI; return [ra * 0.9 * Math.cos(a), Ha * 0.42 + Ha * 0.5 * Math.sin(a)] as P })
  const perdidos = new Set<string>()
  const silArco = unirFiguras([panel, ...centros.map(([x, y]) => florecita(x, y, fl))])
  const hn = Ha * 0.2, mx = ra * 0.9 - Math.max(6, o.minimo * 2)
  const tx = nombre ? unirTexto(textoEnCaja(f, nombre, { x0: -mx, x1: mx, y0: Ha * 0.1, y1: Ha * 0.1 + hn }).pts) : []
  const wc = Math.min(Wa * 0.32, Ha * 0.46), yc = Ha * 0.6
  const adornos = huecosQueCaben(silArco, [contornoCalavera(0, yc, wc).map(ccw), [1, -1].map((q) => florecita(q * Wa * 0.27, yc - wc * 0.12, wc * 0.52)), [1, -1].flatMap((q) => [gota(q * Wa * 0.15, yc + wc * 0.42, wc * 0.3, Math.PI / 2 - q * 0.9)]).map(ccw), centros.map(([x, y]) => circulo(x, y, fl * 0.12, 24))], o.minimo)
  const deTexto = marcar("Arco", silArco, [tx], [], o, perdidos)
  if (perdidos.size) avisos.push(avisoTextoDelgado(o))
  const sepA = W * 0.55, pataA = Math.max(14, W * 0.12)
  const arco: PiezaArmada = { nombre: "Arco", corte: conDosPatas(o.calado ? restarC(deTexto.corte, adornos.huecos) : deTexto.corte, o, sepA, pataA, 2), grabado: o.calado ? [] : [...deTexto.grabado, ...adornos.huecos] }
  const costado: PiezaArmada = { nombre: "Costado", corte: restarC([ccw(escalera)], mortajas), grabado: [] }
  const piezas = [costado, { ...costado, nombre: "Costado 2" }, ...repisas, ...frentes, arco]
  if (piezas.some((p) => exteriores(p.corte).length !== 1)) return noSale("Con esas medidas una pieza queda en partes: haz los escalones más grandes.")
  avisos.push("Primero mete todas las lengüetas en un costado, luego pon el otro. El arco entra al final, en las dos ranuras de la repisa de arriba.", `Si tu material no mide ${r1(e)} mm, cámbialo arriba: todas las ranuras se ajustan.`)
  const X = o.ancho / 2 - e, top = H - orilla
  return {
    ...acomodar(piezas, avisos, Math.max(600, F * 2 + 20)),
    vista: vistaDe([
      { tono: "frente", pts: moverC(arco.corte.map((p) => p), 0, top) }, { tono: "tinta", pts: moverC(arco.grabado, 0, top) },
      { tono: "tinta", pts: [rect(-X, 0, X, top - e)] },
      { tono: "frente", pts: moverC(vistaF, -X, 0) }, { tono: "madera", pts: [...moverC(vistaR, -X, 0), rect(-X - e, 0, -X, H), rect(X, 0, X + e, H)] },
      { tono: "tinta", pts: frentes.flatMap((p, i) => moverC(p.grabado, -X, i === 0 ? 0 : i * o.alto - orilla)) },
    ]),
    datos: [["Armado", `${Math.round(o.ancho)} × ${Math.round(F)} × ${Math.round(top + Ha)} mm`]],
  }
}
/** Frente de un escalón (de 0 a W, de 0 a alto) con su hilera de papel picado. */
function frenteDecorado(o: OpcionesAltar, W: number, alto: number): { corte: P[][]; grabado: P[][] } {
  const sil = [rect(0, 0, W, alto)], w = Math.min(alto * 0.6, W / 4), n = Math.max(2, Math.floor((W - 12) / (w * 1.45))), paso = W / n
  const cy = alto / 2, grupos: P[][][] = []
  const pon = (g: (x: number) => P[][]) => grupos.push(Array.from({ length: n }, (_, i) => g((i + 0.5) * paso)).flat().map(ccw))
  if (o.motivo === "calaveras") pon((x) => contornoCalavera(x, cy, w))
  else if (o.motivo === "flores") pon((x) => [florecita(x, cy, w)])
  else pon((x) => [[[x, cy - w / 2], [x + w / 2, cy], [x, cy + w / 2], [x - w / 2, cy]]])
  grupos.push(Array.from({ length: n - 1 }, (_, i) => (i + 1) * paso).flatMap((x) => [circulo(x, cy + w * 0.3, w * 0.07, 20), circulo(x, cy - w * 0.3, w * 0.07, 20)]))
  const { huecos } = huecosQueCaben(sil, grupos, o.minimo)
  return o.calado ? { corte: restarC(sil, huecos), grabado: [] } : { corte: sil, grabado: huecos }
}
/** La calaverita calada: se quitan ojos, nariz y dientes, no la silueta (quedaría suelta). */
const contornoCalavera = (x: number, y: number, w: number): P[][] => {
  const R = w / 2
  return [circulo(x - R * 0.42, y + R * 0.1, R * 0.3, 28), circulo(x + R * 0.42, y + R * 0.1, R * 0.3, 28), corazon(x, y - R * 0.38, R * 0.32).map(([a, b]) => [a, 2 * (y - R * 0.38) - b] as P), ...[-1, 0, 1].map((i) => rect(x + i * R * 0.34 - R * 0.09, y - R * 0.98, x + i * R * 0.34 + R * 0.09, y - R * 0.66))]
}

// ───────────────────────── Calendario de adviento ─────────────────────────
export type OpcionesAdviento = Maquina & {
  modelo: "cajonera" | "arbol"
  columnas: number
  /** cajonera: hueco de cada cajoncito; árbol: diámetro de la ficha */
  tam: number
  fondo: number
  revueltos: boolean
}
export const ADVIENTO_INICIO: OpcionesAdviento = { ...MAQUINA_INICIO, modelo: "cajonera", columnas: 6, tam: 50, fondo: 50, revueltos: false }
/** Los 24 números; revueltos, siempre en el mismo orden para que el archivo no cambie solo. */
export function numerosAdviento(revueltos: boolean): number[] {
  const n = Array.from({ length: 24 }, (_, i) => i + 1)
  if (!revueltos) return n
  let s = 12
  for (let i = 23; i > 0; i--) { s = (s * 1103515245 + 12345) % 2147483648; const j = s % (i + 1); [n[i], n[j]] = [n[j], n[i]] }
  return n
}

export function hacerAdviento(f: Fuente, o: OpcionesAdviento): ResultadoArmado {
  const arbol = o.modelo === "arbol"
  const { error, avisos } = revisarArmada(f, o, ["1234567890"], arbol ? [["Diámetro de la ficha", o.tam, 30, 120]] : [["Cajoncito", o.tam, 35, 120], ["Fondo", o.fondo, 30, 150]], arbol ? [0.7, 12] : [2, 6])
  if (error) return noSale(error)
  if (!arbol && o.fresa) return noSale("Los cajoncitos se cortan con láser. Con router elige el árbol con fichas.")
  return arbol ? arbolAdviento(f, o, avisos) : cajoneraAdviento(f, o, avisos)
}
/** Un número con la misma altura que los demás. */
const cifra = (f: Fuente, n: number, cx: number, cy: number, w: number, h: number): P[][] => {
  const patron = caja(textoEnCaja(f, "24", { x0: -w / 2, x1: w / 2, y0: -h / 2, y1: h / 2 }).pts), alto = patron.y1 - patron.y0
  return unirTexto(moverC(textoEnCaja(f, String(n), { x0: -w / 2, x1: w / 2, y0: -alto / 2, y1: alto / 2 }).pts, cx, cy))
}

function cajoneraAdviento(f: Fuente, o: OpcionesAdviento, avisos: string[]): ResultadoArmado {
  const t = o.espesor, cols = Math.round(o.columnas)
  if (![3, 4, 6, 8].includes(cols)) return noSale("Los 24 cajoncitos van en 3, 4, 6 u 8 columnas.")
  const fil = 24 / cols, W = cols * o.tam + (cols + 1) * t, H = fil * o.tam + (fil + 1) * t
  // las repisas y divisiones se cruzan a media madera; una tapa cierra atrás
  const rejilla = generarCaja({ tipo: "separadores", ancho: W, fondo: H, alto: o.fondo + 2, espesor: t, dedo: 0, kerf: 0, fresa: 0, medidas: "exteriores", columnas: cols, filas: fil, muescas: false })
  const juego = 1.2, c = o.tam - juego
  const cajon = generarCaja({ tipo: "abierta", ancho: c, fondo: o.fondo, alto: c, espesor: t, dedo: 0, kerf: 0, fresa: 0, medidas: "exteriores", tapa: false })
  const malo = rejilla.errores[0] || cajon.errores[0]
  if (malo) return noSale(malo)
  const piezas: PiezaArmada[] = [{ nombre: "Tapa de atrás", corte: [rect(0, 0, W, H)], grabado: [] }, ...rejilla.piezas.map((p) => ({ nombre: p.nombre, corte: [ccw(p.contorno as P[]), ...(p.huecos || []).map((q) => ccw(q as P[]).reverse())], grabado: [] as P[][] }))]
  const nums = numerosAdviento(o.revueltos)
  const iFrente = cajon.piezas.findIndex((p) => /frente/i.test(p.nombre))
  const frente = cajon.piezas[iFrente], uña = Math.min(9, c * 0.16)
  const figuras: FiguraVista[] = [{ tono: "madera", pts: [rect(0, 0, W, H)] }]
  const frentes: P[][] = [], tinta: P[][] = []
  nums.forEach((n, i) => {
    const corteF = restarC([ccw(frente.contorno as P[])], [circulo(frente.ancho / 2, frente.alto, uña, 32)])
    const g = cifra(f, n, frente.ancho / 2, (frente.alto - uña) / 2, c * 0.62, c * 0.46)
    cajon.piezas.forEach((p, j) => piezas.push(j === iFrente ? { nombre: `Frente ${n}`, corte: corteF, grabado: g } : { nombre: `${p.nombre} ${n}`, corte: [ccw(p.contorno as P[])], grabado: [] }))
    const x = t + (i % cols) * (o.tam + t) + juego / 2, y = H - (Math.floor(i / cols) + 1) * (o.tam + t) + juego / 2
    frentes.push(...moverC(restarC([rect(0, 0, c, c)], [circulo(c / 2, c, uña, 32)]), x, y))
    tinta.push(...cifra(f, n, x + c / 2, y + (c - uña) / 2, c * 0.62, c * 0.46))
  })
  figuras.push({ tono: "frente", pts: frentes }, { tono: "tinta", pts: tinta })
  avisos.push("Arma primero la rejilla cruzando las tiras, pégale la tapa de atrás y luego arma los 24 cajoncitos.", `Los cajoncitos llevan ${r1(juego)} mm de juego para que corran. Prueba uno antes de cortar los 24.`, `Por dentro cada uno mide ${Math.floor(c - 2 * t)} × ${Math.floor(o.fondo - 2 * t)} × ${Math.floor(c - t)} mm: cabe un chocolate o una nota.`)
  return { ...acomodar(piezas, avisos, Math.max(600, W + 10), 4), vista: vistaDe(figuras), datos: [["Armado", `${Math.round(W)} × ${Math.round(H)} × ${Math.round(o.fondo + 2 + t)} mm`]] }
}

const FILAS_ARBOL = [1, 2, 3, 5, 6, 7]
function arbolAdviento(f: Fuente, o: OpcionesAdviento, avisos: string[]): ResultadoArmado {
  const D = o.tam, p = D * 1.18, gancho = Math.max(3, o.minimo), n = FILAS_ARBOL.length, e = o.espesor
  // la silueta sigue a las filas: tres faldones con picos
  const alto = n * p + D * 0.9, medio = (i: number) => (FILAS_ARBOL[i] * p) / 2 + D * 0.35
  const tronco = D * 0.75, der: P[] = [[0, 0], [D * 0.6, 0], [D * 0.6, tronco], [medio(5) + D * 0.35, tronco]]
  const y = (i: number) => tronco + (n - i) * p // techo de la fila i
  der.push([medio(4) * 0.93, y(4)], [medio(3) + D * 0.55, y(4)], [medio(2) * 0.98, y(2)], [medio(1) + D * 0.6, y(2)], [D * 0.42, y(0) + D * 0.3], [0, tronco + alto])
  const picos = redondear([simetrico(der)], Math.min(5, D * 0.08))
  const arriba = caja(picos).y1, est = estrella(0, arriba + D * 0.12, D * 0.55, D * 0.24, 5)
  let arbol = unirC([...picos, est])
  const nums = numerosAdviento(o.revueltos), fichas: PiezaArmada[] = [], perdidos = new Set<string>()
  const cuelga: P[][] = [], vistaFichas: P[][] = [], vistaTinta: P[][] = []
  const mDisco = Math.max(2, o.minimo), yh = D / 2 - gancho / 2 - mDisco
  let k = 0
  FILAS_ARBOL.forEach((cuantas, i) => {
    for (let j = 0; j < cuantas; j++) {
      const x = (j - (cuantas - 1) / 2) * p, cy = y(i) - p / 2 + D * 0.02, num = nums[k++]
      cuelga.push(circulo(x, cy + yh, gancho / 2, 24))
      const z = D * 0.5, yt = -gancho / 2 - mDisco * 0.4
      const ficha = marcar(`Ficha ${num}`, restarC([circulo(0, 0, D / 2, 96)], [circulo(0, yh, gancho / 2, 24)]), [cifra(f, num, 0, yt, z * 1.15, z * 0.85)], [], o, perdidos)
      fichas.push(ficha)
      vistaFichas.push(...moverC(ficha.corte, x, cy)); vistaTinta.push(...moverC(ficha.grabado, x, cy))
    }
  })
  arbol = restarC(arbol, cuelga)
  const pata = Math.max(10, 2.5 * o.minimo, D * 0.28), sep = Math.max(pata * 1.7, D * 0.75), s = Math.min(sep, 1.2 * D - pata)
  if (s < pata + 2 * o.minimo) return noSale("Con ese tamaño no caben las dos patas: haz las fichas más grandes.")
  if (perdidos.size) return noSale(`Los números quedan de menos de ${r1(o.minimo)} mm, lo mínimo de tu máquina: haz las fichas más grandes o usa una letra más gruesa.`)
  const conPatas = conDosPatas(arbol, o, s, pata, 3), L = Math.round(D * 3.4), fondoB = Math.round(Math.max(80, D * 2.2))
  const base: PiezaArmada = { nombre: "Base", corte: baseDosPatas(L, fondoB, s, pata, e, o.holgura, o), grabado: [] }
  avisos.push(`Cada ficha se cuelga de su barreno de ${r1(gancho)} mm con un ganchito o un listón. Detrás puedes colgar un dulce por día.`, `Las dos patas entran en las ranuras de la base. Si tu material no mide ${r1(e)} mm, cámbialo arriba para que entren justas.`)
  const H = caja(conPatas).y1
  if (H / e > 180) avisos.push(`Para ${Math.round(H)} mm de alto conviene material de ${Math.ceil(H / 180)} mm o más grueso: así no se dobla.`)
  return {
    ...acomodar([{ nombre: "Árbol", corte: conPatas, grabado: [] }, base, ...fichas], avisos, Math.max(600, 8 * p)),
    vista: vistaDe([{ tono: "madera", pts: arbol }, { tono: "tinta", pts: vistaFichas.length && o.calado ? FILAS_ARBOL.flatMap((c, i) => Array.from({ length: c }, (_, j) => circulo((j - (c - 1) / 2) * p, y(i) - p / 2 + D * 0.02, D / 2 - 0.3, 48))) : [] }, { tono: "frente", pts: vistaFichas }, { tono: "tinta", pts: vistaTinta }, { tono: "madera", pts: canto(L, e) }]),
    datos: [["Armado", `${Math.round(caja(arbol).x1 * 2)} × ${Math.round(H)} mm`]],
  }
}

// ───────────────────────── Nacimiento ─────────────────────────
export type OpcionesNacimiento = Maquina & { modelo: "portal" | "figuras"; /** portal: ancho; figuras: alto de San José */ tam: number; texto: string; reyes: boolean; angel: boolean; oveja: boolean }
export const NACIMIENTO_INICIO: OpcionesNacimiento = { ...MAQUINA_INICIO, modelo: "portal", tam: 260, texto: "Familia Rivera", reyes: true, angel: true, oveja: true }
type Figura = { nombre: string; sil: P[][]; det: P[][][]; ancho: number }

/** Una línea gruesa que se puede cortar o grabar. */
const pliegue = (a: P, b: P, c: P, d: P, g: number): P[] => { const l = bez(a, b, c, d, 14); return ccw([...l.map(([x, y]) => [x - g / 2, y] as P), ...[...l].reverse().map(([x, y]) => [x + g / 2, y] as P)]) }
// Figuras propias, con San José de 100 de alto y el piso en y = 0
const JOSE: Figura = {
  nombre: "San José", ancho: 50,
  sil: unirFiguras([
    simetrico([[0, 0], [21, 0], ...bez([21, 0], [22, 30], [19, 58], [11, 70], 16).slice(1), [0, 74]]), circulo(0, 80, 13), simetrico([[0, 94], ...bez([0, 94], [10, 95], [15, 88], [15, 78], 10).slice(1), [14, 66], [0, 64]]),
    // brazo y bastón
    [[14, 52], [27, 47], [28, 53], [13, 62]], rect(24.5, 0, 29, 84), ...exteriores(restarC([circulo(22.6, 84, 6.4)], [circulo(22.6, 84, 2), rect(10, 70, 24.5, 84)])),
  ]),
  det: [[elipse(0, 80, 8, 8.6)], [pliegue([-9, 5], [-9, 25], [-7, 45], [-3, 60], 2.6)], [pliegue([8, 5], [9, 20], [8, 32], [5, 44], 2.6)]],
}
const MARIA: Figura = {
  nombre: "María", ancho: 50,
  sil: unirFiguras([simetrico([[0, 0], [25, 0], ...bez([25, 0], [25, 18], [20, 36], [15, 48], 16).slice(1), ...bez([15, 48], [16, 60], [15, 76], [0, 76], 16).slice(1)])]),
  det: [[elipse(0, 60, 7.6, 8.4)], [pliegue([-13, 4], [-13, 20], [-9, 34], [-1.5, 44], 2.6), pliegue([13, 4], [13, 20], [9, 34], [1.5, 44], 2.6)].map(ccw), [corazon(0, 22, 9)]],
}
const NINO: Figura = {
  nombre: "Niño Jesús", ancho: 46,
  sil: unirFiguras([
    // pesebre: patas en equis y cajón
    [[-20, 0], [-14, 0], [16, 22], [10, 22]], [[20, 0], [14, 0], [-16, 22], [-10, 22]], [[-18, 15], [18, 15], [22, 26], [-22, 26]],
    elipse(4, 28, 15, 7), circulo(-11, 32, 7.5), ...exteriores([estrella(-11, 32, 12, 9, 12)]),
  ]),
  det: [[circulo(-11, 32, 4.6)], [pliegue([3, 26], [6, 28], [8, 30], [9, 32], 2.2)]],
}
const rey = (nombre: string, dona: "cofre" | "copa" | "jarra"): Figura => {
  const don: P[][] = dona === "cofre" ? [rect(15, 40, 29, 49), elipse(22, 49, 7, 4)] : dona === "copa" ? [[[17, 52], [29, 52], [25, 44], [21, 44]], rect(21.8, 39, 24.2, 45), rect(18, 38, 28, 40.5)] : [elipse(22, 44, 6.5, 7), rect(19.8, 49, 24.2, 55), rect(18, 54, 26, 57)]
  return {
    nombre, ancho: 52,
    sil: unirFiguras([simetrico([[0, 0], [23, 0], ...bez([23, 0], [22, 28], [18, 54], [11, 66], 16).slice(1), [0, 70]]), circulo(0, 75, 12), [[-11, 82], [11, 82], [13, 97], [6.5, 90], [0, 99], [-6.5, 90], [-13, 97]], [[8, 46], [20, 38], [22, 44], [12, 58]], ...don]),
    det: [[elipse(0, 74, 7.4, 6.4)], [pliegue([-10, 5], [-10, 24], [-8, 40], [-4, 56], 2.6)], [circulo(3, 14, 2), circulo(3, 26, 2), circulo(3, 38, 2)]],
  }
}
const ANGEL: Figura = {
  nombre: "Ángel", ancho: 62,
  sil: unirFiguras([
    simetrico([[0, 0], [19, 0], ...bez([19, 0], [18, 22], [13, 40], [9, 50], 14).slice(1), [0, 54]]), circulo(0, 60, 11),
    ...[1, -1].map((s) => ccw([[s * 5, 30], ...bez([s * 5, 30], [s * 22, 24], [s * 34, 40], [s * 31, 66], 14).slice(1), ...bez([s * 31, 66], [s * 22, 62], [s * 12, 56], [s * 5, 50], 12).slice(1)] as P[])),
    // aureola pegada a la cabeza
    ...exteriores([elipse(0, 73, 9.5, 3.6)]), rect(-2.4, 68, 2.4, 73),
  ]),
  det: [[elipse(0, 59.5, 6.8, 6.8)], [pliegue([-8, 5], [-8, 18], [-6, 28], [-2, 38], 2.6), pliegue([8, 5], [8, 18], [6, 28], [2, 38], 2.6)].map(ccw), [1, -1].map((s) => gota(s * 14, 41, 17, Math.PI / 2 - s * 0.7))],
}
const OVEJA: Figura = {
  nombre: "Oveja", ancho: 44,
  sil: unirFiguras([rect(-12, 0, -7.5, 14), rect(5, 0, 9.5, 14), ...[[-13, 17, 7], [-15, 25, 7], [-7, 31, 7.5], [3, 32, 7.5], [11, 27, 7], [11, 18, 7], [0, 15, 8], [-2, 23, 10]].map(([x, y, r]) => circulo(x, y, r, 32)), elipse(19, 29, 7, 5.4), elipse(14, 35, 4, 2.4)]),
  det: [[circulo(20, 30, 1.7)], [corazon(-2, 23, 9)]],
}

export function hacerNacimiento(f: Fuente, o: OpcionesNacimiento): ResultadoArmado {
  const portal = o.modelo === "portal", texto = portal ? visible(o.texto) : ""
  const { error, avisos } = revisarArmada(f, o, [texto], [[portal ? "Ancho" : "Alto de San José", o.tam, portal ? 150 : 60, portal ? 1200 : 900]])
  if (error) return noSale(error)
  let quitados = 0
  const detallar = (sil: P[][], det: P[][][], nombre: string): PiezaArmada => {
    const { huecos, fuera } = huecosQueCaben(sil, det, o.minimo)
    if (o.calado) quitados += fuera
    return o.calado ? { nombre, corte: restarC(sil, huecos), grabado: [] } : { nombre, corte: sil, grabado: det.flat() }
  }
  const avisoDet = () => { if (quitados) avisos.push("Los detalles más chicos no los puede cortar tu máquina a este tamaño y se quitaron. Más grande salen todos.") }
  const avisoBase = `Las dos patas entran en las ranuras de la base. Si tu material no mide ${r1(o.espesor)} mm, cámbialo arriba para que entren justas.`

  if (portal) {
    // casita de 200 de ancho: piso, postes, techo de dos aguas, estrella y la Sagrada Familia
    const k = o.tam / 200, hb = texto ? 24 : 12, g = Math.max(8, (o.minimo * 1.5) / k)
    const techo: P[] = [[-100, 104 + hb], [0, 158 + hb], [100, 104 + hb], [100, 104 + hb - g * 1.25], [0, 158 + hb - g * 1.25], [-100, 104 + hb - g * 1.25]]
    const pon = (x: Figura, dx: number, e = 1) => ({ sil: moverC(escala(x.sil, e), dx, hb - 1), det: x.det.map((q) => moverC(escala(q, e), dx, hb - 1)) })
    const fam = [pon(JOSE, -50, 0.98), pon(MARIA, 47, 1.02), pon(NINO, -1, 0.9)]
    const sil = escala(unirFiguras([rect(-100, 0, 100, hb), rect(-92, 0, -92 + g, 112 + hb), rect(92 - g, 0, 92, 112 + hb), techo, estrella(0, 163 + hb, 19, 8, 5), ...fam.flatMap((x) => x.sil)]), k)
    const perdidos = new Set<string>(), m = Math.max(3 * k, o.minimo)
    const tx = texto ? unirTexto(textoEnCaja(f, texto, { x0: -84 * k, x1: 84 * k, y0: m, y1: (hb - 2) * k - m }).pts) : []
    const p = detallar(sil, escalaGrupos(fam.flatMap((x) => x.det), k), "Portal")
    const conTexto = marcar("Portal", p.corte, [tx], [], o, perdidos)
    if (perdidos.size) avisos.push(avisoTextoDelgado(o))
    avisoDet()
    const pata = Math.max(12, 2.5 * o.minimo, 16 * k), sep = 110 * k, L = Math.round(200 * k), D = Math.round(Math.max(60, 60 * k))
    const pieza: PiezaArmada = { nombre: "Portal", corte: conDosPatas(conTexto.corte, o, sep, pata, 2), grabado: [...p.grabado, ...conTexto.grabado] }
    if (exteriores(pieza.corte).length !== 1) return noSale("Con ese tamaño el portal queda en partes: hazlo más grande.")
    avisos.push(avisoBase)
    return {
      ...acomodar([pieza, { nombre: "Base", corte: baseDosPatas(L, D, sep, pata, o.espesor, o.holgura, o), grabado: [] }], avisos),
      vista: vistaDe([{ tono: "frente", pts: pieza.corte }, { tono: "tinta", pts: pieza.grabado }, { tono: "madera", pts: canto(L, o.espesor) }]),
    }
  }
  const lista = [JOSE, NINO, MARIA, ...(o.angel ? [ANGEL] : []), ...(o.oveja ? [OVEJA] : []), ...(o.reyes ? [rey("Melchor", "cofre"), rey("Gaspar", "copa"), rey("Baltasar", "jarra")] : [])]
  const k = o.tam / 94, piezas: PiezaArmada[] = [], figuras: FiguraVista[] = []
  let x = 0
  for (const fig of lista) {
    const c = caja(fig.sil), sil = escala(fig.sil, k), p = detallar(sil, escalaGrupos(fig.det, k), fig.nombre)
    // un piso corto une los pies, y de ahí bajan las dos patas
    const w = (fig === OVEJA ? 30 : fig === NINO ? 42 : fig === ANGEL ? 38 : 42) * k, piso = Math.max(3.5 * k, o.minimo * 1.3), pata = Math.max(7, 2 * o.minimo, w * 0.24), sep = w - pata - Math.max(2, o.minimo)
    if (sep < pata + 2 * o.minimo) return noSale("Con ese tamaño no caben las patas de las figuras: hazlas más grandes.")
    const corte = conDosPatas(unirC([...p.corte, rect(-w / 2, 0, w / 2, piso)]), o, sep, pata, piso * 0.8)
    if (exteriores(corte).length !== 1) return noSale("Con ese tamaño una figura queda en partes: hazlas más grandes.")
    const L = Math.round(w + 14 + 8 * k), D = Math.round(Math.max(36, 36 * k))
    piezas.push({ nombre: fig.nombre, corte, grabado: p.grabado }, { nombre: `Base ${fig.nombre}`, corte: baseDosPatas(L, D, sep, pata, o.espesor, o.holgura, o), grabado: [] })
    const mitad = Math.max(L / 2, Math.max(-c.x0, c.x1) * k)
    x += mitad
    figuras.push({ tono: "frente", pts: moverC(corte, x, 0) }, { tono: "tinta", pts: moverC(p.grabado, x, 0) }, { tono: "madera", pts: moverC(canto(L, o.espesor), x, 0) })
    x += mitad + 5 * k
  }
  avisoDet()
  avisos.push(avisoBase)
  return { ...acomodar(piezas, avisos, Math.max(600, o.tam * 6)), vista: vistaDe(figuras) }
}
