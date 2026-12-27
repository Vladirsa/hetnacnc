// Diseños 2D › Escuela y juegos. Puros (sin DOM), en mm.
import { GRADUACION_TAREAS } from "./escuelaDeportes"
import { JUEGOS } from "./juegosMusica"
import { NOMBRE_FIGURA, type Figura, elipse, figura, opcionesFigura } from "./figuras"
import type { P } from "../geo2d"
import { area, bez, caja, circulo, dentro, desplazarC, engrosar, exteriores, moverC, rect, restarC, unirC, unirFiguras } from "../poligonos"
import { azar } from "../voronoi"
import { cajaTapa, entera, firme } from "./comunes"
import { type Diseno2D, DOS_LETRAS, MOLDE, type Pieza2D, type Zona, aliviar, espigas, lis, noSale, num, op, r1, ranurasY, redondear, sec, sw, tabla, txt } from "./kit"
import { ESTADOS, TRAMOS } from "./mexico"
import { type Lugar, acostada, deFrente, deLado } from "./solido"

const sinAcento = (x: string) => x.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/^(el|la|los|las|un|una) /, "").trim()
const POR_NOMBRE = new Map<string, Figura>(Object.entries(NOMBRE_FIGURA).map(([k, v]) => [sinAcento(v), k as Figura]))
const DIBUJOS: Figura[] = ["perro", "gato", "gallo", "caballo", "toro", "vaca", "venado", "borrego", "conejo", "pez", "mariposa", "pajaro", "colibri", "arbol", "pino", "cactus", "agave", "hoja", "flor", "sol", "luna", "casa", "taza", "estrella", "corazon", "cruz", "calavera", "huella", "hueso", "celular", "camara", "wifi"]
const marcoLinea = (sil: P[][], d: number, g = 0.7): P[][] => restarC(desplazarC(sil, -d), desplazarC(sil, -d - g))
const lineaG = (x0: number, y0: number, x1: number, y1: number, g = 0.6): P[] => rect(Math.min(x0, x1) - g / 2, Math.min(y0, y1) - g / 2, Math.max(x0, x1) + g / 2, Math.max(y0, y1) + g / 2)

// ───────────────────────── Dominó ─────────────────────────
const domino: Diseno2D = {
  icono: "M7 3h10v18H7zM7 12h10M10 7v.01M14 7v.01M10 17v.01M12 15v.01M14 17v.01",
  letras: MOLDE("lobster", "Letra"), inicioMaquina: { proceso: "co2", grueso: "6" }, grueso: [3, 12],
  secciones: [
    sec("Juego", [op("hasta", [["6", "Doble 6 (28)"], ["9", "Doble 9 (55)"]], { columnas: 2 }), num("alto", "Largo de la ficha", 48, [30, 90]), txt("nombre", "Nombre en la tapa", "Familia Rivera", 30)]),
    sec("Caja", [sw("caja", "Con caja y tapa", true)]),
  ],
  hacer: (c) => {
    const H = c.n("alto"), W = H / 2, max = Number(c.s("hasta")), e = c.e, r = Math.max(W * (max > 6 ? 0.085 : 0.1), c.m.fresa / 2), sil = redondear([rect(0, 0, W, H)], W * 0.12)
    const q = 0.27, sitio: Record<string, [number, number]> = { a: [-q, q], b: [0, q], c: [q, q], d: [-q, 0], e: [0, 0], f: [q, 0], g: [-q, -q], h: [0, -q], i: [q, -q] }
    const CARAS = ["", "e", "ai", "aei", "acgi", "acegi", "acdfgi", "acdefgi", "abcdfghi", "abcdefghi"]
    const puntos = (k: number, cy: number) => [...CARAS[k]].map((s) => circulo(W / 2 + sitio[s][0] * W, cy + sitio[s][1] * W, r, 24))
    const pares: [number, number][] = []
    for (let a = 0; a <= max; a++) for (let b = a; b <= max; b++) pares.push([a, b])
    const porFila = max > 6 ? 11 : 7, filas = pares.length / porFila, X = porFila * (W + 1) + 2, Y = H + 3, capas = Math.ceil(pares.length / porFila)
    const conCaja = c.b("caja"), k = conCaja ? cajaTapa(c, X, Y, capas * e + 2, { abierta: H, tapa: [c.t(c.s("nombre"), { x0: X * 0.08, x1: X * 0.92, y0: Y * 0.2, y1: Y * 0.8 })] }) : null
    return {
      piezas: [...pares.map(([a, b], i): Pieza2D => ({ nombre: `Ficha ${a}-${b}`, corte: sil, grabado: [...puntos(a, H * 0.75), ...puntos(b, H * 0.25), lineaG(W * 0.12, H / 2, W * 0.88, H / 2, 0.8)], en: [acostada(1.5 + (i % porFila) * (W + 1), 1.5, (k ? k.z0 : 0) + (capas - 1 - Math.floor(i / porFila)) * e)], tono: "papel" })), ...(k ? k.piezas : [])],
      datos: [["Fichas", String(pares.length)], ...(k ? [["Caja por dentro", `${r1(X)} × ${r1(Y)} × ${r1(filas * e + 2)} mm`] as [string, string]] : [])],
    }
  },
}

// ───────────────────────── Lotería ─────────────────────────
const loteria: Diseno2D = {
  icono: "M4 4h16v16H4zM4 9.300h16M4 14.700h16M9.300 4v16M14.700 4v16",
  letras: DOS_LETRAS, inicioMaquina: { proceso: "co2", grueso: "3" }, plana: true, grueso: [0.5, 6],
  secciones: [
    sec("Cartas", [lis("cartas", "Una carta por renglón (de 16 a 54)", ["El gallo", "El sol", "La luna", "La estrella", "La casa", "El corazón", "La calavera", "El venado", "El perro", "El gato", "El toro", "El caballo", "El árbol", "El pino", "El cactus", "La flor", "La mariposa", "El pez", "El pájaro", "El conejo", "La vaca", "La taza", "La cruz", "El agave"], 1600)], "Si la palabra es una de nuestras figuras, sale con dibujo; si no, sale escrita en grande: nombres de la familia, apodos, lugares."),
    sec("Juego", [txt("titulo", "Título", "Lotería Rivera", 30), num("tablas", "Cuántas tablas", 4, [1, 20], { sufijo: "" }), num("ancho", "Ancho de la tabla", 180, [120, 300]), sw("mazo", "También las cartas para cantar", true), num("suerte", "Otra revoltura", 1, [1, 999], { sufijo: "" })]),
  ],
  hacer: (c) => {
    const lista = [...new Set(c.l("cartas", 54))], n = Math.round(c.n("tablas")), W = c.n("ancho")
    if (lista.length < 16) noSale("Faltan cartas: escribe al menos 16 distintas.")
    const w = (W - 8) / 4, h = w * 1.3, tit = c.s("titulo") ? W * 0.12 : 0, H = 4 * h + 8 + tit, al = azar(Math.round(c.n("suerte")) * 7919 + 13)
    // cada carta se dibuja una vez y se copia
    const nombres = c.parejos(lista, lista.map(() => ({ x0: -w * 0.44, x1: w * 0.44, y0: h * 0.05, y1: h * 0.17 })), 2)
    const cara = lista.map((t, i) => { const f = POR_NOMBRE.get(sinAcento(t)); return f ? [...figura(f, 0, h * 0.58, w * 0.76, h * 0.68), ...nombres[i]] : [...c.t(t.includes(" ") && !t.includes("/") ? t.replace(/ (?=[^ ]*$)/, " / ") : t, { x0: -w * 0.42, x1: w * 0.42, y0: h * 0.25, y1: h * 0.75 }, 2)] })
    const rejilla = [...Array.from({ length: 5 }, (_, i) => rect(4 + i * w - 0.4, 4, 4 + i * w + 0.4, 4 + 4 * h)), ...Array.from({ length: 5 }, (_, i) => rect(4, 4 + i * h - 0.4, 4 + 4 * w, 4 + i * h + 0.4))], titulo = tit ? c.t(c.s("titulo"), { x0: W * 0.1, x1: W * 0.9, y0: H - tit, y1: H - 3 }) : []
    const vistas = new Set<string>(), piezas: Pieza2D[] = []
    for (let k = 0; k < n; k++) {
      let mano: number[] = [], nueva = false
      for (let otra = 0; otra < 60; otra++) {
        const b = lista.map((_, i) => i)
        for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(al() * (i + 1)); [b[i], b[j]] = [b[j], b[i]] }
        mano = b.slice(0, 16)
        const id = lista.length > 16 ? [...mano].sort((a, z) => a - z).join() : mano.join()
        if (!vistas.has(id)) { vistas.add(id); nueva = true; break }
      }
      if (!nueva) c.avisa("Con tan pocas cartas ya no salen tablas distintas y hay repetidas: agrega cartas o pide menos tablas.")
      piezas.push({ nombre: `Tabla ${k + 1}`, corte: redondear([rect(0, 0, W, H)], 4), grabado: [...unirFiguras(rejilla), ...titulo, ...mano.flatMap((q, i) => moverC(cara[q], 4 + ((i % 4) + 0.5) * w, 4 + (3 - Math.floor(i / 4)) * h))] })
    }
    if (c.b("mazo")) { const cw = w + 6, ch = h + 8, sil = redondear([rect(-cw / 2, 0, cw / 2, ch)], 3); lista.forEach((t, i) => piezas.push({ nombre: t, corte: sil, grabado: [...marcoLinea(sil, 2), ...moverC(cara[i], 0, 4)] })) }
    return { piezas, avisos: n > 8 ? ["Con muchas tablas el grabado tarda: haz primero una y mide el tiempo."] : [], datos: [["Tablas", String(n)], ["Cartas", String(lista.length)], ["Cada tabla", `${r1(W)} × ${r1(H)} mm`]] }
  },
}

// ───────────────────────── Memorama ─────────────────────────
const memorama: Diseno2D = {
  icono: "M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z",
  letras: MOLDE(), inicioMaquina: { proceso: "co2", grueso: "3" }, grueso: [0.7, 9],
  secciones: [
    sec("Pares", [op("de", [["figuras", "Dibujos"], ["palabras", "Mis palabras"]], { columnas: 2 }), num("pares", "Cuántos pares", 12, [4, 32], { sufijo: "", si: (v) => v.de === "figuras" }), sw("nombre", "Con su nombre", true, (v) => v.de === "figuras"), lis("lista", "Un par por renglón; con | son distintos", ["perro | dog", "gato | cat", "casa | house", "sol | sun", "flor | flower", "árbol | tree", "3 x 4 | 12", "5 x 5 | 25"], 900, (v) => v.de === "palabras")], "Con | haces pares para estudiar: español e inglés, multiplicaciones, capitales."),
    sec("Fichas", [num("lado", "Lado de la ficha", 50, [25, 100]), sw("caja", "Con caja y tapa", true), txt("titulo", "Texto de la tapa", "Memorama de Sofía", 30, (v) => v.caja === true)]),
  ],
  hacer: (c) => {
    const L = c.n("lado"), e = c.e, sil = redondear([rect(0, 0, L, L)], L * 0.1), fig = c.s("de") === "figuras", piezas: { nombre: string; g: P[][] }[] = []
    if (fig) {
      const ids = DIBUJOS.slice(0, Math.round(c.n("pares"))), conN = c.b("nombre"), tx = conN ? c.parejos(ids.map((i) => NOMBRE_FIGURA[i]), ids.map(() => ({ x0: L * 0.08, x1: L * 0.92, y0: L * 0.07, y1: L * 0.21 }))) : []
      ids.forEach((id, i) => { const g = [...figura(id, L / 2, L * (conN ? 0.58 : 0.5), L * 0.78, L * (conN ? 0.62 : 0.78)), ...(tx[i] ?? [])]; piezas.push({ nombre: `${NOMBRE_FIGURA[id]} 1`, g }, { nombre: `${NOMBRE_FIGURA[id]} 2`, g }) })
    } else {
      const filas = c.l("lista", 32).map((x) => { const [a, b] = x.split("|").map((q) => q.trim()); return [a, b || a] })
      if (filas.length < 2) noSale("Escribe al menos dos pares.")
      const todos = filas.flat(), tx = c.parejos(todos, todos.map(() => ({ x0: L * 0.08, x1: L * 0.92, y0: L * 0.3, y1: L * 0.7 })))
      todos.forEach((t, i) => piezas.push({ nombre: t, g: tx[i] }))
    }
    const n = piezas.length, cols = Math.max(2, Math.min(4, Math.ceil(Math.sqrt(n / 4)))), rens = 2, pilas = cols * rens, capas = Math.ceil(n / pilas), X = cols * (L + 2) + 2, Y = rens * (L + 2) + 2
    const k = c.b("caja") ? cajaTapa(c, X, Y, capas * e + 3, { abierta: L, tapa: [c.t(c.s("titulo"), { x0: X * 0.08, x1: X * 0.92, y0: Y * 0.32, y1: Y * 0.68 })] }) : null
    return {
      piezas: [...piezas.map((p, i): Pieza2D => ({ nombre: p.nombre, corte: sil, grabado: p.g, en: [acostada(2 + (i % cols) * (L + 2), 2 + (Math.floor(i / cols) % rens) * (L + 2), (k?.z0 ?? 0) + (capas - 1 - Math.floor(i / pilas)) * e)], tono: "papel" })), ...(k?.piezas ?? [])],
      avisos: ["Que la madera no tenga marcas atrás: si no, se adivinan las fichas."], datos: [["Fichas", String(n)]],
    }
  },
}

// ───────────────────────── Tangram ─────────────────────────
const tangram: Diseno2D = {
  icono: "M4 4h16v16H4zM4 4l16 16M20 4L8 16M12 20l-4-4M20 12l-4 4",
  letras: MOLDE("lobster", "Letra"), inicioMaquina: { proceso: "co2", grueso: "3" }, grueso: [2, 15],
  secciones: [sec("Tangram", [num("lado", "Lado del cuadrado", 120, [60, 400]), sw("charola", "Con su charola", true), txt("nombre", "Nombre en la charola", "Mateo", 24, (v) => v.charola === true)])],
  hacer: (c) => {
    const L = c.n("lado"), u = L / 4, e = c.e, juego = Math.max(0.25, c.h), q = (n: string, ...p: P[]) => ({ n, p: p.map(([x, y]) => [x * u, y * u] as P) })
    const ps = [q("Triángulo grande 1", [0, 0], [2, 2], [0, 4]), q("Triángulo grande 2", [0, 4], [2, 2], [4, 4]), q("Triángulo mediano", [4, 0], [4, 2], [2, 0]), q("Triángulo chico 1", [4, 2], [4, 4], [3, 3]), q("Cuadrado", [2, 2], [3, 1], [4, 2], [3, 3]), q("Romboide", [0, 0], [2, 0], [3, 1], [1, 1]), q("Triángulo chico 2", [1, 1], [3, 1], [2, 2])]
    const M = Math.max(12, 3 * c.m.minimo), conC = c.b("charola"), hN = conC && c.s("nombre") ? Math.max(20, L * 0.16) : 0, W = L + 2 * M + 2, H = L + 2 * M + 2 + hN, sil = redondear([rect(0, 0, W, H)], 5), x0 = M + 1, y0 = M + 1 + hN
    return {
      piezas: [
        ...ps.map(({ n, p }): Pieza2D => ({ nombre: n, corte: desplazarC([area(p) < 0 ? [...p].reverse() : p], -juego), en: [acostada(x0, y0, conC ? e : 0)], tono: ["acento", "frente", "papel", "fondo", "oscuro", "madera", "metal"][ps.findIndex((z) => z.n === n)] as Pieza2D["tono"] })),
        ...(conC ? [{ nombre: "Charola abajo", corte: sil, en: [acostada(0, 0, 0)], tono: "fondo" as const }, { ...c.marca("Charola arriba", restarC(sil, [rect(M, M + hN, W - M, H - M)]), [hN ? c.t(c.s("nombre"), { x0: M, x1: W - M, y0: M * 0.6, y1: M * 0.6 + hN }) : []]), en: [acostada(0, 0, e)] }] : []),
      ],
      avisos: conC ? ["Pega el marco sobre la charola de abajo. Pinta cada pieza de un color antes de guardarlas."] : [],
    }
  },
}

// ───────────────────────── Ajedrez y damas ─────────────────────────
type Media = [number, number][]
const PIE: Media = [[0.3, 0], [0.3, 0.09], [0.21, 0.15], [0.13, 0.3]]
const espejo = (m: Media): P[] => [...m.map(([x, y]) => [x, y] as P), ...[...m].reverse().map(([x, y]) => [-x, y] as P)]
const PIEZAS: Record<string, { alto: number; n: number; partes: () => P[][] }> = {
  Peón: { alto: 0.62, n: 8, partes: () => [espejo([...PIE, [0.1, 0.5], [0.2, 0.53], [0.2, 0.6], [0.1, 0.63]]), circulo(0, 0.79, 0.21, 48)] },
  Torre: { alto: 0.72, n: 2, partes: () => [espejo([...PIE, [0.13, 0.62], [0.25, 0.7], [0.25, 1], [0.14, 1], [0.14, 0.89], [0.065, 0.89], [0.065, 1]])] },
  Caballo: { alto: 0.8, n: 2, partes: () => [[[-0.3, 0], [0.3, 0], [0.3, 0.09], [0.2, 0.16], [0.17, 0.3], [0.2, 0.48], [0.13, 0.6], [0.02, 0.63], [0.12, 0.66], [0.27, 0.6], [0.36, 0.67], [0.34, 0.76], [0.2, 0.89], [0.12, 0.95], [0.08, 1.03], [0.01, 0.96], [-0.12, 0.92], [-0.22, 0.79], [-0.26, 0.6], [-0.22, 0.4], [-0.17, 0.27], [-0.2, 0.16], [-0.3, 0.09]]] },
  Alfil: { alto: 0.88, n: 2, partes: () => [espejo([...PIE, [0.09, 0.55], [0.18, 0.58], [0.18, 0.64], [0.09, 0.66]]), [...bez([0.1, 0.64], [0.26, 0.74], [0.1, 0.88], [0, 0.96], 14), ...bez([0, 0.96], [-0.1, 0.88], [-0.26, 0.74], [-0.1, 0.64], 14)], circulo(0, 0.96, 0.05, 24)] },
  Reina: { alto: 0.96, n: 1, partes: () => [espejo([...PIE, [0.1, 0.56], [0.2, 0.6], [0.2, 0.66], [0.13, 0.69], [0.27, 0.95], [0.15, 0.85], [0.1, 0.98], [0.03, 0.87], [0, 0.99]]), circulo(0.27, 0.95, 0.035, 20), circulo(-0.27, 0.95, 0.035, 20), circulo(0, 0.98, 0.04, 20)] },
  Rey: { alto: 1, n: 1, partes: () => [espejo([...PIE, [0.1, 0.55], [0.2, 0.59], [0.2, 0.65], [0.13, 0.68], [0.23, 0.82], [0.1, 0.86]]), rect(-0.04, 0.8, 0.04, 1.04), rect(-0.11, 0.91, 0.11, 0.99)] },
}
const ajedrez: Diseno2D = {
  icono: "M4 4h16v16H4zM4 4h4v4H4zM12 4h4v4h-4zM8 8h4v4H8zM16 8h4v4h-4zM4 12h4v4H4zM12 12h4v4h-4zM8 16h4v4H8zM16 16h4v4h-4z",
  letras: MOLDE("lobster", "Letra"), inicioMaquina: { proceso: "co2", grueso: "3" }, grueso: [2.5, 9],
  secciones: [
    sec("Juego", [op("que", [["ajedrez", "Ajedrez"], ["damas", "Damas"]], { columnas: 2 }), num("casilla", "Lado de la casilla", 45, [25, 80]), sw("tablero", "Con tablero", true), txt("nombre", "Nombre en el tablero", "Familia Rivera", 30, (v) => v.tablero === true)]),
  ],
  hacer: (c) => {
    const L = c.n("casilla"), e = c.e, M = L * 0.55, T = 8 * L + 2 * M, tab = c.b("tablero"), z = tab ? e : 0, piezas: Pieza2D[] = [], C = (i: number) => M + (i + 0.5) * L
    if (tab) {
      const casillas = Array.from({ length: 64 }, (_, i) => i).filter((i) => (Math.floor(i / 8) + (i % 8)) % 2 === 0).map((i) => rect(M + (i % 8) * L + 0.15, M + Math.floor(i / 8) * L + 0.15, M + ((i % 8) + 1) * L - 0.15, M + (Math.floor(i / 8) + 1) * L - 0.15))
      const orilla = restarC([rect(M - 1.5, M - 1.5, T - M + 1.5, T - M + 1.5)], [rect(M - 0.5, M - 0.5, T - M + 0.5, T - M + 0.5)])
      piezas.push({ nombre: "Tablero", corte: redondear([rect(0, 0, T, T)], 6), grabado: [...casillas, ...orilla, ...c.t(c.s("nombre"), { x0: T * 0.25, x1: T * 0.75, y0: M * 0.18, y1: M * 0.78 })], en: [acostada(0, 0, 0)] })
    }
    if (c.s("que") === "damas") {
      const R = L * 0.4, sil = [circulo(0, 0, R, 80)], anillo = (r: number) => restarC([circulo(0, 0, r, 80)], [circulo(0, 0, r - Math.max(0.8, R * 0.05), 80)]), lug = (filas: number[]) => filas.flatMap((j) => Array.from({ length: 8 }, (_, i) => i).filter((i) => (i + j) % 2 === 0).map((i) => acostada(C(i), C(j), z)))
      const corona = [...anillo(R * 0.85), ...firme(c, figura("estrella", 0, 0, R, R))]
      piezas.push({ nombre: "Ficha clara", corte: sil, grabado: [...anillo(R * 0.85), ...anillo(R * 0.6)], en: lug([0, 1, 2]), tono: "papel" }, { nombre: "Ficha oscura", corte: sil, grabado: corona, en: lug([5, 6, 7]), tono: "oscuro" })
      return { piezas, avisos: ["Pinta de otro color las 12 fichas de estrella."], datos: [["Fichas", "24"], ["Tablero", `${r1(T)} mm por lado`]] }
    }
    const H = L * 1.75, pata = L * 0.3, D = L * 0.78, ORDEN = ["Torre", "Caballo", "Alfil", "Reina", "Rey", "Alfil", "Caballo", "Torre"]
    if (pata < 3 * c.m.minimo) noSale("La casilla es muy chica para tu máquina: hazla más grande.")
    const lugares = (n: string, lado: number): [number, number][] => (n === "Peón" ? Array.from({ length: 8 }, (_, i) => [i, lado ? 6 : 1] as [number, number]) : ORDEN.flatMap((x, i) => (x === n ? [[i, lado ? 7 : 0] as [number, number]] : [])))
    for (const [n, d] of Object.entries(PIEZAS)) {
      const h = H * d.alto, sil = entera(c, unirFiguras(d.partes().map((p) => p.map(([x, y]) => [x * H * 0.62, y * h] as P)))), corte = aliviar(c, unirC([...sil, rect(-pata / 2, -e, pata / 2, h * 0.05)]))
      for (const lado of [0, 1]) piezas.push({ nombre: `${n} ${lado ? "oscuro" : "claro"}`, corte, en: lugares(n, lado).map(([i, j]) => deFrente(C(i), C(j) + e / 2, z + e)), tono: lado ? "oscuro" : "papel" })
    }
    const base = restarC([circulo(0, 0, D / 2, 64)], [c.hueco(-pata / 2, -e / 2, pata / 2, e / 2)])
    for (const lado of [0, 1]) piezas.push({ nombre: `Base ${lado ? "oscura" : "clara"}`, corte: base, en: Array.from({ length: 16 }, (_, i) => acostada(C(i % 8), C(lado ? 6 + Math.floor(i / 8) : Math.floor(i / 8)), z)), tono: lado ? "oscuro" : "papel" })
    return { piezas, avisos: ["Pinta de otro color la mitad de las piezas y pega cada una en su base."], datos: [["Juego", "32 con su base"], ["Tablero", `${r1(T)} mm por lado`]] }
  },
}

// ───────────────────────── Gato, serpientes y parchís ─────────────────────────
const mesaJuegos: Diseno2D = {
  icono: "M8 4v16M16 4v16M4 8h16M4 16h16",
  letras: DOS_LETRAS, inicioMaquina: { proceso: "co2", grueso: "3" }, grueso: [2, 15],
  secciones: [
    sec("Juego", [op("que", [["gato", "Gato"], ["serpientes", "Serpientes y escaleras"], ["parchis", "Parchís"]], { columnas: 1, pone: { gato: { lado: "150" }, serpientes: { lado: "350" }, parchis: { lado: "350" } } }), num("lado", "Lado del tablero", 150, [90, 800]), txt("nombre", "Nombre", "Familia Rivera", 30)]),
    sec("Jugadores", [lis("jugadores", "Hasta cuatro", ["Ana", "Luis", "Sofía", "Mateo"], 120)], undefined, (v) => v.que === "parchis"),
  ],
  hacer: (c) => {
    const L = c.n("lado"), que = c.s("que"), e = c.e, nom = c.s("nombre"), banda = nom ? L * 0.1 : 0, m = L * 0.04, S = L - 2 * m, H = L + banda, sil = redondear([rect(0, 0, L, H)], Math.min(6, L * 0.03)), tit = nom ? c.t(nom, { x0: L * 0.15, x1: L * 0.85, y0: L - m * 0.2, y1: H - m * 0.6 }) : []
    const g = Math.max(0.6, L * 0.003)
    if (que === "gato") {
      const u = S / 3, X = (i: number) => m + (i + 0.5) * u, w = Math.max(u * 0.17, 1.2 * c.m.minimo), equis = engrosar([[[-u * 0.27, -u * 0.27], [u * 0.27, u * 0.27]], [[-u * 0.27, u * 0.27], [u * 0.27, -u * 0.27]]], w), o = restarC([circulo(0, 0, u * 0.37, 80)], [circulo(0, 0, u * 0.37 - w, 80)])
      const rayas = [1, 2].flatMap((i) => [rect(m + i * u - g * 1.5, m, m + i * u + g * 1.5, m + S), rect(m, m + i * u - g * 1.5, m + S, m + i * u + g * 1.5)]), en = (q: number[][]) => q.map(([i, j]) => acostada(X(i), X(j), e))
      return { piezas: [{ nombre: "Tablero", corte: sil, grabado: [...unirFiguras(rayas), ...tit], en: [acostada(0, 0, 0)] }, { nombre: "Equis", corte: equis, copias: 5, en: en([[0, 2], [1, 1], [2, 0], [0, 0]]), tono: "acento" }, { nombre: "Ficha redonda", corte: o, copias: 5, en: en([[1, 0], [2, 1], [1, 2]]), tono: "oscuro" }], datos: [["Tablero", `${r1(L)} × ${r1(H)} mm`]] }
    }
    if (que === "serpientes") {
      const u = S / 10, celda = (n: number): P => { const j = Math.floor((n - 1) / 10), i = (n - 1) % 10; return [m + ((j % 2 ? 9 - i : i) + 0.5) * u, m + (j + 0.5) * u] }
      const ESC: [number, number][] = [[4, 25], [13, 46], [33, 49], [42, 63], [50, 69], [62, 81], [74, 92]], SER: [number, number][] = [[27, 5], [40, 3], [43, 18], [54, 31], [66, 45], [89, 53], [95, 77], [99, 41]]
      const dibujos: P[][] = []
      for (const [a, b] of ESC) {
        const p = celda(a), q = celda(b), d = Math.hypot(q[0] - p[0], q[1] - p[1]), [x, y] = [(q[0] - p[0]) / d, (q[1] - p[1]) / d], w = u * 0.17, en = (t: number, s: number): P => [p[0] + x * t - y * s, p[1] + y * t + x * s], k = Math.max(3, Math.round(d / (u * 0.42)))
        dibujos.push(...engrosar([[en(0, w), en(d, w)], [en(0, -w), en(d, -w)], ...Array.from({ length: k }, (_, i) => [en(((i + 0.5) * d) / k, w), en(((i + 0.5) * d) / k, -w)])], u * 0.07))
      }
      for (const [a, b] of SER) {
        const p = celda(a), q = celda(b), d = Math.hypot(q[0] - p[0], q[1] - p[1]), [x, y] = [(q[0] - p[0]) / d, (q[1] - p[1]) / d], ondas = Math.max(1, Math.round(d / (u * 2.6)))
        const linea = Array.from({ length: 41 }, (_, i): P => { const t = i / 40, s = Math.sin(t * ondas * 2 * Math.PI) * u * 0.24 * Math.min(1, t * 6, (1 - t) * 4); return [p[0] + x * d * t - y * s, p[1] + y * d * t + x * s] })
        // de la cabeza a la cola se adelgaza
        const cuerpo = linea.slice(0, -1).map((z, i) => engrosar([[z, linea[i + 1]]], u * 0.2 * (1 - (i / 40) * 0.7))[0]), ang = Math.atan2(y, x), ojo = (s: number): P[] => circulo(p[0] - y * s + x * u * 0.02, p[1] + x * s + y * u * 0.02, u * 0.035, 12)
        dibujos.push(...restarC(unirFiguras([...cuerpo, elipse(p[0], p[1], u * 0.2, u * 0.15, ang)]), [ojo(u * 0.06), ojo(-u * 0.06)]))
      }
      const todo = unirFiguras(exteriores(dibujos)), libra = desplazarC(todo, u * 0.05), rayas = unirFiguras(Array.from({ length: 11 }, (_, i) => [rect(m + i * u - g / 2, m, m + i * u + g / 2, m + S), rect(m, m + i * u - g / 2, m + S, m + i * u + g / 2)]).flat())
      const nums = c.parejos(Array.from({ length: 100 }, (_, i) => (i === 99 ? "100" : String(i + 1))), Array.from({ length: 100 }, (_, i): Zona => { const [x, y] = celda(i + 1); return { x0: x - u * 0.46, x1: x - u * 0.1, y0: y + u * 0.22, y1: y + u * 0.44 } }), 2).flat()
      // los números quedan encima; los dibujos les hacen lugar
      const casa = desplazarC(nums, u * 0.04)
      return { piezas: [{ nombre: "Tablero", corte: sil, grabado: [...restarC(rayas, [...libra, ...casa]), ...restarC(dibujos, casa), ...nums, ...tit], en: [acostada(0, 0, 0)] }, ...(["estrella", "corazon", "flor", "luna"] as Figura[]).map((f, i): Pieza2D => ({ nombre: `Ficha: ${NOMBRE_FIGURA[f].toLowerCase()}`, corte: [circulo(0, 0, u * 0.3, 48)], grabado: firme(c, figura(f, 0, 0, u * 0.36, u * 0.36)), en: [acostada(m + (0.32 + (i % 2) * 0.62) * u, m + (0.32 + Math.floor(i / 2) * 0.62) * u, e)], tono: (["acento", "oscuro", "metal", "papel"] as const)[i] }))], avisos: ["Falta el dado: usa uno normal."], datos: [["Escaleras", String(ESC.length)], ["Serpientes", String(SER.length)]] }
    }
    const u = S / 15, R = (i: number, j: number, w = 1, h = 1): P[] => rect(m + i * u, m + j * u, m + (i + w) * u, m + (j + h) * u), linea = (p: P[]): P[][] => restarC(desplazarC([p], g / 2), desplazarC([p], -g / 2))
    const pista = Array.from({ length: 225 }, (_, k): [number, number] => [k % 15, Math.floor(k / 15)]).filter(([i, j]) => (i > 5 && i < 9) !== (j > 5 && j < 9)), jug = c.l("jugadores", 4), FIG: Figura[] = ["caballo", "gallo", "perro", "gato"], esq: [number, number][] = [[0, 9], [9, 9], [9, 0], [0, 0]]
    const cruz = desplazarC(unirFiguras([R(6, 0, 3, 15), R(0, 6, 15, 3)]), g / 2), grab: P[][] = restarC(cruz, [...pista.map(([i, j]) => R(i, j)), R(6, 6, 3, 3)].flatMap((p) => desplazarC([p], -g / 2)))
    // la recta final de cada quien y su casilla de salida van llenas
    const mete = (i: number, j: number) => desplazarC([R(i, j)], -u * 0.14)
    for (let k = 1; k < 6; k++) grab.push(...mete(k, 7), ...mete(14 - k, 7), ...mete(7, k), ...mete(7, 14 - k))
    for (const [i, j] of [[1, 8], [8, 13], [13, 6], [6, 1]]) grab.push(...mete(i, j))
    const a = m + 6 * u, b = m + 9 * u, cc = m + 7.5 * u, s = u * 0.12
    grab.push([[a + s, a + 2.4 * s], [cc - 1.4 * s, cc], [a + s, b - 2.4 * s]], [[b - s, b - 2.4 * s], [cc + 1.4 * s, cc], [b - s, a + 2.4 * s]], [[a + 2.4 * s, b - s], [cc, cc + 1.4 * s], [b - 2.4 * s, b - s]], [[b - 2.4 * s, a + s], [cc, cc - 1.4 * s], [a + 2.4 * s, a + s]])
    const fichas: Pieza2D[] = []
    esq.forEach(([i, j], k) => {
      grab.push(...linea(R(i + 0.15, j + 0.15, 5.7, 5.7)))
      const centros: P[] = [[1.7, 1.9], [4.3, 1.9], [1.7, 4.1], [4.3, 4.1]].map(([x, y]) => [m + (i + x) * u, m + (j + y) * u])
      for (const p of centros) grab.push(...restarC([circulo(p[0], p[1], u * 0.72, 60)], [circulo(p[0], p[1], u * 0.72 - g, 60)]))
      grab.push(...firme(c, figura(FIG[k], m + (i + 3) * u, m + (j + 3) * u, u * 1.5, u * 1.5)), ...(jug[k] ? c.t(jug[k], { x0: m + (i + 0.6) * u, x1: m + (i + 5.4) * u, y0: m + (j + 5) * u, y1: m + (j + 5.65) * u }, 2) : []))
      fichas.push({ nombre: `Ficha: ${NOMBRE_FIGURA[FIG[k]].toLowerCase()}`, corte: [circulo(0, 0, u * 0.44, 48)], grabado: firme(c, figura(FIG[k], 0, 0, u * 0.58, u * 0.58)), en: centros.map(([x, y]) => acostada(x, y, e)), tono: (["acento", "oscuro", "metal", "papel"] as const)[k] })
    })
    return { piezas: [{ nombre: "Tablero", corte: sil, grabado: [...grab, ...tit], en: [acostada(0, 0, 0)] }, ...fichas], avisos: ["Pinta cada esquina y sus fichas de un color. Falta el dado: usa uno normal."], datos: [["Fichas", "16"]] }
  },
}

// ───────────────────────── Rompecabezas de nombre ─────────────────────────
const nombreEncaje: Diseno2D = {
  icono: "M3 6h18v12H3zM6 15l2-6 2 6M12 9v6M12 9h2a1.500 1.500 0 0 1 0 3h-2M17 9v6",
  letras: MOLDE(), inicioMaquina: { proceso: "co2", grueso: "6" }, grueso: [3, 19],
  secciones: [
    sec("Nombre", [txt("nombre", "Nombre", "SOFÍA", 14), num("alto", "Alto de las letras", 80, [40, 200]), sw("fig", "Con una figura al final", true), op("figura", opcionesFigura(["estrella", "corazon", "mariposa", "perro", "gato", "conejo", "sol", "luna", "pez", "flor"]), { si: (v) => v.fig === true })], "Cada letra sale y se vuelve a meter en su hueco."),
  ],
  hacer: (c) => {
    const e = c.e, H = c.n("alto"), min = c.m.minimo, letras = [...c.s("nombre").replace(/\s+/g, "").toUpperCase()], j = Math.max(0.4, c.h + 0.3), M = Math.max(12, 3 * min)
    if (!letras.length) noSale("Escribe el nombre.")
    // el acento se une a su letra para que no quede suelto
    const juntar = (p: P[][]): P[][] => { const x = exteriores(p).sort((a, b) => area(b) - area(a)); if (x.length < 2) return p; const a = caja([x[0]]); return unirC([...p, ...x.slice(1).map((q) => { const k = caja([q]), cx = Math.max(a.x0 + min, Math.min(a.x1 - min, (k.x0 + k.x1) / 2)), w = Math.max(2 * min, H * 0.07); return rect(cx - w / 2, Math.min(k.y0, a.y1) - H * 0.09, cx + w / 2, Math.max(k.y0, a.y1) + H * 0.05) })]) }
    const tx = c.parejos(letras, letras.map(() => ({ x0: 0, x1: H * 1.4, y0: 0, y1: H * 1.3 })), 1).map((p) => entera(c, juntar(p)))
    const formas = tx.map((p, i) => ({ n: letras[i], p })).filter((x) => x.p.length)
    if (c.b("fig")) formas.push({ n: NOMBRE_FIGURA[c.s("figura") as Figura], p: entera(c, figura(c.s("figura") as Figura, 0, H * 0.5, H * 1.05, H)) })
    let x = M
    const y0 = Math.min(...formas.slice(0, letras.length).map((f) => caja(f.p).y0)), puestas = formas.map((f, i) => { const k = caja(f.p), q = moverC(f.p, x - k.x0, M + (i < tx.length ? -y0 : -k.y0)); x += k.x1 - k.x0 + Math.max(M * 0.7, 2.5 * min); return { ...f, q } })
    const W = Math.max(...puestas.map((f) => caja(f.q).x1)) + M, Y = Math.max(...puestas.map((f) => caja(f.q).y1)) + M, sil = redondear([rect(0, 0, W, Y)], 8)
    const huecos = puestas.map((f) => { const [a, ...r] = desplazarC(exteriores(f.q), j); void r; return a }), arriba = restarC(sil, huecos)
    if (exteriores(arriba).length !== 1) noSale("Las letras quedaron muy juntas: usa otra letra o hazlas más grandes.")
    const TONOS = ["acento", "papel", "oscuro", "metal"] as const
    return {
      piezas: [{ nombre: "Base", corte: sil, en: [acostada(0, 0, 0)], tono: "fondo" }, { nombre: "Tablero", corte: arriba, en: [acostada(0, 0, e)] }, ...puestas.map((f, i): Pieza2D => ({ nombre: `Pieza: ${f.n}`, corte: f.q, en: [acostada(0, 0, e)], tono: TONOS[i % 4] }))],
      avisos: ["Para menores de 3 años: letras de más de 50 mm, orillas lijadas y pintura no tóxica. Ponles una perilla con tornillo por atrás."], datos: [["Tablero", `${r1(W)} × ${r1(Y)} mm`], ],
    }
  },
}

// ───────────────────────── Reloj, ábaco y tablas ─────────────────────────
const didactico: Diseno2D = {
  icono: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7v5l3 2",
  letras: MOLDE(), inicioMaquina: { proceso: "co2", grueso: "3" }, grueso: [2.5, 12],
  secciones: [
    sec("Material", [op("que", [["reloj", "Reloj para aprender la hora"], ["abaco", "Ábaco"], ["tablas", "Tabla de multiplicar"]], { columnas: 1, pone: { reloj: { tam: "220" }, abaco: { tam: "260" }, tablas: { tam: "260" } } }), num("tam", "Tamaño", 220, [120, 600]), txt("nombre", "Nombre", "Mateo", 24)]),
    sec("Ábaco", [num("hileras", "Hileras", 10, [3, 12], { sufijo: "" }), num("varilla", "Grueso de la varilla", 5, [2.5, 10])], undefined, (v) => v.que === "abaco"),
  ],
  hacer: (c) => {
    const que = c.s("que"), T = c.n("tam"), e = c.e, min = c.m.minimo, nom = c.s("nombre")
    if (que === "reloj") {
      const R = T / 2, d = c.d(4.2), polar = (r: number, i: number, n: number): P => [r * Math.sin((2 * Math.PI * i) / n), r * Math.cos((2 * Math.PI * i) / n)], z = (p: P, w: number): Zona => ({ x0: p[0] - w, x1: p[0] + w, y0: p[1] - w * 0.8, y1: p[1] + w * 0.8 })
      const horas = c.parejos(Array.from({ length: 12 }, (_, i) => String(i + 1)), Array.from({ length: 12 }, (_, i) => z(polar(R * 0.62, i + 1, 12), R * 0.115))), mins = c.parejos(Array.from({ length: 12 }, (_, i) => String((i + 1) * 5)), Array.from({ length: 12 }, (_, i) => z(polar(R * 0.9, i + 1, 12), R * 0.05)))
      const rayas = Array.from({ length: 60 }, (_, i) => engrosar([[polar(R * (i % 5 ? 0.79 : 0.76), i, 60), polar(R * 0.83, i, 60)]], R * (i % 5 ? 0.008 : 0.018))[0]), aro = restarC([circulo(0, 0, R * 0.75, 160)], [circulo(0, 0, R * 0.74, 160)])
      const mano = (l: number, w: number): P[][] => { const a = Math.max(w, 1.5 * min), b = Math.max(a, d / 2 + 1.3 * min); return restarC(redondear(unirFiguras([circulo(0, 0, b, 48), [[-a, 0], [a, 0], [a, l * 0.72], [2.2 * a, l * 0.72], [0, l], [-2.2 * a, l * 0.72], [-a, l * 0.72]]]), 0.5), [circulo(0, 0, d / 2, 32)]) }
      const gira = (a: number, y: number): Lugar => ({ o: [0, y, 0], u: [Math.cos(a), 0, -Math.sin(a)], v: [Math.sin(a), 0, Math.cos(a)] })
      return {
        piezas: [{ nombre: "Carátula", corte: restarC([circulo(0, 0, R, 200)], [circulo(0, 0, d / 2, 32)]), grabado: [...horas.flat(), ...mins.flat(), ...rayas, ...aro, ...(nom ? c.t(nom, { x0: -R * 0.3, x1: R * 0.3, y0: -R * 0.36, y1: -R * 0.2 }) : [])], en: [deFrente(0, 0, 0)] }, { nombre: "Manecilla de las horas", corte: mano(R * 0.42, R * 0.035), en: [gira((305 * Math.PI) / 180, -e)], tono: "acento" }, { nombre: "Manecilla de los minutos", corte: mano(R * 0.68, R * 0.024), en: [gira((60 * Math.PI) / 180, -2 * e)], tono: "oscuro" }],
        avisos: ["Únelas con un tornillo de 4 mm y tuerca de seguridad, sin apretar, para que giren."], datos: [["Diámetro", `${r1(T)} mm`]],
      }
    }
    if (que === "tablas") {
      const n = 11, m = T * 0.03, u = (T - 2 * m) / n, tit = nom ? u : 0, H = T + tit, g = 0.5, textos: string[] = [], zonas: Zona[] = []
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { textos.push(!i && !j ? "x" : !i ? String(j) : !j ? String(i) : String(i * j)); zonas.push({ x0: m + (i + 0.14) * u, x1: m + (i + 0.86) * u, y0: T - m - (j + 0.76) * u, y1: T - m - (j + 0.24) * u }) }
      const rayas = unirFiguras(Array.from({ length: n + 1 }, (_, i) => { const w = i < 2 || i === n ? g * 2 : g; return [rect(m + i * u - w / 2, m, m + i * u + w / 2, T - m), rect(m, m + (n - i) * u - w / 2, T - m, m + (n - i) * u + w / 2)] }).flat())
      return { piezas: [{ nombre: "Tabla", corte: redondear([rect(0, 0, T, H)], 5), grabado: [...rayas, ...c.parejos(textos, zonas).flat(), ...(nom ? c.t(`Las tablas de ${nom}`, { x0: T * 0.1, x1: T * 0.9, y0: T - m * 0.3, y1: H - m * 0.8 }) : [])], en: [deFrente(0, 0, 0)] }], datos: [["Tabla", `${r1(T)} × ${r1(H)} mm`]] }
    }
    const n = Math.round(c.n("hileras")), dv = c.n("varilla"), dh = c.d(dv + 0.4), paso = Math.max(24, dh + 6 * min + 4), D = paso * 0.86, X = Math.max(T, 10 * e + 80), F = Math.max(60, D + 24), H = n * paso + 26, tF = espigas(F, e), a = Math.max(8, 1.5 * e), hN = nom ? 34 : 0, tN = espigas(hN || 10, e)
    const zH = (i: number) => a + e + 14 + (i + 0.5) * paso + hN, alto = H + a + e + hN
    // costados con las varillas, una base y una faja arriba con el nombre
    const barra = tabla(c, X, F, { izq: tF, der: tF }), cost = restarC(redondear([rect(0, 0, F, alto)], 8), [...tF.map(([p, q]) => c.hueco(p, a, q, a + e)), ...(hN ? ranurasY(c, tN, F / 2 - e / 2, a + e + 6) : []), ...Array.from({ length: n }, (_, i) => circulo(F / 2, zH(i), dh / 2, 32))])
    const cuenta = restarC([circulo(0, 0, D / 2, 48)], [circulo(0, 0, Math.max(dh, c.d(dv + 0.8)) / 2, 32)]), fila = (i: number, color: number): Lugar[] => Array.from({ length: 5 }, (_, k) => deLado((i % 2 ? 6 : 18) + (color * 5 + k) * e + (color ? 14 : 0), F / 2, zH(i)))
    if (10 * e + 40 > X) noSale("Las cuentas no caben: haz más ancho el ábaco o usa material más delgado.")
    return {
      piezas: [{ nombre: "Base", corte: barra, en: [acostada(0, 0, a)], tono: "fondo" }, { nombre: "Costado", corte: cost, en: [deLado(-e, 0, 0), deLado(X, 0, 0)] }, ...(hN ? [{ ...c.marca("Nombre", tabla(c, X, hN, { izq: tN, der: tN }), [c.t(nom, { x0: X * 0.2, x1: X * 0.8, y0: hN * 0.18, y1: hN * 0.82 })]), en: [deFrente(0, F / 2 + e / 2, a + e + 6)], tono: "frente" as const }] : []), { nombre: "Cuenta de color", corte: cuenta, en: Array.from({ length: n }, (_, i) => fila(i, 0)).flat(), tono: "acento" }, { nombre: "Cuenta natural", corte: cuenta, en: Array.from({ length: n }, (_, i) => fila(i, 1)).flat(), tono: "papel" }],
      ajenas: [{ corte: [circulo(0, 0, dv / 2, 16)], grueso: X + 2 * e, en: Array.from({ length: n }, (_, i) => deLado(-e, F / 2, zH(i))), tono: "metal" }],
      avisos: ["Mete las cuentas en cada varilla antes de poner el segundo costado. Pinta la mitad de otro color.", "Las cuentas son chicas: no es para menores de 3 años."], datos: [["Varillas", `${n} de ${r1(X + 2 * e)} mm`], ["Cuentas", String(10 * n)]],
    }
  },
}

// ───────────────────────── Animal de encastre ─────────────────────────
type Bicho = { nombre: string; cuerpo: P[]; mas?: P[][]; patas: number[]; costillas: number[]; ojo: P }
const BICHOS: Record<string, Bicho> = {
  largo: { nombre: "Cuello largo", cuerpo: [[-0.5, 0.17], [-0.36, 0.245], [-0.22, 0.34], [-0.08, 0.41], [0.05, 0.41], [0.14, 0.44], [0.2, 0.53], [0.245, 0.65], [0.29, 0.74], [0.35, 0.78], [0.42, 0.765], [0.465, 0.725], [0.45, 0.69], [0.39, 0.685], [0.345, 0.64], [0.315, 0.53], [0.285, 0.41], [0.225, 0.3], [0.12, 0.235], [0, 0.22], [-0.12, 0.235], [-0.24, 0.225], [-0.36, 0.175]], patas: [-0.115, 0.135], costillas: [-0.3, -0.2, -0.035, 0.05], ojo: [0.385, 0.738] },
  cuernos: { nombre: "Tres cuernos", cuerpo: [[-0.5, 0.16], [-0.36, 0.28], [-0.2, 0.39], [-0.04, 0.44], [0.1, 0.44], [0.19, 0.5], [0.23, 0.6], [0.285, 0.6], [0.31, 0.5], [0.38, 0.43], [0.45, 0.36], [0.485, 0.27], [0.44, 0.235], [0.35, 0.25], [0.26, 0.25], [0.14, 0.21], [0, 0.2], [-0.14, 0.21], [-0.28, 0.2], [-0.4, 0.15]], mas: [[[0.29, 0.47], [0.35, 0.43], [0.5, 0.57]], [[0.41, 0.36], [0.46, 0.32], [0.485, 0.44]]], patas: [-0.15, 0.14], costillas: [-0.32, -0.235, -0.06, 0.04], ojo: [0.345, 0.375] },
  placas: { nombre: "Placas en el lomo", cuerpo: [[-0.5, 0.21], [-0.38, 0.28], [-0.25, 0.4], [-0.1, 0.48], [0.03, 0.47], [0.15, 0.38], [0.25, 0.29], [0.35, 0.265], [0.44, 0.24], [0.48, 0.2], [0.45, 0.16], [0.36, 0.165], [0.25, 0.17], [0.12, 0.17], [0, 0.2], [-0.12, 0.215], [-0.26, 0.24], [-0.38, 0.2]], mas: ([[-0.33, 0.31, 0.055, 0.8], [-0.215, 0.41, 0.075, 0.45], [-0.095, 0.465, 0.09, 0.1], [0.035, 0.455, 0.08, -0.35], [0.145, 0.365, 0.06, -0.7], [-0.44, 0.24, 0.035, 1]] as number[][]).map(([x, y, w, a]) => ([[-w * 0.6, -0.02], [w * 0.6, -0.02], [w * 0.75, w * 0.7], [0, w * 1.8], [-w * 0.75, w * 0.7]] as P[]).map(([p, q]) => [x + p * Math.cos(a) - q * Math.sin(a), y + p * Math.sin(a) + q * Math.cos(a)] as P)), patas: [-0.16, 0.12], costillas: [-0.29, -0.06, 0.03], ojo: [0.405, 0.222] },
}
/** Curva cerrada que pasa por todos los puntos. */
const suave = (p: P[], n = 6): P[] => p.flatMap((b, i) => { const [a, c, d] = [p[(i + p.length - 1) % p.length], p[(i + 1) % p.length], p[(i + 2) % p.length]]; return bez(b, [b[0] + (c[0] - a[0]) / 6, b[1] + (c[1] - a[1]) / 6], [c[0] - (d[0] - b[0]) / 6, c[1] - (d[1] - b[1]) / 6], c, n).slice(0, -1) })
/** De dónde a dónde hay material en la vertical x (el tramo más bajo). */
const columna = (cs: P[][], x: number): [number, number] => { const ys: number[] = []; for (const q of cs) q.forEach((a, i) => { const b = q[(i + 1) % q.length]; if ((a[0] - x) * (b[0] - x) < 0 || a[0] === x) ys.push(a[0] === b[0] ? a[1] : a[1] + ((x - a[0]) * (b[1] - a[1])) / (b[0] - a[0])) }); ys.sort((a, b) => a - b); return [ys[0] ?? 0, ys[1] ?? 0] }
const animal: Diseno2D = {
  icono: "M3 14c3-1 4-6 9-6 3 0 3-5 6-5 2 0 3 2 1 3-2 0-1 8-3 9v5h-2v-4H9v4H7v-5c-1-1-2 0-4-1z",
  letras: [], inicioMaquina: { proceso: "co2", grueso: "3" }, grueso: [1.8, 12],
  secciones: [sec("Dinosaurio", [op("cual", Object.entries(BICHOS).map(([k, b]) => [k, b.nombre]), { columnas: 1 }), num("largo", "Largo", 260, [120, 1500]), sw("costillas", "Con costillas", true)], "Se arma sin pegamento: todas las piezas se cruzan a la mitad.")],
  hacer: (c) => {
    const b = BICHOS[c.s("cual")] ?? BICHOS.largo, L = c.n("largo"), e = c.e, h = c.h, min = c.m.minimo, k = (p: P[]): P[] => p.map(([x, y]) => [x * L, y * L])
    const bruto = unirFiguras([k(suave(b.cuerpo)), ...(b.mas || []).map(k)]), tronco = [k(suave(b.cuerpo))]
    const ojo = Math.max(L * 0.009, min / 2, c.m.fresa / 2 + 0.05), huecos: P[][] = [circulo(b.ojo[0] * L, b.ojo[1] * L, ojo, 24)], piezas: Pieza2D[] = [], corta = (x: number, y0: number, y1: number): P[] => rect(x * L - e / 2 - h, y0, x * L + e / 2 + h, y1)
    b.patas.forEach((x, i) => {
      const [y0, y1] = columna(tronco, x * L), medio = (y0 + y1) / 2, W = L * 0.13, techo = y1 - L * 0.02, w = Math.max(L * 0.055, 3 * min + 1)
      // dos patas unidas por los hombros; la ranura va de arriba a la mitad
      const pata = redondear(unirFiguras([elipse(0, medio, W, techo - medio), [[-W, medio], [-W * 0.98, 0], [-W * 0.98 + w * 1.25, 0], [-W * 0.98 + w, y0 * 0.72], [-W * 0.3, y0 + (medio - y0) * 0.25], [W * 0.3, y0 + (medio - y0) * 0.25], [W * 0.98 - w, y0 * 0.72], [W * 0.98 - w * 1.25, 0], [W * 0.98, 0], [W, medio]]]), 0.6)
      piezas.push({ nombre: i ? "Patas de adelante" : "Patas de atrás", corte: aliviar(c, restarC(pata, [rect(-e / 2 - h, medio - h, e / 2 + h, y1 + 9)])), en: [deLado(x * L - e / 2, 0, 0)], tono: "frente" })
      huecos.push(corta(x, y0 - 9, medio + h))
    })
    if (c.b("costillas")) b.costillas.forEach((x, i) => {
      const [y0, y1] = columna(tronco, x * L), medio = (y0 + y1) / 2, alto = (y1 - y0) / 2, W = Math.min(L * 0.12, alto * 1.15), R = alto * 0.86
      if (W < e / 2 + 2.5 * min || y1 - medio < 2.5 * min) return
      const [, tope] = columna(bruto, x * L)
      piezas.push({ nombre: `Costilla ${i + 1}`, corte: aliviar(c, restarC([elipse(0, medio, W, R)], [rect(-e / 2 - h, y0 - 9, e / 2 + h, medio + h)])), en: [deLado(x * L - e / 2, 0, 0)], tono: "acento" })
      huecos.push(corta(x, medio - h, tope + 9))
    })
    const cuerpo = restarC(entera(c, bruto), huecos)
    if (exteriores(cuerpo).length !== 1) noSale("Es muy chico para ese grueso: hazlo más grande o usa material más delgado.")
    piezas.unshift({ nombre: "Cuerpo", corte: aliviar(c, cuerpo), en: [deFrente(0, e / 2, 0)] })
    return { piezas, avisos: ["Mete primero las patas por abajo y luego las costillas por arriba. Si quedan flojas, una gota de pegamento."] }
  },
}

// ───────────────────────── Medidor de crecimiento ─────────────────────────
const medidor: Diseno2D = {
  icono: "M8 2h8v20H8zM8 6h3M8 10h5M8 14h3M8 18h5",
  letras: DOS_LETRAS, inicioMaquina: { proceso: "co2", grueso: "6" }, plana: true, grueso: [2.5, 19],
  secciones: [
    sec("Medidor", [txt("nombre", "Nombre", "Mateo", 20), op("figura", opcionesFigura(["estrella", "perro", "gato", "caballo", "conejo", "mariposa", "arbol", "sol", "luna", "huella"])), num("desde", "Empieza en", 60, [0, 120], { sufijo: "cm" }), num("hasta", "Termina en", 160, [100, 210], { sufijo: "cm" })]),
    sec("Tamaño", [num("ancho", "Ancho", 140, [80, 300]), num("tramo", "Largo máximo de cada tabla", 600, [250, 2400])], "Se parte en tramos que quepan en tu cama."),
  ],
  hacer: (c) => {
    const W = c.n("ancho"), a = Math.round(c.n("desde") / 10) * 10, b = Math.round(c.n("hasta") / 10) * 10, cab = W * 1.35, T = (b - a) * 10
    if (T < 200) noSale("Debe medir al menos 20 cm.")
    // los cortes caen entre dos números y a medio centímetro, donde no hay raya
    const max = Math.floor(c.n("tramo") / 100) * 100, n = Math.ceil((T + 45) / max), d = c.d(5), piezas: Pieza2D[] = []
    for (let i = 0; i < n; i++) {
      const y0 = i ? i * max - 45 : 0, y1 = i === n - 1 ? T + W * 0.14 : (i + 1) * max - 45, lineas: P[][] = [], tx: string[] = [], z: Zona[] = []
      for (let cm = 0; cm <= b - a; cm++) { const y = cm * 10; if (y < y0 - 0.1 || y > y1) continue; const diez = cm % 10 === 0; if (y > 0.5) lineas.push([[0.5, y], [W * (diez ? 0.34 : cm % 5 ? 0.12 : 0.22), y]]); if (diez && y > 0.5) { tx.push(String(a + cm)); z.push({ x0: W * 0.4, x1: W * 0.9, y0: y - Math.min(W * 0.12, 34), y1: y + Math.min(W * 0.12, 34) }) } }
      const hoyos = [circulo(W * 0.92, y0 + 20, d / 2, 32), circulo(W * 0.92, y1 - 20, d / 2, 32)]
      const p = c.marca(`Tramo ${i + 1}`, restarC([rect(0, y0, W, y1)], hoyos), c.parejos(tx, z, 2))
      piezas.push({ ...p, lineas })
    }
    const f = c.s("figura") as Figura, silC = redondear([rect(0, 0, W, cab)], 8)
    piezas.push(c.marca("Cabeza", unirFiguras([...silC, rect(0, 0, W, 10)]), [c.t(c.s("nombre"), { x0: W * 0.07, x1: W * 0.93, y0: cab * 0.08, y1: cab * 0.34 }), firme(c, figura(f, W / 2, cab * 0.66, W * 0.76, cab * 0.5))]))
    return { piezas, avisos: [`Clávalo a la pared con su orilla de abajo a ${a} cm exactos del piso.`], datos: [["Mide", `de ${a} a ${b} cm`], ["Tramos", String(n + 1)]] }
  },
}

// ───────────────────────── Mapa de México ─────────────────────────
const CORTO: Record<string, string> = { "Ciudad de México": "CDMX", "Estado de México": "Edo / Méx", "Baja California": "Baja / Calif", "Baja California Sur": "BCS", "San Luis Potosí": "San Luis / Potosí", "Nuevo León": "Nuevo / León", "Quintana Roo": "Q. Roo", Aguascalientes: "Ags", Querétaro: "Qro", Hidalgo: "Hgo", Guanajuato: "Gto", Tlaxcala: "Tlax", Morelos: "Mor", Colima: "Col" }
/** Lo que dos figuras tienen en común, y dos vecinas hechas una sola (sin la rayita de en medio). */
const cruceC = (a: P[][], b: P[][]) => restarC(a, restarC(a, b)), pegar = (f: P[][]) => unirC(desplazarC(desplazarC(f, 0.02), -0.02)).filter((q) => area(q) > 0)
/** Los estados a escala: el país de x = 0 a `ancho`. */
let hechos: { ancho: number; lista: { nombre: string; p: P[]; centro: { x: number; y: number; r: number } }[] } | null = null
function estados(ancho: number) {
  if (hechos?.ancho === ancho) return hechos.lista
  const tramos = TRAMOS.map((t) => { let x = 0, y = 0; return t.split(" ").map((q): P => { const [a, b] = q.split(",").map(Number); x += a; y += b; return [x, y] }) })
  const lista = ESTADOS.map(([nombre, a]) => { const p = a.flatMap((i) => (i < 0 ? [...tramos[~i]].reverse() : tramos[i]).slice(0, -1)); return { nombre, p: area(p) < 0 ? p.reverse() : p } }), k = caja(lista.map((e) => e.p)), s = ancho / (k.x1 - k.x0)
  hechos = { ancho, lista: lista.map((e) => { const p = e.p.map(([x, y]) => [(x - k.x0) * s, (y - k.y0) * s] as P); return { ...e, p, centro: centroDe(p) } }) }
  return hechos.lista
}
/** El punto más metido de una figura y cuánto le cabe alrededor. */
function centroDe(p: P[]): { x: number; y: number; r: number } {
  const k = caja([p]), n = 26, paso = Math.max((k.x1 - k.x0) / n, (k.y1 - k.y0) / n)
  let r = { x: (k.x0 + k.x1) / 2, y: (k.y0 + k.y1) / 2, r: 0 }
  for (let y = k.y0 + paso / 2; y < k.y1; y += paso) for (let x = k.x0 + paso / 2; x < k.x1; x += paso) {
    if (!dentro([x, y], p)) continue
    let d = Infinity
    for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length], u = [b[0] - a[0], b[1] - a[1]], t = Math.max(0, Math.min(1, ((x - a[0]) * u[0] + (y - a[1]) * u[1]) / (u[0] ** 2 + u[1] ** 2 || 1))); d = Math.min(d, Math.hypot(x - a[0] - u[0] * t, y - a[1] - u[1] * t)) }
    if (d > r.r) r = { x, y, r: d }
  }
  return r
}
const mapa: Diseno2D = {
  icono: "M3 5l6 1 4 3 2 5 3 3h3l-1 3-5-1-5-4-4-5zM3 5l1 6 2 3",
  letras: MOLDE(), inicioMaquina: { proceso: "co2", grueso: "3" }, grueso: [2, 19],
  secciones: [
    sec("Mapa", [op("modelo", [["piezas", "Rompecabezas por estados"], ["placa", "De una pieza, grabado"]], { columnas: 1 }), op("estado", [["ninguno", "Ninguno"], ...ESTADOS.map(([n]) => [n, n] as [string, string])], { etiqueta: "Estado de otro color", columnas: 2 }), sw("nombres", "Con el nombre de los estados", true)]),
    sec("Tamaño", [num("ancho", "Ancho del país", 600, [250, 2400]), txt("titulo", "Título", "México", 30)], "Los estados chicos (Tlaxcala, Morelos, CDMX) se juntan con su vecino cuando tu máquina no los puede cortar aparte."),
  ],
  hacer: (c) => {
    const W = c.n("ancho"), e = c.e, min = c.m.minimo, juego = Math.max(0.2, c.h), M = Math.max(15, W * 0.03, 4 * min), piezasM = c.s("modelo") === "piezas", todos = estados(W), k = caja(todos.map((x) => x.p)), elegido = c.s("estado")
    const chico = Math.max(9, 4 * min + c.m.fresa), grupos = todos.map((x) => ({ nombres: [x.nombre], p: [x.p] as P[][], r: x.centro.r * 2 }))
    // el que no se puede cortar aparte se junta con el vecino con el que comparte más orilla
    if (piezasM) for (let seguir = true; seguir; ) {
      const g = grupos.filter((x) => x.r < chico).sort((a, b) => a.r - b.r)[0]
      if (!g || grupos.length < 3) break
      const orilla = (q: P[][]) => { const s = new Set(q.flat().map(([x, y]) => `${x.toFixed(3)},${y.toFixed(3)}`)); return g.p.flat().filter(([x, y]) => s.has(`${x.toFixed(3)},${y.toFixed(3)}`)).length }
      const v = grupos.filter((x) => x !== g).map((x) => [orilla(x.p), x] as const).sort((a, b) => b[0] - a[0])[0]
      seguir = v[0] > 0
      if (!seguir) break
      v[1].p = pegar([...v[1].p, ...g.p]); v[1].nombres.push(...g.nombres); v[1].r = Math.max(v[1].r, g.r); grupos.splice(grupos.indexOf(g), 1)
    }
    const alto = Math.max(W * 0.016, 3.2), letrero = (n: string, p: P[], q: { x: number; y: number; r: number }): P[][] => {
      if (!c.b("nombres")) return []
      const t = CORTO[n] && q.r < W * 0.05 ? CORTO[n] : n, dos = t.includes("/"), h = Math.min(alto * (dos ? 2.3 : 1), q.r * 1.3), pts = c.t(t, { x0: q.x - q.r * 1.7, x1: q.x + q.r * 1.7, y0: q.y - h / 2, y1: q.y + h / 2 })
      const b = pts.length ? caja(pts) : null
      // si no cabe legible, se queda sin nombre
      return b && b.y1 - b.y0 >= (dos ? 4 : 2) && !restarC(unirFiguras([rect(b.x0, b.y0, b.x1, b.y1)]), [p]).some((z) => area(z) > 0.5) ? pts : []
    }
    const tx = todos.map((x) => letrero(x.nombre, x.p, x.centro)), T = W * 0.08, titulo = c.s("titulo"), H = k.y1, caja0 = redondear([rect(-M, -M, W + M, H + M)], Math.min(12, M * 0.6))
    const tit = titulo ? c.t(titulo, { x0: W * 0.02, x1: W * 0.36, y0: H * 0.08, y1: H * 0.08 + T }) : [], sinNombre = c.b("nombres") ? todos.filter((_, i) => !tx[i].length).map((x) => x.nombre) : []
    if (sinNombre.length) c.avisa(`No les cabe el nombre: ${sinNombre.join(", ")}.`)
    if (!piezasM) {
      const g = Math.max(0.6, W * 0.0012), pais = unirC(desplazarC(desplazarC(todos.map((x) => x.p), 0.05), -0.05)).filter((q) => area(q) > 0), lineas = restarC(desplazarC(pais, g / 2), todos.flatMap((x) => desplazarC([x.p], -g / 2)))
      const lleno = todos.find((x) => x.nombre === elegido), i = lleno ? todos.indexOf(lleno) : -1
      return { piezas: [{ nombre: "Mapa", corte: caja0, grabado: [...lineas, ...tx.filter((_, j) => j !== i).flat(), ...tit, ...(lleno ? restarC(desplazarC([lleno.p], -g * 1.5), tx[i]) : [])], en: [deFrente(0, 0, M)] }], datos: [["Placa", `${r1(W + 2 * M)} × ${r1(H + 2 * M)} mm`]] }
    }
    // las puntas se redondean a lo que entra la herramienta; así ninguna pieza invade a su vecina
    const punta = Math.max(min * 0.55, c.m.fresa / 2 + 0.05)
    // del marco sólo va el contorno del país: sin huequitos entre estados
    const hueco = exteriores(entera(c, desplazarC(unirC(desplazarC(todos.map((x) => x.p), 0.05)), juego * 0.5))).sort((a, b) => area(b) - area(a)).slice(0, 1), marco = restarC(caja0, hueco), TONOS = ["madera", "papel", "metal", "frente"] as const
    // lo que la herramienta puede dejar de cada pieza, de mayor a menor: si se parte en un cuello angosto, el pedazo suelto pasa al vecino
    const islas = (p: P[][]) => exteriores(desplazarC(p, -juego - punta)).sort((a, b) => area(b) - area(a))
    for (const g of grupos) for (const isla of islas(g.p).slice(1)) {
      if (area(isla) < (2 * min) ** 2) continue
      const trozo = cruceC(g.p, desplazarC([isla], juego + punta + 0.05)), cerca = desplazarC(trozo, 0.5), toca = (x: P[][]) => cruceC(x, cerca).reduce((n, q) => n + area(q), 0)
      const v = grupos.filter((x) => x !== g).map((x) => [toca(x.p), x] as const).sort((a, b) => b[0] - a[0])[0]
      if (v?.[0] > 0) { g.p = restarC(g.p, trozo); v[1].p = pegar([...v[1].p, ...trozo]) }
    }
    const piezas = grupos.flatMap((g, i): Pieza2D[] => { const p = exteriores(desplazarC(islas(g.p).slice(0, 1), punta)); return p.length ? [{ nombre: g.nombres[0], corte: p, grabado: g.nombres.flatMap((n) => tx[todos.findIndex((x) => x.nombre === n)]), en: [acostada(0, 0, e)], tono: g.nombres.includes(elegido) ? "acento" : TONOS[i % 4] }] : [] })
    return {
      piezas: [{ nombre: "Base", corte: caja0, en: [acostada(0, 0, 0)], tono: "fondo" }, { ...c.marca("Marco", marco, [tit]), en: [acostada(0, 0, e)], tono: "oscuro" }, ...piezas],
      avisos: ["Pega el marco sobre la base. Es un mapa simplificado: no trae islas y las orillas van redondeadas.", ...(grupos.length < 32 ? [`Salen ${piezas.length} piezas: los estados más chicos van junto con su vecino. Haz más ancho el mapa para separarlos.`] : [])], datos: [["Marco", `${r1(W + 2 * M)} × ${r1(H + 2 * M)} mm`]],
    }
  },
}

export const ESCUELA: Record<string, Diseno2D> = { domino, loteria, memorama, tangram, "ajedrez-damas": ajedrez, "juegos-tablero": mesaJuegos, "nombre-encaje": nombreEncaje, "material-didactico": didactico, "dinosaurio-encastre": animal, "medidor-crecimiento": medidor, "mapa-mexico": mapa, ...JUEGOS, ...GRADUACION_TAREAS }
