// Diseños 2D › Deportes y premios: medalleros, cajas y marcos para medallas, trofeos y medallas que se
// unen. Puro (sin DOM), en mm; el frente mira hacia -y.
import type { P } from "../geo2d"
import { bez, caja, circulo, desplazarC, engrosar, estrella, exteriores, moverC, rect, restarC, unirC, unirFiguras } from "../poligonos"
import { cabeEnHoja, cajaTapa, entera, figuraFirme, filete, fotoEn, placa } from "./comunes"
import { JUGADOR } from "./escuelaDeportes"
import { type Figura, opcionesFigura } from "./figuras"
import { type Ajena, type CampoIni, type Ctx, DOS_LETRAS, type Diseno2D, type Lugar, type Pieza2D, type Tramo, aliviar, conPie, espigas, img, lis, noSale, num, op, r1, ranurasX, ranurasY, redondear, sec, sw, tabla, txt } from "./kit"
import { acostada, deFrente, deLado } from "./solido"

const DEPORTES: Figura[] = ["corredor", "ciclista", "nadador", "futbolista", "balon", "basquet", "karate", "gimnasta", "pesas", "montana", "caballo", "estrella"]
const camposFigura = (ini: Figura, ids: Figura[] = DEPORTES): CampoIni[] => [op("figura", opcionesFigura(ids), { ini, columnas: 3 }), img("foto", "O sube tu figura o logo")]
/** Lo de `a` que cae dentro de `b`. */
const recortar = (a: P[][], b: P[][]): P[][] => { if (!a.length) return a; const k = caja([...a, ...b]); return restarC(a, restarC([rect(k.x0 - 9, k.y0 - 9, k.x1 + 9, k.y1 + 9)], b)) }
/** La figura elegida (o la tuya) metida en una zona, lista para grabarse o calarse. */
const enZona = (c: Ctx, x0: number, y0: number, x1: number, y1: number): P[][] => {
  const f = fotoEn(c, c.s("figura") as Figura, (x0 + x1) / 2, y0, x1 - x0, y1 - y0), sobra = (y1 - y0 - f.h) / 2
  return figuraFirme(c, moverC(f.sil, 0, sobra))
}
/** Rodajas para despegar un tablero de la pared, ya puestas atrás de cada barreno. */
const separadores = (c: Ctx, hoyos: P[], d: number, hueco: number): Pieza2D => {
  const n = Math.max(1, Math.ceil(hueco / c.e)), D = Math.max(16, d + 6 * c.m.minimo, d + 2 * c.e + 1.5)
  return { nombre: "Separador para la pared", corte: restarC([circulo(0, 0, D / 2, 48)], [circulo(0, 0, d / 2, 32)]), en: hoyos.flatMap(([x, y]) => Array.from({ length: n }, (_, i) => deFrente(x, (i + 1) * c.e, y))), tono: "fondo" }
}
/** Barras donde se cuelgan los listones: los huecos que quedan entre ellas. */
function barras(c: Ctx, W: number, n: number, paso: number): { huecos: P[][]; alto: number; lado: number; util: number } {
  const b = Math.max(12, 2.2 * c.e, 4 * c.m.minimo), lado = Math.max(20, 1.5 * b), cols = Math.max(1, Math.ceil((W - 2 * lado) / 430)), w = (W - 2 * lado - (cols - 1) * b) / cols
  if (paso < b + 14) noSale("Las barras quedan muy juntas: sepáralas más.")
  const huecos = Array.from({ length: n }, (_, i) => Array.from({ length: cols }, (_, j) => redondear([rect(-W / 2 + lado + j * (w + b), b + i * paso, -W / 2 + lado + j * (w + b) + w, (i + 1) * paso)], 4)[0])).flat()
  return { huecos, alto: n * paso, lado, util: w * cols }
}
const camposBarras = (n: number, paso: number): CampoIni[] => [num("barras", "Barras para colgar", n, [1, 5], { sufijo: "" }), num("paso", "Separación entre barras", paso, [35, 150]), num("liston", "Ancho del listón", 25, [10, 50])]
const caben = (c: Ctx, util: number, n: number): [string, string] => ["Caben", `${Math.floor(util / (c.n("liston") + 4)) * n} medallas`]
/** Unas medallas de muestra en la barra de abajo, para que se vea cómo queda. */
const deMuestra = (c: Ctx, W: number, lado: number): Ajena[] => {
  const L = c.n("liston"), n = Math.min(5, Math.floor((W - 2 * lado) / 72)), xs = Array.from({ length: n }, (_, i) => -W / 2 + lado + ((W - 2 * lado) * (i + 0.5)) / n), b = Math.max(12, 2.2 * c.e, 4 * c.m.minimo)
  return [{ corte: [rect(-L / 2, -92, L / 2, b)], grueso: 1, en: xs.map((x) => deFrente(x, -c.e, 0)), tono: "tela" }, { corte: [circulo(0, -118, 30, 60)], grueso: 3, en: xs.map((x) => deFrente(x, -c.e, 0)), tono: "acento" }]
}
export const PARED = "Los separadores despegan el medallero de la pared para que pase el listón. Fíjalo con taquetes: las medallas pesan."

// ───────────────────────── Medallero con nombre ─────────────────────────
const medalleroNombre: Diseno2D = {
  icono: "M3 5h18M3 5v14M21 5v14M3 12h18M8 12v5M8 21a2 2 0 1 0 0-4 2 2 0 0 0 0 4M15 12v5M15 21a2 2 0 1 0 0-4 2 2 0 0 0 0 4",
  letras: DOS_LETRAS, inicioMaquina: { proceso: "co2", grueso: "6", calibre: "11" }, grueso: [2.5, 19],
  secciones: [
    sec("Texto y figura", [txt("nombre", "Nombre", "Sofía", 24), txt("frase", "Frase (opcional)", "Un kilómetro más", 40), ...camposFigura("corredor"), op("lugar", [["arriba", "Parada arriba"], ["lado", "Junto al nombre"], ["no", "Sin figura"]], { columnas: 3 })]),
    sec("Medallero", [num("ancho", "Ancho", 420, [220, 1100]), ...camposBarras(2, 55)]),
  ],
  hacer: (c) => {
    const W = c.n("ancho"), n = Math.round(c.n("barras")), k = barras(c, W, n, c.n("paso")), hc = Math.max(56, W * 0.24), H = k.alto + hc, frase = c.s("frase"), donde = c.s("lugar"), d = c.d(5), m = Math.max(10, d / 2 + 2.5 * c.m.minimo)
    let sil: P[][] = redondear([rect(-W / 2, 0, W / 2, H)], 8)
    if (donde === "arriba") { const f = fotoEn(c, c.s("figura") as Figura, W * 0.24, H - 3, W * 0.42, Math.min(W * 0.36, 260)); sil = entera(c, unirFiguras([...sil, ...f.sil])) }
    const hoyos: P[] = [[-W / 2 + m, H - m], [W / 2 - m, H - m], [-W / 2 + k.lado / 2, k.lado / 2 + 1], [W / 2 - k.lado / 2, k.lado / 2 + 1]]
    const x0 = -W / 2 + 2 * m, x1 = W / 2 - 2 * m, y0 = k.alto + hc * 0.1, y1 = H - hc * 0.12, corte = donde === "lado" ? x0 + Math.min(hc * 1.1, (x1 - x0) * 0.3) : x0
    const adorno = donde === "lado" ? enZona(c, x0, y0, corte - 8, y1) : []
    const tx = [c.t(c.s("nombre"), { x0: corte, x1, y0: frase ? y0 + hc * 0.26 : y0, y1 }), frase ? c.opcional("La frase", c.t(frase, { x0: corte, x1, y0, y1: y0 + hc * 0.17 }, 2)) : []]
    cabeEnHoja(c, W, caja(sil).y1)
    return {
      piezas: [{ ...c.marca("Medallero", restarC(sil, [...k.huecos, ...hoyos.map(([x, y]) => circulo(x, y, d / 2, 32))]), tx, adorno), en: [deFrente(0, 0, 0)], tono: "frente" }, separadores(c, hoyos, d, 12)],
      ajenas: deMuestra(c, W, k.lado), avisos: [PARED], datos: [["Medallero", `${r1(W)} × ${r1(caja(sil).y1)} mm`], caben(c, k.util, n)],
    }
  },
}

// ───────────────────────── Medallero con número de corredor ─────────────────────────
const medalleroCorredor: Diseno2D = {
  icono: "M3 4h18v16H3zM6 7h7v6H6zM15 8h4M15 11h4M6 17h12",
  letras: DOS_LETRAS, inicioMaquina: { proceso: "co2", grueso: "6" }, grueso: [2.5, 12],
  secciones: [
    sec("Texto", [txt("nombre", "Nombre o frase", "Mis carreras", 30), lis("marcas", "Tus mejores tiempos (distancia = tiempo)", ["5K = 24:10", "10K = 51:32", "21K = 1:58:20", "42K ="], 200), ...camposFigura("corredor")], "Si dejas el tiempo vacío sale un cuadro para escribirlo con gis o plumón."),
    sec("Número de corredor", [num("numAncho", "Ancho del número", 210, [120, 300]), num("numAlto", "Alto del número", 180, [100, 260])], "Mide uno tuyo: cambian de una carrera a otra."),
    sec("Medallero", [num("columna", "Ancho de la columna de tiempos", 170, [110, 400]), ...camposBarras(2, 55)]),
  ],
  hacer: (c) => {
    const e = c.e, A = c.n("numAncho") + 3, B = c.n("numAlto"), g = Math.max(7, 2.5 * c.m.minimo), labio = g + 6, mg = 16, col = c.n("columna"), W = 2 * mg + A + 2 * g + 14 + col, n = Math.round(c.n("barras")), k = barras(c, W, n, c.n("paso")), hc = Math.max(46, W * 0.13), yb = k.alto + 10, H = yb + g + B + 10 + hc
    const d = c.d(5), hoyos: P[] = [[-W / 2 + 11, H - 11], [W / 2 - 11, H - 11], [-W / 2 + k.lado / 2, k.lado / 2 + 1], [W / 2 - k.lado / 2, k.lado / 2 + 1]], xb = -W / 2 + mg, xc = W / 2 - mg - col
    const filas = c.l("marcas", 8).map((r) => r.split("=").map((x) => x.trim())), alto = (B + g) * (filas.length ? 0.58 : 0), paso = alto / Math.max(1, filas.length), yF = yb + alto
    const zona = (i: number, a: number, b: number) => ({ x0: xc + col * a, x1: xc + col * b, y0: yF - (i + 0.84) * paso, y1: yF - (i + 0.2) * paso })
    const izq = c.parejos(filas.map((x) => x[0]), filas.map((_, i) => zona(i, 0.02, 0.36)), 2, true), der = c.parejos(filas.map((x) => x[1] || ""), filas.map((_, i) => zona(i, 0.42, 0.98)), 2)
    const cuadros = filas.flatMap((x, i) => { if (x[1]) return []; const z = zona(i, 0.42, 0.98), r = [rect(z.x0, z.y0 - paso * 0.08, z.x1, z.y1 + paso * 0.08)]; return restarC(r, desplazarC(r, -0.8)) })
    const u = (w: number, x: number): P[][] => [[[x, 0], [x + A + 2 * g, 0], [x + A + 2 * g, B + g], [x + A + 2 * g - w, B + g], [x + A + 2 * g - w, w], [x + w, w], [x + w, B + g], [x, B + g]]]
    const sil = restarC(redondear([rect(-W / 2, 0, W / 2, H)], 8), [...k.huecos, ...hoyos.map(([x, y]) => circulo(x, y, d / 2, 32))])
    return {
      piezas: [
        { ...c.marca("Medallero", sil, [c.t(c.s("nombre"), { x0: -W / 2 + 24, x1: W / 2 - 24, y0: H - hc + 4, y1: H - 9 }), ...izq, ...der], [...cuadros, ...enZona(c, xc, yF + 8, xc + col, yb + g + B)]), en: [deFrente(0, 0, 0)], tono: "frente" },
        { nombre: "Canal del número", corte: u(g, 0), en: [deFrente(xb, -e, yb)], tono: "fondo" },
        { nombre: "Labio del canal", corte: u(labio, 0), en: [deFrente(xb, -2 * e, yb)], tono: "madera" }, separadores(c, hoyos, d, 12),
      ],
      ajenas: [{ corte: [rect(0, 0, A - 3, B - 2)], grueso: 0.4, en: [deFrente(xb + g + 1.5, -e - 0.2, yb + g)], tono: "papel" }, ...deMuestra(c, W, k.lado)],
      avisos: ["Pega el canal y su labio al frente: los números entran por arriba, uno sobre otro.", PARED], datos: [["Medallero", `${r1(W)} × ${r1(H)} mm`], caben(c, k.util, n)],
    }
  },
}

// ───────────────────────── Panal de medallas ─────────────────────────
const panal: Diseno2D = {
  icono: "M12 2l4 2.300v4.600L12 11 8 8.900V4.300zM7.500 10l4 2.300v4.600l-4 2.300-4-2.300v-4.600zM16.500 10l4 2.300v4.600l-4 2.300-4-2.300v-4.600z",
  letras: DOS_LETRAS, inicioMaquina: { proceso: "co2", grueso: "6" }, grueso: [2.5, 12],
  secciones: [
    sec("Una pieza por medalla", [lis("carreras", "Carrera / tiempo o lugar", ["Maratón CDMX / 4:12:30", "21K Guadalajara / 1:58:20", "10K Nocturna / 51:32", "Trail del Bosque / 3er lugar", "5K con causa / 24:10"], 1500)], "Cuando ganes otra, cortas una pieza más y el panal crece."),
    sec("Medalla", [num("d", "Diámetro de la medalla", 65, [30, 120]), num("liston", "Ancho del listón", 25, [10, 50])]),
  ],
  hacer: (c) => {
    const D = c.n("d"), L = c.n("liston") + 2, ls = c.l("carreras", 60).map((x) => x.split("/").map((y) => y.trim())), W = Math.max(D * 2.05, L * 2.6, 110), H = (W * Math.sqrt(3)) / 2, g = Math.max(3.5, c.d(3.5)), d = c.d(4)
    if (!ls.length) noSale("Escribe una carrera por renglón.")
    const sil = redondear([[[-W / 2, H / 2], [-W / 4, 0], [W / 4, 0], [W / 2, H / 2], [W / 4, H], [-W / 4, H]]], 3), yR = H * 0.76, cy = yR - 7 - D / 2, hoyos: P[] = [[-W / 2 + Math.max(11, 3 * d), H / 2], [W / 2 - Math.max(11, 3 * d), H / 2]]
    const base = restarC(sil, [c.hueco(-L / 2, yR, L / 2, yR + g), ...hoyos.map(([x, y]) => circulo(x, y, d / 2, 32))])
    const arr = c.parejos(ls.map((x) => x[0]), ls.map(() => ({ x0: -W * 0.255, x1: W * 0.255, y0: H * 0.825, y1: H * 0.95 }))), aba = c.parejos(ls.map((x) => x[1] || ""), ls.map(() => ({ x0: -W * 0.24, x1: W * 0.24, y0: H * 0.045, y1: Math.max(H * 0.12, Math.min(H * 0.17, cy - D / 2 - 3)) })), 2)
    if (cy - D / 2 < H * 0.17) c.avisa("La medalla tapa parte del texto de abajo.")
    const cols = Math.ceil(Math.sqrt(ls.length * 1.3)), sitio = (i: number): Lugar => { const x = i % cols, y = Math.floor(i / cols); return deFrente(x * W * 0.75, 0, -y * H - (x % 2) * (H / 2)) }, ver = Math.min(ls.length, 14)
    const s = separadores(c, hoyos, d, 5), pares = ls.slice(0, ver).flatMap((_, i) => { const q = sitio(i); return s.en!.map((l): Lugar => ({ ...l, o: [l.o[0] + q.o[0], l.o[1], l.o[2] + q.o[2]] })) })
    return {
      piezas: [...ls.map((x, i) => ({ ...c.marca(`Medalla: ${x[0]}`, base, [arr[i], aba[i]], filete(c, sil, 3)), en: i < ver ? [sitio(i)] : [], tono: (i % 3 === 1 ? "madera" : "frente") as "madera" })), { ...s, en: pares, copias: s.en!.length * ls.length }],
      ajenas: [{ corte: [circulo(0, cy, D / 2, 60)], grueso: 3, en: ls.slice(0, ver).map((_, i) => { const q = sitio(i); return { ...q, o: [q.o[0], -c.e, q.o[2]] as [number, number, number] } }), tono: "acento" }],
      avisos: ["Pasa el listón por la ranura y sujétalo por atrás con cinta: la medalla queda al centro."], datos: [["Cada pieza", `${r1(W)} × ${r1(H)} mm`], ["Piezas", String(ls.length)]],
    }
  },
}

// ───────────────────────── Base de mesa ─────────────────────────
const baseMedallas: Diseno2D = {
  icono: "M3 20h18v-3H3zM7 17a3 3 0 1 1 0-6 3 3 0 0 1 0 6M16 17a3 3 0 1 1 0-6 3 3 0 0 1 0 6",
  letras: DOS_LETRAS, inicioMaquina: { proceso: "co2", grueso: "6" }, grueso: [2.5, 12],
  secciones: [
    sec("Textos", [txt("titulo", "Al frente", "Familia Rivera", 40), lis("medallas", "Una medalla por renglón", ["10K 2025", "21K 2026", "Natación 2026", "Maratón 2027", "Triatlón 2027", "Trail 2027"], 900)]),
    sec("Medallas", [num("d", "Diámetro", 65, [30, 120]), num("t", "Grueso de la medalla", 4, [3.5, 12]), num("fila", "Medallas por fila", 3, [1, 8], { sufijo: "" })]),
  ],
  hacer: (c) => {
    const e = c.e, D = c.n("d"), ls = c.l("medallas", 40), f = Math.min(ls.length, Math.round(c.n("fila"))), filas = Math.ceil(ls.length / Math.max(1, f)), capas = Math.max(1, Math.ceil(10 / e)), p = capas * e, cuerda = 2 * Math.sqrt(p * Math.max(1, D - p)) + 1, t = c.n("t") + 0.4
    if (!ls.length) noSale("Escribe qué dice cada medalla.")
    if (p > D * 0.4) noSale("El material es muy grueso para esa medalla: usa uno más delgado.")
    const paso = D + 12, prof = Math.max(D * 0.62, 34), pie = 24, L = f * paso + 16, F = pie + filas * prof + 8, x = (i: number) => 8 + paso * ((i % f) + 0.5) + (i >= (filas - 1) * f ? ((f * filas - ls.length) * paso) / 2 : 0), y = (i: number) => pie + (filas - 1 - Math.floor(i / f)) * prof + prof * 0.62
    // la fila de atrás es la primera de la lista
    const ranuras = ls.map((_, i) => c.hueco(x(i) - cuerda / 2, y(i), x(i) + cuerda / 2, y(i) + t)), sil = redondear([rect(0, 0, L, F)], 6), abierta = restarC(sil, ranuras)
    const tx = c.parejos(ls, ls.map((_, i) => ({ x0: x(i) - paso * 0.44, x1: x(i) + paso * 0.44, y0: y(i) - 14, y1: y(i) - 5 })), 2), z = (k: number) => k * e
    return {
      piezas: [
        { ...c.marca("Tabla de arriba", abierta, [c.t(c.s("titulo"), { x0: 10, x1: L - 10, y0: 6, y1: pie - 2 }), ...tx]), en: [acostada(0, 0, z(capas))], tono: "frente" },
        ...(capas > 1 ? [{ nombre: "Tabla de en medio", corte: abierta, en: Array.from({ length: capas - 1 }, (_, i) => acostada(0, 0, z(i + 1))), tono: "madera" } as Pieza2D] : []),
        { nombre: "Tabla de abajo", corte: sil, en: [acostada(0, 0, 0)], tono: "fondo" },
      ],
      ajenas: [{ corte: [circulo(0, D / 2, D / 2, 60)], grueso: c.n("t"), en: ls.map((_, i) => deFrente(x(i), y(i) + c.n("t") + 0.2, e)), tono: "acento" }],
      avisos: ["Pega las tablas una sobre otra. Cada medalla se para en su ranura, con el listón doblado atrás."], datos: [["Base", `${r1(L)} × ${r1(F)} mm`], ["Medallas", String(ls.length)]],
    }
  },
}

// ───────────────────────── Caja para medallas ─────────────────────────
const cajaMedallas: Diseno2D = {
  icono: "M3 9h18v11H3zM3 9l2-4h14l2 4M9 14a2 2 0 1 0 0-.1M16 14a2 2 0 1 0 0-.1",
  letras: DOS_LETRAS, inicioMaquina: { proceso: "co2", grueso: "3" }, grueso: [2.5, 10],
  secciones: [
    sec("Texto y figura", [txt("nombre", "Nombre", "Sofía Rivera", 30), txt("frase", "Frase (opcional)", "Mis medallas", 40), ...camposFigura("corredor")]),
    sec("Tapa", [op("tapa", [["grabada", "Grabada"], ["ventana", "Con ventana de acrílico"]])]),
    sec("Medallas", [num("d", "Diámetro de la medalla", 65, [30, 120]), num("t", "Grueso de la medalla", 4, [2, 12]), num("cols", "A lo ancho", 3, [1, 6], { sufijo: "" }), num("filas", "A lo largo", 2, [1, 5], { sufijo: "" }), num("niveles", "Charolas encimadas", 2, [1, 4], { sufijo: "" }), num("liston", "Alto libre para el listón", 10, [3, 40])]),
  ],
  hacer: (c) => {
    const e = c.e, D = c.n("d") + 1.5, cols = Math.round(c.n("cols")), filas = Math.round(c.n("filas")), nv = Math.round(c.n("niveles")), g = Math.max(8, 3 * c.m.minimo, e + 4), X = cols * (D + g) + g, Y = filas * (D + g) + g, libre = Math.max(0, c.n("t") - e) + c.n("liston"), hn = 2 * e + libre, Z = nv * hn + 1.5
    const centros = Array.from({ length: cols * filas }, (_, i): P => [g + D / 2 + (i % cols) * (D + g), g + D / 2 + Math.floor(i / cols) * (D + g)]), h = c.h + 0.4, dedo = Math.min(9, D * 0.14)
    // el hueco de la medalla con lugar para meter el dedo, en la diagonal, donde sobra material
    const hoyo = unirFiguras(centros.flatMap(([x, y]) => [circulo(x, y, D / 2, 72), circulo(x + D * 0.354, y + D * 0.354, dedo, 32)])), lienzo = [rect(h, h, X - h, Y - h)], aros = restarC(lienzo, hoyo)
    const ventana = c.s("tapa") === "ventana", nombre = c.s("nombre"), frase = c.s("frase"), H = Y + 2 * e
    const zf = { x0: X * 0.1, x1: X * 0.9 }, tx = ventana ? [] : [c.t(nombre, { ...zf, y0: H * 0.2, y1: H * 0.42 }), frase ? c.opcional("La frase", c.t(frase, { ...zf, y0: H * 0.07, y1: H * 0.16 }, 2)) : []]
    const k = cajaTapa(c, X, Y, Z, { tapa: ventana ? undefined : tx, adorno: ventana ? undefined : enZona(c, X * 0.15, H * 0.46, X * 0.85, H * 0.88), frente: ventana ? [c.t(nombre, { x0: X * 0.1, x1: X * 0.9, y0: Z * 0.2, y1: Z * 0.8 })] : undefined, abierta: Z * 0.9 })
    const piezas = k.piezas.map((p): Pieza2D => {
      if (!ventana || p.nombre !== "Tapa") return p
      const marco = Math.max(g * 1.2, 12), q = k.tapa
      return { ...p, corte: restarC(p.corte, redondear([rect(q.x0 + marco + e, q.y0 + marco + e, q.x1 - marco - e, q.y1 - marco - e)], 4)), grabado: [] }
    })
    // la tapa se ve levantada: en la vista la sostiene una varilla que no se corta
    const piso = k.z0
    return {
      piezas: [
        ...piezas.map((p): Pieza2D => (p.nombre === "Guía de la tapa" && ventana ? { ...p, nombre: "Guía de la tapa (en acrílico)", tono: "papel" } : p)),
        { nombre: "Charola", corte: aros, en: Array.from({ length: nv }, (_, i) => acostada(0, 0, piso + i * hn)), tono: "frente" },
        ...(nv > 1 ? [{ nombre: "Fondo de charola", corte: restarC(lienzo, centros.map(([x, y]) => circulo(x, y, D * 0.2, 40))), en: Array.from({ length: nv - 1 }, (_, i) => acostada(0, 0, piso + (i + 1) * hn - e)), tono: "madera" } as Pieza2D, { nombre: "Soporte de charola", corte: [rect(0, 0, Y - 2 * h, libre)], en: Array.from({ length: nv - 1 }, (_, i) => [deLado(h, h, piso + i * hn + e), deLado(X - h - e, h, piso + i * hn + e)]).flat(), tono: "madera" } as Pieza2D] : []),
      ],
      ajenas: [{ corte: centros.map(([x, y]) => circulo(x, y, c.n("d") / 2, 60)), grueso: c.n("t"), en: [acostada(0, 0, piso + (nv - 1) * hn)], tono: "acento" }, { corte: [rect(-e, -e, -e + 1, -e + 1)], grueso: Z * 0.9, en: [acostada(0, 0, k.z0 + Z)], tono: "fondo" }],
      avisos: [...(ventana ? ["Corta la guía en acrílico transparente del mismo grueso y pégala por dentro: es el vidrio de la tapa."] : []), ...(nv > 1 ? ["Pega cada charola con su fondo: se sacan juntas, y por el barreno empujas la medalla."] : []), "El listón se dobla sobre su medalla."],
      datos: [["Caja", `${r1(X + 2 * e)} × ${r1(Y + 2 * e + 2 * k.a)} × ${r1(k.alto)} mm`], ["Caben", `${cols * filas * nv} medallas`]],
    }
  },
}

// ───────────────────────── Estuche de una medalla ─────────────────────────
const estuche: Diseno2D = {
  icono: "M4 3h16v18H4zM12 16a5 5 0 1 0 0-10 5 5 0 0 0 0 10M7 19h.01",
  letras: DOS_LETRAS, inicioMaquina: { proceso: "co2", grueso: "3" }, grueso: [2, 9],
  secciones: [
    sec("Texto y figura", [lis("nombres", "Un estuche por renglón", ["Sofía Rivera", "Diego López"], 900), txt("frase", "Frase", "Maratón 2027", 40), ...camposFigura("montana")]),
    sec("Medalla", [num("d", "Diámetro de la medalla", 65, [30, 120]), num("t", "Grueso de la medalla", 4, [2, 12]), num("liston", "Hueco para el listón", 32, [15, 80])]),
    sec("Cierre", [num("tornillo", "Tornillo donde gira la tapa", 3, [2, 6]), num("iman", "Diámetro del imán", 6, [3, 12])], "La tapa gira en un tornillo y cierra con un par de imanes."),
  ],
  hacer: (c) => {
    const e = c.e, D = c.n("d") + 1.5, m = Math.max(15, c.n("iman") + 7, c.n("tornillo") + 9), liston = c.n("liston"), W = D + 2 * m, H = D + liston + 2 * m, n = Math.max(1, Math.ceil((c.n("t") + 0.5) / e)), ls = c.l("nombres", 60), q = m / 2 + 0.5
    if (!ls.length) noSale("Escribe un nombre por renglón.")
    const sil = redondear([rect(0, 0, W, H)], Math.min(8, m * 0.45)), giro: P = [q, H - q], iman: P = [W - q, q], dt = c.d(c.n("tornillo")) / 2 + 0.15, di = c.n("iman") / 2 + 0.1, eje = circulo(...giro, dt, 32), hi = circulo(...iman, di, 40)
    const cama = unirFiguras([circulo(W / 2, m + liston + D / 2, D / 2, 90), ...redondear([rect(m + D * 0.08, m, W - m - D * 0.08, m + liston + D * 0.4)], 4)])
    const tx = c.parejos(ls, ls.map(() => ({ x0: W * 0.12, x1: W * 0.88, y0: H * 0.2, y1: H * 0.32 }))), frase = c.opcional("La frase", c.t(c.s("frase"), { x0: W * 0.24, x1: W * 0.76, y0: H * 0.11, y1: H * 0.165 }, 2)), ad = enZona(c, W * 0.2, H * 0.4, W * 0.8, H * 0.82)
    // abierta 65°, girando en el tornillo
    const a = (65 * Math.PI) / 180, cs = Math.cos(a), sn = Math.sin(a), abierta = (z: number): Lugar => ({ o: [giro[0] - cs * giro[0] + sn * giro[1], giro[1] - sn * giro[0] - cs * giro[1], z], u: [cs, sn, 0], v: [-sn, cs, 0] }), N = ls.length
    return {
      piezas: [
        { nombre: "Fondo", corte: restarC(sil, [eje]), en: [acostada(0, 0, 0)], copias: N, tono: "fondo" },
        { nombre: "Marco de la medalla", corte: restarC(sil, [...cama, eje, hi]), en: Array.from({ length: n }, (_, i) => acostada(0, 0, (i + 1) * e)), copias: n * N, tono: "frente" },
        { nombre: "Tapa de adentro", corte: restarC(sil, [eje, hi]), en: [abierta((n + 1) * e)], copias: N, tono: "madera" },
        ...ls.map((x, i) => ({ ...c.marca(`Tapa: ${x}`, restarC(sil, [eje]), [tx[i], frase], [...ad, ...filete(c, sil, 3, [eje])]), en: i ? [] : [abierta((n + 2) * e)], tono: "frente" as const })),
      ],
      ajenas: [{ corte: [circulo(W / 2, m + liston + D / 2, c.n("d") / 2, 60)], grueso: c.n("t"), en: [acostada(0, 0, e)], tono: "acento" }],
      avisos: ["Pega un imán en el marco y otro en la tapa de adentro, con las caras que se jalan. Los imanes sueltos son peligrosos para niños.", "Deja el tornillo flojito para que la tapa gire."], datos: [["Estuche", `${r1(W)} × ${r1(H)} × ${r1((n + 3) * e)} mm`], ["Estuches", String(N)]],
    }
  },
}

// ───────────────────────── Cuadro de tu carrera ─────────────────────────
const cuadroCarrera: Diseno2D = {
  icono: "M3 3h18v18H3zM6 6h12v9H6zM9 18h6M9 11a1.500 1.500 0 1 0 0-.1",
  letras: DOS_LETRAS, inicioMaquina: { proceso: "co2", grueso: "6" }, grueso: [2.5, 12],
  secciones: [
    sec("Texto", [txt("carrera", "Carrera", "Maratón de la Ciudad", 40), txt("tiempo", "Tiempo y fecha", "4:12:30 · agosto 2027", 40)]),
    sec("Lo que va adentro", [num("d", "Diámetro de la medalla", 65, [30, 120]), num("liston", "Ancho del listón", 25, [10, 50]), num("numAncho", "Ancho del número", 210, [100, 300]), num("numAlto", "Alto del número", 180, [80, 260]), sw("foto", "Con foto de la meta", true), num("fotoAncho", "Ancho de la foto", 150, [80, 300], { si: (v) => v.foto === true }), num("fotoAlto", "Alto de la foto", 100, [60, 260], { si: (v) => v.foto === true })]),
    sec("Marco", [num("prof", "Fondo por dentro", 22, [12, 80]), num("marco", "Ancho del marco", 26, [18, 80]), num("acrilico", "Grueso del acrílico", 2, [1.5, 6])]),
  ],
  hacer: (c) => {
    const e = c.e, D = c.n("d"), L = c.n("liston") + 2, foto = c.b("foto"), g = 12, nA = c.n("numAncho"), nB = c.n("numAlto"), fA = foto ? c.n("fotoAncho") : 0, fB = foto ? c.n("fotoAlto") : 0, cm = Math.max(D, L) + 10, cd = Math.max(nA, fA), X = 3 * g + cm + cd, Y = Math.max(nB + (foto ? fB + g : 0) + 2 * g, D * 1.9), pr = c.n("prof"), fr = c.n("marco"), ac = c.n("acrilico"), labio = 7
    const a = Math.max(4, c.m.minimo * 1.5), tX = espigas(X, e), tY = espigas(Y + 2 * e, e), pie = Math.max(fr, 40), vuelo = Math.max(fr - labio, a + e), W = X + 2 * vuelo, baja = Math.max(pie - labio, a + e), H = Y + vuelo + baja
    // el origen es la esquina de adentro, abajo a la izquierda
    const fuera = redondear([rect(-vuelo, -baja, X + vuelo, Y + vuelo)], 5), cx = g + cm / 2, xd = 2 * g + cm + cd / 2, yR = Y - g - 14
    const guia = (x: number, y: number, w: number, h: number): P[][] => { const r = [rect(x - w / 2, y, x + w / 2, y + h)]; return restarC(r, desplazarC(r, -0.6)) }, yn = foto ? 2 * g + fB : (Y - nB) / 2
    const fondo = restarC(fuera, [...ranurasX(c, tX, 0, -e), ...ranurasX(c, tX, 0, Y), ...ranurasY(c, tY, -e, -e), ...ranurasY(c, tY, X, -e), c.hueco(cx - L / 2, yR, cx + L / 2, yR + Math.max(3.5, c.d(3.5)))])
    const y = -e - pr - ac, pared = (o: [number, number, number]): Lugar => ({ o, u: [1, 0, 0], v: [0, -1, 0] }), lado = (x: number): Lugar => ({ o: [x, -e, -e], u: [0, 0, 1], v: [0, -1, 0] })
    cabeEnHoja(c, W, H)
    return {
      piezas: [
        { nombre: "Fondo", corte: fondo, grabado: [...guia(xd, yn, nA, nB), ...(foto ? guia(xd, g, fA, fB) : [])], en: [deFrente(0, 0, 0)], tono: "fondo" },
        { nombre: "Pared larga", corte: tabla(c, X, pr, { aba: tX }), en: [pared([0, -e, 0]), pared([0, -e, Y + e])] },
        { nombre: "Pared de los lados", corte: tabla(c, Y + 2 * e, pr, { aba: tY }), en: [lado(-e), lado(X)] },
        { ...c.marca("Marco", restarC(fuera, redondear([rect(labio, labio, X - labio, Y - labio)], 2)), [c.t(c.s("carrera"), { x0: X * 0.08, x1: X * 0.92, y0: -baja + (baja + labio) * 0.46, y1: labio - 6 }), c.opcional("El tiempo", c.t(c.s("tiempo"), { x0: X * 0.2, x1: X * 0.8, y0: -baja + 6, y1: -baja + (baja + labio) * 0.36 }, 2))]), en: [deFrente(0, y, 0)], tono: "frente" },
      ],
      ajenas: [
        { corte: restarC([rect(-e, -e, X + e, Y + e)], [rect(labio, labio, X - labio, Y - labio)]), grueso: ac, en: [deFrente(0, y + ac, 0)], tono: "papel" }, { corte: [rect(xd - nA / 2, yn, xd + nA / 2, yn + nB)], grueso: 0.5, en: [deFrente(0, -e, 0)], tono: "papel" },
        { corte: [circulo(cx, yR - 12 - Math.min(D * 1.2, Y * 0.45), D / 2, 60)], grueso: 3, en: [deFrente(0, -e, 0)], tono: "acento" }, ...(foto ? [{ corte: [rect(xd - fA / 2, g, xd + fA / 2, g + fB)], grueso: 0.5, en: [deFrente(0, -e, 0)], tono: "tela" as const }] : []),
      ],
      avisos: ["El acrílico va entre las paredes y el marco. Atornilla el marco en vez de pegarlo si quieres abrirlo después.", "Pasa el listón por la ranura del fondo y fíjalo por atrás."], datos: [["Cuadro", `${r1(W)} × ${r1(H)} × ${r1(2 * e + pr + ac)} mm`], ["Acrílico", `${r1(X + 2 * e)} × ${r1(Y + 2 * e)} mm`]],
    }
  },
}

// ───────────────────────── Trofeos ─────────────────────────
const camposTrofeo = (alto: number): CampoIni[] => [num("alto", "Alto", alto, [120, 500]), num("copias", "Cuántos trofeos", 1, [1, 100], { sufijo: "" })]
const veces = (c: Ctx, ps: Pieza2D[]): Pieza2D[] => { const n = Math.round(c.n("copias")); return ps.map((p) => ({ ...p, copias: (p.copias ?? Math.max(1, p.en?.length ?? 1)) * n })) }
const arriba = (p: P[][]): P[][] => { const k = caja(p); return restarC(p, [rect(k.x0 - 9, k.y0 - 99, k.x1 + 9, 0)]) }
const escudo = (W: number, H: number): P[][] => [[[0, 0], ...bez([W * 0.3, H * 0.12], [W * 0.5, H * 0.35], [W * 0.5, H * 0.55], [W * 0.5, H * 0.94], 16), [0, H], ...bez([-W * 0.5, H * 0.94], [-W * 0.5, H * 0.55], [-W * 0.5, H * 0.35], [-W * 0.3, H * 0.12], 16)]]

const trofeoCapas: Diseno2D = {
  icono: "M12 2l3 6 6 .800-4.500 4.200 1.200 6L12 16l-5.700 3 1.200-6L3 8.800 9 8zM7 22h10",
  letras: DOS_LETRAS, inicioMaquina: { proceso: "co2", grueso: "3" }, grueso: [2, 9],
  secciones: [
    sec("Trofeo", [op("forma", [["estrella", "Estrella"], ["escudo", "Escudo"], ["circulo", "Círculo"], ["hexagono", "Hexágono"]], { columnas: 2 }), ...camposFigura("futbolista"), num("orilla", "Cuánto se asoma cada capa", 7, [3, 25]), ...camposTrofeo(220)]),
    sec("Texto", [txt("grande", "Al frente", "Campeón", 24), lis("base", "En la base", ["Sofía Rivera", "Torneo de verano 2027"], 200)]),
  ],
  hacer: (c) => {
    const H = c.n("alto"), f = c.s("forma"), o = Math.max(c.n("orilla"), c.m.minimo * 1.2), y0 = H * 0.1 + 2 * o, h = H - y0 - 2 * o
    if (h < 60) noSale("Las capas se asoman demasiado para ese alto: baja la orilla o haz más alto el trofeo.")
    const forma: P[][] = f === "estrella" ? (() => { const q = redondear([estrella(0, 0, 50, 27, 5)], 2), k = caja(q), s = h / (k.y1 - k.y0); return q.map((p) => p.map(([x, y]) => [x * s, (y - k.y0) * s] as P)) })() : f === "escudo" ? escudo(h * 0.8, h) : placa(f === "circulo" ? "redonda" : "hexagonal", f === "circulo" ? h : h * 1.1, h)
    const chica = moverC(forma, 0, y0), W = caja(chica).x1 - caja(chica).x0, b = Math.max(H * 0.17, 5 * c.m.minimo + 12), filas = c.l("base", 3), D = Math.max(64, H * 0.36, filas.length * 15 + 34 + 3 * c.e), L = 2 * b + H * 0.22
    const capa = (d: number) => { const q = d ? exteriores(desplazarC(chica, d)) : chica; return entera(c, arriba(unirFiguras([...q, [[-b, 0], [b, 0], [b - H * 0.02, H * 0.05], [b * 0.55, H * 0.12], [b * 0.4, y0 + h * 0.3], [-b * 0.4, y0 + h * 0.3], [-b * 0.55, H * 0.12], [-b + H * 0.02, H * 0.05]]]))) }
    const pies = [2 * o, o, 0].map((d) => conPie(c, capa(d), -b, b, { fondo: D, largo: L, texto: " ", capas: 3 })), p = pies[0], cy = y0 + h * (f === "estrella" ? 0.47 : f === "escudo" ? 0.57 : 0.5), r = f === "estrella" ? h * 0.245 : h * (f === "escudo" ? 0.31 : 0.33), grande = c.s("grande")
    const y = D * 0.62, a = Math.min(12, (y - 8) / Math.max(1, filas.length)), tx = c.parejos(filas, filas.map((_, i) => ({ x0: L * 0.07, x1: L * 0.93, y0: y - 4 - (i + 1) * a, y1: y - 4 - (i + 0.25) * a })), 2)
    return {
      piezas: veces(c, [
        { nombre: "Capa de atrás", corte: pies[0].sil, en: [p.capa(2)], tono: "madera" }, { nombre: "Capa de en medio", corte: pies[1].sil, en: [p.capa(1)], tono: "acento" },
        { ...c.marca("Capa del frente", pies[2].sil, [grande ? c.t(grande, { x0: -r, x1: r, y0: cy - r * 0.92, y1: cy - r * 0.42 }) : []], enZona(c, -r, cy - (grande ? r * 0.28 : r * 0.8), r, cy + r * 0.95)), en: [p.capa(0)], tono: "frente" },
        { ...p.base, ...c.marca("Base", p.base.corte, tx) }, { nombre: "Base de abajo", corte: redondear([rect(-8, -8, L + 8, D + 8)], 6), en: [{ ...p.base.en![0], o: [p.base.en![0].o[0], p.base.en![0].o[1], -c.e] }], tono: "fondo" },
      ]),
      avisos: ["Se ve muy bien combinando materiales del mismo grueso: madera atrás, acrílico espejo o de color en medio y madera al frente."], datos: [["Trofeo", `${r1(W + 4 * o)} × ${r1(H)} mm`]],
    }
  },
}

const trofeoCruzado: Diseno2D = {
  icono: "M12 2v20M6 4h12c0 6-3 9-6 9S6 10 6 4M8 21h8",
  letras: DOS_LETRAS, inicioMaquina: { proceso: "co2", grueso: "3" }, grueso: [2, 12],
  secciones: [
    sec("Trofeo", [op("modelo", [["copa", "Copa"], ["estrella", "Estrella"], ["llama", "Llama"]]), ...camposTrofeo(230)], "Dos siluetas que se cruzan: se ve con cuerpo por cualquier lado."),
    sec("Texto", [lis("base", "En la base", ["1er lugar", "Copa de barrio 2027"], 200)]),
  ],
  hacer: (c) => {
    const e = c.e, H = c.n("alto"), mod = c.s("modelo"), min = c.m.minimo, t = Math.max(H * 0.045, 2.4 * min + e, 2 * e), pie = Math.max(H * 0.17, 4 * min + 2 * e + 14), nc = 1
    const cuerpo = (asas: boolean): P[][] => {
      const base: P[] = [[-pie, 0], [pie, 0], [pie, H * 0.035], ...bez([pie * 0.55, H * 0.06], [t * 1.1, H * 0.1], [t, H * 0.16], [t, H * 0.3], 14)], cierra = (d: P[]): P[] => [...d, ...[...d].reverse().map(([x, y]) => [-x, y] as P)]
      if (mod === "copa") {
        const vaso = cierra([...base, ...bez([t, H * 0.36], [H * 0.16, H * 0.42], [H * 0.25, H * 0.6], [H * 0.27, H], 22)])
        return unirFiguras([vaso, ...(asas ? [-1, 1].flatMap((s) => engrosar([bez([s * H * 0.24, H * 0.9], [s * H * 0.5, H * 0.95], [s * H * 0.44, H * 0.55], [s * H * 0.16, H * 0.5], 24)], Math.max(H * 0.028, 1.7 * min))) : [])])
      }
      if (mod === "estrella") return unirFiguras([cierra([...base, [t * 0.9, H * 0.6]]), estrella(0, H * 0.7, H * 0.3, H * 0.135, 5)])
      return unirFiguras([cierra(base), [...bez([0, H * 0.22], [H * 0.2, H * 0.24], [H * 0.24, H * 0.42], [H * 0.17, H * 0.58], 18), ...bez([H * 0.13, H * 0.68], [H * 0.1, H * 0.8], [H * 0.05, H * 0.9], [H * 0.02, H], 14), ...bez([-H * 0.02, H * 0.92], [-H * 0.03, H * 0.8], [-H * 0.2, H * 0.7], [-H * 0.2, H * 0.46], 14), ...bez([-H * 0.2, H * 0.32], [-H * 0.12, H * 0.23], [-H * 0.05, H * 0.22], [0, H * 0.22], 12)]])
    }
    const pata = Math.max(10, 3 * min, pie * 0.32), xp = pie - pata - Math.max(2, min * 0.6), patas = [-xp - pata, xp].map((x) => rect(x, -e, x + pata, e + 3)), medio = H * 0.42, ranura = (y0: number, y1: number) => rect(-e / 2 - c.h, y0, e / 2 + c.h, y1)
    const A = aliviar(c, restarC(unirC([...cuerpo(true), ...patas]), [ranura(medio - c.h, H + 9)])), B = aliviar(c, restarC(unirC([...cuerpo(false), ...patas]), [ranura(-e - 9, medio + c.h)]))
    const filas = c.l("base", 3), fr = Math.max(24, filas.length * 13 + 12), S = 2 * pie + 28, F = 2 * pie + 14 + fr, cy = fr + pie, tr: Tramo[] = [[-xp - pata, -xp], [xp, xp + pata]], a = (fr - 9) / Math.max(1, filas.length)
    const plano = restarC(redondear([rect(-S / 2, 0, S / 2, F)], 6), [...ranurasX(c, tr, 0, cy - e / 2), ...ranurasY(c, tr, -e / 2, cy)])
    const tx = c.parejos(filas, filas.map((_, i) => ({ x0: -S * 0.43, x1: S * 0.43, y0: fr - 3 - (i + 1) * a, y1: fr - 3 - (i + 0.2) * a })), 2)
    return {
      piezas: veces(c, [
        { nombre: "Silueta del frente", corte: A, en: [deFrente(0, cy + e / 2, e)], tono: "frente" }, { nombre: "Silueta cruzada", corte: B, en: [deLado(-e / 2, cy, e)], tono: "acento" },
        { ...c.marca("Base", plano, tx), en: [acostada(0, 0, 0)], tono: "madera", copias: nc }, { nombre: "Base de abajo", corte: redondear([rect(-S / 2 - 8, -8, S / 2 + 8, F + 8)], 6), en: [acostada(0, 0, -e)], tono: "fondo" },
      ]),
      avisos: ["Mete la silueta cruzada por abajo de la del frente, y las dos juntas en la base."], datos: [["Trofeo", `${r1(caja(A).x1 - caja(A).x0)} × ${r1(H)} mm`]],
    }
  },
}

const HUECAS: Figura[] = ["corredor", "futbolista", "nadador", "karate", "gimnasta", "pesas", "montana", "caballo", "estrella", "corazon", "gallo", "agave"]
const trofeoHueco: Diseno2D = {
  icono: "M12 2a8 8 0 1 0 0 16 8 8 0 0 0 0-16M12 6l1.500 3 3 .500-2.200 2.200.500 3.100L12 13.300l-2.800 1.500.500-3.100L7.500 9.500l3-.500zM7 22h10",
  letras: DOS_LETRAS, inicioMaquina: { proceso: "co2", grueso: "6", calibre: "11" }, grueso: [2.5, 19],
  secciones: [
    sec("Trofeo", [op("forma", [["circulo", "Círculo"], ["torre", "Torre inclinada"], ["arco", "Arco"], ["hexagono", "Hexágono"]], { columnas: 2 }), ...camposFigura("corredor", HUECAS), ...camposTrofeo(200)], "La figura es el hueco: se ve lo que hay atrás. De noche, ponle una luz por la espalda."),
    sec("Texto", [lis("base", "En la base", ["Sofía Rivera", "1er lugar · 21K"], 200)]),
  ],
  hacer: (c) => {
    const H = c.n("alto"), f = c.s("forma"), min = c.m.minimo, y0 = f === "circulo" || f === "hexagono" ? H * 0.06 : 0, h = H - y0, W = f === "circulo" ? h : f === "hexagono" ? h * 1.08 : f === "arco" ? h * 0.7 : h * 0.62, b = f === "arco" ? W / 2 : f === "torre" ? W / 2 : H * 0.24
    const forma = moverC(f === "torre" ? [[[-W / 2, 0], [W / 2, 0], [W / 2, h], [-W / 2, h * 0.78]] as P[]] : placa(f === "circulo" ? "redonda" : f === "hexagono" ? "hexagonal" : "arco", W, h), 0, y0)
    const lleno = redondear(unirFiguras([...forma, ...(y0 ? [rect(-b, 0, b, H * 0.13)] : [])]), 2), z = f === "torre" ? [0.38, 0.14, 0.7] : f === "arco" ? [0.38, 0.14, 0.8] : [0.36, 0.24, 0.8], q = fotoEn(c, c.s("figura") as Figura, 0, y0 + h * z[1], W * 2 * z[0], h * (z[2] - z[1]))
    const hueco = restarC(exteriores(entera2(c, moverC(q.sil, 0, (h * (z[2] - z[1]) - q.h) / 2))), restarC([rect(-W, -9, W, H + 9)], desplazarC(forma, -Math.max(5, 2 * min))))
    if (!hueco.length) noSale("La figura es muy chica para tu máquina: haz más alto el trofeo.")
    const filas = c.l("base", 3), D = Math.max(60, H * 0.36, filas.length * 15 + 32 + c.e), L = 2 * b + 20, p = conPie(c, restarC(lleno, hueco), -b, b, { fondo: D, largo: L, texto: " " }), y = D * 0.62, a = Math.min(12, (y - 8) / Math.max(1, filas.length))
    const tx = c.parejos(filas, filas.map((_, i) => ({ x0: L * 0.07, x1: L * 0.93, y0: y - 4 - (i + 1) * a, y1: y - 4 - (i + 0.25) * a })), 2)
    return {
      piezas: veces(c, [{ nombre: "Trofeo", corte: p.sil, en: [p.lugar], tono: "acento" }, { ...p.base, ...c.marca("Base", p.base.corte, tx) }, { nombre: "Base de abajo", corte: redondear([rect(-8, -8, L + 8, D + 8)], 6), en: [{ ...p.base.en![0], o: [p.base.en![0].o[0], p.base.en![0].o[1], -c.e] }], tono: "fondo" }]),
      datos: [["Trofeo", `${r1(W)} × ${r1(H)} mm`]],
    }
  },
}
/** Como `entera`, pero conserva todas las partes en las que entra el corte. */
const entera2 = (c: Ctx, sil: P[][]): P[][] => { const r = Math.max(c.m.minimo * 0.4, c.m.fresa / 2 + 0.05); return desplazarC(desplazarC(exteriores(sil), -r), r) }

// ───────────────────────── Medallas que se unen ─────────────────────────
const medallasUnidas: Diseno2D = {
  icono: "M3 8h7v3a1.500 1.500 0 1 1 0 3v3H3zM12 8h9v9h-9v-3a1.500 1.500 0 1 0 0-3zM6 8V5M17 8V5",
  letras: DOS_LETRAS, inicioMaquina: { proceso: "co2", grueso: "3" }, plana: true, grueso: [1.5, 9],
  secciones: [
    sec("La serie", [lis("etapas", "Una medalla por renglón (texto / fecha)", ["5K / marzo", "10K / junio", "15K / septiembre", "21K / diciembre"], 400), txt("evento", "Evento", "Serial 2027", 30), ...camposFigura("corredor")], "Cada quien junta las suyas y al unirlas se completa el dibujo."),
    sec("Medalla", [num("ancho", "Ancho de cada una", 62, [40, 140]), num("alto", "Alto", 78, [45, 160]), num("liston", "Ancho del listón", 20, [8, 50]), num("copias", "Copias de cada una", 1, [1, 500], { sufijo: "" })]),
  ],
  hacer: (c) => {
    const w = c.n("ancho"), h = c.n("alto"), L = c.n("liston") + 2, ls = c.l("etapas", 12).map((x) => x.split("/").map((y) => y.trim())), N = ls.length, g = Math.max(3, c.d(3)), a = Math.max(3.5, 2 * c.m.minimo), min = c.m.minimo
    if (N < 2) noSale("Escribe al menos dos medallas.")
    if (L + 2 * a > w * 0.9) noSale("El listón es muy ancho para esa medalla: hazla más grande.")
    const r = Math.max(w * 0.085, 2 * min), cuello = Math.max(r * 1.1, 2 * min), yk = h * 0.5, perilla = (x: number, d: number): P[][] => desplazarC(unirFiguras([circulo(x + r * 1.15, yk, r, 40), rect(x - 1, yk - cuello / 2, x + r * 1.15, yk + cuello / 2)]), d), aire = Math.max(c.h, 0.1) + 0.05
    // el paisaje corre por todas: cada medalla lleva su pedazo
    const T = N * w, cerro: P[] = Array.from({ length: N * 24 + 1 }, (_, i): P => { const x = (i * w) / 24; return [x, h * (0.3 + 0.09 * Math.sin((x / w) * 2.1 + 0.6) + 0.05 * Math.sin((x / w) * 5.3))] }), linea = c.m.calado ? [] : engrosar([cerro], Math.max(1, h * 0.018))
    const tx = c.parejos(ls.map((x) => x[0]), ls.map((_, i) => ({ x0: i * w + w * 0.2, x1: i * w + w * 0.8, y0: Math.max(h * 0.56, yk + r + aire + 2), y1: h * 0.77 }))), fe = c.parejos(ls.map((x) => x[1] || ""), ls.map((_, i) => ({ x0: i * w + w * 0.14, x1: i * w + w * 0.86, y0: h * 0.07, y1: h * 0.14 })), 2), ev = c.s("evento")
    return {
      piezas: ls.map((x, i) => {
        const x0 = i * w, m = x0 + w / 2, q = a + L / 2, rn = Math.min(5, w * 0.08), base = redondear(unirFiguras([rect(x0, 0, x0 + w, h), rect(m - q, h - 4, m + q, h + g + 1.4 * a)]), rn / 2)
        const sil = restarC(i < N - 1 ? unirFiguras([...base, ...perilla(x0 + w, 0)]) : base, [rect(m - L / 2, h + 0.4 * a, m + L / 2, h + 0.4 * a + g), ...(i ? perilla(x0, aire) : [])]), libre = restarC([rect(x0 + 1.5, 1.5, x0 + w - 1.5, h - 1.5)], i ? perilla(x0, aire + 1.5) : [])
        const otros = [tx[i], fe[i], c.opcional("El evento", c.t(ev, { x0: x0 + w * 0.1, x1: x0 + w * 0.9, y0: h * 0.83, y1: h * 0.92 }, 2))], ad = i === N - 1 ? enZona(c, x0 + w * 0.3, h * 0.3, x0 + w * 0.8, h * 0.54) : []
        return { ...c.marca(`Medalla: ${x[0]}`, sil, otros, [...restarC(recortar(linea, libre), desplazarC(ad, 1.5)), ...ad]), copias: Math.round(c.n("copias")), en: [deFrente(0, 0, 0)], tono: (i % 2 ? "madera" : "frente") as "madera" }
      }),
      avisos: ["Corta primero dos de prueba: la perilla debe entrar sin martillo. Si queda floja o apretada, cambia la holgura."], datos: [["Unidas miden", `${r1(T)} × ${r1(h)} mm`], ["Medallas", String(N)]],
    }
  },
}

export const PREMIOS: Record<string, Diseno2D> = {
  "medallero-nombre": medalleroNombre, "medallero-corredor": medalleroCorredor, "panal-medallas": panal, "base-medallas": baseMedallas, "caja-medallas": cajaMedallas, "estuche-medalla": estuche, "cuadro-carrera": cuadroCarrera,
  "trofeo-capas": trofeoCapas, "trofeo-cruzado": trofeoCruzado, "trofeo-hueco": trofeoHueco, "medallas-unidas": medallasUnidas, ...JUGADOR,
}
