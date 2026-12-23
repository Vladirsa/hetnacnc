// San Valentín (2D Studio): regalos de pareja que se arman solos.
//   corazón     — partido en dos que embonan, de pie en su base, o dos que se cruzan
//   caja        — para rosas o chocolates, rectangular o de corazón por capas, con charola y tapa
//   portarretrato — una foto, dos o una tira, con ventana de corazón, nombres y base
// Pura (sin DOM). Medidas en mm. Los dibujos son propios.
import { textoEnCaja, visible } from "./adornosApellido"
import { type Maquina, type PiezaArmada, type ResultadoArmado, MAQUINA_INICIO, avisoTextoDelgado, huecosQueCaben, noSale, r1, revisarArmada, vistaDe } from "./armada"
import { generarCaja } from "./caja"
import { type FiguraVista, acomodar } from "./calendario"
import { mortaja } from "./ensamble"
import type { P } from "./geo2d"
import type { Fuente } from "./letreros"
import { conHueso, marcar, redondear } from "./marcalugares"
import { anchoEnY, area, caja, ccw, circulo, corazon, dentro, desplazarC, exteriores, girar, moverC, rect, restarC, unirC, unirFiguras, unirTexto } from "./poligonos"

/** Alto del corazón entre su `w`, y lo que de verdad mide de ancho (la curva no llega a `w`). */
const [REAL, PROPORCION] = (() => { const k = caja([corazon(0, 0, 1, 28)]); return [k.x1 - k.x0, k.y1 - k.y0] })()
const MUESCA = 0.62 * 0.9 // altura de la muesca de arriba, en medios anchos desde el centro
/** Rellena las esquinas de adentro en las que no entra la fresa. */
const paraFresa = (c: P[][], o: Maquina) => (o.fresa ? desplazarC(desplazarC(c, o.fresa / 2), -o.fresa / 2) : c)
const ajusteGrueso = (o: Maquina) => `Si tu material no mide ${r1(o.espesor)} mm, cámbialo arriba para que entren justas.`
/** Contorno de texto en una zona (vacío si no hay texto). */
const texto = (f: Fuente, t: string, x0: number, x1: number, y0: number, y1: number): P[][] => (t && x1 > x0 && y1 > y0 ? unirTexto(textoEnCaja(f, t, { x0, x1, y0, y1 }).pts) : [])
/** Los dos nombres con la misma altura de letra: si no, "Ana" sale el doble de grande que "Fernanda". */
function parejos(a: P[][], b: P[][]): [P[][], P[][]] {
  if (!a.length || !b.length) return [a, b]
  const ka = caja(a), kb = caja(b), ha = ka.y1 - ka.y0, hb = kb.y1 - kb.y0, h = Math.min(ha, hb) * 1.15
  const achica = (c: P[][], k: ReturnType<typeof caja>, alto: number) => {
    const s = Math.min(1, h / alto), cx = (k.x0 + k.x1) / 2, cy = (k.y0 + k.y1) / 2
    return c.map((p) => p.map(([x, y]) => [cx + (x - cx) * s, cy + (y - cy) * s] as P))
  }
  return [achica(a, ka, ha), achica(b, kb, hb)]
}

// ───────────────────────── Corazón con dos nombres ─────────────────────────
export type OpcionesCorazon = Maquina & {
  modelo: "mitades" | "pie" | "cruzado"
  /** cómo se parte el de dos mitades */
  union: "rompecabezas" | "latido"
  nombre1: string
  nombre2: string
  fecha: string
  ancho: number
  barreno: boolean
}
export const CORAZON_INICIO: OpcionesCorazon = { ...MAQUINA_INICIO, modelo: "mitades", union: "rompecabezas", nombre1: "Ana", nombre2: "Luis", fecha: "14 de febrero", ancho: 160, barreno: false }

/** Corazón con la punta recortada hasta que mide `pie` de ancho; esa orilla queda en y = 0. */
function corazonConPie(ancho: number, pie: number): { sil: P[][]; centro: number; alto: number } {
  const c = [corazon(0, 0, ancho / REAL, 28)], k = caja(c)
  let a = k.y0, b = 0
  for (let i = 0; i < 40; i++) { const m = (a + b) / 2; if (anchoEnY(c, m) < pie) a = m; else b = m }
  return { sil: moverC(restarC(c, [rect(-ancho, k.y0 - 1, ancho, b)]), 0, -b), centro: -b, alto: k.y1 - b }
}

export function hacerCorazon(f: Fuente, o: OpcionesCorazon): ResultadoArmado {
  const n1 = visible(o.nombre1), n2 = visible(o.nombre2), fecha = o.modelo === "mitades" ? "" : visible(o.fecha)
  const { error, avisos } = revisarArmada(f, o, [n1, n2, fecha], [["Ancho", o.ancho, o.modelo === "mitades" ? 40 : 80, 900]])
  if (error) return noSale(error)
  if (!n1 && !n2) return noSale("Escribe al menos un nombre.")
  const perdidos = new Set<string>()
  const R = o.ancho / REAL / 2, e = o.espesor, h = o.holgura, aire = Math.max(3, o.minimo * 1.3, R * 0.06)
  const cierra = (piezas: PiezaArmada[], figuras: FiguraVista[], datos?: [string, string][]): ResultadoArmado => {
    if (piezas.some((p) => exteriores(p.corte).length !== 1)) return noSale("Con ese tamaño una pieza queda en partes: hazlo más ancho.")
    if (perdidos.size) avisos.push(avisoTextoDelgado(o))
    return { ...acomodar(piezas, avisos), vista: vistaDe(figuras), datos }
  }

  if (o.modelo === "mitades") {
    const sil = paraFresa([corazon(0, 0, 2 * R, 28)], o)
    // la mitad izquierda, hasta la línea que parte el corazón
    const L = 2 * R, r = Math.max(0.4, o.fresa / 2 + 0.05)
    let izq: P[][]
    if (o.union === "latido") {
      const linea: P[] = [[0, L], [0, -0.02 * R], [0.07 * R, -0.09 * R], [0, -0.15 * R], [-0.2 * R, -0.22 * R], [0.24 * R, -0.34 * R], [-0.1 * R, -0.45 * R], [0, -0.51 * R], [0, -L]]
      izq = [ccw([[-L, L], ...linea, [-L, -L]])]
    } else {
      // una perilla que entra en la otra mitad: jalando no se sueltan
      const cy = -0.3 * R, rp = 0.13 * R, cuello = rp * 0.62
      if (cuello * 2 < o.minimo * 1.2 || rp < o.fresa / 2) return noSale(`Con ese tamaño la unión queda más delgada que lo que corta tu máquina: hazlo de ${Math.ceil((2 * o.minimo * 1.2) / (0.13 * 0.62 * 2) / 10) * 10} mm o más, o escoge «Latido».`)
      izq = unirFiguras([rect(-L, -L, 0, L), circulo(0.2 * R, cy, rp), rect(-1, cy - cuello, 0.2 * R, cy + cuello)])
    }
    // sin esquinas de adentro ni de afuera más cerradas que la fresa
    izq = desplazarC(desplazarC(desplazarC(izq, r), -2 * r), r)
    const todo = rect(-L * 1.5, -L * 1.5, L * 1.5, L * 1.5)
    const a = restarC(sil, restarC([todo], izq)), b = restarC(sil, desplazarC(izq, h))
    const y0 = 0.06 * R, y1 = 0.44 * R, W = Math.min(anchoEnY(sil, y0), anchoEnY(sil, y1)) / 2
    const [t1, t2] = parejos(texto(f, n1, -W + aire, -aire, y0, y1), texto(f, n2, aire + h, W - aire, y0, y1))
    const hoyo = (s: number) => circulo(s * 0.5 * R, 0.68 * R, 2, 32)
    const cabe = restarC([circulo(0.5 * R, 0.68 * R, 2 + Math.max(2, o.minimo), 32)], sil).length === 0
    if (o.barreno && !cabe) avisos.push("El barreno no cabe a este tamaño y se quitó: haz el corazón más ancho.")
    const con = (c: P[][], s: number) => (o.barreno && cabe ? restarC(c, [hoyo(s)]) : c)
    const p1 = marcar("Mitad 1", con(a, -1), [t1], [], o, perdidos), p2 = marcar("Mitad 2", con(b, 1), [t2], [], o, perdidos)
    avisos.push(o.union === "latido" ? "Las mitades se juntan por la línea del latido, pero no se traban: cada quien se queda una." : "Las dos mitades embonan como rompecabezas y no se separan al jalarlas: se levanta una para sacarla.")
    const abre = R * 0.05
    return cierra([p1, p2], [{ tono: "frente", pts: moverC(p1.corte, -abre, 0) }, { tono: "tinta", pts: moverC(p1.grabado, -abre, 0) }, { tono: "madera", pts: moverC(p2.corte, abre, 0) }, { tono: "tinta", pts: moverC(p2.grabado, abre, 0) }], [["Armado", `${Math.round(o.ancho)} × ${Math.round(2 * R * PROPORCION)} mm`]])
  }

  const ranura = e + 2 * h, hombro = Math.max(3, o.minimo)
  const cruzado = o.modelo === "cruzado"
  const pie = Math.max((cruzado ? 0.32 : 0.27) * o.ancho, cruzado ? ranura + 2 * hombro + 4 * o.minimo + 8 : 2 * hombro + 14)
  if (pie > 0.75 * o.ancho) return noSale("Con ese tamaño no cabe la pestaña de la base: hazlo más ancho.")
  const { sil: cruda, centro, alto } = corazonConPie(o.ancho, pie), T = pie - 2 * hombro
  const sil = unirC([...paraFresa(cruda, o), rect(-T / 2, -e, T / 2, 1)])
  const hueco = (x0: number, y0: number, x1: number, y1: number) => mortaja(x0 - h, y0 - h, x1 + h, y1 + h, o.fresa / 2, conHueso(o))
  const linea = (y: number) => anchoEnY(sil, centro + y * R) / 2 - aire
  const Y = (y: number) => centro + y * R

  if (cruzado) {
    // dos iguales a media madera; los nombres van a cada lado del cruce, en las dos piezas
    const libre = ranura / 2 + aire, W = Math.min(linea(-0.04), linea(0.4))
    const [t1, t2] = parejos(texto(f, n1, -W, -libre, Y(-0.04), Y(0.4)), texto(f, n2, libre, W, Y(-0.04), Y(0.4)))
    const cruce = Y(MUESCA) / 2, tope = alto + 20
    const abajo = mortaja(-ranura / 2, -e - 20, ranura / 2, cruce + h, o.fresa / 2, conHueso(o)), arriba = mortaja(-ranura / 2, cruce - h, ranura / 2, tope, o.fresa / 2, conHueso(o))
    const p1 = marcar("Corazón, ranura abajo", restarC(sil, [abajo]), [t1, t2], [], o, perdidos), p2 = marcar("Corazón, ranura arriba", restarC(sil, [arriba]), [t1, t2], [], o, perdidos)
    const Db = Math.round(Math.max(o.ancho * 0.72, T + 24)), m = hueco(-T / 2, -e / 2, T / 2, e / 2)
    const cruz = unirFiguras([m, girar(m, Math.PI / 2)])
    // la fecha va en la orilla de la base redonda, delante de la cruz
    const yf = -0.41 * Db, hf = Math.min(Db * 0.12, -yf - T / 2 - h - Math.max(5, o.minimo * 1.5)), wf = Math.sqrt((Db / 2) ** 2 - yf ** 2) - Math.max(3, o.minimo)
    const cabe = hf >= 4
    if (fecha && !cabe) avisos.push("La fecha no cabe en la base a este tamaño y se quitó: haz el corazón más ancho.")
    const base = marcar("Base", restarC([circulo(0, 0, Db / 2, 128)], cruz), [cabe ? texto(f, fecha, -wf, wf, yf, yf + hf) : []], [], o, perdidos)
    avisos.push(`Cruza los dos corazones por su ranura y mete las pestañas en la base. ${ajusteGrueso(o)}`)
    if (o.fresa > ranura) avisos.push(`La fresa de ${r1(o.fresa)} mm no cabe en la ranura de ${r1(ranura)} mm: usa una más delgada.`)
    return cierra([p1, p2, base], [{ tono: "frente", pts: p1.corte }, { tono: "tinta", pts: p1.grabado }, { tono: "madera", pts: [rect(-e / 2, 0, e / 2, Y(MUESCA)), rect(-Db / 2, -e, Db / 2, 0)] }], [["Armado", `${Math.round(o.ancho)} × ${Math.round(alto)} mm`]])
  }

  // de pie: los dos nombres con un corazoncito en medio
  const dos = !!n1 && !!n2
  const z = dos ? [[0.1, 0.49], [-0.49, -0.12]] : [[-0.18, 0.36], [-0.18, 0.36]]
  const zona = (t: string, [a, b]: number[]) => { const w = Math.min(linea(a), linea(b)); return texto(f, t, -w * 0.94, w * 0.94, Y(a), Y(b)) }
  const [t1, t2] = parejos(zona(n1, z[0]), zona(n2, z[1]))
  const chico = dos ? [corazon(0, Y(0), Math.max(R * 0.17, o.calado ? o.minimo * 2.2 : 0), 16)] : []
  const cuerpo = marcar("Corazón", sil, [t1, t2], chico, o, perdidos)
  const L = Math.round(Math.max(o.ancho * 0.8, T + 24)), D = Math.round(Math.max(46, o.ancho * 0.36)), m = Math.max(5, o.minimo * 1.5)
  const base = marcar("Base", restarC(redondear([rect(-L / 2, 0, L / 2, D)], Math.min(8, D * 0.15)), [hueco(-T / 2, D / 2 - e / 2, T / 2, D / 2 + e / 2)]), [texto(f, fecha, -L / 2 + 2 * m, L / 2 - 2 * m, m, D / 2 - e / 2 - m)], [], o, perdidos)
  avisos.push(`La pestaña del corazón entra en la ranura de la base. ${ajusteGrueso(o)}`)
  return cierra([cuerpo, base], [{ tono: "frente", pts: cuerpo.corte }, { tono: "tinta", pts: cuerpo.grabado }, { tono: "madera", pts: [rect(-L / 2, -e, L / 2, 0)] }], [["Armado", `${Math.round(o.ancho)} × ${Math.round(alto)} mm`]])
}

// ───────────────────────── Caja para rosas o chocolates ─────────────────────────
export type OpcionesCajaRegalo = Maquina & {
  para: "rosas" | "chocolates"
  forma: "rectangular" | "corazon"
  columnas: number
  filas: number
  /** corazón: ancho por fuera */
  ancho: number
  alto: number
  /** diámetro de la rosa o del chocolate, y del hoyo para el tallo */
  pieza: number
  tallo: number
  tapa: "ventana" | "lisa" | "sin"
  nombres: string
}
export const CAJA_REGALO_INICIO: OpcionesCajaRegalo = { ...MAQUINA_INICIO, para: "rosas", forma: "rectangular", columnas: 4, filas: 3, ancho: 300, alto: 110, pieza: 50, tallo: 8, tapa: "ventana", nombres: "Ana y Luis" }
const MAX_AROS = 60

/** Centros que caben en una forma simétrica, en tresbolillo o en cuadrícula: el acomodo con más piezas. */
export function centrosQueCaben(zona: P[][], paso: number): P[] {
  if (!zona.length) return []
  const k = caja(zona), ext = zona.filter((p) => area(p) > 0)
  let mejor: P[] = []
  for (const alto of [paso * Math.sqrt(0.75), paso]) for (let fase = 0; fase < 12; fase++) for (const inicio of [0, 1]) {
    const v: P[] = []
    for (let j = 0, y = k.y0 + (fase / 12) * alto; y <= k.y1; j++, y += alto) {
      const corre = alto === paso ? inicio / 2 : ((j + inicio) % 2) / 2, n = Math.ceil(k.x1 / paso)
      for (let i = -n - 1; i <= n; i++) { const p: P = [(i + corre) * paso, y]; if (ext.some((q) => dentro(p, q))) v.push(p) }
    }
    if (v.length > mejor.length) mejor = v
  }
  return mejor
}

export function hacerCajaRegalo(f: Fuente, o: OpcionesCajaRegalo): ResultadoArmado {
  const nombres = visible(o.nombres), rosas = o.para === "rosas", cor = o.forma === "corazon"
  const { error, avisos } = revisarArmada(f, o, [nombres], [[rosas ? "Tamaño de la rosa" : "Tamaño del chocolate", o.pieza, 15, 120], ["Alto", o.alto, 20, 300], ...(rosas ? [["Hoyo para el tallo", o.tallo, 3, 40] as [string, number, number, number]] : []), ...(cor ? [["Ancho", o.ancho, 100, 900] as [string, number, number, number]] : [])], [2, 12])
  if (error) return noSale(error)
  if (!cor && !(Number.isInteger(o.columnas) && Number.isInteger(o.filas) && o.columnas >= 1 && o.columnas <= 12 && o.filas >= 1 && o.filas <= 12)) return noSale("Pon de 1 a 12 columnas y de 1 a 12 renglones.")
  const e = o.espesor, hoyo = rosas ? o.tallo : o.pieza + 1, pared = Math.max(4, o.minimo * 1.3), paso = Math.max(o.pieza + (rosas ? 0 : 1 + pared), hoyo + pared)
  if (o.fresa > hoyo) return noSale(`La fresa de ${r1(o.fresa)} mm no cabe en el hoyo de ${r1(hoyo)} mm: usa una más delgada.`)
  // la charola va a la altura en la que la rosa (o el chocolate) queda justo abajo de la tapa
  const sube = rosas ? Math.round(o.alto - o.pieza * 0.85 - e) : Math.max(6, Math.round(o.alto * 0.25))
  if (sube < 6 || (!rosas && o.alto < 12 + e)) return noSale(rosas ? `Para esa rosa la caja pide al menos ${Math.ceil(o.pieza * 0.85 + e + 25)} mm de alto.` : `Para ese grueso la caja pide al menos ${Math.ceil(12 + e)} mm de alto.`)
  const perdidos = new Set<string>(), piezas: PiezaArmada[] = [], lisa = (nombre: string, corte: P[][]): PiezaArmada => ({ nombre, corte, grabado: [] })
  let fuera: P[][], dentro_: P[][], centros: P[], altoFuera: number, frente = -1
  if (cor) {
    const grueso = Math.max(8, 2 * e, o.minimo * 2), repisa = Math.max(5, o.minimo)
    fuera = paraFresa([corazon(0, 0, o.ancho / REAL, 28)], o)
    const abre = (c: P[][]) => (o.fresa ? redondear(c, o.fresa / 2 + 0.05) : c)
    dentro_ = abre(desplazarC(fuera, -grueso))
    const escalon = abre(desplazarC(dentro_, -repisa))
    centros = centrosQueCaben(desplazarC(dentro_, -(o.pieza / 2 + (rosas ? 0 : 2))), paso)
    if (centros.length < 3) return noSale("En ese corazón caben menos de 3: hazlo más ancho o pon piezas más chicas.")
    const abajo = Math.max(1, Math.round(sube / e)), arriba = Math.max(1, Math.ceil((o.alto - abajo * e) / e))
    if (abajo + arriba > MAX_AROS) return noSale(`Con material de ${r1(e)} mm saldrían ${abajo + arriba} aros: usa uno más grueso o baja el alto.`)
    piezas.push(lisa("Base", fuera))
    for (let i = 1; i <= abajo; i++) piezas.push(lisa(`Aro con escalón ${i}`, restarC(fuera, escalon)))
    for (let i = 1; i <= arriba; i++) piezas.push(lisa(`Aro ${i}`, restarC(fuera, dentro_)))
    altoFuera = (1 + abajo + arriba) * e
    avisos.push(`Pega los ${abajo + arriba} aros uno sobre otro: primero los del escalón, que sostienen la charola. Con material más grueso son menos aros.`)
  } else {
    const W = Math.ceil(o.columnas * paso + (rosas ? 6 : pared)), D = Math.ceil(o.filas * paso + (rosas ? 6 : pared))
    const c = generarCaja({ tipo: "abierta", ancho: W, fondo: D, alto: o.alto, espesor: e, dedo: 0, kerf: o.fresa ? 0 : 0.15, fresa: o.fresa, medidas: "interiores", tapa: false })
    if (c.errores.length) return noSale(c.errores[0])
    avisos.push(...c.avisos)
    const x = W / 2, y = D / 2
    fuera = [rect(-x - e, -y - e, x + e, y + e)]
    dentro_ = [rect(-x, -y, x, y)]
    centros = Array.from({ length: o.columnas * o.filas }, (_, i) => [((i % o.columnas) - (o.columnas - 1) / 2) * paso, (Math.floor(i / o.columnas) - (o.filas - 1) / 2) * paso] as P)
    for (const p of c.piezas) piezas.push(lisa(p.nombre, [ccw(p.contorno as P[]), ...(p.huecos || []).map((q) => ccw(q as P[]).reverse())]))
    frente = c.piezas.findIndex((p) => /frente/i.test(p.nombre))
    for (const i of [1, 2]) piezas.push(lisa(`Soporte largo ${i}`, [rect(0, 0, W - 0.4, sube)]))
    for (const i of [1, 2]) piezas.push(lisa(`Soporte corto ${i}`, [rect(0, 0, D - 2 * e - 0.6, sube)]))
    altoFuera = o.alto + e
    avisos.push("Los cuatro soportes van parados contra las paredes, por dentro: sobre ellos descansa la charola.")
  }
  const hoyos = centros.map(([x, y]) => circulo(x, y, hoyo / 2, 48))
  piezas.push(lisa("Charola", restarC(desplazarC(dentro_, -0.4), hoyos)))
  // sin tapa, los nombres van al frente (en la de corazón no hay cara plana)
  const kf = caja(fuera), W = kf.x1 - kf.x0, D = kf.y1 - kf.y0
  const figTapa: FiguraVista[] = []
  if (o.tapa !== "sin") {
    const ventana = o.tapa === "ventana", aire = Math.max(14, o.minimo * 4)
    // corazón de la ventana (o grabado en la lisa) y los nombres abajo
    let marco: P[][] = [], tx: P[][] = []
    if (cor) {
      const Wn = o.ancho * 0.62
      if (ventana) { marco = [nombres ? corazon(0, o.ancho * 0.06, o.ancho * 0.42, 28) : corazon(0, 0, o.ancho * 0.56, 28)] }
      const yn = ventana ? -o.ancho * 0.24 : -o.ancho * 0.06, hn = o.ancho * (ventana ? 0.1 : 0.24)
      tx = texto(f, nombres, -(ventana ? Wn * 0.55 : Wn) / 1.4, (ventana ? Wn * 0.55 : Wn) / 1.4, yn, yn + hn)
    } else {
      const hn = nombres ? Math.min(D * 0.2, 40) : 0, libre = D - 2 * aire - 2 * e - (hn ? hn + aire * 0.6 : 0), v = Math.min(libre / PROPORCION, W - 2 * aire - 2 * e)
      const k = caja([corazon(0, 0, v, 28)])
      if (v > 20) marco = [corazon(0, D / 2 - aire - e - k.y1, v, 28)]
      tx = texto(f, nombres, -W / 2 + aire + e, W / 2 - aire - e, -D / 2 + aire + e * 0.5, -D / 2 + aire + e * 0.5 + hn)
    }
    if (ventana && !marco.length) return noSale("La tapa es muy chica para la ventana de corazón: escoge la tapa lisa.")
    const t = marcar("Tapa", ventana ? restarC(fuera, marco) : fuera, [tx], ventana || cor || o.calado ? [] : restarC(marco, desplazarC(marco, -2.5)), o, perdidos)
    piezas.push(t, lisa("Tapa por dentro", restarC(desplazarC(dentro_, -0.6), ventana ? desplazarC(marco, 5) : [])))
    avisos.push(ventana ? "Pega la pieza de adentro centrada bajo la tapa: así no se corre. Entre las dos va una mica transparente que cubra el corazón." : "Pega la pieza de adentro centrada bajo la tapa: así no se corre.")
    const dx = W + 18
    figTapa.push({ tono: "tela", pts: moverC(marco.length && ventana ? marco : [], dx, 0) }, { tono: "frente", pts: moverC(t.corte, dx, 0) }, { tono: "tinta", pts: moverC(t.grabado, dx, 0) })
    altoFuera += e
  } else if (nombres && !cor && frente >= 0) {
    const p = piezas[frente], k = caja(p.corte), m = Math.max(8, 2 * e, o.minimo * 3), alto = Math.min(k.y1 - k.y0 - 2 * m, (k.x1 - k.x0) * 0.3), cy = (k.y0 + k.y1) / 2
    piezas[frente] = marcar(p.nombre, p.corte, [texto(f, nombres, k.x0 + m + e, k.x1 - m - e, cy - alto / 2, cy + alto / 2)], [], o, perdidos)
  } else if (nombres) avisos.push("Los nombres van en la tapa: sin tapa no salen.")
  if (perdidos.size) avisos.push(avisoTextoDelgado(o))
  if (piezas.some((p) => exteriores(p.corte).length !== 1)) return noSale("Con esas medidas una pieza queda en partes: haz la caja más grande.")
  avisos.push(rosas ? "El tallo pasa por el hoyo de la charola y la flor descansa encima. Mide una de tus rosas antes de cortar." : "Para que toque comida, sella la madera con acabado grado alimenticio o usa capacillos.")
  const rosa = (x: number, y: number) => circulo(x, y, o.pieza * 0.47, 40)
  // vista de arriba: la caja abierta y, a un lado, la tapa
  const vista = vistaDe([
    { tono: "madera", pts: restarC(fuera, dentro_) }, { tono: "frente", pts: dentro_ },
    { tono: rosas ? "rosa" : "tinta", pts: centros.map(([x, y]) => rosa(x, y)) },
    ...(rosas ? [{ tono: "petalo" as const, pts: centros.flatMap(([x, y]) => petalos(x, y, o.pieza * 0.47)) }] : []),
    ...figTapa,
  ])
  return { ...acomodar(piezas, avisos, Math.max(600, 2 * W + 12)), vista, datos: [["Caben", String(centros.length)], ["Por fuera", `${Math.round(W)} × ${Math.round(D)} × ${Math.round(altoFuera)} mm`]] }
}
/** Los pétalos de la rosa del dibujo (no se cortan): arcos que se cierran hacia el centro. */
function petalos(x: number, y: number, R: number): P[][] {
  return [0.86, 0.6, 0.34].flatMap((k, j) => [0, 1, 2].map((i) => {
    const a0 = (i / 3) * 2 * Math.PI + j * 0.9, r = R * k, n = 12
    const arco = (q: number) => Array.from({ length: n + 1 }, (_, t) => { const a = a0 + (t / n) * 1.75; return [x + (r - q * Math.sin((t / n) * Math.PI)) * Math.cos(a), y + (r - q * Math.sin((t / n) * Math.PI)) * Math.sin(a)] as P })
    return ccw([...arco(0), ...arco(R * 0.07).reverse()])
  }))
}

// ───────────────────────── Portarretrato de pareja ─────────────────────────
export type OpcionesPortarretrato = Maquina & {
  modelo: "una" | "dos" | "tira"
  ventana: "corazon" | "recta"
  /** corazones que salen arriba del marco, calados en la orilla, o ninguno */
  adorno: "arriba" | "orilla" | "ninguno"
  fotoAncho: number
  fotoAlto: number
  nombres: string
  fecha: string
}
export const PORTARRETRATO_INICIO: OpcionesPortarretrato = { ...MAQUINA_INICIO, modelo: "una", ventana: "corazon", adorno: "arriba", fotoAncho: 100, fotoAlto: 100, nombres: "Ana y Luis", fecha: "14.02.2027" }

export function hacerPortarretrato(f: Fuente, o: OpcionesPortarretrato): ResultadoArmado {
  const nombres = visible(o.nombres), fecha = visible(o.fecha)
  const { error, avisos } = revisarArmada(f, o, [nombres, fecha], [["Ancho de la foto", o.fotoAncho, 40, 300], ["Alto de la foto", o.fotoAlto, 40, 300]], [0.7, 6])
  if (error) return noSale(error)
  const e = o.espesor, h = o.holgura, fw = o.fotoAncho, fh = o.fotoAlto, dos = o.modelo === "dos", tira = o.modelo === "tira"
  if (tira && fh < 2 * fw) return noSale("La tira lleva tres fotos: su alto debe ser al menos el doble de su ancho.")
  const M = Math.max(14, o.minimo * (o.adorno === "orilla" ? 5 : 4)), entre = Math.max(12, o.minimo * 4), juego = 1 // juego: para que la foto entre
  const contenido = dos ? 2 * fw + entre : fw, W = contenido + 2 * M
  // abajo: los nombres y, más chica, la fecha (calados, del tamaño en que la máquina todavía los corta)
  const cala = o.calado ? o.minimo : 0
  const hn = nombres ? Math.max(14, Math.min(W * 0.16, 34), Math.min(cala * 11, W * 0.3)) : 0, hf = fecha ? Math.max(7, hn * 0.42 || Math.min(W * 0.09, 14), Math.min(cala * 7, W * 0.2)) : 0
  const letrero = hn + hf + (hn && hf ? 5 : 0), y0 = letrero ? M + letrero + M * 0.5 : M, H = y0 + fh + M
  const marco = redondear([rect(-W / 2, 0, W / 2, H)], Math.min(8, M * 0.55))
  const T = Math.round(Math.min(W * 0.6, 160)), pestaña = rect(-T / 2, -e, T / 2, 1)
  const xs = dos ? [-(fw + entre) / 2, (fw + entre) / 2] : [0]
  // ventanas: la foto queda tapada al menos 4 mm por lado
  const tapa = Math.max(4, o.minimo), cy = y0 + fh / 2
  const ventanas = tira
    ? [0, 1, 2].map((i) => { const c = fh / 3, b = Math.max(6, o.minimo * 1.5) / 2; return redondear([rect(-fw / 2 + tapa, y0 + i * c + (i ? b : tapa), fw / 2 - tapa, y0 + (i + 1) * c - (i < 2 ? b : tapa))], Math.max(2, o.fresa / 2 + 0.05))[0] })
    : xs.map((x) => {
        if (o.ventana === "recta") return redondear([rect(x - fw / 2 + tapa, y0 + tapa, x + fw / 2 - tapa, y0 + fh - tapa)], Math.max(2, o.fresa / 2 + 0.05))[0]
        const w = Math.min(fw - 2 * tapa, (fh - 2 * tapa) / PROPORCION), k = caja([corazon(0, 0, w, 28)])
        const c = corazon(x, cy - (k.y0 + k.y1) / 2, w, 28)
        return o.fresa ? redondear([c], o.fresa / 2 + 0.05)[0] : c
      })
  // el frente
  let sil: P[][] = marco
  if (o.adorno === "arriba") {
    const n = dos ? 5 : 3, w = Math.min((W * 0.74) / n, 48), c = (n - 1) / 2
    // la punta hundida en el marco y sin los huequitos que quedan entre uno y otro
    sil = paraFresa(exteriores(unirFiguras([marco[0], ...Array.from({ length: n }, (_, i) => { const t = w * (1 - Math.abs(i - c) * 0.1); return corazon((i - c) * w, H + t * 0.25, t, 20) })])), o)
  }
  let calados: P[][] = [], deco: P[][] = []
  if (o.adorno === "orilla") {
    const w = Math.min(M * 0.62, 12, o.calado ? M - 2 * o.minimo - 0.6 : 12), fila = (n: number, g: (t: number) => P) => Array.from({ length: n }, (_, i) => corazon(...g((i + 0.5) / n), w, 14))
    const nl = Math.max(2, Math.floor(fh / (w * 2.4))), na = Math.max(2, Math.floor((W - 2 * M) / (w * 2.4)))
    const grupos = [fila(nl, (t) => [-W / 2 + M / 2, y0 + t * fh]), fila(nl, (t) => [W / 2 - M / 2, y0 + t * fh]), fila(na, (t) => [-W / 2 + M + t * (W - 2 * M), H - M / 2])]
    const { huecos, fuera } = huecosQueCaben(marco, grupos, o.calado ? o.minimo : 0.8, ventanas)
    if (o.calado) calados = huecos; else deco = huecos
    if (fuera) avisos.push("Los corazones de la orilla no los puede cortar tu máquina a este tamaño y se quitaron.")
  }
  const perdidos = new Set<string>(), xm = W / 2 - M, yn = M * 0.8 + hf + (hn && hf ? 5 : 0)
  const tn = texto(f, nombres, -xm, xm, yn, yn + hn), tf = texto(f, fecha, -xm * 0.8, xm * 0.8, M * 0.8, M * 0.8 + hf)
  const conVentanas = restarC(unirC([...sil, pestaña]), [...ventanas, ...calados].map(ccw))
  const m = marcar("Frente", conVentanas, [tn, tf], [], o, perdidos), frente: PiezaArmada = { ...m, grabado: [...m.grabado, ...deco] }
  // en medio, el hueco de la foto queda abierto arriba; atrás, una muesca para empujarla con el dedo
  const bolsa = (x: number) => rect(x - fw / 2 - juego / 2, y0 - juego / 2, x + fw / 2 + juego / 2, H + 1)
  const medio: PiezaArmada = { nombre: "Centro con hueco para la foto", corte: restarC(unirC([...marco, pestaña]), xs.map(bolsa)), grabado: [] }
  const atras: PiezaArmada = { nombre: "Espalda", corte: restarC(unirC([...marco, pestaña]), xs.map((x) => circulo(x, H, Math.min(12, fw * 0.2), 48))), grabado: [] }
  const L = Math.round(Math.max(T + 24, W * 0.8)), D = Math.round(Math.max(50, H * 0.36, 3 * e + 30))
  const base: PiezaArmada = { nombre: "Base", corte: restarC(redondear([rect(-L / 2, 0, L / 2, D)], 6), [mortaja(-T / 2 - h, D / 2 - 1.5 * e - h, T / 2 + h, D / 2 + 1.5 * e + h, o.fresa / 2, conHueso(o))]), grabado: [] }
  const piezas = [frente, medio, atras, base]
  if (piezas.some((p) => exteriores(p.corte).length !== 1)) return noSale("Con esas medidas una pieza queda en partes: usa una foto más grande.")
  if (perdidos.size) avisos.push(avisoTextoDelgado(o))
  avisos.push(`Une las tres capas (frente, centro y espalda) con pegamento, o con puntos de soldadura si es lámina, y mete la pestaña en la base. ${ajusteGrueso(o)}`, `La foto entra por arriba${e >= 2 ? ", con una mica de 1 mm delante si quieres protegerla" : ""}. Corta la foto a ${r1(fw)} × ${r1(fh)} mm.`)
  return {
    ...acomodar(piezas, avisos),
    vista: vistaDe([
      { tono: "tela", pts: xs.map((x) => rect(x - fw / 2, y0, x + fw / 2, y0 + fh)) },
      ...(tira ? [] : [{ tono: "fondo" as const, pts: xs.flatMap((x) => pareja(x, y0 + tapa, Math.min(fw, fh))) }]),
      { tono: "frente", pts: frente.corte.map((p) => p) }, { tono: "tinta", pts: frente.grabado },
      { tono: "madera", pts: [rect(-L / 2, -e, L / 2, 0)] },
    ]),
    datos: [["Armado", `${Math.round(W)} × ${Math.round(caja(frente.corte).y1)} mm`]],
  }
}
/** Dos siluetas para que en el dibujo se vea dónde va la foto (no se cortan). */
function pareja(x: number, y: number, t: number): P[][] {
  const uno = (cx: number, k: number) => [circulo(cx, y + t * 0.48 * k, t * 0.1 * k, 32), ...restarC([circulo(cx, y + t * 0.12 * k, t * 0.22 * k, 48)], [rect(x - t, y - t, x + t, y + t * 0.02)])]
  return unirFiguras([...uno(x - t * 0.13, 1.05), ...uno(x + t * 0.13, 0.95)])
}
