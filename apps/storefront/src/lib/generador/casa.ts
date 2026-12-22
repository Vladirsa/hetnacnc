// Para la casa (2D Studio › Mesa y casa):
//   placa  — número de casa con la calle o el apellido: placa, silueta sobre un riel o en dos capas
//   maceta — jardinera de lámina: una sola pieza para doblar, o cinco placas para soldar
//   tabla  — tabla de quesos o para picar con nombre, ranura y asa
// Pura (sin DOM). Medidas en mm.
import { textoEnCaja, visible, type Zona } from "./adornosApellido"
import { type Maquina, type PiezaArmada, type ResultadoArmado, MAQUINA_INICIO, avisoTextoDelgado, noSale, r1, revisarArmada, vistaDe } from "./armada"
import { type FiguraVista, acomodar, cabeTrazo } from "./calendario"
import type { P } from "./geo2d"
import type { Fuente } from "./letreros"
import { marcar, redondear, siluetaPlaca } from "./marcalugares"
import { firme, pegar } from "./numeroMesa"
import { anchoEnY, area, caja, circulo, dentro, desplazarC, exteriores, moverC, rect, restarC, unirC, unirTexto } from "./poligonos"

// ───────────────────────── Placa de casa ─────────────────────────
export type EstiloPlaca = "placa" | "silueta" | "capas"
export type FormaPlacaCasa = "recta" | "arco" | "clasica" | "ovalada"
export type OpcionesPlacaCasa = Maquina & {
  numero: string
  /** calle o apellido (opcional) */
  texto: string
  estilo: EstiloPlaca
  forma: FormaPlacaCasa
  ancho: number
  /** diámetro de los dos barrenos para colgarla (0 = sin barrenos) */
  barreno: number
}
export const PLACA_CASA_INICIO: OpcionesPlacaCasa = { ...MAQUINA_INICIO, numero: "128", texto: "Familia Rivera", estilo: "placa", forma: "arco", ancho: 300, barreno: 6 }

const ovalo = (W: number, H: number): P[] => Array.from({ length: 128 }, (_, i) => { const a = (i / 128) * 2 * Math.PI; return [(W / 2) * Math.cos(a), H / 2 + (H / 2) * Math.sin(a)] as P })

export function hacerPlacaCasa(f: Fuente, o: OpcionesPlacaCasa, fn: Fuente = f): ResultadoArmado {
  const numero = visible(o.numero), texto = visible(o.texto)
  if (!numero) return noSale("Escribe el número de la casa.")
  if ([...numero].length > 8) return noSale("El número lleva hasta 8 cifras o letras.")
  const { error, avisos } = revisarArmada(f, o, [numero], [["Ancho", o.ancho, 120, 1200], ["Barreno", o.barreno || 3, 3, 20]])
  const deTexto = revisarArmada(fn, o, [texto], [])
  if (error || deTexto.error) return noSale((error || deTexto.error)!)
  avisos.push(...deTexto.avisos)
  const W = o.ancho, m = Math.max(4, W * 0.035, o.minimo * 1.5), perdidos = new Set<string>()
  const orillaB = o.barreno ? Math.max(o.barreno * 1.4, W * 0.04) : 0
  const barrenos = (x: number, y: number) => (o.barreno ? [circulo(-x, y, o.barreno / 2), circulo(x, y, o.barreno / 2)] : [])
  const delgado = `Los trazos del número quedan de menos de ${r1(o.minimo)} mm, lo mínimo de tu máquina. Hazlo más grande o usa una letra más gruesa.`
  const figuras: FiguraVista[] = [], piezas: PiezaArmada[] = []

  if (o.estilo === "silueta") {
    // el número parado en una cinta que lleva el texto y los barrenos
    const hb = Math.max(texto ? W * 0.15 : W * 0.05, o.barreno * 2.6, o.minimo * 3), cuello = Math.max(o.minimo * 1.2, 2.5, W * 0.012)
    const cifras = unirTexto(textoEnCaja(f, numero, { x0: -W * 0.44, x1: W * 0.44, y0: hb, y1: hb + W * 0.62 }).pts)
    if (!cabeTrazo(cifras, o.minimo)) return noSale(delgado)
    // lo que no baja hasta el riel (el guion de 2048-B) se para en su propio poste
    const piso = caja(cifras).y0, postes = exteriores(cifras).map((e) => caja([e])).filter((c) => c.y0 - piso > W * 0.04).map((c) => rect((c.x0 + c.x1) / 2 - cuello, piso, (c.x0 + c.x1) / 2 + cuello, c.y0 + cuello * 0.5))
    const num = postes.length ? unirC([...cifras, ...postes]) : cifras
    const k = caja(num), alto = k.y1 - k.y0
    // sin texto, el riel mide lo que el número más los barrenos
    const Wc = texto ? W : Math.min(W, k.x1 - k.x0 + (o.barreno ? 4 * orillaB : 0) + 2 * m), cinta = redondear([rect(-Wc / 2, 0, Wc / 2, hb)], Math.min(6, hb * 0.2))
    let sil: P[][] | null = null, metido = 0
    for (const d of [0.02, 0.04, 0.07, 0.1, 0.14]) {
      const c = unirC([...moverC(num, 0, hb - k.y0 - d * alto), ...cinta])
      if (firme(c, cuello)) { sil = c; metido = d * alto; break }
    }
    sil = sil || pegar(unirC([...moverC(num, 0, hb - k.y0 - 0.02 * alto), ...cinta]), cuello, [0.05, 0.09, 0.14, 0.2], (d) => [rect(k.x0, hb - 1, k.x1, hb + d * alto)])
    if (!sil) return noSale("Con esta letra el número no queda en una sola pieza. Prueba otra letra.")
    const libre = W / 2 - (o.barreno ? 2 * orillaB : 0) - m, mt = Math.max(o.minimo, hb * 0.14)
    const tx = texto ? unirTexto(textoEnCaja(fn, texto, { x0: -libre, x1: libre, y0: mt, y1: hb - Math.max(mt, metido + o.minimo) }).pts) : []
    const p = marcar("Número", sil, [tx], [], o, perdidos)
    piezas.push({ ...p, corte: restarC(p.corte, barrenos(Wc / 2 - orillaB, hb / 2)) })
    figuras.push({ tono: "frente", pts: piezas[0].corte }, { tono: "tinta", pts: piezas[0].grabado })
  } else {
    const H = Math.round(W * (texto ? 0.6 : 0.46) * (o.forma === "ovalada" ? 1.1 : 1))
    const sil = o.forma === "ovalada" ? [ovalo(W, H)] : siluetaPlaca(o.forma, W, H)
    const yb = o.forma === "arco" ? H * 0.42 : H / 2
    // el texto no pasa por donde van los barrenos
    const tope = W / 2 - (o.barreno ? 2 * orillaB : 0)
    const zona = (y0: number, y1: number): Zona => {
      const w = Math.min(tope, anchoEnY(sil, y0 + 0.01) / 2, anchoEnY(sil, y1 - 0.01) / 2) - m
      return { x0: -w, x1: w, y0, y1 }
    }
    const bajo = o.forma === "ovalada" ? 0.2 : 0.12
    const piso = texto ? H * (bajo + 0.24) : H * (o.forma === "ovalada" ? 0.2 : 0.16)
    // más alto es más angosto: se queda la caja en la que el número sale más grande
    const mejor = [0.94, 0.9, 0.85, 0.8, 0.74, 0.68].map((t) => zona(piso, Math.min(H * t, H - m))).filter((z) => z.x1 > z.x0 && z.y1 > z.y0)
      .map((z) => textoEnCaja(f, numero, z)).reduce((a, b) => (b.alto > a.alto ? b : a), { pts: [] as P[][], alto: 0 })
    const num = unirTexto(mejor.pts)
    if (!num.length || !cabeTrazo(num, o.minimo)) return noSale(delgado)
    const tx = texto ? unirTexto(textoEnCaja(fn, texto, zona(H * bajo, H * (bajo + 0.17))).pts) : []
    const huecos = barrenos(W / 2 - orillaB, yb)
    if (o.estilo === "placa") {
      const p = marcar("Placa", sil, [num, tx], [], o, perdidos)
      piezas.push({ ...p, corte: restarC(p.corte, huecos) })
      figuras.push({ tono: "frente", pts: piezas[0].corte }, { tono: "tinta", pts: piezas[0].grabado })
    } else {
      const p = marcar("Fondo", sil, [tx], [], o, perdidos)
      const cifras = exteriores(num).sort((a, b) => caja([a]).x0 - caja([b]).x0).map((e, i) => ({ nombre: `Cifra ${i + 1}`, corte: [e, ...num.filter((q) => area(q) < 0 && dentro(q[0], e))], grabado: [] as P[][] }))
      piezas.push({ ...p, corte: restarC(p.corte, huecos) }, ...cifras)
      figuras.push({ tono: "madera", pts: piezas[0].corte }, { tono: "tinta", pts: piezas[0].grabado }, { tono: "frente", pts: num })
      avisos.push("Las cifras son piezas aparte: suéldalas, atorníllalas o pégalas al fondo. Con separadores de 10 mm hacen sombra y se leen de lejos.")
    }
  }
  if (perdidos.size) avisos.push(avisoTextoDelgado(o))
  if (o.barreno && o.barreno < o.minimo * 1.5) avisos.push(`El barreno de ${r1(o.barreno)} mm es chico para tu máquina: márcalo y ábrelo con broca.`)
  const k = caja(piezas[0].corte)
  return { ...acomodar(piezas, avisos, Math.max(600, W * 1.6), 8), vista: vistaDe(figuras), datos: [["Medida", `${Math.round(k.x1 - k.x0)} × ${Math.round(k.y1 - k.y0)} mm`]] }
}

// ───────────────────────── Maceta de lámina ─────────────────────────
export type OpcionesMaceta = Maquina & {
  /** medidas de abajo, por fuera */
  ancho: number
  fondo: number
  alto: number
  /** cuánto se abre cada lado arriba (0 = derecha) */
  abre: number
  armado: "doblada" | "soldada"
  /** nombre o número calado al frente (opcional) */
  texto: string
  /** diámetro de los barrenos para que salga el agua (0 = sin barrenos) */
  dren: number
}
export const MACETA_INICIO: OpcionesMaceta = { ...MAQUINA_INICIO, calado: true, espesor: 1.9, holgura: 0.8, minimo: 3, ancho: 300, fondo: 200, alto: 200, abre: 30, armado: "doblada", texto: "128", dren: 12 }

/** Lo que se le quita al desarrollo en cada doblez (fibra neutra a 0.42 del grueso, radio interior de un grueso). */
export function descuentoDoblez(T: number, abre: number, alto: number) {
  const giro = Math.PI / 2 - Math.atan2(abre, alto) // cuánto gira la lámina
  return 2 * (2 * T) * Math.tan(giro / 2) - giro * (T + 0.42 * T)
}

export function hacerMaceta(f: Fuente, o: OpcionesMaceta): ResultadoArmado {
  const texto = visible(o.texto), T = o.espesor
  const { error, avisos } = revisarArmada(f, o, [texto], [["Ancho", o.ancho, 80, 1500], ["Fondo", o.fondo, 80, 1000], ["Alto", o.alto, 60, 1000], ["Lo que se abre arriba", o.abre, 0, 300], ["Barrenos del agua", o.dren || 5, 5, 40]], [0.7, 6.4])
  if (error) return noSale(error)
  const { ancho: A, fondo: B, alto: H, abre: s } = o, S = Math.hypot(H, s) // S: lo que mide el lado ya inclinado
  const doblada = o.armado === "doblada", bd = doblada ? descuentoDoblez(T, s, H) : 0
  // barrenos del agua en el piso, a unos 120 mm
  const [bx, by] = doblada ? [A - bd, B - bd] : [A - 2 * T, B - 2 * T]
  const nx = Math.max(1, Math.round(bx / 120)), ny = Math.max(1, Math.round(by / 120)), dren: P[][] = []
  if (o.dren) for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) dren.push(circulo(((i + 0.5) / nx - 0.5) * bx, ((j + 0.5) / ny - 0.5) * by, o.dren / 2))

  // el texto del frente, en coordenadas de la pared: x al centro, y desde la orilla de abajo
  const largo = S - bd / 2, m = Math.max(15, A * 0.08, o.minimo * 3), perdidos = new Set<string>()
  const pared = (w: number): P[] => [[-w / 2, 0], [w / 2, 0], [w / 2 + s, largo], [-w / 2 - s, largo]]
  const hz = Math.min(largo - 2 * m, largo * 0.55), yz = largo * 0.52
  const tx = texto && hz > 5 && A > 2 * m ? unirTexto(textoEnCaja(f, texto, { x0: -A / 2 + m, x1: A / 2 - m, y0: yz - hz / 2, y1: yz + hz / 2 }).pts) : []
  const frente = marcar("Frente", [pared(A - bd)], [tx], [], o, perdidos)
  if (perdidos.size) avisos.push(avisoTextoDelgado(o))

  const datos: [string, string][] = [["Boca", `${Math.round(A + 2 * s)} × ${Math.round(B + 2 * s)} mm`]]
  const litros = (H / 6) * (A * B + (A + 2 * s) * (B + 2 * s) + 4 * (A + s) * (B + s)) / 1e6 // prismatoide
  datos.push(["Tierra", `${litros < 10 ? r1(litros) : Math.round(litros)} L`])
  let r: ResultadoArmado
  if (doblada) {
    // cruz: el piso al centro y los cuatro lados alrededor, con un alivio redondo en cada esquina
    const x = (A - bd) / 2, y = (B - bd) / 2
    const lado = (c: P[][], giro: 0 | 1 | 2 | 3): P[][] => c.map((p) => p.map(([u, v]) => (giro === 0 ? [-u, -y - v] : giro === 1 ? [x + v, u] : giro === 2 ? [u, y + v] : [-x - v, -u]) as P))
    const alivio = Math.max(T, o.minimo / 2 + 0.3)
    const ccw = (c: P[][]) => c.map((p) => (area(p) < 0 ? [...p].reverse() : p))
    const cruz = unirC([rect(-x, -y, x, y), ...lado(frente.corte, 0), ...ccw([...lado([pared(A - bd)], 2), ...lado([pared(B - bd)], 1), ...lado([pared(B - bd)], 3)])])
    const corte = restarC(cruz, [...dren, ...[[x, y], [x, -y], [-x, y], [-x, -y]].map(([a, b]) => circulo(a, b, alivio))])
    const base = acomodar([{ nombre: "Maceta", corte, grabado: [] }], avisos, 6000)
    const k = caja(corte), dx = -k.x0, dy = -k.y0
    // líneas de doblez: no se cortan
    const dobla: P[][] = [[[-x + alivio, -y], [x - alivio, -y]], [[-x + alivio, y], [x - alivio, y]], [[-x, -y + alivio], [-x, y - alivio]], [[x, -y + alivio], [x, y - alivio]]]
    base.dibujo.trazos.push(...moverC(dobla, dx, dy).map((pts) => ({ pts, cerrado: false, capa: "doblez" })))
    r = { ...base, vista: null }
    datos.push(["Plantilla", `${Math.round(base.ancho)} × ${Math.round(base.alto)} mm`])
    avisos.push("Las líneas punteadas son de doblez: no se cortan. Dobla hacia atrás, de alivio a alivio: la cara del dibujo queda por fuera. Luego suelda las cuatro esquinas.", `El desarrollo ya descuenta ${r1(bd)} mm por doblez, con radio interior de ${r1(T)} mm. Si tu dobladora hace otro radio, dobla primero un retazo.`)
    if (T > 3.1) avisos.push("Este calibre pide una dobladora fuerte: si no la tienes, elige «Soldada».")
    if (Math.min(base.ancho, base.alto) > 1220 || Math.max(base.ancho, base.alto) > 2440) avisos.push("La plantilla no cabe en una hoja de 1220 × 2440 mm: hazla más chica o elige «Soldada».")
  } else {
    const w = B - 2 * T
    r = { ...acomodar([frente, { nombre: "Atrás", corte: [pared(A)], grabado: [] }, { nombre: "Lado izquierdo", corte: [pared(w)], grabado: [] }, { nombre: "Lado derecho", corte: [pared(w)], grabado: [] }, { nombre: "Piso", corte: restarC([rect(-bx / 2, -by / 2, bx / 2, by / 2)], dren), grabado: [] }], avisos, Math.max(1200, (A + 2 * s) * 2.2), 8), vista: null }
    avisos.push("Los lados y el piso van por dentro del frente y de la pieza de atrás. Puntea todo antes de soldar corrido para que no se tuerza.")
  }
  if (!o.dren) avisos.push("Sin barrenos el agua se queda y pudre la raíz: ponle al menos uno.")
  avisos.push("Por dentro píntala con primario anticorrosivo o usa lámina galvanizada. No sueldes galvanizada sin ventilación: su humo es tóxico.")

  // vista: el frente, el lado derecho y la boca, en perspectiva sencilla
  const v = (X: number, Y: number, Z: number): P => [X + Y * 0.42, Z + Y * 0.24]
  const [a0, a1, b0, b1] = [-A / 2, A / 2, 0, B]
  const cara = moverC(frente.corte, 0, 0).map((p) => p.map(([u, z]) => { const t = (z / largo) * s; return v(u, -t, (z / largo) * H) }))
  r.vista = vistaDe([
    { tono: "metal", pts: [[v(a0 - s, -s, H), v(a1 + s, -s, H), v(a1 + s, b1 + s, H), v(a0 - s, b1 + s, H)]] },
    { tono: "madera", pts: [[v(a1, b0, 0), v(a1, b1, 0), v(a1 + s, b1 + s, H), v(a1 + s, b0 - s, H)]] },
    { tono: "metal", pts: [[v(a0, 0, 0), v(a1, 0, 0), v(a1 + s, -s, H), v(a0 - s, -s, H)]] },
    { tono: "frente", pts: cara },
  ], 12)
  r.datos = datos
  return r
}

// ───────────────────────── Tabla de quesos ─────────────────────────
export type FormaTabla = "pala" | "recta" | "redonda"
export type OpcionesTabla = Maquina & {
  forma: FormaTabla
  ancho: number
  /** largo sin el mango (la redonda no lo usa) */
  largo: number
  nombre: string
  detalle: string
  /** ranura alrededor para que no escurra */
  ranura: boolean
  /** hoyo para colgarla o agarrarla */
  asa: boolean
}
export const TABLA_INICIO: OpcionesTabla = { ...MAQUINA_INICIO, espesor: 18, forma: "pala", ancho: 220, largo: 300, nombre: "Los Rivera", detalle: "Desde 2026", ranura: true, asa: true }

export function hacerTablaQuesos(f: Fuente, o: OpcionesTabla): ResultadoArmado {
  const nombre = visible(o.nombre), detalle = visible(o.detalle)
  const { error, avisos } = revisarArmada(f, o, [nombre, detalle], [["Ancho", o.ancho, 100, 600], ["Largo", o.forma === "redonda" ? o.ancho : o.largo, 100, 900]], [3, 40])
  if (error) return noSale(error)
  const W = o.ancho, L = o.forma === "redonda" ? W : o.largo
  const cuerpo = o.forma === "redonda" ? [circulo(0, L / 2, W / 2, 160)] : redondear([rect(-W / 2, 0, W / 2, L)], Math.min(W, L) * (o.forma === "pala" ? 0.14 : 0.07))
  let sil = cuerpo, asa: P[][] = []
  if (o.forma === "pala") {
    const w = Math.max(50, W * 0.22), h = Math.max(90, W * 0.5)
    // hombros suaves: se achica lo agrandado
    const mango = redondear([rect(-w / 2, L - 30, w / 2, L + h)], w * 0.42)
    sil = desplazarC(desplazarC(unirC([...cuerpo, ...mango]), w * 0.45), -w * 0.45)
    if (o.asa) asa = [circulo(0, L + h - w / 2, Math.max(6, w * 0.13), 48)]
  } else if (o.asa) {
    // agarre alargado para los dedos en la recta; hoyo para colgar en la redonda
    asa = o.forma === "recta" ? redondear([rect(-Math.min(50, W * 0.22), L - 42, Math.min(50, W * 0.22), L - 18)], 11.9) : [circulo(0, L - 28, 9, 48)]
  }
  const g = Math.max(12, Math.min(W, L) * 0.065)
  const arriba = o.forma !== "pala" && o.asa ? (o.forma === "recta" ? 54 : 46) : 0
  const canal = o.ranura ? (arriba && o.forma === "recta" ? redondear([rect(-W / 2 + g, g, W / 2 - g, L - arriba)], Math.min(W, L) * 0.05) : arriba ? restarC(desplazarC(cuerpo, -g), desplazarC(asa, 12)) : desplazarC(cuerpo, -g)) : []
  // el nombre al centro; el detalle abajo, más chico
  const cy = L / 2 - arriba * (o.forma === "recta" ? 0.4 : 0.1), hz = Math.min(L * 0.3, W * 0.42), mx = W / 2 - g * (o.ranura ? 2 : 1.4)
  const grabado: P[][] = []
  if (nombre) grabado.push(...unirTexto(textoEnCaja(f, nombre, { x0: -mx * 0.96, x1: mx * 0.96, y0: cy - hz * 0.35, y1: cy + hz * 0.55 }).pts))
  if (detalle) {
    const y = grabado.length ? caja(grabado).y0 - W * 0.05 : cy
    grabado.push(...unirTexto(textoEnCaja(f, detalle, { x0: -mx * 0.6, x1: mx * 0.6, y0: y - W * 0.08, y1: y }).pts))
  }
  const pieza: PiezaArmada = { nombre: "Tabla", corte: restarC(sil, asa), grabado: [...grabado, ...canal] }
  if (o.ranura) avisos.push(o.fresa ? "La ranura es una sola línea: pásala con fresa de bola de 6 a 10 mm, a 4 mm de hondo." : "La ranura sale como línea grabada: en láser es adorno. Para que junte el jugo hay que hacerla con router.")
  avisos.push("Usa madera dura y cerrada (encino, maple, parota) y termínala con aceite mineral de grado alimenticio. El MDF y el triplay no son para alimentos.")
  if (o.espesor < 12) avisos.push("Para que no se doble con la humedad, usa madera de 15 mm o más.")
  if (!o.fresa && o.espesor > 10) avisos.push("Un láser CO₂ de taller no suele cortar madera dura de más de 10 mm: graba con láser y corta el contorno con router o caladora.")
  const linea = canal.length ? unirC([...desplazarC(canal, 1.6)]).concat(desplazarC(canal, -1.6).map((p) => [...p].reverse())) : []
  const k = caja(pieza.corte)
  return { ...acomodar([pieza], avisos), vista: vistaDe([{ tono: "frente", pts: pieza.corte }, { tono: "madera", pts: linea }, { tono: "tinta", pts: grabado }]), datos: [["Medida", `${Math.round(k.x1 - k.x0)} × ${Math.round(k.y1 - k.y0)} mm`]] }
}
