// Diseños 2D › Hogar: muebles de encastre sin tornillos (banquito, mesita, zapatera), repisa
// hexagonal, vitrina de pared y panel de ondas. Puros (sin DOM), en mm; el frente mira hacia -y.
import type { P } from "../geo2d"
import { circulo, rect, restarC, unirFiguras } from "../poligonos"
import { muesca } from "./casaRegalos"
import { cabeEnHoja } from "./comunes"
import { type Ctx, type Diseno2D, MOLDE, type Pieza2D, aliviar, espigas, noSale, num, op, r1, ranurasX, ranurasY, redondear, sec, sw, tabla, txt } from "./kit"
import { type Lugar, acostada, deFrente, deLado } from "./solido"

const MUEBLE = "Pega todas las uniones con pegamento blanco y deja secar con prensas o cinta: sin pegamento es sólo de adorno."
const PESO = "Pruébalo con peso poco a poco antes de usarlo. Hazlo en triplay de 15 mm o más; el MDF delgado se vence."
const margen = (c: Ctx) => Math.max(8, 1.25 * c.e + 0.5, 2 * c.m.minimo)

// ───────────────────────── Banquito ─────────────────────────
const banquito: Diseno2D = {
  icono: "M3 7h18v3H3zM6 10v10M18 10v10M6 14h12",
  letras: MOLDE("lobster", "Letra"), inicioMaquina: { proceso: "router", grueso: "15" }, grueso: [9, 25],
  secciones: [
    sec("Banquito", [num("ancho", "Ancho del asiento", 400, [300, 600]), num("fondo", "Fondo del asiento", 260, [200, 350]), num("alto", "Alto", 300, [200, 480])], "Asiento, dos costados y un travesaño que los amarra: cuatro piezas que entran a presión."),
    sec("Texto", [txt("nombre", "Nombre en el asiento (opcional)", "Mateo", 24)]),
  ],
  hacer: (c) => {
    const e = c.e, L = c.n("ancho"), D = c.n("fondo"), H = c.n("alto"), v = 30, d0 = 20, Dc = D - 2 * d0, Hc = H - e, Li = L - 2 * v - 2 * e, ht = Math.min(90, H * 0.3), yt = D / 2 - e / 2
    if (Li < 120) noSale("Queda muy angosto entre los costados: hazlo más ancho.")
    const tC = espigas(Dc, e), tH = espigas(ht, e), tT = espigas(Li, e), arco = redondear([rect(Dc * 0.22, -30, Dc * 0.78, Math.min(Hc * 0.28, 70))], 12)
    const asiento = restarC(redondear([rect(0, 0, L, D)], 14), [...[v, L - v - e].flatMap((x) => ranurasY(c, tC, x, d0)), ...ranurasX(c, tT, v + e, yt)]), nombre = c.s("nombre")
    return {
      piezas: [
        { ...c.marca("Asiento", asiento, [nombre ? c.t(nombre, { x0: v + e + 14, x1: L - v - e - 14, y0: D * 0.1, y1: D * 0.36 }) : []]), en: [acostada(0, 0, Hc)], tono: "frente" },
        { nombre: "Costado", corte: restarC(tabla(c, Dc, Hc, { arr: tC }), [...arco, ...ranurasY(c, tH, yt - d0, Hc - ht)]), en: [deLado(v, d0, 0), deLado(L - v - e, d0, 0)] },
        { nombre: "Travesaño", corte: tabla(c, Li, ht, { izq: tH, der: tH, arr: tT }), en: [deFrente(v + e, yt + e, Hc - ht)], tono: "fondo" },
      ],
      avisos: [MUEBLE, PESO, "Es un banquito para sentarse o subir el pie: no lo uses de escalera."],
      datos: [["Por fuera", `${r1(L)} × ${r1(D)} × ${r1(H)} mm`]],
    }
  },
}

// ───────────────────────── Mesita ─────────────────────────
const mesita: Diseno2D = {
  icono: "M3 6h18v2H3zM8 8l-3 12M16 8l3 12M12 8v12",
  letras: MOLDE("lobster", "Letra"), inicioMaquina: { proceso: "router", grueso: "15" }, grueso: [9, 25],
  secciones: [
    sec("Mesita", [op("forma", [["redonda", "Redonda"], ["cuadrada", "Cuadrada"], ["hexagonal", "Hexagonal"]]), num("ancho", "Ancho de la cubierta", 420, [300, 700]), num("alto", "Alto", 480, [300, 700])], "Dos patas que se cruzan a media madera y la cubierta que entra encima: tres piezas."),
    sec("Texto", [txt("nombre", "Texto en la cubierta (opcional)", "", 30)]),
  ],
  hacer: (c) => {
    const e = c.e, T = c.n("ancho"), H = c.n("alto"), Hp = H - e, Wp = T * 0.78, hb = Math.max(Hp * 0.34, 90), t = Math.min(60, Math.max(25, Wp * 0.16)), a = Wp * 0.22, forma = c.s("forma"), h = c.h
    const pata = (arriba: boolean): P[][] => {
      const cuerpo = unirFiguras([...redondear([rect(-Wp / 2, 0, Wp / 2, Hp)], 8), rect(a, Hp - 1, a + t, Hp + e), rect(-a - t, Hp - 1, -a, Hp + e)])
      const arco = redondear([rect(-Wp * 0.3, -60, Wp * 0.3, Hp - hb)], Math.min(Wp * 0.14, 60))
      return aliviar(c, restarC(cuerpo, [...arco, arriba ? rect(-e / 2 - h, Hp - hb / 2 - h, e / 2 + h, Hp + 9) : rect(-e / 2 - h, Hp - hb - 9, e / 2 + h, Hp - hb / 2 + h)]))
    }
    const sil = forma === "redonda" ? [circulo(0, 0, T / 2, 140)] : forma === "cuadrada" ? redondear([rect(-T / 2, -T / 2, T / 2, T / 2)], 24) : [Array.from({ length: 6 }, (_, i): P => [(T / 2) * Math.cos((i * Math.PI) / 3), (T / 2) * Math.sin((i * Math.PI) / 3)])]
    const ranuras = [a, -a - t].flatMap((x) => [c.hueco(x, -e / 2, x + t, e / 2), c.hueco(-e / 2, x, e / 2, x + t)]), nombre = c.s("nombre")
    cabeEnHoja(c, T, Math.max(T, Hp))
    return {
      piezas: [
        { ...c.marca("Cubierta", restarC(sil, ranuras), [nombre ? c.t(nombre, { x0: -T * 0.22, x1: T * 0.22, y0: -T * 0.34, y1: -T * 0.2 }) : []]), en: [acostada(0, 0, Hp)], tono: "frente" },
        { nombre: "Pata de frente", corte: pata(true), en: [deFrente(0, e / 2, 0)] },
        { nombre: "Pata de lado", corte: pata(false), en: [deLado(-e / 2, 0, 0)], tono: "fondo" },
      ],
      avisos: [MUEBLE, PESO],
      datos: [["Por fuera", `${r1(T)} × ${r1(T)} × ${r1(H)} mm`], ["Patas", `${r1(Wp)} mm de ancho`]],
    }
  },
}

// ───────────────────────── Zapatera y vitrina: tablas entre dos costados ─────────────────────────
/** Dos costados con una tabla en cada altura `zs`; con `atras`, las tablas también entran en la espalda. */
function estante(c: Ctx, L: number, D: number, H: number, zs: number[], atras: boolean) {
  const e = c.e, Li = L - 2 * e, tY = espigas(D, e), tX = espigas(Li, e)
  return {
    Li, tX,
    lado: restarC(redondear([rect(0, 0, D, H)], Math.min(6, D * 0.1)), zs.flatMap((z) => ranurasX(c, tY, 0, z))),
    tabla: { nombre: "Repisa", corte: tabla(c, Li, D, { izq: tY, der: tY, ...(atras ? { arr: tX } : {}) }), en: zs.map((z) => acostada(e, 0, z)), tono: "frente" } as Pieza2D,
    lugares: [deLado(0, 0, 0), deLado(L - e, 0, 0)],
  }
}

const zapatera: Diseno2D = {
  icono: "M4 3v18M20 3v18M4 8h16M4 14h16M4 20h16",
  inicioMaquina: { proceso: "router", grueso: "15" }, grueso: [9, 25],
  secciones: [
    sec("Zapatera", [num("ancho", "Ancho", 700, [400, 1100]), num("fondo", "Fondo", 280, [220, 380]), num("niveles", "Niveles", 3, [2, 6], { sufijo: "" }), num("claro", "Alto libre entre niveles", 170, [120, 300])], "Cada par ocupa unos 22 cm de ancho. Para botas deja 30 cm o más de alto libre."),
  ],
  hacer: (c) => {
    const e = c.e, L = c.n("ancho"), D = c.n("fondo"), n = Math.round(c.n("niveles")), s = c.n("claro"), m = margen(c), pata = 60, zs = Array.from({ length: n }, (_, i) => pata + i * (s + e)), H = zs[n - 1] + e + m
    const k = estante(c, L, D, H, zs, false), ht = Math.min(60, s * 0.4), zt = zs[n - 1] - ht, yt = D - m - e, tH = espigas(ht, e)
    const lado = restarC(k.lado, [...redondear([rect(D * 0.2, -30, D * 0.8, pata * 0.55)], 10), ...ranurasY(c, tH, yt, zt)])
    cabeEnHoja(c, L, H)
    if (k.Li > 55 * e) c.avisa("Con ese ancho las repisas se pueden pandear con zapatos pesados: usa material más grueso o hazla más angosta.")
    return {
      piezas: [{ nombre: "Costado", corte: lado, en: k.lugares }, k.tabla, { nombre: "Travesaño", corte: tabla(c, k.Li, ht, { izq: tH, der: tH }), en: [deFrente(e, yt + e, zt)], tono: "fondo" }],
      avisos: [MUEBLE, "Recárgala en la pared; si hay niños en casa, fíjala con una escuadra para que no se vaya de frente."],
      datos: [["Por fuera", `${r1(L)} × ${r1(D)} × ${r1(H)} mm`], ["Pares", `unos ${Math.max(1, Math.floor(k.Li / 220)) * n}`]],
    }
  },
}

const vitrina: Diseno2D = {
  icono: "M4 3h16v18H4zM4 9h16M4 15h16M7 6h2M11 12h2M15 18h2",
  letras: MOLDE("lobster", "Letra"), inicioMaquina: { proceso: "co2", grueso: "3" }, grueso: [2.5, 12],
  secciones: [
    sec("Colección", [op("para", [["autos", "Autos a escala 1:64"], ["figuras", "Figuras de 10 cm"], ["otra", "Otra medida"]], { pone: { autos: { claro: "38", fondo: "45" }, figuras: { claro: "125", fondo: "75" } } }), txt("nombre", "Letrero de arriba (opcional)", "Colección de Mateo", 30)]),
    sec("Medidas", [num("ancho", "Ancho", 400, [200, 900]), num("niveles", "Niveles", 4, [1, 8], { sufijo: "" }), num("claro", "Alto libre de cada nivel", 38, [30, 300]), num("fondo", "Fondo", 45, [35, 200])], "Mide tu pieza más grande y deja 5 mm de más. Un auto 1:64 mide unos 75 mm de largo: en 400 mm de ancho caben cinco por nivel."),
  ],
  hacer: (c) => {
    const e = c.e, L = c.n("ancho"), D = c.n("fondo"), n = Math.round(c.n("niveles")), s = c.n("claro"), m = margen(c), zs = Array.from({ length: n + 1 }, (_, i) => m + i * (s + e)), H = zs[n] + e + m, nombre = c.s("nombre")
    const k = estante(c, L, D, H, zs, true), Hc = nombre ? Math.min(60, Math.max(28, L * 0.1)) : 0, d = c.d(5)
    const copete = Hc ? redondear([rect(L * 0.08, H - 20, L * 0.92, H + Hc)], Math.min(Hc * 0.45, 14)) : []
    // dos barrenos para colgarla, en el nivel de arriba
    const hoyos = [0.2, 0.8].map((q) => circulo(L * q, zs[n] - s * 0.3, d / 2, 32))
    const espalda = restarC(unirFiguras([rect(0, 0, L, H), ...copete]), [...zs.flatMap((z) => ranurasX(c, k.tX, e, z)), ...hoyos])
    cabeEnHoja(c, L, H + Hc)
    return {
      piezas: [
        { ...c.marca("Espalda", espalda, [Hc ? c.t(nombre, { x0: L * 0.14, x1: L * 0.86, y0: H + Hc * 0.18, y1: H + Hc * 0.8 }) : []]), en: [deFrente(0, D + e, 0)], tono: "fondo" },
        { nombre: "Costado", corte: k.lado, en: k.lugares }, k.tabla,
      ],
      avisos: [MUEBLE, "Cuélgala de dos taquetes firmes por los barrenos de la espalda. Si quieres frente de acrílico, pide una hoja del tamaño de la vitrina y detenla con imanes."],
      datos: [["Por fuera", `${r1(L)} × ${r1(D + e)} × ${r1(H + Hc)} mm`], ["Cada nivel", `${r1(k.Li)} × ${r1(D)} × ${r1(s)} mm`], ["Frente de acrílico", `${r1(L)} × ${r1(H)} mm`]],
    }
  },
}

// ───────────────────────── Repisa hexagonal ─────────────────────────
const hexagonal: Diseno2D = {
  icono: "M12 2l8.660 5v10L12 22l-8.660-5V7zM3.340 12h17.320",
  inicioMaquina: { proceso: "co2", grueso: "6" }, grueso: [3, 18],
  secciones: [
    sec("Repisa", [num("ancho", "Ancho, de punta a punta", 300, [200, 600]), num("fondo", "Fondo", 120, [70, 250]), num("piezas", "Cuántas repisas", 3, [1, 12], { sufijo: "" })], "Todas salen iguales para acomodarlas en panal: se tocan por sus paredes y puedes pegarlas entre sí."),
    sec("Detalles", [op("espalda", [["cerrada", "Espalda cerrada"], ["marco", "Sólo marco"]], { columnas: 2 }), sw("entrepano", "Con entrepaño a la mitad", false, (v) => v.espalda === "cerrada")]),
  ],
  hacer: (c) => {
    const e = c.e, S = c.n("ancho") / 2, D = c.n("fondo"), n = Math.round(c.n("piezas")), mb = margen(c), C30 = Math.cos(Math.PI / 6), Lw = S - 0.866 * e - 0.3, tW = espigas(Lw, e), cerrada = c.s("espalda") === "cerrada"
    const V = Array.from({ length: 6 }, (_, i): P => [S * Math.cos((i * Math.PI) / 3), S * Math.sin((i * Math.PI) / 3)]), hex = (R: number): P[] => Array.from({ length: 6 }, (_, i): P => [R * Math.cos((i * Math.PI) / 3), R * Math.sin((i * Math.PI) / 3)])
    const lugares: Lugar[] = [], ranuras: P[][] = []
    V.forEach(([x, z], i) => {
      const [x1, z1] = V[(i + 1) % 6], ux = (x1 - x) / S, uz = (z1 - z) / S
      lugares.push({ o: [x, 0, z], u: [ux, 0, uz], v: [0, 1, 0] })
      // la ranura de cada espiga, girada como su pared
      for (const [a, b] of tW) ranuras.push(c.hueco(a, 0, b, e).map(([s, d]): P => [x + s * ux - d * uz, z + s * uz + d * ux]))
    })
    const dentro = S * C30 - e - Math.max(10, 2 * c.m.minimo, e), piezas: Pieza2D[] = []
    if (!cerrada && dentro < 25) noSale("Es muy chica para dejarla en marco: hazla más ancha o con la espalda cerrada.")
    const d = c.d(5), hoyos = cerrada ? [-1, 1].map((q) => circulo(q * S * 0.3, S * C30 * 0.55, d / 2, 32)) : []
    let espalda = restarC([hex(S + mb / C30)], [...ranuras, ...hoyos, ...(cerrada ? [] : [hex(dentro / C30)])])
    if (cerrada && c.b("entrepano")) {
      const Ls = 2 * (S - 1.1547 * e - 0.2887 * e) - 0.6, tS = espigas(Ls, e)
      espalda = restarC(espalda, ranurasX(c, tS, -Ls / 2, -e / 2))
      piezas.push({ nombre: "Entrepaño", corte: tabla(c, Ls, D, { arr: tS }), en: [acostada(-Ls / 2, 0, -e / 2)], copias: n, tono: "frente" })
    }
    return {
      piezas: [{ nombre: "Espalda", corte: espalda, en: [deFrente(0, D + e, 0)], copias: n, tono: "fondo" }, { nombre: "Pared", corte: tabla(c, Lw, D, { arr: tW }), en: lugares, copias: 6 * n }, ...piezas],
      avisos: ["Las paredes entran en la espalda y entre sí se tocan en ángulo: pégalas y detén el hexágono con una liga o cinta mientras seca.", cerrada ? "Cuélgala de dos taquetes por los barrenos. Es para adornos y libros ligeros." : "Cuélgala de dos alcayatas bajo la pared de arriba. Es para adornos ligeros."],
      datos: [["Cada repisa", `${r1(2 * (S + mb / C30))} × ${r1(2 * (S * C30 + mb))} × ${r1(D + e)} mm`], ["Lado por dentro", `${r1(S - 1.1547 * e)} mm`]],
    }
  },
}

// ───────────────────────── Panel de ondas ─────────────────────────
const ONDAS: Record<string, (x: number, z: number, k: number) => number> = {
  onda: (x, z) => 0.5 + 0.5 * Math.sin(2 * Math.PI * (1.5 * z + x)),
  duna: (x, z) => 0.5 + 0.25 * Math.sin(2 * Math.PI * (z + 0.6 * x)) + 0.25 * Math.sin(2 * Math.PI * (2.3 * z - 1.1 * x + 0.2)),
  gota: (x, z, k) => 0.5 + 0.5 * Math.cos(2 * Math.PI * 3.2 * Math.hypot(x - 0.5, (z - 0.5) * k)),
}
const ondas: Diseno2D = {
  icono: "M4 3c3 4-3 8 0 12s-2 4 0 6M9 3c3 4-3 8 0 12s-2 4 0 6M14 3c3 4-3 8 0 12s-2 4 0 6M19 3c3 4-3 8 0 12s-2 4 0 6",
  letras: MOLDE("anton", "Letra de los números"), inicioMaquina: { proceso: "router", grueso: "15" }, grueso: [3, 19],
  secciones: [
    sec("Dibujo", [op("dibujo", [["onda", "Ondas en diagonal"], ["duna", "Dunas"], ["gota", "Gota en el agua"]])]),
    sec("Panel", [num("ancho", "Ancho", 600, [300, 1220]), num("alto", "Alto", 400, [300, 1220]), num("costillas", "Costillas", 16, [6, 40], { sufijo: "" }), num("fondo", "Lo que sale de la pared", 80, [45, 160])], "Cada costilla sale distinta y numerada. Entre más costillas, más se nota el dibujo."),
  ],
  hacer: (c) => {
    const e = c.e, W = c.n("ancho"), H = c.n("alto"), n = Math.round(c.n("costillas")), d1 = c.n("fondo"), Dr = Math.max(18, 2.1 * e), d0 = Math.max(24, d1 * 0.3, Dr / 2 + 1.05 * e), paso = (W - e) / (n - 1), ext = Math.max(10, 1.25 * e + 0.5), h = c.h
    if (d1 - d0 < 8) noSale("Con ese grueso casi no queda onda: haz que salga más de la pared.")
    if (paso < e + Math.max(8, 3 * c.m.minimo)) noSale("Son muchas costillas para ese ancho: quita algunas o hazlo más ancho.")
    const f = ONDAS[c.s("dibujo")] || ONDAS.onda, zs = H > 700 ? [H * 0.15, H * 0.5 - e / 2, H * 0.85 - e] : [H * 0.2, H * 0.8 - e], m = Math.max(2, Math.ceil(H / 4))
    const costillas = Array.from({ length: n }, (_, i): Pieza2D => {
      const x = (i * paso) / W, frente = Array.from({ length: m + 1 }, (_, j): P => { const z = H * (1 - j / m); return [d1 - d0 - (d1 - d0) * Math.min(1, Math.max(0, f(x, z / H, H / W))), z] })
      const sil = restarC([[[d1, 0], [d1, H], ...frente]], zs.map((z) => rect(d1 - Dr / 2 - h, z - h, d1 + 9, z + e + h)))
      return { ...c.marca(`Costilla ${i + 1}`, aliviar(c, sil), [c.t(String(i + 1), { x0: d1 - 17, x1: d1 - 4, y0: 5, y1: 12 })]), en: [deLado(i * paso, 0, 0)], tono: i % 2 ? "madera" : "frente" }
    })
    const peine = aliviar(c, restarC([rect(0, 0, W + 2 * ext, Dr)], Array.from({ length: n }, (_, i) => muesca(c, ext + i * paso, -9, Dr / 2 + h))))
    cabeEnHoja(c, W + 2 * ext, H)
    return {
      piezas: [...costillas, { nombre: "Peine", corte: peine, en: zs.map((z) => acostada(-ext, d1 - Dr, z)), tono: "fondo" }],
      avisos: ["Fija primero los peines a la pared, nivelados, con escuadras chicas o pegamento de montaje; luego mete las costillas en orden, de izquierda a derecha.", "Pinta o sella las costillas antes de armar: ya puestas no entra la brocha."],
      datos: [["Panel", `${r1(W)} × ${r1(H)} × ${r1(d1)} mm`], ["Entre costillas", `${r1(paso - e)} mm`]],
    }
  },
}

export const MUEBLES: Record<string, Diseno2D> = { banquito, "mesita-encastre": mesita, zapatera, "vitrina-coleccion": vitrina, "repisa-hexagonal": hexagonal, "panel-ondas": ondas }
