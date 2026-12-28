// Diseños 2D › Industria y lámina. Puros (sin DOM), en mm. Los doblados salen ya con su descuento:
// radio de adentro igual al grueso y factor K de 0.42 (lo común en acero con dado de 8 veces el grueso).
import { descuentoDoblez } from "../casa"
import { barrenoConCunero } from "../engranes"
import type { P } from "../geo2d"
import { area, caja, circulo, desplazarC, rect, restarC, unirFiguras } from "../poligonos"
import { cabeEnHoja } from "./comunes"
import { type Ajena, type Ctx, type Diseno2D, type Lugar, MOLDE, type Pieza2D, lis, noSale, num, op, r1, redondear, sec, sw, txt } from "./kit"
import { acostada, deFrente, deLado } from "./solido"

const LAMINA = { proceso: "fibra" as const, calibre: "18" }
/** Lo que se le quita al desarrollo en cada doblez de 90°. */
const descuento = (T: number) => descuentoDoblez(T, 0, 100)
const AVISO_DOBLEZ = "El descuento del doblez es para radio igual al grueso (K = 0.42). Dobla primero un retazo y ajusta: cada dobladora da diferente."
/** Los que entran en `L` separados unos `paso`, repartidos por igual. */
const reparte = (L: number, paso: number): number[] => { const n = Math.max(1, Math.round(L / paso)); return Array.from({ length: n }, (_, i) => ((i + 0.5) * L) / n) }

// ───────────────────────── Frente de tablero ─────────────────────────
const tablero: Diseno2D = {
  icono: "M4 3h16v18H4zM8 7h8v4H8zM8 15v.01M12 15v.01M16 15v.01M8 18v.01M12 18v.01M16 18v.01",
  letras: MOLDE(), inicioMaquina: { proceso: "fibra", calibre: "14" }, plana: true, grueso: [0.7, 6],
  secciones: [
    sec("Placa", [num("ancho", "Ancho", 360, [80, 1200]), num("alto", "Alto", 400, [80, 2000]), txt("titulo", "Título", "TABLERO 1", 30), op("fijar", [["4", "4 barrenos"], ["6", "6 barrenos"], ["0", "Sin barrenos"]]), num("tornillo", "Barreno", 6, [3, 14], { si: (v) => v.fijar !== "0" })]),
    sec("Medidores", [lis("medidores", "Un renglón por medidor", ["VOLTS", "AMPERES"], 200), op("cuadro", [["45", "48 × 48"], ["68", "72 × 72"], ["92", "96 × 96"], ["138", "144 × 144"]], { ini: "92", columnas: 2 })]),
    sec("Focos piloto", [lis("focos", "Un renglón por foco", ["LINEA", "MARCHA", "FALLA"], 300)]),
    sec("Botones y selectores", [lis("botones", "Un renglón por botón", ["ARRANQUE", "PARO", "AUTO/MAN"], 300), op("d", [["22.5", "22 mm"], ["30.5", "30 mm"], ["16.2", "16 mm"]])]),
  ],
  hacer: (c) => {
    const W = c.n("ancho"), H = c.n("alto"), med = c.l("medidores", 12), foc = c.l("focos", 24), bot = c.l("botones", 24), Q = c.n("cuadro"), D = c.n("d"), dt = c.d(c.n("tornillo")), fijar = c.s("fijar"), m = fijar === "0" ? 12 : dt + 14
    if (!med.length && !foc.length && !bot.length) noSale("Escribe al menos un medidor, foco o botón.")
    const T = c.s("titulo"), hT = T ? Math.min(26, H * 0.08) : 0
    // cada grupo se parte en renglones que quepan a lo ancho
    const grupos: { textos: string[]; w: number; h: number; hueco: (x: number, y: number) => P[] }[] = []
    const junta = (textos: string[], w: number, hueco: (x: number, y: number) => P[], paso: number) => {
      const cols = Math.floor((W - 2 * m) / paso)
      if (textos.length && cols < 1) noSale("No caben a lo ancho: haz la placa más ancha.")
      const filas = Math.ceil(textos.length / Math.max(1, cols)), por = Math.ceil(textos.length / Math.max(1, filas))
      for (let i = 0; i < textos.length; i += por) grupos.push({ textos: textos.slice(i, i + por), w, h: w, hueco })
    }
    junta(med, Q, (x, y) => rect(x - Q / 2, y - Q / 2, x + Q / 2, y + Q / 2), Math.ceil(Q * 1.09) + 8)
    const redondo = (x: number, y: number) => circulo(x, y, D / 2, 64)
    junta(foc, D, redondo, Math.max(D * 1.5 + 6, 40)); junta(bot, D, redondo, Math.max(D * 1.5 + 6, 40))
    const letra = 9, ocupa = grupos.reduce((s, g) => s + g.h + letra + 6, 0), libre = H - 2 * m - hT - ocupa
    if (libre < grupos.length * 8) noSale("No cabe todo: haz la placa más alta o más ancha.")
    const sep = libre / (grupos.length + (T ? 0.5 : 0)), huecos: P[][] = [], textos: P[][][] = []
    let y = H - m - hT - (T ? sep / 2 : 0)
    if (T) textos.push(c.t(T, { x0: m + 8, x1: W - m - 8, y0: H - m - hT, y1: H - m }))
    const zonas: { x0: number; x1: number; y0: number; y1: number }[] = [], letreros: string[] = []
    for (const g of grupos) {
      const paso = (W - 2 * m) / g.textos.length
      y -= sep / 2
      g.textos.forEach((t, i) => { const x = m + paso * (i + 0.5); letreros.push(t.replace(/\//g, "-")); zonas.push({ x0: x - paso * 0.46, x1: x + paso * 0.46, y0: y - letra, y1: y }); huecos.push(g.hueco(x, y - letra - 6 - g.h / 2)) })
      y -= letra + 6 + g.h + sep / 2
    }
    const p = m / 2 + 1, tor = fijar === "0" ? [] : [[p, p], [W - p, p], [p, H - p], [W - p, H - p], ...(fijar === "6" ? [[p, H / 2], [W - p, H / 2]] : [])].map(([a, b]) => circulo(a, b, dt / 2, 40))
    textos.push(...c.parejos(letreros, zonas).map((q) => c.opcional("Los letreros chicos", q)))
    return {
      piezas: [c.marca("Frente", restarC(redondear([rect(0, 0, W, H)], 3), [...huecos, ...tor]), textos)],
      avisos: ["Mide tus medidores y botones antes de cortar: el hueco cambia un poco entre marcas.", "La instalación eléctrica la hace un electricista, con el tablero aterrizado."],
      datos: [["Huecos", String(huecos.length)]],
    }
  },
}

// ───────────────────────── Gabinete doblado ─────────────────────────
/** Charola de medidas por fuera A × B × H, con ceja de `L` hacia adentro (0 = sin ceja): el desarrollo centrado en el origen. */
function charola(c: Ctx, A: number, B: number, H: number, L: number) {
  const T = c.e, bd = descuento(T), a = A - bd, b = B - bd, h = L ? H - bd : H - bd / 2, l = L ? L - bd / 2 : 0, r = Math.max(T, c.m.minimo / 2, c.m.fresa / 2)
  const lado = (w: number): P[] => (l ? [[-w / 2, 0], [w / 2, 0], [w / 2, h], [w / 2 - l - T, h + l], [-w / 2 + l + T, h + l], [-w / 2, h]] : [[-w / 2, 0], [w / 2, 0], [w / 2, h], [-w / 2, h]])
  const arriba = lado(a).map(([x, y]) => [x, y + b / 2] as P), abajo = arriba.map(([x, y]) => [-x, -y] as P), der = lado(b).map(([x, y]) => [y + a / 2, -x] as P), izq = der.map(([x, y]) => [-x, -y] as P)
  const corte = restarC(unirFiguras([rect(-a / 2, -b / 2, a / 2, b / 2), arriba, abajo, der, izq]), [-1, 1].flatMap((s) => [-1, 1].map((t) => circulo((s * a) / 2, (t * b) / 2, r, 32))))
  const linea = (w: number, d: number, k: number, corto: number): P[][] => [1, -1].map((s) => (k ? [[s * d, -w / 2 + corto], [s * d, w / 2 - corto]] : [[-w / 2 + corto, s * d], [w / 2 - corto, s * d]]) as P[])
  const doblez = [...linea(a, b / 2, 0, r), ...linea(b, a / 2, 1, r), ...(l ? [...linea(a, b / 2 + h, 0, 0), ...linea(b, a / 2 + h, 1, 0)] : [])]
  // ya doblada, para la vista: el fondo acostado y las cuatro paredes
  const vista = (z: number, bocaAbajo = false): Ajena[] => {
    const p = (y: number) => (bocaAbajo ? z + H - y : z + y), x0 = -A / 2, y0 = -B / 2
    return [
      { corte: [rect(0, 0, A, B)], grueso: T, en: [acostada(x0, y0, bocaAbajo ? p(T) : z)], tono: "metal" },
      { corte: [rect(0, 0, A, H - T)], grueso: T, en: [deFrente(x0, y0 + T, bocaAbajo ? z : z + T), deFrente(x0, y0 + B, bocaAbajo ? z : z + T)], tono: "metal" },
      { corte: [rect(0, 0, B - 2 * T, H - T)], grueso: T, en: [deLado(x0, y0 + T, bocaAbajo ? z : z + T), deLado(x0 + A - T, y0 + T, bocaAbajo ? z : z + T)], tono: "metal" },
      ...(L ? [{ corte: [rect(0, 0, A, L)], grueso: T, en: [acostada(x0, y0, z + H - T), acostada(x0, y0 + B - L, z + H - T)], tono: "metal" as const }, { corte: [rect(0, 0, L, B - 2 * L)], grueso: T, en: [acostada(x0, y0 + L, z + H - T), acostada(x0 + A - L, y0 + L, z + H - T)], tono: "metal" as const }] : []),
    ]
  }
  return { corte, doblez, a, b, h, l, bd, vista }
}
const gabinete: Diseno2D = {
  icono: "M4 7l8-4 8 4v10l-8 4-8-4zM4 7l8 4 8-4M12 11v10",
  letras: MOLDE(), inicioMaquina: LAMINA, grueso: [0.7, 3.5],
  secciones: [
    sec("Medidas por fuera", [num("ancho", "Ancho", 300, [60, 1000]), num("alto", "Alto", 400, [60, 1500]), num("fondo", "Fondo", 150, [30, 400]), num("ceja", "Ceja de la orilla", 15, [10, 40])]),
    sec("Tapa", [sw("tapa", "Con tapa", true), num("vuelta", "Alto de la vuelta de la tapa", 15, [10, 60], { si: (v) => v.tapa === true }), txt("texto", "Texto de la tapa (opcional)", "", 24, (v) => v.tapa === true)]),
    sec("Huecos", [op("entrada", [["0", "Sin entradas"], ["1", "1"], ["2", "2"], ["3", "3"]], { ini: "2", columnas: 2, etiqueta: "Entradas de tubo abajo" }), op("tubo", [["22.5", "1/2\""], ["28.5", "3/4\""], ["35", "1\""]], { si: (v) => v.entrada !== "0" }), sw("aire", "Rejillas a los lados", true), sw("colgar", "Barrenos para colgarlo", true)]),
  ],
  hacer: (c) => {
    const A = c.n("ancho"), B = c.n("alto"), H = c.n("fondo"), L = c.n("ceja"), T = c.e, min = c.m.minimo
    if (Math.min(A, B) < 2 * L + 20) noSale("La ceja casi cierra la caja: hazla más angosta.")
    const corta = 4 * T, justa = (x: number, que: string) => { if (x < corta) noSale(`${que}: con ese grueso debe medir al menos ${r1(corta)} mm para poder doblarla.`) }
    justa(L, "Ceja"); if (c.b("tapa")) justa(c.n("vuelta"), "Vuelta de la tapa")
    const q = charola(c, A, B, H, L), huecos: P[][] = [], k = Number(c.s("entrada")), D = c.n("tubo")
    if (k) { const paso = q.a / k; if (paso < D + 4 * min + 6 || q.h < D + 4 * min) noSale("No caben las entradas de tubo: pon menos o haz la caja más ancha y más honda."); for (let i = 0; i < k; i++) huecos.push(circulo(-q.a / 2 + paso * (i + 0.5), -q.b / 2 - q.h / 2, D / 2, 64)) }
    if (c.b("aire")) {
      const g = Math.max(4, min, c.m.fresa * 1.1), largo = Math.min(70, q.h * 0.6), n = Math.max(2, Math.min(8, Math.floor((q.b * 0.4) / (g * 3))))
      for (const s of [-1, 1]) for (let i = 0; i < n; i++) { const y = q.b * 0.2 + (i - (n - 1) / 2) * g * 3, x = s * (q.a / 2 + q.h / 2); huecos.push(...redondear([rect(x - largo / 2, y - g / 2, x + largo / 2, y + g / 2)], g * 0.48)) }
    }
    if (c.b("colgar")) { const d = c.d(8), m = Math.max(20, d * 2); for (const s of [-1, 1]) for (const t of [-1, 1]) huecos.push(circulo(s * (q.a / 2 - m), t * (q.b / 2 - m), d / 2, 40)) }
    const caja3 = q.vista(0), piezas: Pieza2D[] = [{ nombre: "Caja", corte: restarC(q.corte, huecos), doblez: q.doblez }]
    if (c.b("tapa")) {
      const v = c.n("vuelta"), juego = 1.2, t = charola(c, A + 2 * (T + juego), B + 2 * (T + juego), v + T, 0), d = c.d(4.2)
      if (v < d + 2 * min) noSale("La vuelta de la tapa es muy angosta para su tornillo.")
      const tor = [-1, 1].map((s) => circulo(s * (t.a / 2 + t.h * 0.55), 0, d / 2, 32)), m = Math.min(t.a, t.b) * 0.1
      const p = c.marca("Tapa", restarC(t.corte, tor), [c.t(c.s("texto"), { x0: -t.a / 2 + m, x1: t.a / 2 - m, y0: -t.b * 0.12, y1: t.b * 0.12 })])
      piezas.push({ ...p, doblez: t.doblez })
      caja3.push(...t.vista(H - v + 60, true))
    }
    cabeEnHoja(c, q.a + 2 * (q.h + q.l), q.b + 2 * (q.h + q.l))
    return { piezas, ajenas: caja3, avisos: [AVISO_DOBLEZ, "Primero dobla las cejas y luego las paredes. Las esquinas se cierran con soldadura; los círculos evitan que se rasguen."], datos: [["Desarrollo de la caja", `${r1(q.a + 2 * (q.h + q.l))} × ${r1(q.b + 2 * (q.h + q.l))} mm`], ["Descuento por doblez", `${r1(q.bd)} mm`]] }
  },
}

// ───────────────────────── Charola, canal y ángulo ─────────────────────────
const perfiles: Diseno2D = {
  icono: "M4 5v12h16V5M4 17h16",
  letras: [], inicioMaquina: LAMINA, grueso: [0.7, 6.5],
  secciones: [
    sec("Perfil", [op("que", [["canal", "Canal U"], ["angulo", "Ángulo L"], ["zeta", "Zeta"], ["omega", "Omega"], ["charola", "Charola"]], { columnas: 2 }), num("largo", "Largo", 600, [40, 3000]), num("ancho", "Ancho del alma", 100, [12, 1000]), num("alto", "Alto de la vuelta", 40, [8, 300]), num("ala", "Ala", 25, [8, 200], { si: (v) => v.que === "omega" }), num("copias", "¿Cuántas?", 2, [1, 100], { sufijo: "" })], "Medidas por fuera, ya doblado."),
    sec("Barrenos", [sw("barrenos", "Barrenos a lo largo", true), num("d", "Diámetro", 6.5, [2, 40], { si: (v) => v.barrenos === true }), num("paso", "Separación", 100, [15, 1000], { si: (v) => v.barrenos === true })], undefined, (v) => v.que !== "charola"),
  ],
  hacer: (c) => {
    const que = c.s("que"), L = c.n("largo"), A = c.n("ancho"), H = c.n("alto"), T = c.e, bd = descuento(T), n = Math.round(c.n("copias")), minimo = 4 * T
    if (H < minimo) noSale(`Con ese grueso la vuelta debe ser de al menos ${r1(minimo)} mm para poder doblarla.`)
    if (que === "charola") {
      if (Math.min(L, A) < 2 * T + 20) noSale("La charola es muy angosta.")
      const q = charola(c, L, A, H, 0)
      cabeEnHoja(c, L + 2 * H, A + 2 * H)
      return { piezas: [{ nombre: "Charola", corte: q.corte, doblez: q.doblez, copias: n }], ajenas: q.vista(0), avisos: [AVISO_DOBLEZ, "Las esquinas se cierran con soldadura."], datos: [["Desarrollo", `${r1(q.a + 2 * q.h)} × ${r1(q.b + 2 * q.h)} mm`], ["Descuento por doblez", `${r1(bd)} mm`]] }
    }
    // caras por fuera, en orden, y su desarrollo
    const w = que === "omega" ? c.n("ala") : 0
    if (w && w < minimo) noSale(`Con ese grueso el ala debe ser de al menos ${r1(minimo)} mm.`)
    if (A < (que === "canal" || que === "omega" ? 4 * T + 6 : 4 * T)) noSale("El alma es muy angosta para poder doblarla.")
    const caras = que === "canal" ? [H, A, H] : que === "angulo" ? [A, H] : que === "zeta" ? [H, A, H] : [w, H, A, H, w]
    const y: number[] = [0]
    caras.forEach((x, i) => y.push(y[i] + x - (i === 0 || i === caras.length - 1 ? bd / 2 : bd)))
    const total = y[y.length - 1], cual = que === "omega" ? [0, 4] : que === "canal" ? [1] : [0, caras.length - 1], hoyos: P[][] = []
    if (c.b("barrenos")) {
      const d = c.d(c.n("d"))
      if (c.n("paso") < d + 2 * c.m.minimo) noSale("Los barrenos se enciman: sepáralos más.")
      for (const i of cual) { const cy = que === "canal" ? (y[i] + y[i + 1]) / 2 : i === 0 ? caras[0] * 0.45 : total - caras[i] * 0.45; if (Math.min(caras[i], A) < d + 2 * T + 2 * c.m.minimo) noSale("El barreno no cabe en esa cara: hazlo más chico."); for (const x of reparte(L, c.n("paso"))) hoyos.push(circulo(x, cy, d / 2, 40)) }
    }
    cabeEnHoja(c, L, total)
    // el corte transversal, extruido a lo largo
    const perfil: P[][] = que === "canal" ? [rect(0, 0, A, T), rect(0, 0, T, H), rect(A - T, 0, A, H)] : que === "angulo" ? [rect(0, 0, A, T), rect(0, 0, T, H)] : que === "zeta" ? [rect(0, 0, T, H), rect(0, 0, A, T), rect(A - T, T - H, A, T)] : [rect(0, 0, w, T), rect(w - T, 0, w, H), rect(w - T, H - T, w + A - T, H), rect(w + A - 2 * T, 0, w + A - T, H), rect(w + A - 2 * T, 0, 2 * w + A - 2 * T, T)]
    return {
      piezas: [{ nombre: que === "canal" ? "Canal" : que === "angulo" ? "Ángulo" : que === "zeta" ? "Zeta" : "Omega", corte: restarC([rect(0, 0, L, total)], hoyos), doblez: y.slice(1, -1).map((q) => [[0, q], [L, q]] as P[]), copias: n }],
      ajenas: [{ corte: unirFiguras(perfil), grueso: L, en: [{ o: [0, 0, 0], u: [0, 1, 0], v: [0, 0, 1] }], tono: "metal" }],
      avisos: [AVISO_DOBLEZ], datos: [["Desarrollo", `${r1(L)} × ${r1(total)} mm`], ["Descuento por doblez", `${r1(bd)} mm`], ["Peso de cada una", `${r1(L * total * T * 7.85e-6)} kg en acero`]],
    }
  },
}

// ───────────────────────── Codo por gajos ─────────────────────────
const codo: Diseno2D = {
  icono: "M4 20V12a8 8 0 0 1 8-8h8M10 20v-6a4 4 0 0 1 4-4h6M4 14l6 1M7 7l5 4",
  letras: MOLDE(), inicioMaquina: { proceso: "plasma", calibre: "20" }, grueso: [0.5, 6.5],
  secciones: [
    sec("Codo", [num("d", "Diámetro por fuera", 200, [50, 1500]), op("angulo", [["90", "90°"], ["60", "60°"], ["45", "45°"], ["30", "30°"]], { columnas: 2 }), num("radio", "Radio al centro", 300, [40, 4000]), num("gajos", "Piezas en total", 5, [2, 12], { sufijo: "" })], "La primera y la última son medios gajos con su tramo recto."),
    sec("Detalles", [num("recto", "Tramo recto en las puntas", 40, [0, 500]), num("traslape", "Pestaña de la costura", 12, [0, 40])]),
  ],
  hacer: (c) => {
    const T = c.e, D = c.n("d") - T, r = D / 2, R = c.n("radio"), n = Math.round(c.n("gajos")), ang = (Number(c.s("angulo")) * Math.PI) / 180, th = ang / (2 * (n - 1)), rec = c.n("recto"), W = Math.PI * D, tr = c.n("traslape")
    if (R < r + 5) noSale("El radio del codo debe ser mayor que medio tubo: así, la garganta se cierra.")
    if (rec + (R - r) * Math.tan(th) < 3) noSale("Las puntas quedan muy angostas: agrega tramo recto.")
    if (n > 2 && 2 * (R - r) * Math.tan(th) < 10) noSale("La garganta de cada gajo queda de menos de 10 mm: usa menos piezas o más radio.")
    // la costura va en la garganta, donde el gajo es más corto
    const N = 96, alto = (i: number) => (R - r * Math.cos((2 * Math.PI * i) / N)) * Math.tan(th), curva = Array.from({ length: N + 1 }, (_, i) => [(W * i) / N, alto(i)] as P)
    const pieza = (nombre: string, abajo: P[], copias: number): Pieza2D => {
      const h0 = curva[0][1], b0 = abajo[0][1], baja = Math.min(3, tr / 3, (h0 - b0) / 4), cuerpo: P[] = [...abajo, ...[...curva].reverse()], pest: P[][] = tr ? [[[W - 0.5, b0], [W + tr, b0 + baja], [W + tr, h0 - baja], [W - 0.5, h0]]] : []
      const marcas = [0.25, 0.5, 0.75].map((q) => { const x = W * q, y = alto(q * N), k = Math.min(15, y * 0.25); return [[x, y - k], [x, y - k * 0.2]] as P[] })
      return { nombre, corte: unirFiguras([cuerpo, ...pest]), lineas: c.m.calado ? [] : marcas, doblez: tr ? [[[W, b0], [W, h0]]] : [], copias }
    }
    const medio = pieza("Medio gajo", [[0, -rec], [W, -rec]], 2), gajo = pieza("Gajo", curva.map(([x, y]) => [x, -y] as P), n - 2)
    cabeEnHoja(c, W + tr, 2 * alto(N / 2))
    // en la vista el codo va en rebanadas delgadas
    const k = 36, paso = (2 * (R + r) * Math.tan(ang / k / 2)) * 1.02, aro = restarC([circulo(0, 0, r + T / 2, 40)], [circulo(0, 0, Math.max(1, r - T / 2), 40)])
    const reb: Lugar[] = Array.from({ length: k }, (_, i) => { const a = ((i + 0.5) * ang) / k, s = Math.sin(a), q = Math.cos(a); return { o: [R - R * q - (s * paso) / 2, 0, R * s - (q * paso) / 2], u: [q, 0, -s], v: [0, 1, 0] } as Lugar })
    // u × v debe apuntar hacia adelante del tubo
    const tubo: Ajena[] = [{ corte: aro, grueso: paso, en: reb, tono: "metal" }]
    if (rec) tubo.push({ corte: aro, grueso: rec, en: [acostada(0, 0, -rec), { o: [R - R * Math.cos(ang), 0, R * Math.sin(ang)], u: [Math.cos(ang), 0, -Math.sin(ang)], v: [0, 1, 0] }], tono: "metal" })
    return {
      piezas: [medio, ...(n > 2 ? [gajo] : [])], ajenas: tubo,
      avisos: ["Rola cada pieza, cierra su costura y arma con las marcas alineadas. Todas las costuras quedan juntas, en la garganta.", ...(R < 0.99 * c.n("d") ? ["Con un radio menor al diámetro el aire pierde mucha presión."] : [])],
      datos: [["Desarrollo", `${r1(W)} mm`], ["Lomo y garganta del gajo", `${r1(2 * alto(N / 2))} y ${r1(2 * alto(0))} mm`]],
    }
  },
}

// ───────────────────────── Transición rectangular ─────────────────────────
const reduccion: Diseno2D = {
  icono: "M3 19h18L16 5H8zM3 19v2h18v-2M8 5V3h8v2",
  letras: [], inicioMaquina: { proceso: "plasma", calibre: "20" }, grueso: [0.5, 5],
  secciones: [
    sec("Boca grande", [num("a1", "Ancho", 400, [60, 1800]), num("b1", "Fondo", 300, [60, 1800])]),
    sec("Boca chica", [num("a2", "Ancho", 200, [40, 1800]), num("b2", "Fondo", 200, [40, 1800])]),
    sec("Forma", [num("alto", "Alto", 300, [40, 1500]), op("tipo", [["centro", "Centrada"], ["atras", "Recta de atrás"], ["esquina", "Recta en una esquina"]], { columnas: 1 }), num("ceja", "Ceja para unir (0 = sin ceja)", 25, [0, 80])]),
  ],
  hacer: (c) => {
    const [A, B, a, b, H, L] = ["a1", "b1", "a2", "b2", "alto", "ceja"].map(c.n), tipo = c.s("tipo"), T = c.e
    if (L && L < 4 * T) noSale(`Con ese grueso la ceja debe ser de al menos ${r1(4 * T)} mm.`)
    // la boca de arriba, según qué lados van rectos
    const x = tipo === "esquina" ? 0 : (A - a) / 2, y = tipo === "centro" ? (B - b) / 2 : B - b
    const cara = (nombre: string, l0: number, l1: number, dx: number, sale: number): { p: Pieza2D; s: number } => {
      const S = Math.hypot(H, sale), giro = Math.atan2(Math.abs(sale), H), bd = 2 * (2 * T) * Math.tan(giro / 2) - giro * 1.42 * T, s = S - (L ? bd : 0), l = L ? L - bd / 2 : 0
      const pts: P[] = [[0, 0], [l0, 0], [dx + l1, s], [dx, s]], cejas: P[][] = L ? [[[0, 0.01], [l * 0.12, -l], [l0 - l * 0.12, -l], [l0, 0.01]], [[dx, s - 0.01], [dx + l1, s - 0.01], [dx + l1 - l * 0.12, s + l], [dx + l * 0.12, s + l]]] : []
      return { p: { nombre, corte: unirFiguras([pts, ...cejas]), doblez: L ? [[[0, 0], [l0, 0]], [[dx, s], [dx + l1, s]]] : [] }, s: S }
    }
    const fr = cara("Frente", A, a, x, y), at = cara("Atrás", A, a, x, B - b - y), iz = cara("Lado izquierdo", B, b, y, x), de = cara("Lado derecho", B, b, y, A - a - x)
    const puesta = (s: number, l0: number, l1: number, dx: number, en: Lugar): Ajena => ({ corte: [[[0, 0], [l0, 0], [dx + l1, s], [dx, s]]], grueso: T, en: [en], tono: "metal" })
    const v = (sx: number, sy: number, s: number): [number, number, number] => [sx / s, sy / s, H / s]
    cabeEnHoja(c, Math.max(A, B), Math.max(fr.s, iz.s) + 2 * L)
    return {
      piezas: [fr.p, at.p, iz.p, de.p],
      ajenas: [puesta(fr.s, A, a, x, { o: [0, 0, 0], u: [1, 0, 0], v: v(0, y, fr.s) }), puesta(at.s, A, a, x, { o: [0, B, 0], u: [1, 0, 0], v: v(0, -(B - b - y), at.s) }), puesta(iz.s, B, b, y, { o: [0, 0, 0], u: [0, 1, 0], v: v(x, 0, iz.s) }), puesta(de.s, B, b, y, { o: [A, 0, 0], u: [0, 1, 0], v: v(-(A - a - x), 0, de.s) })],
      avisos: ["Las medidas son por dentro de las caras. Punta y suelda (o engargola) las cuatro esquinas; las cejas quedan derechas para atornillar al ducto."],
      datos: [["Frente", `${r1(fr.s)} mm de alto inclinado`], ["Lado", `${r1(iz.s)} mm de alto inclinado`]],
    }
  },
}

// ───────────────────────── Catarina ─────────────────────────
/** Paso de la cadena, diámetro del rodillo y grueso máximo del diente (mm), cadena ANSI de una hilera. */
const CADENAS: Record<string, [number, number, number]> = { "25": [6.35, 3.3, 2.8], "35": [9.525, 5.08, 4.3], "40": [12.7, 7.92, 7.2], "41": [12.7, 7.77, 5.8], "50": [15.875, 10.16, 8.7], "60": [19.05, 11.91, 11.7], "80": [25.4, 15.88, 14.6], "100": [31.75, 19.05, 17.6], "420": [12.7, 7.75, 5.9], "428": [12.7, 8.51, 7.4], "520": [15.875, 10.16, 5.9] }
/** Contorno de una catarina: asiento del rodillo y flancos que libran la cadena al desenrollarse. */
export function catarina(z: number, paso: number, rodillo: number): { corte: P[][]; primitivo: number; fuera: number; fondo: number } {
  const D = paso / Math.sin(Math.PI / z), R = D / 2, rs = rodillo * 0.5025 + 0.04, fuera = paso * (0.6 + 1 / Math.tan(Math.PI / z)), w = (2 * Math.PI) / z
  const centro = (i: number): P => [R * Math.cos(i * w), R * Math.sin(i * w)], disco = (p: P, r: number, m = 120) => circulo(p[0], p[1], r, m)
  const cruce = (a: P[][], b: P[][]) => restarC(a, restarC([circulo(0, 0, fuera * 3, 12)], b))
  const diente = (i: number) => cruce(cruce([disco(centro(i), paso - rs)], [disco(centro(i + 1), paso - rs)]), [circulo(0, 0, fuera / 2, 240)])
  const uno = diente(0), giro = (c: P[][], a: number) => c.map((p) => p.map(([x, y]) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)] as P))
  const cuerpo = unirFiguras([circulo(0, 0, R * Math.cos(Math.PI / z), 240), ...Array.from({ length: z }, (_, i) => giro(uno, i * w)).flat()])
  return { corte: restarC(cuerpo, Array.from({ length: z }, (_, i) => disco(centro(i), rs, 48))), primitivo: D, fuera, fondo: D - rodillo }
}
const sprocket: Diseno2D = {
  icono: "M12 5l1.5-3h1L15 5l3-1 1 1-1.500 3 3.500 1v1l-3 1.500 1.500 3-1 1-3-.5-.5 3.500h-1L12 15M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z",
  letras: [], inicioMaquina: { proceso: "fibra", calibre: "3/16\"" }, plana: true, grueso: [1.2, 17.6],
  secciones: [
    sec("Cadena", [op("cadena", Object.keys(CADENAS).map((k) => [k, k]), { ini: "40", columnas: 4 }), num("z", "Dientes", 24, [9, 120], { sufijo: "" })], "El número viene grabado en la cadena. 420, 428 y 520 son de moto."),
    sec("Centro", [num("barreno", "Barreno de la flecha", 25.4, [3, 300]), sw("cunero", "Con cuñero", false), op("masa", [["0", "Sin barrenos"], ["4", "4 barrenos"], ["6", "6 barrenos"]], { etiqueta: "Para atornillar la masa" }), num("circulo", "Círculo de barrenos", 55, [10, 900], { si: (v) => v.masa !== "0" }), num("tornillo", "Barreno del tornillo", 8.5, [2, 30], { si: (v) => v.masa !== "0" })]),
    sec("Aligerar", [sw("aligera", "Ventanas para que pese menos", false)]),
  ],
  hacer: (c) => {
    const id = c.s("cadena"), [paso, rod, tope] = CADENAS[id] ?? CADENAS["40"], z = Math.round(c.n("z")), min = c.m.minimo
    if (c.m.fresa && c.m.fresa > rod) noSale("Con esa cadena la fresa no cabe en el asiento del rodillo: usa láser o una fresa más delgada.")
    const s = catarina(z, paso, rod), d = c.d(c.n("barreno")), hoyos: P[][] = [barrenoConCunero(d, c.b("cunero")).pts], k = Number(c.s("masa")), C = c.n("circulo"), b = c.d(c.n("tornillo")), libre = s.fondo / 2 - Math.max(min, rod * 0.35)
    if (d / 2 + (c.b("cunero") ? d * 0.15 : 0) > libre) noSale("La flecha no cabe en esa catarina: pon más dientes o un barreno más chico.")
    if (k) {
      if (C / 2 - b / 2 < d / 2 + min * 0.8 || C / 2 + b / 2 > libre) noSale(`El círculo de barrenos debe quedar entre ${r1(d + b + 1.6 * min)} y ${r1(2 * libre - b)} mm.`)
      for (let i = 0; i < k; i++) { const t = (i * 2 * Math.PI) / k; hoyos.push(circulo((C / 2) * Math.cos(t), (C / 2) * Math.sin(t), b / 2, 40)) }
    }
    if (c.b("aligera")) {
      const r0 = Math.max(d / 2, k ? C / 2 + b / 2 : 0) + Math.max(8, 2 * min), r1a = s.fondo / 2 - Math.max(paso * 0.7, 2 * min), n = 5
      if (r1a - r0 < Math.max(8, 3 * min)) c.avisa("No hay lugar para las ventanas: se dejaron fuera.")
      else hoyos.push(...restarC([circulo(0, 0, r1a, 120)], [circulo(0, 0, r0, 120), ...Array.from({ length: n }, (_, i) => { const t = (i * 2 * Math.PI) / n, g = Math.max(6, r1a * 0.09, 2 * min), [u, v] = [Math.cos(t), Math.sin(t)]; return [[-v * g, u * g], [v * g, -u * g], [u * r1a * 1.3 + v * g, v * r1a * 1.3 - u * g], [u * r1a * 1.3 - v * g, v * r1a * 1.3 + u * g]] as P[] })]).flatMap((p) => redondear([p], Math.min(4, (r1a - r0) * 0.2))))
    }
    return {
      piezas: [{ nombre: `Catarina ${id} de ${z}`, corte: restarC(s.corte, hoyos) }],
      avisos: [...(c.e > tope ? [`El diente debe medir ${tope} mm o menos para entrar en la cadena ${id}: usa placa más delgada o rebájalo en el torno.`] : []), ...(z < 17 ? ["Con menos de 17 dientes la cadena brinca y se gasta más rápido."] : []), "Sirve para maquinaria lenta. Para transmitir fuerza, usa acero 1045 y témplalo; en una moto pon refacción certificada."],
      datos: [["Diámetro primitivo", `${s.primitivo.toFixed(2)} mm`], ["Diámetro de afuera", `${s.fuera.toFixed(2)} mm`], ["Paso", `${paso} mm`]],
    }
  },
}

// ───────────────────────── Junta ─────────────────────────
const junta: Diseno2D = {
  icono: "M5 5h14v14H5zM9 9h6v6H9zM7 7v.01M17 7v.01M7 17v.01M17 17v.01",
  letras: [], inicioMaquina: { proceso: "co2", grueso: "1.6" }, plana: true, grueso: [0.2, 12],
  secciones: [
    sec("Forma", [op("forma", [["redonda", "Redonda"], ["marco", "Rectangular"], ["oval", "Dos tornillos"], ["cilindros", "Varios cilindros"]], { columnas: 2 }), num("copias", "¿Cuántas?", 1, [1, 200], { sufijo: "" })]),
    sec("Medidas", [num("fuera", "Diámetro de afuera", 120, [15, 1000]), num("dentro", "Diámetro de adentro", 60, [4, 900]), num("n", "Barrenos", 4, [0, 36], { sufijo: "" }), num("circulo", "Círculo de barrenos", 95, [8, 980], { si: (v) => Number(v.n) > 0 }), num("barreno", "Diámetro del barreno", 10, [2, 60], { si: (v) => Number(v.n) > 0 })], undefined, (v) => v.forma === "redonda"),
    sec("Medidas", [num("ancho", "Ancho por fuera", 160, [20, 1200]), num("alto", "Alto por fuera", 110, [20, 1200]), num("tira", "Ancho de la tira", 14, [4, 200]), num("radio", "Radio de las esquinas", 10, [0, 200]), num("paso", "Un barreno cada", 60, [10, 500]), num("dm", "Diámetro del barreno", 6.5, [2, 40])], undefined, (v) => v.forma === "marco"),
    sec("Medidas", [num("paso2", "Entre centros de los tornillos", 60, [15, 400]), num("puerto", "Paso de en medio", 32, [4, 300]), num("d2", "Diámetro del barreno", 8.5, [2, 40]), num("orilla", "Pared alrededor", 6, [2, 60])], "Como las de carburador, escape y termostato.", (v) => v.forma === "oval"),
    sec("Medidas", [num("k", "Cilindros", 4, [1, 8], { sufijo: "" }), num("camisa", "Diámetro del cilindro", 80, [15, 250]), num("centros", "Entre centros", 92, [20, 300]), num("anchoC", "Ancho de la junta", 140, [40, 500]), num("dc", "Diámetro del barreno", 11, [3, 40])], undefined, (v) => v.forma === "cilindros"),
  ],
  hacer: (c) => {
    const f = c.s("forma"), min = c.m.minimo, n = Math.round(c.n("copias"))
    let corte: P[][]
    if (f === "redonda") {
      const D = c.n("fuera"), d = c.n("dentro"), k = Math.round(c.n("n")), C = c.n("circulo"), b = c.d(c.n("barreno"))
      if (D < d + 2 * Math.max(min, 2)) noSale("El paso casi es del tamaño de la junta.")
      if (k && (C / 2 + b / 2 + Math.max(min, 1.5) > D / 2 || C / 2 - b / 2 - Math.max(min, 1.5) < d / 2)) noSale("El círculo de barrenos no cabe entre el paso y la orilla.")
      if (k > 1 && C * Math.sin(Math.PI / k) < b + 2 * min) noSale("Los barrenos se enciman: pon menos o hazlos más chicos.")
      corte = restarC([circulo(0, 0, D / 2, 180)], [circulo(0, 0, d / 2, 160), ...Array.from({ length: k }, (_, i) => circulo((C / 2) * Math.cos((i * 2 * Math.PI) / k), (C / 2) * Math.sin((i * 2 * Math.PI) / k), b / 2, 48))])
    } else if (f === "marco") {
      const W = c.n("ancho"), H = c.n("alto"), t = c.n("tira"), d = c.d(c.n("dm")), r = Math.min(c.n("radio"), Math.min(W, H) / 2 - 1)
      if (Math.min(W, H) < 2 * t + 4) noSale("La tira tapa el paso: hazla más angosta.")
      if (t < d + 2 * Math.max(1.5, min)) noSale("El barreno no cabe en la tira: hazla más ancha.")
      const a = W - t, b = H - t, nx = Math.max(1, Math.round(a / c.n("paso"))), ny = Math.max(1, Math.round(b / c.n("paso"))), hoyos: P[][] = []
      // el de la esquina se mete lo que pide el redondeo
      const q = Math.max(0, (r - t / 2) * 0.293)
      for (const [x, y] of [[0, 0], [a, 0], [0, b], [a, b]]) hoyos.push(circulo(t / 2 + (x ? x - q : q), t / 2 + (y ? y - q : q), d / 2, 40))
      for (let i = 1; i < nx; i++) for (const y of [0, b]) hoyos.push(circulo(t / 2 + (i * a) / nx, t / 2 + y, d / 2, 40))
      for (let i = 1; i < ny; i++) for (const x of [0, a]) hoyos.push(circulo(t / 2 + x, t / 2 + (i * b) / ny, d / 2, 40))
      const giro = (p: P[][], w: number) => (w > 0.5 ? redondear(p, w) : p)
      corte = restarC(giro([rect(0, 0, W, H)], r), [...giro([rect(t, t, W - t, H - t)], Math.max(0, r - t * 0.7)), ...hoyos])
    } else if (f === "oval") {
      const L = c.n("paso2"), d = c.d(c.n("d2")), p = c.n("puerto"), o = Math.max(c.n("orilla"), min)
      if (L / 2 < p / 2 + d / 2 + Math.max(1.5, min)) noSale("El paso choca con los tornillos: hazlo más chico o separa los tornillos.")
      corte = restarC(envolver([[-L / 2, 0, d / 2 + o], [0, 0, p / 2 + o], [L / 2, 0, d / 2 + o]]), [circulo(0, 0, p / 2, 120), circulo(-L / 2, 0, d / 2, 48), circulo(L / 2, 0, d / 2, 48)])
    } else {
      const k = Math.round(c.n("k")), D = c.n("camisa"), C = c.n("centros"), H = c.n("anchoC"), d = c.d(c.n("dc")), pared = Math.max(3, min)
      if (k > 1 && C < D + pared) noSale("Los cilindros se enciman: separa sus centros.")
      const W = (k - 1) * C + D + 2 * (d + 2 * pared), y = H / 2 - d / 2 - pared
      const hoyos = Array.from({ length: k + 1 }, (_, i) => (i - k / 2) * C).map((x) => Math.max(-W / 2 + d / 2 + pared, Math.min(W / 2 - d / 2 - pared, x))).flatMap((x) => [circulo(x, y, d / 2, 48), circulo(x, -y, d / 2, 48)])
      const cil = Array.from({ length: k }, (_, i) => circulo((i - (k - 1) / 2) * C, 0, D / 2, 120))
      if (H < D + 2 * pared || restarC(desplazarC(hoyos, pared * 0.8), restarC([rect(-W / 2, -H / 2, W / 2, H / 2)], cil)).some((p) => area(p) > 0.5)) noSale("Los tornillos chocan con los cilindros: haz la junta más ancha o los cilindros más chicos.")
      corte = restarC(redondear([rect(-W / 2, -H / 2, W / 2, H / 2)], Math.min(8, d)), [...cil, ...hoyos])
    }
    return { piezas: [{ nombre: "Junta", corte, copias: n }], avisos: ["Usa material para junta que se pueda cortar con láser (cartón, corcho, nitrilo). No cortes PVC, neopreno, teflón ni asbesto: sueltan gases tóxicos.", "Copia las medidas de la pieza, no de la junta vieja: se estira al quitarla."], datos: [["Juntas", String(n)]] }
  },
}
/** Contorno que envuelve varios círculos puestos en fila [x, y, r]. */
export function envolver(cs: [number, number, number][]): P[][] {
  const partes: P[][] = cs.map(([x, y, r]) => circulo(x, y, r, 120))
  for (let i = 1; i < cs.length; i++) {
    const [[x0, y0, r0], [x1, y1, r1b]] = [cs[i - 1], cs[i]], L = Math.hypot(x1 - x0, y1 - y0), a = Math.atan2(y1 - y0, x1 - x0)
    if (L <= Math.abs(r0 - r1b)) continue
    const b = Math.acos((r0 - r1b) / L), en = (x: number, y: number, r: number, t: number): P => [x + r * Math.cos(t), y + r * Math.sin(t)]
    partes.push([en(x0, y0, r0, a + b), en(x0, y0, r0, a - b), en(x1, y1, r1b, a - b), en(x1, y1, r1b, a + b)])
  }
  return unirFiguras(partes)
}

// ───────────────────────── Guarda para banda ─────────────────────────
const guarda: Diseno2D = {
  icono: "M8 4a5 5 0 0 0-3 9l9 7a4 4 0 0 0 5-6L12 5a5 5 0 0 0-4-1zM8 9v.01M16 16v.01",
  letras: MOLDE(), inicioMaquina: { proceso: "fibra", calibre: "16" }, grueso: [0.7, 5],
  secciones: [
    sec("Poleas", [num("d1", "Polea grande", 250, [40, 1000]), num("d2", "Polea chica", 100, [30, 1000]), num("centros", "Entre centros", 400, [60, 1800]), num("ancho", "Fondo de la guarda", 80, [25, 400])]),
    sec("Flechas", [num("f1", "Hueco de la flecha grande", 50, [10, 400]), num("f2", "Hueco de la flecha chica", 40, [10, 400])]),
    sec("Frente", [num("aire", "Aire alrededor", 30, [15, 120]), op("ventila", [["ranuras", "Con ranuras"], ["liso", "Liso"]], { columnas: 2 }), txt("texto", "Texto", "PELIGRO", 20)]),
  ],
  hacer: (c) => {
    const C = c.n("centros"), a = c.n("aire"), r0 = c.n("d1") / 2, r9 = c.n("d2") / 2, F = c.n("ancho"), T = c.e, min = c.m.minimo
    if (C < r0 + r9 + 5) noSale("Las poleas se tocan: separa los centros.")
    const [f1, f2] = [c.n("f1"), c.n("f2")]
    if (f1 / 2 > r0 + a - 12 || f2 / 2 > r9 + a - 12) noSale("El hueco de la flecha no cabe en la guarda.")
    const sil = envolver([[0, 0, r0 + a], [C, 0, r9 + a]]), k = caja(sil), d = c.d(6.5), oreja = Math.max(14, d + 2 * min)
    // orejas para fijarla, repartidas en el contorno
    const orejas: P[][] = [], hoyos: P[][] = []
    const inc = Math.asin((r0 - r9) / C)
    const pon = (x: number, y: number, t: number) => { const u = [Math.cos(t), Math.sin(t)], p = (l: number, w: number): P => [x + u[0] * l - u[1] * w, y + u[1] * l + u[0] * w], [ox, oy] = p(oreja, 0); orejas.push([p(-4, -oreja), p(oreja, -oreja), p(oreja, oreja), p(-4, oreja)], circulo(ox, oy, oreja, 40)); hoyos.push(circulo(ox, oy, d / 2, 40)) }
    for (const s of [-1, 1]) { const t = s * (Math.PI / 2 - inc); for (const q of [0.12, 0.88]) { const R = r0 + a + (r9 - r0) * q; pon(C * q + R * Math.cos(t), R * Math.sin(t), t) } }
    pon(-r0 - a, 0, Math.PI); pon(C + r9 + a, 0, 0)
    // el respaldo se abre por abajo para meterlo con las poleas puestas
    const boca = (x: number, D: number, r: number): P[][] => [circulo(x, 0, D / 2, 80), rect(x - D / 2, -r - a - oreja * 3, x + D / 2, 0)]
    const resp = restarC(unirFiguras([...sil, ...orejas]), [...hoyos, ...boca(0, f1, r0), ...boca(C, f2, r9)])
    const unido = resp.filter((p) => area(p) > 0).length === 1
    const ran: P[][] = [], g = Math.max(7, min, c.m.fresa * 1.1)
    if (c.s("ventila") === "ranuras") for (const [x, r] of [[0, r0], [C, r9]]) { const n = Math.floor((r * 1.5) / (g * 2.6)); for (let i = 0; i < n; i++) { const y = (i - (n - 1) / 2) * g * 2.6, w = Math.sqrt(Math.max(0, (r * 0.86) ** 2 - y * y)); if (w > g) ran.push(...redondear([rect(x - w, y - g / 2, x + w, y + g / 2)], g * 0.48)) } }
    const xT0 = r0 * 0.95, xT1 = C - r9 * 0.95, zT = Math.min(r0, r9) * 0.7, hayT = xT1 - xT0 > 60
    if (!hayT && c.s("texto")) c.avisa("Entre las poleas no hay lugar para el texto: ponlo con un letrero aparte.")
    const frente = c.marca("Frente", restarC(sil, ran), [hayT ? c.opcional("El texto", c.t(c.s("texto"), { x0: xT0, x1: xT1, y0: -zT, y1: zT })) : []])
    const largo = sil[0].reduce((s, p, i, q) => { const w = q[(i + 1) % q.length]; return s + Math.hypot(w[0] - p[0], w[1] - p[1]) }, 0), partes = Math.ceil((largo + 20) / 2440), tira = largo / partes + (partes > 1 ? 0 : 20)
    if (!unido) c.avisa("El respaldo no se puede abrir por abajo sin partirse: para meterlo hay que quitar las poleas.")
    cabeEnHoja(c, k.x1 - k.x0 + 4 * oreja, k.y1 - k.y0 + 4 * oreja)
    return {
      piezas: [{ ...frente, en: [deFrente(0, -F + T, 0)], tono: "metal" }, { nombre: "Respaldo", corte: unido ? resp : restarC(unirFiguras([...sil, ...orejas]), [...hoyos, boca(0, f1, r0)[0], boca(C, f2, r9)[0]]), en: [deFrente(0, 0, 0)], tono: "metal" }, { nombre: "Costado", corte: [rect(0, 0, tira, F - 2 * T)], copias: partes }],
      ajenas: [{ corte: restarC(sil, desplazarC(sil, -T)), grueso: F - 2 * T, en: [deFrente(0, -T, 0)], tono: "metal" }],
      avisos: ["Rola el costado siguiendo el contorno del respaldo y suéldalo por puntos; córtalo donde pasa cada flecha para poder meter la guarda. El frente va atornillado para dar servicio.", "La guarda evita accidentes sólo si está puesta: apaga y bloquea la máquina antes de quitarla."],
      datos: [["Costado", `${r1(largo)} mm de largo × ${r1(F - 2 * T)} mm`]],
    }
  },
}

export const INDUSTRIA: Record<string, Diseno2D> = { "tablero-electrico": tablero, gabinete, "perfiles-doblados": perfiles, "codo-gajos": codo, "reduccion-ducto": reduccion, catarina: sprocket, junta, "guarda-banda": guarda }
