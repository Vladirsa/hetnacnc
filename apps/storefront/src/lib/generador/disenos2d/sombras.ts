// Diseños 2D › Luz y sombra: cajas y paneles con una vela LED adentro. La orilla de cada pared se
// calcula para que su sombra, sobre la mesa o la pared, dibuje una figura o un nombre.
// Puro (sin DOM), en mm. La luz está siempre en (0, 0) y el frente mira hacia -y.
import { type P, dentro } from "../geo2d"
import { area, bez, caja, circulo, corazon, desplazarC, estrella, exteriores, rect, restarC, unirC, unirFiguras } from "../poligonos"
import { entera } from "./comunes"
import { FIGURAS, alcance, aligerar, bajaDe, cruzSombra, luzDe, pedestal, secLuz, velaDe } from "./cruzSombra"
import { NOMBRE_FIGURA, type Figura, elipse, figura, fundir, parada, tira } from "./figuras"
import { type Ajena, type Ctx, type Diseno2D, type Lugar, MOLDE, type Pieza2D, type Salida, aliviar, espigas, img, noSale, num, op, r1, redondear, sec, txt } from "./kit"
import { acostada, deFrente, deLado } from "./solido"

const AVISOS = ["Usa sólo vela LED: una vela de flama puede quemar la madera.", "La sombra sale más nítida con una vela de un solo foco chico y el cuarto oscuro."]
const NUMEROS = "Cada pared entra en las ranuras que tienen su número. El número queda hacia la vela."

// ───────────────────────── Caja de paredes rectas, sombra en la mesa ─────────────────────────
type Base = "hexagono" | "octagono" | "cuadro" | "estrella" | "corazon"
const NOMBRE_BASE: Record<Base, string> = { hexagono: "Hexágono", octagono: "Octágono", cuadro: "Cuadro", estrella: "Estrella", corazon: "Corazón" }
const regular = (n: number, R: number): P[] => Array.from({ length: n }, (_, i) => { const a = -Math.PI / 2 + ((i - 0.5) * 2 * Math.PI) / n; return [R * Math.cos(a), R * Math.sin(a)] as P })
/** Contorno de la base (contra las manecillas), de `W` mm de ancho. */
const BASES: Record<Base, (W: number) => P[]> = {
  hexagono: (W) => regular(6, W / 2), octagono: (W) => regular(8, W / 2 / Math.cos(Math.PI / 8)), cuadro: (W) => regular(4, W / Math.SQRT2),
  estrella: (W) => estrella(0, 0, W / 2 / Math.cos(Math.PI / 10), (W * 0.56) / 2 / Math.cos(Math.PI / 10), 5),
  corazon: (W) => ([[0, -50], [38, -12], [50, 16], [38, 42], [14, 42], [0, 27], [-14, 42], [-38, 42], [-50, 16], [-38, -12]] as P[]).map(([x, y]) => [(x * W) / 100, (y * W) / 100]),
}

/** El punto de la figura desde donde mejor se ve toda su orilla: ahí va la luz. */
function pecho(fig: P[][]): P {
  const k = caja(fig), A = fig.reduce((s, p) => s + area(p), 0), N = 72
  let mejor: P = [(k.x0 + k.x1) / 2, (k.y0 + k.y1) / 2], menos = Infinity
  for (let i = 1; i < 16; i++) for (let j = 1; j < 16; j++) {
    const x = k.x0 + ((k.x1 - k.x0) * i) / 16, y = k.y0 + ((k.y1 - k.y0) * j) / 16
    if (fig.filter((p) => dentro([x, y], p)).length !== 1) continue
    const f = fig.map((p) => p.map(([a, b]) => [a - x, b - y] as P)), R = Array.from({ length: N }, (_, t) => alcance(f, Math.cos((t * 2 * Math.PI) / N), Math.sin((t * 2 * Math.PI) / N)))
    const barre = (R.reduce((s, r) => s + r * r, 0) * Math.PI) / N / A, costo = barre + (0.06 * Math.max(...R)) / Math.min(...R)
    if (costo < menos) { menos = costo; mejor = [x, y] }
  }
  return mejor
}

function cajaDeSombra(c: Ctx, V: P[], cruda: P[][], nombre: string): Salida {
  const { e, h } = c, { H, dia, t, Do, pie } = luzDe(c), corta = bajaDe(c, H), n = V.length
  const lado = V.map((a, i) => { const b = V[(i + 1) % n], L = Math.hypot(b[0] - a[0], b[1] - a[1]), dx = (b[0] - a[0]) / L, dy = (b[1] - a[1]) / L; return { a, b, L, dx, dy, lejos: a[0] * dy - a[1] * dx } })
  const falta = Do / 2 + e + 1.5 - Math.min(...lado.map((q) => q.lejos))
  if (falta > 0) noSale("La vela no cabe adentro: haz la base más ancha.")
  // cuánto se recorta cada pared en la esquina, para que se junten por adentro
  const recorte = lado.map((q, i) => { const p = lado[(i + n - 1) % n], g = Math.atan2(p.dx * q.dy - p.dy * q.dx, p.dx * q.dx + p.dy * q.dy); return g > 0 ? e * Math.tan(g / 2) + h / 2 : h / 2 })

  // la figura con la luz en su mejor punto, y tan grande que casi nada quede tapado por la caja
  const [mx, my] = pecho(cruda), centrada = cruda.map((p) => p.map(([x, y]) => [x - mx, y - my] as P))
  const orillas = lado.flatMap((q) => Array.from({ length: Math.ceil(q.L / 3) }, (_, i): P => [q.a[0] + q.dx * i * 3, q.a[1] + q.dy * i * 3]))
  const pide = orillas.map(([x, y]) => { const r = Math.hypot(x, y); return r / corta / Math.max(alcance(centrada, x / r, y / r), 1e-3) }).sort((a, b) => a - b)
  const kf = caja(centrada), kb = caja([V]), tope = (3.3 * (kb.x1 - kb.x0)) / Math.max(kf.x1 - kf.x0, kf.y1 - kf.y0)
  const k = Math.min(pide[Math.floor(pide.length * 0.93)] * 1.04, tope) * (c.n("tamano") / 100), fig = centrada.map((p) => p.map(([x, y]) => [x * k, y * k] as P))
  if (pide.filter((q) => q > k * 1.05).length > pide.length * 0.15) c.avisa("La caja tapa parte de la figura: sube el tamaño de la sombra o pon la luz más alta.")
  const llega = (x: number, y: number) => { const r = Math.hypot(x, y); return Math.max(alcance(fig, x / r, y / r), r / corta) }

  const piezas: Pieza2D[] = [], ranuras: P[][] = [], numeros: P[][] = []
  // el nombre va en la pared que más mira al frente
  const cuanto = lado.map((q) => q.dx * Math.min(q.L * 0.12, 22, ...[0.15, 0.3, 0.5, 0.7, 0.85].map((f) => { const x = q.a[0] + q.dx * q.L * f, y = q.a[1] + q.dy * q.L * f; return H * (1 - Math.hypot(x, y) / llega(x, y)) - e - 6 })))
  const conNombre = nombre ? cuanto.indexOf(Math.max(...cuanto)) : -1
  for (const [i, q] of lado.entries()) {
    const s0 = recorte[i], s1 = q.L - recorte[(i + 1) % n], z = (s: number) => { const x = q.a[0] + q.dx * s, y = q.a[1] + q.dy * s; return H * (1 - Math.hypot(x, y) / llega(x, y)) - e }
    if (s1 - s0 < Math.max(20, 6 * e)) noSale("Las paredes quedan muy cortas: haz la base más ancha.")
    const m = Math.ceil((s1 - s0) / 0.5), arriba = aligerar(Array.from({ length: m + 1 }, (_, j): P => { const s = s0 + ((s1 - s0) * j) / m; return [s, z(s)] }), 0.04)
    const tr = espigas(s1 - s0, e).map(([a, b]) => [a + s0, b + s0]), corte = aliviar(c, unirFiguras([[[s0, 0], [s1, 0], ...arriba.reverse()], ...tr.map(([a, b]) => rect(a, -e, b, 1))]))
    const cx = (s0 + s1) / 2, bajo = (g: number) => Math.min(...Array.from({ length: 25 }, (_, j) => z(cx + (j / 12 - 1) * g)))
    if (i === conNombre) {
      const w = (s1 - s0) * 0.42, alto = bajo(w), a = Math.min(alto - 6, 22)
      piezas.push({ nombre: "Pared del nombre", corte, grabado: c.t(nombre, { x0: cx - w, x1: cx + w, y0: (alto - a) / 2, y1: (alto + a) / 2 }), en: [{ o: [q.a[0] - q.dy * e, q.a[1] + q.dx * e, 0], u: [q.dx, q.dy, 0], v: [0, 0, 1] } as Lugar], tono: "frente" })
    } else {
      const alto = bajo(5), a = Math.min(9, alto * 0.6), x = q.L - cx
      piezas.push({ nombre: `Pared ${i + 1}`, corte: corte.map((p) => p.map(([s, y]) => [q.L - s, y] as P).reverse()), grabado: c.t(String(i + 1), { x0: x - 8, x1: x + 8, y0: (alto - a) / 2, y1: (alto + a) / 2 }), en: [{ o: [q.b[0], q.b[1], 0], u: [-q.dx, -q.dy, 0], v: [0, 0, 1] } as Lugar], tono: i % 2 ? "madera" : "frente" })
    }
    const pon = ([s, d]: P): P => [q.a[0] + q.dx * s - q.dy * d, q.a[1] + q.dy * s + q.dx * d]
    for (const [a, b] of tr) ranuras.push(c.hueco(a, 0, b, e).map(pon))
    const [nx, ny] = pon([cx, e + 6])
    if (i !== conNombre && Math.hypot(nx, ny) > Do / 2 + 5) numeros.push(...c.t(String(i + 1), { x0: nx - 5, x1: nx + 5, y0: ny - 3, y1: ny + 3 }))
  }
  const o = Math.max(4, e, 2 * c.m.minimo), base = pedestal(c, dia, Do, t, pie), piso = desplazarC([V], o), K = caja(piso)
  // la sombra que va a dar, para verla en el armado
  const orilla: P[] = lado.flatMap((q) => Array.from({ length: 70 }, (_, j): P => { const x = q.a[0] + (q.dx * q.L * j) / 70, y = q.a[1] + (q.dy * q.L * j) / 70, s = llega(x, y) / Math.hypot(x, y); return [x * s, y * s] })), S = caja([orilla])
  const altos = piezas.map((p) => caja(p.corte).y1)
  return {
    piezas: [{ nombre: "Piso", corte: restarC(piso, [...ranuras, ...base.ranuras]), grabado: numeros, en: [acostada(0, 0, -e)], tono: "fondo" }, ...piezas, ...base.piezas],
    ajenas: [{ corte: [orilla], grueso: 0.4, en: [acostada(0, 0, -e - 0.4)], tono: "oscuro" }, ...velaDe(c, dia, pie)],
    avisos: [AVISOS[0], NUMEROS, "Las paredes se juntan a tope: pégalas al piso y entre sí.", AVISOS[1]],
    datos: [["Base", `${r1(K.x1 - K.x0)} × ${r1(K.y1 - K.y0)} mm`], ["Sombra", `${r1(S.x1 - S.x0)} × ${r1(S.y1 - S.y0)} mm`], ["Altura de las paredes", `${r1(Math.min(...altos))} a ${r1(Math.max(...altos))} mm`]],
  }
}

const DIBUJO: Record<string, () => P[][]> = { ...FIGURAS, amor: () => [corazon(0, 0, 100, 24)] }
const cual = (c: Ctx): P[][] => c.figura?.silueta ?? DIBUJO[c.s("sombra")]?.() ?? exteriores(figura(c.s("sombra") as Figura, 0, 0, 100))
const NOMBRES: Record<string, string> = { jesus: "Jesús", angel: "Ángel", amor: "Corazón" }
/** Una caja con sombra: qué figuras ofrece, qué base lleva y qué nombre. */
const conSombra = (o: { icono: string; figuras: string[]; bases?: Base[]; base: Base; ancho: number; luz: number; dice?: string; foto: string; tamano?: number }): Diseno2D => ({
  icono: o.icono, letras: MOLDE("anton"), inicioMaquina: { proceso: "co2", grueso: "3" }, grueso: [2, 6.5],
  secciones: [
    sec("Sombra", [op("sombra", o.figuras.map((f) => [f, NOMBRES[f] ?? NOMBRE_FIGURA[f as Figura]] as [string, string]), { columnas: 3 }), img("foto", o.foto), num("tamano", "Tamaño de la sombra", o.tamano ?? 100, [70, 220], { sufijo: "%" })], "La luz dibuja sólo la orilla de la figura: escoge una silueta sencilla, sin huecos."),
    ...(o.dice === undefined ? [] : [sec("Texto", [txt("nombre", "Grabado al frente", o.dice, 24)])]),
    sec("Base", [...(o.bases ? [op("base", o.bases.map((b) => [b, NOMBRE_BASE[b]] as [string, string]), { ini: o.base, columnas: 3, pone: { estrella: { ancho: "190" }, corazon: { ancho: "190" } } })] : []), num("ancho", "Ancho de la base", o.ancho, [90, 500])]),
    secLuz(o.luz),
  ],
  hacer: (c) => cajaDeSombra(c, BASES[o.bases ? (c.s("base") as Base) : o.base](c.n("ancho")), cual(c), o.dice === undefined ? "" : c.s("nombre").trim()),
})

// ───────────────────────── Panel de frente: sombra en la mesa o en la pared ─────────────────────────
/**
 * Piso, panel (ya dibujado, con x = 0 al centro y parado en y = 0), dos costados y la vela. En la mesa, el panel
 * queda al frente; para la pared, queda atrás de la vela y al frente va un letrero con el texto.
 */
function panelDeSombra(c: Ctx, dibujo: P[][], W: number, barra: number, d: number, letrero?: string): { piezas: Pieza2D[]; ajenas: Ajena[]; ancho: number; fondo: number } {
  const { e } = c, { dia, t, Do, pie } = luzDe(c), base = pedestal(c, dia, Do, t, pie), o = Math.max(4, e, 2 * c.m.minimo), atras = Do / 2 + 6, L = d + atras, pared = letrero !== undefined
  const lx = W / 2 - o - e, hs = Math.max(barra - o, 8), t0 = hs * 0.3, t1 = hs * 0.7, xs = [-lx - e, lx]
  // `y` se mide de la vela hacia el panel
  const hueco = (x0: number, y0: number, x1: number, y1: number) => (pared ? c.hueco(x0, y0, x1, y1) : c.hueco(x0, -y1, x1, -y0))
  const abajo = espigas(L, e), pies = espigas(W, e).map(([a, b]) => [a - W / 2, b - W / 2]), enPiso = (q: P[][]) => [...q, ...pies.map(([a, b]) => rect(a, -e, b, 1))]
  const corte = restarC(aliviar(c, unirC(enPiso(dibujo))), xs.map((x) => c.hueco(x, t0, x + e, t1)))
  const costado = aliviar(c, unirFiguras([[[0, 0], [L, 0], [L, pared ? hs : hs * 0.55], [0, hs]], rect(-e, t0, 1, t1), ...abajo.map(([a, b]) => rect(a, -e, b, 1))]))
  const ranuras = [...pies.map(([a, b]) => hueco(a, d, b, d + e)), ...xs.flatMap((x) => abajo.map(([a, b]) => hueco(x, d - b, x + e, d - a))), ...(pared ? pies.map(([a, b]) => hueco(a, -atras - e, b, -atras)) : [])]
  const fin = pared ? e : 0, piso = pared ? rect(-W / 2 - o, -atras - e - o, W / 2 + o, d + e + o) : rect(-W / 2 - o, -d - e - o, W / 2 + o, atras + o), a = Math.min(18, hs * 0.55)
  return {
    ancho: W + 2 * o, fondo: L + e + fin + 2 * o,
    piezas: [
      { nombre: "Piso", corte: restarC(redondear([piso], 5), [...ranuras, ...base.ranuras]), en: [acostada(0, 0, -e)], tono: "fondo" },
      { nombre: "Panel de la sombra", corte, en: [deFrente(0, pared ? d + e : -d, 0)], tono: "frente" },
      { nombre: "Costado", corte: costado, en: pared ? xs.map((x) => ({ o: [x + e, d, 0], u: [0, -1, 0], v: [0, 0, 1] }) as Lugar) : xs.map((x) => deLado(x, -d, 0)), tono: "madera" },
      ...(pared ? [{ nombre: "Letrero", corte: aliviar(c, unirFiguras(enPiso([rect(-W / 2, 0, W / 2, hs)]))), grabado: letrero ? c.t(letrero, { x0: -W / 2 + 8, x1: W / 2 - 8, y0: (hs - a) / 2, y1: (hs + a) / 2 }) : [], en: [deFrente(0, -atras, 0)], tono: "frente" } as Pieza2D] : []),
      ...base.piezas,
    ],
    ajenas: velaDe(c, dia, pie),
  }
}
/** Amarra a la barra lo que quede suelto (acentos, puntos, la raya de la Ñ), con un puente hacia abajo. */
function amarrar(c: Ctx, partes: P[][], barra: number): P[][] {
  const w = Math.max(2.5, 1.6 * c.m.minimo)
  let q = unirC(partes)
  for (let v = 0; v < 3; v++) {
    const sueltas = exteriores(q).filter((p) => caja([p]).y0 > barra - 0.5)
    if (!sueltas.length) break
    q = unirC([...q, ...sueltas.map((p) => {
      // baja de lo más bajo de la pieza, lo más al centro que se pueda
      const k = caja([p]), m = (k.x0 + k.x1) / 2, bajo = p.filter(([, y]) => y < k.y0 + 0.12 * (k.y1 - k.y0)), x = bajo.reduce((a, b) => (Math.abs(b[0] - m) < Math.abs(a[0] - m) ? b : a))[0], g = Math.max(w, Math.min((k.x1 - k.x0) * 0.3, 9)) / 2
      return rect(x - g, barra - 1, x + g, k.y0 + 0.2 * (k.y1 - k.y0) + 1)
    })])
  }
  return q
}
/** Mete puntos para que las rectas se curven bien al deformarlas. */
const tupir = (p: P[], paso: number): P[] => p.flatMap(([x, y], i) => { const [a, b] = p[(i + 1) % p.length], n = Math.max(1, Math.ceil(Math.hypot(a - x, b - y) / paso)); return Array.from({ length: n }, (_, j): P => [x + ((a - x) * j) / n, y + ((b - y) * j) / n]) })
/** Lo que se puede cortar del panel; avisa si se perdió algo del dibujo. */
function cortable(c: Ctx, q: P[][], barra: number, que: string): P[][] {
  const r = entera(c, q), A = (x: P[][]) => x.reduce((s, p) => s + area(p), 0)
  if (!r.length || caja(r).y1 < caja(q).y1 * 0.7) noSale(`${que} queda muy delgado para tu máquina: hazlo más grande o sube la luz.`)
  if (A(q) - A(r) > 0.04 * (A(q) - barra)) c.avisa("Hay partes muy delgadas que no salen: haz el dibujo más grande o sube la luz.")
  // cada contorno se aligera en dos mitades: cerrado, la línea de base mediría cero
  return r.map((p) => { const m = p.length >> 1; return [...aligerar(p.slice(0, m + 1), 0.04).slice(0, -1), ...aligerar([...p.slice(m), p[0]], 0.04).slice(0, -1)] })
}

const nombreSombra: Diseno2D = {
  icono: "M4 5h16v6H4zM6 11l-3 8h18l-3-8M9 15h6", letras: MOLDE("anton"), inicioMaquina: { proceso: "co2", grueso: "3" }, grueso: [2, 6.5],
  secciones: [
    sec("Nombre", [txt("nombre", "Nombre o palabra", "VALERIA", 16), op("leer", [["frente", "De frente"], ["vela", "Del lado de la vela"]], { columnas: 2 }), num("letra", "Alto de las letras en la sombra", 90, [50, 260])], "Se lee mejor con letra gruesa, en mayúsculas y sin acentos."),
    sec("Panel", [num("fondo", "De la luz al panel", 62, [40, 200])]),
    secLuz(110),
  ],
  hacer: (c) => {
    const { e } = c, { H, Do } = luzDe(c), d0 = c.n("fondo"), d = d0 + e / 2, alto = c.n("letra"), nombre = c.s("nombre").trim() || noSale("Escribe un nombre.")
    if (d0 < Do / 2 + 2) noSale("La vela no cabe: pon el panel más lejos de la luz.")
    const barra = Math.max(14, 4 * e, 8 * c.m.minimo), Y0 = d / (1 - (barra + e) / H), Y1 = Y0 + alto, G = c.m.minimo * 0.35
    // el nombre como se va a leer en la mesa, ya engordado un poco; de ahí se regresa a la luz
    const plano = desplazarC(c.t(nombre!, { x0: -5000, x1: 5000, y0: 0, y1: alto - 2 * G }), G), k = caja(plano), alFrente = c.s("leer") === "frente"
    const mesa = plano.map((p) => { const q = tupir(p, 1.2).map(([x, y]): P => (alFrente ? [x, Y0 + k.y1 - y] : [-x, Y0 + y - k.y0])); return q.reverse() })
    const letras = mesa.map((p) => p.map(([x, y]): P => [(x * d) / y, H * (1 - d / y) - e])), K = caja(letras)
    const W = Math.max(2 * Math.max(-K.x0, K.x1) + 2 * Math.max(6, 2 * e), Do + 6 * e + 20)
    if (W > 1200) noSale("El nombre es muy largo: baja el alto de las letras.")
    const frente = cortable(c, amarrar(c, [rect(-W / 2, 0, W / 2, barra), ...letras.map((p) => p.map(([x, y]): P => [x, Math.max(y, barra - 0.6)]))], barra), barra * W, "El nombre")
    const s = panelDeSombra(c, frente, W, barra, d0), S = caja(mesa)
    // la sombra sale del panel ya cortado: así se ven también los puentes
    const sombra = restarC(frente.map((p) => tupir(p, 0.5).map(([x, z]): P => { const q = H / (H - Math.max(z, 0) - e); return [x * q, -d * q] })), [])
    return {
      ...s, ajenas: [{ corte: sombra, grueso: 0.4, en: [acostada(0, 0, -e - 0.4)], tono: "oscuro" }, ...s.ajenas], avisos: [AVISOS[0], "En el panel las letras salen deformadas a propósito: la sombra las endereza.", AVISOS[1]],
      datos: [["Base", `${r1(s.ancho)} × ${r1(s.fondo)} mm`], ["Nombre en la mesa", `${r1(S.x1 - S.x0)} × ${r1(Y1 - Y0)} mm`]],
    }
  },
}

// ───────────────────────── Escenas para la pared ─────────────────────────
const poner = (p: P[][], x: number, y: number, k = 1, espejo = false): P[][] => p.map((q) => { const r = q.map(([a, b]) => [x + (espejo ? -a : a) * k, y + b * k] as P); return espejo ? r.reverse() : r })
/** Persona hincada que mira a la derecha. */
const hincada = (velo: boolean): P[][] => fundir([
  elipse(2, 44, 6.5, 7.5), ...(velo ? [[[-6, 48], ...bez([-6, 48], [-12, 36], [-12, 24], [-15, 6], 8), [6, 6], [8, 30], [1, 38]] as P[]] : tira([-1, 52, 3], [-5, 46, 4], [-7, 38, 5])),
  ...tira([-2, 32, 8], [-5, 14, 11], [-6, 6, 9]), rect(-17, 0, 14, 7), ...tira([2, 31, 4], [12, 25, 3], [18, 30, 2.6]),
], 1)
/** Las escenas, de 100 mm de ancho y paradas en y = 0. */
const ESCENAS: Record<string, () => P[][]> = {
  nacimiento: () => restarC(unirFiguras([
    [[-50, 40], [0, 70], [50, 40], [50, 45], [0, 76], [-50, 45]], rect(-47, 0, -43.5, 44), rect(43.5, 0, 47, 44), rect(-1.4, 72, 1.4, 86), estrella(0, 87, 11, 4.6, 5),
    ...poner(hincada(true), -24, 0, 0.8), ...poner(hincada(false), 25, 0, 0.86, true), [[-9, 0], [-5.5, 0], [0, 7], [5.5, 0], [9, 0], [3, 9], [11, 16], [-11, 16], [-3, 9]], elipse(0, 17, 8.5, 4.2), circulo(5, 20.5, 3.6),
  ]), [rect(-60, -20, 60, 0)]),
  bosque: () => [...parada("pino", -32, 0, 72), ...parada("venado", 6, 0, 46), ...parada("pino", 38, 0, 46)],
  rancho: () => [...parada("cactus", -43, 0, 40), ...parada("caballo", -4, 0, 46), ...parada("casa", 41, 0, 34)],
  jardin: () => [...parada("arbol", -34, 0, 62), ...parada("gato", 6, 0, 38), ...parada("cactus", 38, 0, 34)],
}
const escenaSombra: Diseno2D = {
  icono: "M3 4h18v11H3zM7 15v-4l3-3 3 3v4M15 15V9l2-2 2 2v6M8 20h8", letras: MOLDE("anton"), inicioMaquina: { proceso: "co2", grueso: "3" }, grueso: [2, 6.5],
  secciones: [
    sec("Escena", [op("escena", [["nacimiento", "Nacimiento"], ["bosque", "Bosque"], ["rancho", "Rancho"], ["jardin", "Jardín"]], { columnas: 2 }), img("foto", "O tu propia imagen"), num("ancho", "Ancho del panel", 180, [100, 600]), txt("texto", "Grabado al frente", "FAMILIA LÓPEZ", 30)]),
    sec("Distancias", [num("fondo", "De la luz al panel", 62, [40, 200]), num("pared", "De la luz a la pared", 220, [120, 1500])], "Entre más lejos esté la pared, más grande sale la sombra."),
    secLuz(75),
  ],
  hacer: (c) => {
    const { e } = c, { H, Do } = luzDe(c), d0 = c.n("fondo"), d = d0 + e / 2, W = c.n("ancho"), D = c.n("pared"), M = D / d
    if (d0 < Do / 2 + 2) noSale("La vela no cabe: pon el panel más lejos de la luz.")
    if (W < Do + 6 * e + 12) noSale("La vela no cabe entre los costados: haz el panel más ancho.")
    if (M < 1.3) noSale("La pared está muy cerca: aléjala de la luz.")
    // el suelo de la escena queda donde su sombra toca el pie de la pared
    const barra = Math.max(H * (1 - 1 / M) - e, 16, 4 * e), cruda = c.figura?.silueta ?? ESCENAS[c.s("escena")](), k = caja(cruda), q = (W - 2 * Math.max(3, e)) / (k.x1 - k.x0)
    const dibujo = cruda.map((p) => p.map(([x, y]): P => [(x - (k.x0 + k.x1) / 2) * q, barra - 0.5 + (y - k.y0) * q]))
    const frente = cortable(c, amarrar(c, [rect(-W / 2, 0, W / 2, barra), ...dibujo], barra), barra * W, "El dibujo"), alto = caja(frente).y1
    const s = panelDeSombra(c, frente, W, Math.min(barra, 34), d0, c.s("texto").trim())
    const z = (y: number) => H + (y + e - H) * M, pared = restarC(frente.map((p) => p.map(([x, y]): P => [x * M, z(y)])), [rect(-W * M, -1e5, W * M, 0.8)])
    if (alto + e > 3 * H) c.avisa("La escena queda muy alta para esta luz: haz el panel más angosto o sube la luz.")
    return {
      ...s, ajenas: [{ corte: pared, grueso: 0.4, en: [{ o: [0, D, -e], u: [1, 0, 0], v: [0, 0, 1] }], tono: "oscuro" }, ...s.ajenas], avisos: AVISOS,
      datos: [["Base", `${r1(s.ancho)} × ${r1(s.fondo)} mm`], ["Sombra en la pared", `${r1(W * M)} × ${r1(z(alto))} mm`], ["Aumento", `${r1(M)} veces`]],
    }
  },
}

export const LUZ: Record<string, Diseno2D> = {
  "cruz-sombra": cruzSombra,
  "sombra-figura": conSombra({ icono: "M12 3l7 4v8l-7 4-7-4V7zM9 21h6", figuras: ["mariposa", "estrella", "arbol", "cactus", "calavera", "sol", "angel", "amor", "colibri"], bases: ["hexagono", "octagono", "cuadro", "estrella", "corazon"], base: "hexagono", ancho: 130, luz: 80, dice: "Mi negocio", foto: "Tu logo o imagen (fondo liso)" }),
  "sombra-mascota": conSombra({ icono: "M7 10a2 2 0 1 0 0-4 2 2 0 0 0 0 4M17 10a2 2 0 1 0 0-4 2 2 0 0 0 0 4M12 11c-3 0-5 3-5 5s2 3 5 3 5-1 5-3-2-5-5-5", figuras: ["perro", "gato", "conejo", "caballo", "gallo", "huella"], bases: ["hexagono", "octagono", "cuadro"], base: "octagono", ancho: 130, luz: 80, dice: "MAX", foto: "Su foto (PNG sin fondo o fondo liso)" }),
  "estrella-sombra": conSombra({ icono: "M12 3l2.6 5.6 6.1.7-4.5 4.2 1.2 6L12 16.500l-5.400 3 1.200-6-4.500-4.200 6.100-.7z", figuras: ["angel", "pino", "pajaro", "estrella"], base: "estrella", ancho: 190, luz: 85, foto: "Tu propia silueta" }),
  "corazon-sombra": conSombra({ icono: "M12 20s-7-4.500-7-10a4 4 0 0 1 7-2.500A4 4 0 0 1 19 10c0 5.500-7 10-7 10z", figuras: ["amor", "mariposa", "flor"], base: "corazon", ancho: 190, luz: 90, tamano: 130, dice: "Ana y Luis", foto: "Tu propia silueta" }),
  "nombre-sombra": nombreSombra,
  "escena-sombra": escenaSombra,
}
