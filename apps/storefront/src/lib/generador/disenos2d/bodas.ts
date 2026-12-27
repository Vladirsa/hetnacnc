// Diseños 2D › Bodas, XV y eventos. Puros (sin DOM), en mm.
import { cajaVino } from "./casaRegalos"
import { birrete, coronita } from "../fiestas"
import { textoEnArco } from "../letreros2d"
import type { P } from "../geo2d"
import { bez, caja, circulo, corazon, desplazarC, engrosar, moverC, rect, restarC, unirC, unirFiguras } from "../poligonos"
import { type Forma, aire, barrenos, cajaTapa, camposPatron, despejar, enPared, entera, filete, firme, huecosDe, opForma, patas, placa, ramas } from "./comunes"
import { type Figura, elipse, figura, opcionesFigura } from "./figuras"
import { type Ctx, type Diseno2D, DOS_LETRAS, type Pieza2D, conPie, lis, noSale, num, op, r1, redondear, sec, sw, txt } from "./kit"
import { acostada, deFrente } from "./solido"

const ADORNOS: [string, string][] = [["ninguno", "Ninguno"], ["corazon", "Corazones"], ["anillos", "Anillos"], ["corona", "Corona"], ["birrete", "Birrete"], ["flor", "Flores"], ["paloma", "Paloma"], ["cruz", "Cruz"], ["estrella", "Estrella"]]
/** Adorno de fiesta centrado en (cx, cy) dentro de w × h. */
function adorno(c: Ctx, id: string, cx: number, cy: number, w: number, h: number): P[][] {
  const q = Math.min(w, h)
  if (id === "ninguno" || q < 5) return []
  if (id === "anillos") { const r = Math.min(h / 2, w / 3.3), g = Math.max(c.m.minimo, r * 0.17), aro = (x: number) => restarC([circulo(x, cy, r, 80)], [circulo(x, cy, r - g, 80)]); return firme(c, restarC([...aro(cx - r * 0.62)], [circulo(cx + r * 0.62, cy, r + g * 0.5, 80)]).concat(aro(cx + r * 0.62))) }
  if (id === "corona") return firme(c, [coronita(cx, cy - q * 0.33, q)])
  if (id === "birrete") return firme(c, [birrete(cx, cy - q * 0.35, q)])
  const f: Record<string, Figura> = { corazon: "corazon", flor: "flor", paloma: "pajaro", cruz: "cruz", estrella: "estrella" }
  return firme(c, figura(f[id] ?? "corazon", cx, cy, w, h))
}
const opAdorno = (ini: string) => op("adorno", ADORNOS, { ini, columnas: 3 })

// ───────────────────────── Invitación ─────────────────────────
const invitacion: Diseno2D = {
  icono: "M3 5h18v14H3zM12 5v14M7 9l1.500 1.500L7 12l-1.500-1.500z",
  letras: DOS_LETRAS, inicioMaquina: { proceso: "co2", grueso: "0.3" }, grueso: [0.15, 1.5],
  secciones: [
    sec("Invitación", [op("modelo", [["libro", "Se abre como libro"], ["puertas", "Dos puertas"], ["funda", "Una sola hoja"]], { columnas: 1 }), num("ancho", "Ancho cerrada", 130, [80, 210]), num("alto", "Alto", 180, [80, 300])]),
    sec("Calado", [...camposPatron(16, 2, [8, 60])]),
    sec("Texto", [txt("nombres", "Nombres o iniciales", "Ana y Luis", 40), txt("fecha", "Fecha", "20 de mayo", 40), sw("tarjeta", "Con la tarjeta de adentro", true), lis("datos", "Datos de la tarjeta", ["Ana y Luis", "20 de mayo, 5 de la tarde", "Parroquia de San José", "Recepción: Salón Las Rosas"], 400, (v) => v.tarjeta === true)]),
  ],
  hacer: (c) => {
    const W = c.n("ancho"), H = c.n("alto"), mod = c.s("modelo"), m = Math.max(7, W * 0.06), nom = c.s("nombres"), fec = c.s("fecha")
    // el medallón queda entero para escribir ahí
    const mw = W * 0.62, mh = Math.min(H * 0.3, mw * 0.62), med = (cx: number) => elipse(cx, H / 2, mw / 2, mh / 2), textos = (cx: number): P[][][] => [c.t(nom, { x0: cx - mw * 0.37, x1: cx + mw * 0.37, y0: H / 2 - mh * 0.08, y1: H / 2 + mh * 0.32 }), c.t(fec, { x0: cx - mw * 0.28, x1: cx + mw * 0.28, y0: H / 2 - mh * 0.32, y1: H / 2 - mh * 0.16 }, 2)]
    const cala = (x0: number, x1: number, libre: P[][]) => despejar(c, huecosDe(c, x0 + m, m, x1 - m, H - m), libre), borde = (cx: number) => restarC([elipse(cx, H / 2, mw / 2 - 1.6, mh / 2 - 1.6)], [elipse(cx, H / 2, mw / 2 - 2.1, mh / 2 - 2.1)]), piezas: Pieza2D[] = []
    const dobla = (x: number): P[] => [[x, 0], [x, H]]
    if (mod === "libro") {
      const corte = restarC([rect(0, 0, 2 * W, H)], cala(W, 2 * W, [med(1.5 * W)]))
      piezas.push({ nombre: "Invitación", corte, grabado: [...textos(1.5 * W).flat(), ...borde(1.5 * W)], doblez: [dobla(W)], tono: "papel" })
    } else if (mod === "puertas") {
      const h = W / 2 - 0.5, corte = restarC([rect(0, 0, W + 2 * h, H)], [...cala(0, h, []), ...cala(h + W, W + 2 * h, [])])
      piezas.push({ nombre: "Invitación", corte, doblez: [dobla(h), dobla(h + W)], tono: "papel" })
      // la faja tapa la unión de las puertas y trae los nombres
      const f = redondear([elipse(0, 0, mw / 2, mh / 2)], 1)
      piezas.push({ nombre: "Medallón", corte: moverC(f, 0, H / 2), grabado: textos(0).flat(), tono: "acento" })
    } else piezas.push({ nombre: "Invitación", corte: restarC([rect(0, 0, W, H)], cala(0, W, [med(W / 2)])), grabado: [...textos(W / 2).flat(), ...borde(W / 2)], tono: "papel" })
    if (c.b("tarjeta")) {
      const w = W - 6, h = H - 6, filas = c.l("datos", 10), alto = (h - 24) / Math.max(4, filas.length + 1), tx = c.parejos(filas, filas.map((_, i) => ({ x0: w * 0.1, x1: w * 0.9, y0: h - 12 - (i + 1.2) * alto + alto * 0.25, y1: h - 12 - (i + 1.2) * alto + alto * 0.62 })), 2), sil = redondear([rect(0, 0, w, h)], 4)
      piezas.push({ nombre: "Tarjeta", corte: sil, grabado: [...tx.flat(), ...restarC(desplazarC(sil, -4), desplazarC(sil, -4.4))], tono: "frente" })
    }
    return { piezas, avisos: ["Marca los dobleces con poca fuerza, por el lado de adentro. Prueba primero con un retazo: el láser puede dejar la orilla café.", mod === "puertas" ? "Pega el medallón sólo en una puerta." : "Pega la tarjeta por adentro."].slice(0, mod === "funda" ? 1 : 2), datos: [["Cerrada", `${r1(W)} × ${r1(H)} mm`], ["Papel", `${r1(mod === "funda" ? W : 2 * W)} × ${r1(H)} mm`]] }
  },
  plana: true,
}

// ───────────────────────── Letrero de bienvenida ─────────────────────────
const bienvenida: Diseno2D = {
  icono: "M6 3h12v14H6zM9 7h6M9 10h6M7 17l-2 4M17 17l2 4",
  letras: DOS_LETRAS, inicioMaquina: { proceso: "router", grueso: "9" }, grueso: [3, 19],
  secciones: [
    sec("Texto", [txt("arriba", "Arriba", "Bienvenidos / a nuestra boda", 60), txt("nombres", "Nombres (/ = otro renglón)", "Ana / y Luis", 50), txt("fecha", "Fecha", "20 de mayo 2027", 40), opAdorno("anillos")]),
    sec("Tamaño", [opForma(["arco", "clasica", "recta", "redondeada"]), num("ancho", "Ancho", 500, [200, 1200]), num("alto", "Alto", 800, [300, 2000]), sw("patas", "Con patas", true)]),
  ],
  hacer: (c) => {
    const W = c.n("ancho"), H = c.n("alto"), forma = c.s("forma") as Forma, conP = c.b("patas")
    if (H < W * 0.9) noSale("El letrero va parado: hazlo más alto que ancho.")
    const sil = placa(forma, W, H), Hp = Math.min(H * 0.24, 260), [ax, ay] = aire(forma, W, H), m = Math.max(ax, W * 0.1), y0 = conP ? Hp * 0.6 : ay, y1 = H - ay * (forma === "arco" ? 1.4 : 1), h = y1 - y0, z = (a: number, b: number, k = 0) => ({ x0: -W / 2 + m + k * W, x1: W / 2 - m - k * W, y0: y0 + h * a, y1: y0 + h * b })
    const tx = [c.t(c.s("arriba"), z(0.6, 0.79, 0.04), 2), c.t(c.s("nombres"), z(0.2, 0.55)), c.t(c.s("fecha"), z(0.05, 0.13, conP ? 0.15 : 0.08), 2), adorno(c, c.s("adorno"), 0, y0 + h * 0.91, W * 0.3, h * 0.15)], raya = filete(c, sil, W * 0.035, conP ? [-1, 1].map((s) => rect(s * W * 0.32 - c.e, -9, s * W * 0.32 + c.e, Hp * 0.5 + 6)) : [], Math.max(0.8, W * 0.003))
    if (!conP) return { piezas: [{ ...c.marca("Letrero", sil, tx, raya), en: [deFrente(0, 0, 0)], tono: "papel" }], datos: [["Letrero", `${r1(W)} × ${r1(H)} mm`]] }
    const p = patas(c, sil, W * 0.32, Math.max(H * 0.42, 160), Hp)
    return { piezas: [{ ...c.marca("Letrero", p.sil, tx, raya), en: [deFrente(0, c.e / 2, 0)], tono: "papel" }, p.pata], avisos: H > 1000 ? ["Al aire libre ponle peso en las patas: el viento lo puede tirar."] : [], datos: [["Letrero", `${r1(W)} × ${r1(H)} mm`]] }
  },
}

// ───────────────────────── Plano de mesas ─────────────────────────
const planoMesas: Diseno2D = {
  icono: "M4 3h16v18H4zM7 7h4M7 9h4M13 7h4M13 9h4M7 13h4M7 15h4M13 13h4M13 15h4",
  letras: DOS_LETRAS, inicioMaquina: { proceso: "co2", grueso: "3" }, grueso: [2, 19],
  secciones: [
    sec("Invitados", [lis("mesas", "Una mesa por renglón: nombre: invitados", ["Mesa 1: Ana Rivera, Luis Soto, Carmen Díaz, Jorge Luna, Rosa Vega, Pablo Ríos", "Mesa 2: Elena Cruz, Mario León, Sofía Peña, Raúl Mora, Lucía Gil, Hugo Paz", "Mesa 3: Irma Lara, Óscar Rey, Nora Sanz, Iván Cano, Eva Rosas, Tomás Ruiz", "Mesa 4: Julia Mata, Saúl Nava, Alma Reyes, Beto Cid, Dora Lugo, Félix Oro"], 6000)], "Hasta 40 mesas. Separa a los invitados con comas."),
    sec("Letrero", [op("modelo", [["tablero", "Un tablero"], ["tarjetas", "Una placa por mesa"]], { columnas: 2 }), txt("titulo", "Título", "Encuentra tu mesa", 40, (v) => v.modelo === "tablero"), num("ancho", "Ancho", 500, [80, 1200]), num("columnas", "Columnas", 2, [1, 6], { sufijo: "", si: (v) => v.modelo === "tablero" }), sw("patas", "Con patas", true, (v) => v.modelo === "tablero")]),
  ],
  hacer: (c) => {
    const W = c.n("ancho"), mesas = c.l("mesas", 40).map((x) => { const i = x.indexOf(":"); return { nombre: i < 0 ? x : x.slice(0, i).trim(), gente: i < 0 ? [] : x.slice(i + 1).split(",").map((q) => q.trim()).filter(Boolean) } })
    if (!mesas.length) noSale("Escribe al menos una mesa con sus invitados.")
    const max = Math.max(...mesas.map((x) => x.gente.length)), filas = mesas.flatMap((x) => x.gente)
    const bloque = (w: number, alto: number, x: number, y: number, i: number) => ({ titulo: { x0: x + w * 0.05, x1: x + w * 0.95, y0: y - alto * 1.35, y1: y }, gente: mesas[i].gente.map((_, k) => ({ x0: x + w * 0.05, x1: x + w * 0.95, y0: y - alto * (2.6 + k * 1.35), y1: y - alto * (1.8 + k * 1.35) })), h: alto * (2 + max * 1.35) })
    const revisa = (pts: P[][]) => { if (pts.length) { const k = caja(pts); if (k.y1 - k.y0 < 2) noSale("Los nombres salen de menos de 2 mm: hazlo más ancho o con menos columnas.") } }
    if (c.s("modelo") === "tarjetas") {
      const w = Math.min(W, 300), alto = Math.max(4, w * 0.055), b = bloque(w, alto, 0, 0, 0), H = b.h + alto * 1.4, d = c.d(5), n = mesas.length, forma = redondear([rect(0, -b.h, w, H - b.h + alto)], w * 0.05), hoyo = circulo(w / 2, H - b.h + alto - Math.max(d, w * 0.05), d / 2, 32)
      const todo = c.parejos(filas, mesas.flatMap((_, i) => bloque(w, alto, 0, 0, i).gente), 2); revisa(todo[0] ?? [])
      let k = 0
      return { piezas: mesas.map((x, i): Pieza2D => ({ ...c.marca(x.nombre, restarC(forma, [hoyo]), [c.t(x.nombre, bloque(w, alto, 0, 0, i).titulo), ...x.gente.map(() => todo[k++])]), en: enPared(i, n, w, H + alto), tono: "papel" })), avisos: W > 300 ? ["Cada placa se hace de 300 mm de ancho como máximo."] : [], datos: [["Mesas", String(n)], ["Invitados", String(filas.length)]] }
    }
    const cols = Math.min(Math.round(c.n("columnas")), mesas.length), m = W * 0.07, w = (W - 2 * m) / cols, alto = Math.min(w * 0.085, 16), ren = Math.ceil(mesas.length / cols), T = W * 0.17, hb = bloque(w, alto, 0, 0, 0).h + alto * 1.3, conP = c.b("patas"), pie = conP ? 90 : m, H = pie + ren * hb + T + m, Hp = Math.min(200, H * 0.3)
    const pos = mesas.map((_, i) => bloque(w, alto, -W / 2 + m + (i % cols) * w, H - m - T - Math.floor(i / cols) * hb, i)), gente = c.parejos(filas, pos.flatMap((q) => q.gente), 2), tit = c.parejos(mesas.map((x) => x.nombre), pos.map((q) => q.titulo)), sil = placa("redondeada", W, H)
    revisa(gente[0] ?? [])
    const tx = [c.t(c.s("titulo"), { x0: -W / 2 + m, x1: W / 2 - m, y0: H - m - T * 0.62, y1: H - m }), ...tit, ...gente]
    if (!conP) return { piezas: [{ ...c.marca("Plano de mesas", sil, tx), en: [deFrente(0, 0, 0)], tono: "papel" }], datos: [["Tablero", `${r1(W)} × ${r1(H)} mm`], ["Invitados", String(filas.length)]] }
    const p = patas(c, sil, W * 0.3, Math.max(H * 0.42, 160), Hp)
    return { piezas: [{ ...c.marca("Plano de mesas", p.sil, tx), en: [deFrente(0, c.e / 2, 0)], tono: "papel" }, p.pata], datos: [["Tablero", `${r1(W)} × ${r1(H)} mm`], ["Invitados", String(filas.length)]] }
  },
}

// ───────────────────────── Caja de recuerdo ─────────────────────────
const cajaRecuerdo: Diseno2D = {
  icono: "M4 9h16v11H4zM3 6h18v3H3zM12 6v14M9 3.500c0 2 3 2.500 3 2.500s3-.5 3-2.500-3-1-3 1c0-2-3-3-3-1z",
  letras: DOS_LETRAS, inicioMaquina: { proceso: "co2", grueso: "3" }, grueso: [2, 9],
  secciones: [
    sec("Invitados", [lis("nombres", "Un nombre por renglón", ["Ana", "Luis", "Sofía", "Mateo"], 2000)], "Sale una caja por nombre, hasta 60."),
    sec("Caja", [num("ancho", "Ancho por dentro", 70, [35, 250]), num("fondo", "Fondo por dentro", 70, [35, 250]), num("alto", "Alto por dentro", 45, [25, 200]), opAdorno("corazon"), txt("frente", "Texto del frente", "20 de mayo 2027", 40)]),
  ],
  hacer: (c) => {
    const ns = c.l("nombres", 60), X = c.n("ancho"), Y = c.n("fondo"), Z = c.n("alto"), m = Math.max(4, 2 * c.m.minimo)
    if (!ns.length) noSale("Escribe al menos un nombre.")
    const L = Y + 2 * c.e + 2 * Math.max(4, c.e, c.m.minimo), y0 = -c.e - Math.max(4, c.e, c.m.minimo), tx = c.parejos(ns, ns.map(() => ({ x0: m, x1: X - m, y0: y0 + L * 0.18, y1: y0 + L * 0.42 }))), ad = adorno(c, c.s("adorno"), X / 2, y0 + L * 0.68, X * 0.5, L * 0.38)
    const frente = [c.t(c.s("frente"), { x0: m, x1: X - m, y0: Z * 0.3, y1: Z * 0.7 }, 2)], una = cajaTapa(c, X, Y, Z, { tapa: [tx[0], ad], frente }), paso = X + 6 * c.e + 25, ver = Math.min(ns.length, 3)
    const corre = (p: Pieza2D, solo?: number): Pieza2D => ({ ...p, copias: solo === undefined ? ns.length * (p.en?.length ?? 1) : 1, en: p.en!.flatMap((l) => (solo === undefined ? Array.from({ length: ver }, (_, i) => i) : solo < ver ? [solo] : []).map((i) => ({ ...l, o: [l.o[0] + i * paso, l.o[1], l.o[2]] as [number, number, number] }))) })
    const [fondo, fr, esp, cos, tapa, guia] = una.piezas
    return {
      piezas: [...[fondo, fr, esp, cos, guia].map((p) => corre(p)), ...ns.map((n, i) => corre({ ...tapa, ...c.marca(`Tapa: ${n}`, tapa.corte, [tx[i], ad]) }, i))],
      datos: [["Cajas", String(ns.length)], ["Por dentro", `${r1(X)} × ${r1(Y)} × ${r1(Z)} mm`]],
    }
  },
}

// ───────────────────────── Medallas ─────────────────────────
const medallas: Diseno2D = {
  icono: "M8 3l4 6 4-6M12 9a6 6 0 1 0 0 12 6 6 0 0 0 0-12zM12 13v4",
  letras: [{ etiqueta: "Letra", inicio: "anton", primero: "Molde" }], inicioMaquina: { proceso: "co2", grueso: "3" }, plana: true, grueso: [0.7, 9],
  secciones: [
    sec("Textos", [lis("centros", "Una medalla distinta por renglón", ["1", "2", "3"], 900), txt("arriba", "Arriba", "TORNEO DE FUTBOL", 40), txt("abajo", "Abajo", "2027", 40), op("figura", [["ninguna", "Sin figura"], ...opcionesFigura(["estrella", "corazon", "sol", "caballo", "gallo", "perro", "huella", "corre"])])], "Lo del renglón va en grande al centro: el lugar, un nombre o una categoría."),
    sec("Medalla", [num("d", "Diámetro", 70, [40, 200]), num("liston", "Ancho del listón", 20, [8, 50]), num("copias", "Copias de cada una", 1, [1, 200], { sufijo: "" })]),
  ],
  hacer: (c) => {
    const D = c.n("d"), R = D / 2, L = c.n("liston") + 2, min = c.m.minimo, lista = c.l("centros", 60), g = Math.max(3, c.d(3)), a = Math.max(3.5, 2 * min), w = L / 2 + a, yo = Math.sqrt(Math.max(0, R * R - w * w))
    if (!lista.length) noSale("Escribe qué dice cada medalla.")
    if (w > R * 0.8) noSale("El listón es muy ancho para esa medalla: hazla más grande.")
    const sil = restarC(redondear(unirFiguras([circulo(0, 0, R, 160), rect(-w, yo - 2, w, R + g + a)]), Math.min(2, a / 2)), [rect(-L / 2, R + a * 0.4, L / 2, R + a * 0.4 + g)])
    const alto = R * 0.17, base = R * 0.74, arco = (t: string, up: boolean): P[][] => { if (!t) return []; for (const k of [1, 0.85, 0.7, 0.55, 0.45]) { const p = textoEnArco(c.f, t, alto * k, up ? base : base + alto, up, alto * 0.08); const q = caja(p); if (q.x1 - q.x0 < R * 1.7 && (up ? q.y0 > -R * 0.1 : q.y1 < R * 0.05)) return p } return noSale("El texto no cabe en la orilla: usa menos letras.") }
    const anillo = (r: number): P[][] => (c.m.calado ? [] : restarC([circulo(0, 0, r, 160)], [circulo(0, 0, r - Math.max(0.5, R * 0.014), 160)])), fig = c.s("figura"), conF = fig !== "ninguna", arcos = [...arco(c.s("arriba"), true), ...arco(c.s("abajo"), false)]
    const tx = c.parejos(lista, lista.map(() => ({ x0: -R * 0.52, x1: R * 0.52, y0: conF ? -R * 0.46 : -R * 0.42, y1: conF ? R * 0.02 : R * 0.42 })))
    return { piezas: lista.map((t, i) => ({ ...c.marca(`Medalla: ${t}`, sil, [tx[i], c.opcional("El texto de la orilla", arcos), conF ? firme(c, figura(fig as Figura, 0, R * 0.32, R * 0.6, R * 0.5)) : []], [...anillo(R * 0.965), ...anillo(R * 0.66)]), copias: Math.round(c.n("copias")) })), datos: [["Medalla", `${r1(D)} mm`], ["Total", String(lista.length * Math.round(c.n("copias")))]] }
  },
}

// ───────────────────────── Trofeo ─────────────────────────
const copa = (W: number, H: number, asa: number): P[][] => {
  const asas = [-1, 1].flatMap((s) => engrosar([bez([s * W * 0.27, H * 0.88], [s * W * 0.58, H * 0.92], [s * W * 0.52, H * 0.56], [s * W * 0.17, H * 0.52], 24)], asa))
  const vaso: P[] = [[-W * 0.32, H], ...bez([-W * 0.29, H * 0.94], [-W * 0.28, H * 0.6], [-W * 0.16, H * 0.46], [-W * 0.05, H * 0.4], 20), [-W * 0.05, H * 0.2], [-W * 0.2, H * 0.12], [-W * 0.2, 0]]
  return unirC([[...vaso, ...[...vaso].reverse().map(([x, y]) => [-x, y] as P)].reverse(), ...asas])
}
const trofeo: Diseno2D = {
  icono: "M7 4h10v5a5 5 0 0 1-10 0zM7 5H4c0 4 2 5 3.500 5M17 5h3c0 4-2 5-3.500 5M12 14v4M8 21h8v-3H8z",
  letras: DOS_LETRAS, inicioMaquina: { proceso: "co2", grueso: "6" }, grueso: [3, 19],
  secciones: [
    sec("Trofeo", [op("modelo", [["copa", "Copa"], ["estrella", "Estrella"], ["arco", "Placa de arco"], ["figura", "Con figura"]], { columnas: 2 }), op("figura", opcionesFigura(["caballo", "gallo", "toro", "perro", "corre", "pez", "corazon", "agave"]), { si: (v) => v.modelo === "figura" }), num("alto", "Alto", 200, [100, 500])]),
    sec("Texto", [txt("grande", "En la figura", "1er / lugar", 30), lis("base", "En la base", ["Sofía Rivera", "Torneo de verano 2027"], 200), num("copias", "Cuántos trofeos", 1, [1, 100], { sufijo: "" })]),
  ],
  hacer: (c) => {
    const H = c.n("alto"), mod = c.s("modelo"), min = c.m.minimo, n = Math.round(c.n("copias")), pedestal = H * 0.06
    let sil: P[][], W: number, zona: { x0: number; x1: number; y0: number; y1: number }
    if (mod === "copa") { W = H * 0.72; sil = moverC(copa(W, H - pedestal, Math.max(H * 0.03, 1.6 * min)), 0, pedestal); zona = { x0: -W * 0.2, x1: W * 0.2, y0: H * 0.62, y1: H * 0.92 } }
    else if (mod === "arco") { W = H * 0.62; sil = placa("arco", W, H); zona = { x0: -W * 0.36, x1: W * 0.36, y0: H * 0.24, y1: H * 0.74 } }
    else { W = H * 0.8; const f = (mod === "estrella" ? "estrella" : c.s("figura")) as Figura, q = figura(f, 0, 0, W, H * 0.8), k = caja(q); sil = moverC(q, 0, H - k.y1); W = k.x1 - k.x0; const x = Math.min(W * 0.35, H * 0.2); sil = unirFiguras([...sil, [[-x, 0], [x, 0], [Math.max(x * 0.4, 3 * min), H * 0.3], [Math.max(x * 0.3, 2 * min), H * 0.55], [-Math.max(x * 0.3, 2 * min), H * 0.55], [-Math.max(x * 0.4, 3 * min), H * 0.3]]]); zona = mod === "estrella" ? { x0: -W * 0.18, x1: W * 0.18, y0: H * 0.52, y1: H * 0.72 } : { x0: 0, x1: 0, y0: 0, y1: 0 } }
    const b = Math.max(H * 0.2, 5 * min + 10); sil = entera(c, unirC([...sil, rect(-b, 0, b, pedestal)]))
    const filas = c.l("base", 4), D = Math.max(60, H * 0.42, filas.length * 16 + 30), L = Math.max(H * 0.56, 2 * b + 12), p = conPie(c, sil, -b, b, { fondo: D, largo: L, texto: " " }), y = D * 0.62, a = Math.min(13, (y - 12) / Math.max(1, filas.length))
    const tx = c.parejos(filas, filas.map((_, i) => ({ x0: L * 0.07, x1: L * 0.93, y0: y - 5 - (i + 1) * a, y1: y - 5 - (i + 0.25) * a })), 2)
    const letra = zona.x1 > zona.x0 ? c.t(c.s("grande"), zona) : (() => { const q = c.s("grande"); if (q) c.avisa("Con figura, el texto grande va mejor en la base."); return [] })()
    return {
      piezas: [{ ...c.marca("Trofeo", p.sil, [letra]), en: [p.lugar], copias: n, tono: "acento" }, { ...p.base, ...c.marca("Base", p.base.corte, tx), copias: n }, { nombre: "Base de abajo", corte: redondear([rect(-10, -10, L + 10, D + 10)], 6), en: [{ ...p.base.en![0], o: [p.base.en![0].o[0], p.base.en![0].o[1], -c.e] }], copias: n, tono: "oscuro" }],
      avisos: ["Pega la base de abajo para darle peso; forra la de abajo con fieltro."], datos: [["Trofeo", `${r1(W)} × ${r1(H)} mm`]],
    }
  },
}

// ───────────────────────── Árbol de huellas ─────────────────────────
const arbolFirmas: Diseno2D = {
  icono: "M12 21v-9M12 14L6 8M12 13l6-6M12 12V5M5 7a2 2 0 1 0 0-.1M18 6a2 2 0 1 0 0-.1M12 4a2 2 0 1 0 0-.1",
  letras: DOS_LETRAS, inicioMaquina: { proceso: "co2", grueso: "3" }, grueso: [2, 15],
  secciones: [
    sec("Recuerdo", [op("modelo", [["huellas", "Árbol para huellas"], ["firmas", "Con hojas para firmar"]], { columnas: 1 }), txt("nombres", "Nombres", "Ana y Luis", 40), txt("fecha", "Fecha", "20 de mayo 2027", 40)]),
    sec("Tamaño", [num("ancho", "Ancho", 350, [180, 900]), num("invitados", "Hojas para firmar", 40, [6, 150], { sufijo: "", si: (v) => v.modelo === "firmas" }), op("hoja", [["corazon", "Corazones"], ["hoja", "Hojas"], ["circulo", "Círculos"]], { si: (v) => v.modelo === "firmas" }), num("tam", "Tamaño de la hoja", 32, [18, 70], { si: (v) => v.modelo === "firmas" })]),
  ],
  hacer: (c) => {
    const W = c.n("ancho"), H = W * 1.3, firmas = c.s("modelo") === "firmas", d = c.d(5), m = W * 0.05, sil = placa("redondeada", W, H), hoyos = barrenos(c, "redondeada", W, H, "4", d, m), pie = H * 0.21
    const puntas: P[] = [[-0.36, 0.5], [-0.3, 0.68], [-0.19, 0.6], [-0.15, 0.8], [0, 0.88], [0.03, 0.66], [0.16, 0.79], [0.2, 0.58], [0.31, 0.7], [0.36, 0.52]].map(([x, y]) => [x * W, y * H]), tronco = ramas(0, pie, puntas, W * 0.028, Math.max(W * 0.004, c.m.minimo * 0.6))
    const tx = [c.t(c.s("nombres"), { x0: -W * 0.38, x1: W * 0.38, y0: H * 0.09, y1: H * 0.17 }), c.t(c.s("fecha"), { x0: -W * 0.28, x1: W * 0.28, y0: H * 0.045, y1: H * 0.075 }, 2)], tabla: Pieza2D = { ...c.marca("Tablero", restarC(sil, hoyos), tx, tronco), en: [deFrente(0, 0, 0)], tono: "papel" }
    if (!firmas) return { piezas: [tabla], avisos: ["Cada invitado deja su huella con tinta en las ramas, como si fuera una hoja."], datos: [["Tablero", `${r1(W)} × ${r1(H)} mm`]] }
    const n = Math.round(c.n("invitados")), t = c.n("tam"), k = c.s("hoja"), hoja = k === "corazon" ? [corazon(0, 0, t)] : k === "hoja" ? entera(c, figura("hoja", 0, 0, t, t)) : [circulo(0, 0, t / 2, 60)], q = caja(hoja), w = q.x1 - q.x0 + 3, h = q.y1 - q.y0 + 3
    // la copa en renglones, de en medio para afuera
    const sitios: P[] = []
    for (let y = H * 0.4; y < H * 0.93; y += h) { const v = (y / H - 0.66) / 0.3, a = W * 0.42 * Math.sqrt(Math.max(0, 1 - v * v)); for (let x = -Math.floor(a / w); x * w <= a; x++) if (Math.abs(x * w) + t / 2 < W / 2 - m * 2) sitios.push([x * w, y]) }
    sitios.sort((a, b) => Math.hypot(a[0], (a[1] - H * 0.66) * 0.9) - Math.hypot(b[0], (b[1] - H * 0.66) * 0.9))
    if (n > sitios.length) c.avisa(`En el árbol caben ${sitios.length} hojas sin encimarse: hazlo más grande o las hojas más chicas.`)
    return { piezas: [tabla, { nombre: "Hoja para firmar", corte: hoja, copias: n, en: sitios.slice(0, n).map(([x, y]) => deFrente(x, -c.e, y)), tono: "acento" }], avisos: ["Los invitados firman las hojas con plumón delgado y se pegan en el árbol."], datos: [["Tablero", `${r1(W)} × ${r1(H)} mm`], ["Hojas", String(n)]] }
  },
}

// ───────────────────────── Porta anillos ─────────────────────────
const portaAnillos: Diseno2D = {
  icono: "M9 14a4 4 0 1 0 0-.1M15 14a4 4 0 1 0 0-.1M12 6c0-2 3-2 3 0s-3 3-3 3-3-1-3-3 3-2 3 0z",
  letras: DOS_LETRAS, inicioMaquina: { proceso: "co2", grueso: "6" }, grueso: [2.5, 12],
  secciones: [
    sec("Texto", [txt("nombres", "Nombres", "Ana y Luis", 40), txt("fecha", "Fecha", "20 · 05 · 2027", 40)]),
    sec("Pieza", [op("modelo", [["liston", "Para amarrar con listón"], ["ranura", "Los anillos van parados"]], { columnas: 1 }), op("forma", [["corazon", "Corazón"], ["redonda", "Redonda"], ["recta", "Rectangular"]]), num("ancho", "Ancho", 150, [90, 300])]),
  ],
  hacer: (c) => {
    const W = c.n("ancho"), e = c.e, f = c.s("forma"), H = f === "recta" ? W * 0.68 : f === "corazon" ? W * 0.95 : W, sil: P[][] = f === "corazon" ? (() => { const q = [corazon(0, 0, W)], k = caja(q); return moverC(q, 0, H / 2 - (k.y0 + k.y1) / 2) })() : placa(f === "redonda" ? "redonda" : "redondeada", W, H), y = H * (f === "corazon" ? 0.7 : 0.66)
    const tx = [c.t(c.s("nombres"), { x0: -W * 0.3, x1: W * 0.3, y0: H * 0.36, y1: H * 0.52 }), c.t(c.s("fecha"), { x0: -W * 0.17, x1: W * 0.17, y0: H * (f === "recta" ? 0.2 : 0.25), y1: H * (f === "recta" ? 0.3 : 0.32) }, 2)], raya = filete(c, sil, W * 0.03)
    if (c.s("modelo") === "liston") {
      const d = c.d(5), hoyos = [-1, 1].flatMap((s) => [-1, 1].map((q) => circulo(s * W * 0.19 + q * W * 0.045, y, d / 2, 32)))
      return { piezas: [{ ...c.marca("Placa", restarC(sil, hoyos), tx, raya), en: [acostada(0, 0, 0)], tono: "papel" }], avisos: ["Pasa un listón de 3 o 4 mm por cada par de barrenos y amarra ahí el anillo."], datos: [["Placa", `${r1(W)} × ${r1(H)} mm`]] }
    }
    const a = Math.max(3, c.m.fresa + 0.3), L = Math.min(22, W * 0.17), ranuras = [-1, 1].map((s) => redondear([rect(s * W * 0.17 - L / 2, y - a / 2, s * W * 0.17 + L / 2, y + a / 2)], c.m.fresa ? c.m.fresa / 2 : 0.3)[0])
    const aro = restarC([circulo(0, 0, 10.5, 60)], [circulo(0, 0, 8.7, 60)])
    return {
      piezas: [{ nombre: "Base", corte: sil, en: [acostada(0, 0, 0)], tono: "fondo" }, { ...c.marca("Placa", restarC(sil, ranuras), tx, raya), en: [acostada(0, 0, e)], tono: "papel" }],
      ajenas: [{ corte: aro, grueso: 2.4, en: [-1, 1].map((s) => deFrente(s * W * 0.17, y + 1.2, e + 10.5)), tono: "metal" }],
      avisos: ["Mete una tira de fieltro en la ranura para que el anillo quede apretado y no se raye."], datos: [["Placa", `${r1(W)} × ${r1(H)} mm`]],
    }
  },
}

// ───────────────────────── Alcancía para sobres ─────────────────────────
const alcancia: Diseno2D = {
  icono: "M4 8h16v12H4zM3 5h18v3H3zM9 6.500h6M9 12h6v4H9zM9 12l3 2 3-2",
  letras: DOS_LETRAS, inicioMaquina: { proceso: "co2", grueso: "3" }, grueso: [2.5, 12],
  secciones: [
    sec("Texto", [txt("arriba", "Arriba", "Sobres", 24), txt("nombres", "Nombres", "Ana y Luis", 40), txt("fecha", "Fecha", "20 de mayo 2027", 40), opAdorno("corazon")]),
    sec("Medidas por dentro", [num("ancho", "Ancho", 260, [150, 500]), num("fondo", "Fondo", 200, [120, 400]), num("alto", "Alto", 260, [120, 500]), num("ranura", "Largo de la ranura", 200, [80, 400])]),
  ],
  hacer: (c) => {
    const X = c.n("ancho"), Y = c.n("fondo"), Z = c.n("alto"), L = c.n("ranura"), a = 12
    if (L > X - 24) noSale("La ranura no cabe en la tapa: hazla más corta o la caja más ancha.")
    const m = X * 0.08, tx = [c.t(c.s("nombres"), { x0: m, x1: X - m, y0: Z * 0.3, y1: Z * 0.54 }), c.t(c.s("fecha"), { x0: X * 0.2, x1: X * 0.8, y0: Z * 0.14, y1: Z * 0.22 }, 2), adorno(c, c.s("adorno"), X / 2, Z * 0.76, X * 0.5, Z * 0.32)]
    const k = cajaTapa(c, X, Y, Z, { frente: tx, tapa: [c.t(c.s("arriba"), { x0: X * 0.2, x1: X * 0.8, y0: Y * 0.1, y1: Y * 0.32 })] }), r = redondear([rect(X / 2 - L / 2, Y / 2 - a / 2, X / 2 + L / 2, Y / 2 + a / 2)], 3)
    return { piezas: k.piezas.map((p) => (/apa$/.test(p.nombre) ? { ...p, corte: restarC(p.corte, r) } : p)), avisos: ["Cierra la tapa con dos tornillos o una chapa chica durante el evento."], datos: [["Por dentro", `${r1(X)} × ${r1(Y)} × ${r1(Z)} mm`], ["Ranura", `${r1(L)} × ${a} mm`]] }
  },
}

export const BODAS: Record<string, Diseno2D> = { "invitacion-calada": invitacion, "letrero-bienvenida": bienvenida, "plano-mesas": planoMesas, "caja-recuerdo": cajaRecuerdo, "medallas-liston": medallas, "trofeo-base": trofeo, "arbol-firmas": arbolFirmas, "porta-anillos": portaAnillos, "alcancia-sobres": alcancia, "caja-vino": cajaVino }
