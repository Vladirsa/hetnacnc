// Diseños 2D › Auto, moto y audio. Puros (sin DOM), en mm.
import { textoEnArco } from "../letreros2d"
import type { P } from "../geo2d"
import { area, bez, caja, circulo, desplazarC, exteriores, moverC, rect, restarC, unirC, unirFiguras } from "../poligonos"
import { filete, firme, fotoEn } from "./comunes"
import { type Figura, opcionesFigura } from "./figuras"
import { type Diseno2D, MOLDE, type Pieza2D, aliviar, espigas, img, noSale, num, op, r1, ranurasX, ranurasY, redondear, sec, sw, tabla, txt } from "./kit"
import { type Lugar, acostada, deFrente, deLado } from "./solido"

// ───────────────────────── Caja para bocina ─────────────────────────
const bocina: Diseno2D = {
  icono: "M5 3h14v18H5zM12 10a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 5.500v.01",
  letras: [], inicioMaquina: { proceso: "router", grueso: "15" }, grueso: [9, 19],
  secciones: [
    sec("Bocina", [num("corte", "Diámetro del hueco", 278, [70, 480]), num("bocinas", "Cuántas bocinas", 1, [1, 4], { sufijo: "" }), num("litros", "Litros por dentro", 50, [4, 300], { sufijo: "L" })], "El hueco y los litros vienen en la hoja de datos de tu bocina. Los litros son para todas juntas."),
    sec("Caja", [num("alto", "Alto por fuera", 360, [150, 900]), num("ancho", "Ancho por fuera", 550, [150, 1800]), num("terminal", "Hueco de la terminal", 50, [0, 120])], "El fondo se calcula para que dé los litros."),
    sec("Puerto", [op("puerto", [["no", "Sellada"], ["si", "Con puerto redondo"]], { columnas: 2, ini: "si" }), num("tubo", "Diámetro por dentro del tubo", 76, [40, 160], { si: (v) => v.puerto === "si" }), num("pared", "Grueso del tubo", 3, [1, 8], { si: (v) => v.puerto === "si" }), num("sintonia", "Sintonía", 35, [20, 80], { sufijo: "Hz", si: (v) => v.puerto === "si" })]),
  ],
  hacer: (c) => {
    const e = c.e, n = Math.round(c.n("bocinas")), D = c.n("corte"), con = c.s("puerto") === "si", dt = c.n("tubo"), V = c.n("litros"), Dt = dt + 2 * c.n("pared"), g = 25, m0 = 2 * (e + g)
    // si no caben, la caja crece: el puerto va al lado de una bocina, o arriba de varias
    const W = Math.max(c.n("ancho"), n * (D + g) + m0 - g), lado = con && n === 1 && W >= D + Dt + m0 + g, arriba = con && !lado, H = Math.max(c.n("alto"), Math.max(D, lado ? Dt : 0) + m0 + (arriba ? Dt + g : 0)), X = W - 2 * e, Z = H - 2 * e
    if (W > c.n("ancho") || H > c.n("alto")) c.avisa(`La caja creció a ${Math.ceil(W)} × ${Math.ceil(H)} mm para que quepan las bocinas.`)
    // el tubo y el refuerzo quitan espacio; la bocina, más o menos lo de su cono
    const L = con ? 23562.5 * (dt / 10) ** 2 / (c.n("sintonia") ** 2 * V) - 0.732 * (dt / 10) : 0, dentro = con ? (Math.PI * (Dt / 20) ** 2 * Math.max(0, L)) / 1000 : 0, Y = ((V + dentro) * 1e6) / (X * Z)
    if (con && L < e / 10 + 1) noSale("Con esa sintonía el tubo sale muy corto: usa un tubo más ancho o baja la sintonía.")
    if (con && L * 10 > Y - dt * 0.6) c.avisa(`El tubo de ${Math.round(L * 10)} mm no cabe derecho: usa un codo, un tubo más angosto o una caja más honda.`)
    if (Y < 90) noSale("La caja queda muy delgada: baja el ancho o el alto.")
    if (Y > 1200) noSale("La caja queda muy honda: sube el ancho o el alto.")
    const paso = (W - m0 + g) / n, xs = lado ? [e + g + D / 2] : Array.from({ length: n }, (_, i) => e + g / 2 + (i + 0.5) * paso)
    const yB = arriba ? e + g + D / 2 : H / 2, xP = lado ? W - e - g - Dt / 2 : W / 2, zP = arriba ? H - e - g / 2 - Dt / 2 : H / 2, puerto = con ? [circulo(xP, zP, Dt / 2 + c.h, 90)] : [], frente = [rect(0, 0, W, H)]
    // el hueco de la terminal no puede ser más chico que la herramienta que lo corta
    const pedido = c.n("terminal"), dT = pedido ? Math.max(pedido, c.m.fresa + 1, 3) : 0
    if (dT > pedido) c.avisa(`El hueco de la terminal salió de ${r1(dT)} mm: tu máquina no lo hace más chico.`)
    const t = Math.max(60, Math.min(120, Y * 0.3)), refuerzo = Y > 420 || W > 700
    // si el tubo llega hasta el refuerzo, éste le deja su paso
    const paso2 = con && L * 10 > Y * 0.62 - e - 10 ? [circulo(xP - e, zP - e, Dt / 2 + 6, 90)] : []
    return {
      piezas: [
        { nombre: "Frente", corte: restarC(frente, [...xs.map((x) => circulo(x, yB, D / 2, 160)), ...puerto]), en: [deFrente(0, 0, 0)], tono: "frente" },
        { nombre: "Atrás", corte: restarC(frente, dT ? [circulo(W / 2, H * 0.3, dT / 2, 80)] : []), en: [deFrente(0, Y + e, 0)] },
        { nombre: "Tapa y piso", corte: [rect(0, 0, W, Y)], en: [acostada(0, 0, 0), acostada(0, 0, H - e)], tono: "fondo" },
        { nombre: "Lado", corte: [rect(0, 0, Y, Z)], en: [deLado(0, 0, e), deLado(W - e, 0, e)] },
        ...(refuerzo ? [{ nombre: "Refuerzo", corte: restarC([rect(0, 0, X, Z)], unirC([...redondear([rect(t * 0.6, t * 0.6, X - t * 0.6, Z - t * 0.6)], 20), ...paso2])), en: [deFrente(e, Y * 0.62, e)], tono: "fondo" as const }] : []),
      ],
      avisos: ["Pega y atornilla cada 100 mm, y sella todas las uniones por dentro. La caja no debe tener fugas de aire.", "Es un cálculo general: compáralo con la caja que recomienda el fabricante de tu bocina.", ...(refuerzo ? ["El refuerzo quita un poco de volumen."] : [])],
      datos: [["Por fuera", `${r1(W)} × ${r1(H)} × ${r1(Y + 2 * e)} mm`], ["Volumen", `${r1(V)} L`], ...(con ? [["Largo del tubo", `${Math.round(L * 10)} mm`] as [string, string]] : [])],
    }
  },
}

// ───────────────────────── Aros separadores ─────────────────────────
const aros: Diseno2D = {
  icono: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10z",
  letras: [], inicioMaquina: { proceso: "router", grueso: "12" }, grueso: [3, 19],
  secciones: [
    sec("Bocina", [op("medida", [["165", "6.5 pulgadas"], ["130", "5.25 pulgadas"], ["200", "8 pulgadas"], ["250", "10 pulgadas"], ["300", "12 pulgadas"], ["oval", "6 × 9 ovalada"]], { columnas: 2, pone: { "165": { hueco: "143", tornillos: "156", fuera: "180" }, "130": { hueco: "118", tornillos: "132", fuera: "152" }, "200": { hueco: "184", tornillos: "200", fuera: "226" }, "250": { hueco: "232", tornillos: "250", fuera: "280" }, "300": { hueco: "278", tornillos: "298", fuera: "330" }, oval: { hueco: "152", tornillos: "166", fuera: "188" } } }), num("hueco", "Hueco", 143, [40, 460]), num("tornillos", "Entre tornillos", 156, [50, 480]), num("fuera", "Por fuera", 180, [60, 520]), num("cuantos", "Tornillos", 4, [3, 12], { sufijo: "" })], "Son medidas comunes, cada marca cambia un poco: mide la tuya. En la ovalada se mide lo angosto."),
    sec("Aro", [num("barreno", "Barreno", 4, [2.5, 10]), num("capas", "Aros por bocina", 1, [1, 5], { sufijo: "" }), num("piezas", "Bocinas", 2, [1, 20], { sufijo: "" })], "Pega varios aros para dar más separación."),
  ],
  hacer: (c) => {
    const a = c.n("hueco"), t = c.n("tornillos"), n = Math.round(c.n("cuantos")), d = c.d(c.n("barreno")), borde = d / 2 + Math.min(3.5, 1.2 * c.m.minimo), f = Math.max(c.n("fuera"), Math.ceil(t + 2 * borde + 1)), k = Math.round(c.n("capas")), pz = Math.round(c.n("piezas")), oval = c.s("medida") === "oval", ex = oval ? 70 : 0
    if ((t - a) / 2 < borde) noSale(`Los tornillos quedan muy cerca del hueco: necesitas al menos ${Math.ceil(a + 2 * borde)} mm entre tornillos.`)
    if (f > c.n("fuera")) c.avisa(`El aro quedó de ${f} mm por fuera para que los tornillos no queden en la orilla.`)
    // la ovalada: dos medios círculos separados `ex`
    const forma = (D: number): P[] => circulo(0, 0, D / 2, 180).map(([x, y]) => [x + (x >= 0 ? ex / 2 : -ex / 2), y] as P), hoyos = Array.from({ length: n }, (_, i) => { const g = Math.PI / 4 + (i * 2 * Math.PI) / n, x = (t / 2) * Math.cos(g), y = (t / 2) * Math.sin(g); return circulo(x + Math.sign(Math.round(x * 100)) * (ex / 2), y, d / 2, 32) })
    return { piezas: [{ nombre: "Aro", corte: restarC([forma(f)], [forma(a), ...hoyos]), copias: k * pz, en: Array.from({ length: k }, (_, i) => acostada(0, 0, i * c.e)) }], avisos: ["Séllalo con pintura o barniz: en la puerta entra agua."], datos: [["Separación", `${r1(k * c.e)} mm`], ["Aros", String(k * pz)]] }
  },
}

// ───────────────────────── Emblema ─────────────────────────
const escudo = (W: number, H: number): P[] => { const d: P[] = [[0, H], [W * 0.18, H * 0.955], [W * 0.5, H * 0.94], ...bez([W * 0.5, H * 0.5], [W * 0.5, H * 0.24], [W * 0.24, H * 0.1], [0, 0], 24)]; return [...d.map(([x, y]) => [x, y] as P), ...[...d].reverse().slice(1, -1).map(([x, y]) => [-x, y] as P)].reverse() }
const emblema: Diseno2D = {
  icono: "M4 4h16v8c0 5-5 8-8 9-3-1-8-4-8-9zM8 9h8M9 13h6",
  letras: MOLDE(), inicioMaquina: { proceso: "co2", grueso: "3" }, caladoOpcional: () => true, grueso: [0.7, 9],
  secciones: [
    sec("Texto", [txt("arriba", "Nombre del club", "LOBOS / DEL CAMINO", 40), txt("abajo", "Ciudad o año", "PUEBLA 2027", 30), op("figura", opcionesFigura(["caballo", "toro", "gallo", "calavera", "perro", "estrella", "agave", "corazon"])), img("foto", "O tu figura (fondo liso)")]),
    sec("Emblema", [op("forma", [["escudo", "Escudo"], ["redondo", "Redondo"], ["placa", "Placa"]]), num("ancho", "Ancho", 150, [60, 600]), sw("dos", "En dos capas", true), num("barreno", "Barrenos (0 = sin barrenos)", 0, [0, 8])]),
  ],
  hacer: (c) => {
    const W = c.n("ancho"), f = c.s("forma"), H = f === "escudo" ? W * 1.18 : f === "redondo" ? W : W * 0.62, sil: P[][] = f === "escudo" ? [escudo(W, H)] : f === "redondo" ? [circulo(0, H / 2, W / 2, 160)] : redondear([rect(-W / 2, 0, W / 2, H)], H * 0.12), b = W * 0.045, dos = c.b("dos"), frente = dos ? desplazarC(sil, -b) : sil, d = c.n("barreno") > 0 ? c.d(c.n("barreno")) : 0
    const tx: P[][][] = []
    let q: { x: number; y: number; w: number; h: number }
    if (f === "redondo") {
      const al = W * 0.095, base = W * 0.335, arco = (t: string, up: boolean) => { if (!t) return []; for (const k of [1, 0.85, 0.7, 0.55, 0.45]) { const p = textoEnArco(c.f, t, al * k, up ? base : base + al, up, al * 0.1), z = caja(p); if (z.x1 - z.x0 < W * 0.86 && (up ? z.y0 > -W * 0.06 : z.y1 < W * 0.02)) return moverC(p, 0, H / 2) } return noSale("El texto no cabe en la orilla: usa menos letras.") }
      tx.push(c.opcional("El nombre", arco(c.s("arriba").replace(/\s*\/\s*/g, " "), true)), c.opcional("El texto de abajo", arco(c.s("abajo"), false))); q = { x: 0, y: H / 2, w: W * 0.5, h: W * 0.5 }
    } else if (f === "placa") { tx.push(c.t(c.s("arriba"), { x0: -W * 0.12, x1: W * 0.42, y0: H * 0.36, y1: H * 0.84 }), c.opcional("El texto de abajo", c.t(c.s("abajo"), { x0: -W * 0.12, x1: W * 0.42, y0: H * 0.14, y1: H * 0.29 }, 2))); q = { x: -W * 0.29, y: H / 2, w: W * 0.28, h: H * 0.66 } }
    else { tx.push(c.t(c.s("arriba"), { x0: -W * 0.39, x1: W * 0.39, y0: H * 0.66, y1: H * 0.88 }), c.opcional("El texto de abajo", c.t(c.s("abajo"), { x0: -W * 0.24, x1: W * 0.24, y0: H * 0.17, y1: H * 0.24 }, 2))); q = { x: 0, y: H * 0.45, w: W * 0.5, h: H * 0.36 } }
    const p = fotoEn(c, c.s("figura") as Figura, q.x, 0, q.w, q.h), fig = moverC(c.figura && !c.m.calado ? restarC(p.sil, p.lineas) : p.sil, 0, q.y - p.h / 2), xb = W * (f === "escudo" ? 0.42 : 0.455), hoyos = d ? [-1, 1].map((s) => circulo(s * xb, f === "escudo" ? H * 0.6 : H / 2, d / 2, 32)) : []
    if (d && dos) c.avisa("Los barrenos van en las dos capas.")
    const arriba = restarC(frente, hoyos), piezas: Pieza2D[] = [{ ...c.marca("Emblema", arriba, [...tx, firme(c, fig)], filete(c, frente, W * 0.018, hoyos, 0.5)), en: [deFrente(0, 0, 0)], tono: dos ? "papel" : "metal" }]
    if (dos) piezas.push({ nombre: "Respaldo", corte: restarC(sil, hoyos), en: [deFrente(0, c.e, 0)], tono: "acento" })
    return { piezas, avisos: ["En el auto o la moto pégalo con cinta automotriz de doble cara, sobre superficie limpia. No tapes placas ni luces."], datos: [["Emblema", `${r1(W)} × ${r1(H)} mm`]] }
  },
}

// ───────────────────────── Marco de estéreo y base de celular ─────────────────────────
const baseRadio: Diseno2D = {
  icono: "M3 7h18v10H3zM6 10h9v4H6zM18 10v.01M18 14v.01",
  letras: [], inicioMaquina: { proceso: "co2", grueso: "3" }, grueso: [2.5, 12],
  secciones: [
    sec("Pieza", [op("modelo", [["marco", "Marco para estéreo"], ["celular", "Base para celular o GPS"]], { columnas: 1 })]),
    sec("Estéreo", [op("din", [["1", "Sencillo (1 DIN)"], ["2", "Doble (2 DIN)"]], { columnas: 2, pone: { "1": { hx: "182", hy: "53", ancho: "240", alto: "100" }, "2": { hx: "182", hy: "112", ancho: "240", alto: "160" } } }), num("hx", "Ancho del hueco", 182, [60, 320]), num("hy", "Alto del hueco", 53, [30, 250]), num("ancho", "Ancho por fuera", 240, [90, 500]), num("alto", "Alto por fuera", 100, [50, 400]), num("esquina", "Esquinas", 10, [0, 60]), num("barreno", "Barrenos (0 = sin barrenos)", 4, [0, 8])], "Mide tu tablero y tu estéreo: el hueco debe dejar pasar la funda metálica.", (v) => v.modelo === "marco"),
    sec("Aparato", [num("w", "Ancho del aparato", 80, [50, 250]), num("grueso", "Grueso con funda", 13, [6, 40]), num("respaldo", "Alto del respaldo", 110, [50, 250]), num("angulo", "Inclinación", 20, [5, 45], { sufijo: "°" })], undefined, (v) => v.modelo === "celular"),
  ],
  hacer: (c) => {
    const e = c.e, min = c.m.minimo
    if (c.s("modelo") === "marco") {
      const W = c.n("ancho"), H = c.n("alto"), hx = c.n("hx"), hy = c.n("hy"), d = c.n("barreno") > 0 ? c.d(c.n("barreno")) : 0, m = Math.min((W - hx) / 2, (H - hy) / 2)
      if (m < 3 * min) noSale("El hueco no cabe en el marco: agranda la medida de afuera.")
      const mx = (W - hx) / 2, hoyos = d ? [0, 1].flatMap((i) => [0, 1].map((j) => { const x = Math.max(d, Math.min(mx / 2, 14)), y = Math.max(d + 1, Math.min(H * 0.2, 16)); return circulo(i ? W - x : x, j ? H - y : y, d / 2, 32) })) : []
      if (d && mx < d + 3 * min) noSale("No hay lugar para los barrenos: hazlo más ancho.")
      return { piezas: [{ nombre: "Marco", corte: restarC(redondear([rect(0, 0, W, H)], Math.max(0.5, Math.min(c.n("esquina"), H / 2 - 1, W / 2 - 1))), [rect((W - hx) / 2, (H - hy) / 2, (W + hx) / 2, (H + hy) / 2), ...hoyos]), en: [deFrente(0, 0, 0)], tono: "oscuro" }], avisos: ["Corta primero uno de cartón y pruébalo en el tablero."], datos: [["Marco", `${r1(W)} × ${r1(H)} mm`], ["Hueco", `${r1(hx)} × ${r1(hy)} mm`]] }
    }
    // costados con el perfil inclinado; el respaldo y la repisa entran en ellos
    const X = c.n("w") + 4, g = c.n("grueso") + 3, R = c.n("respaldo"), A = (c.n("angulo") * Math.PI) / 180, a = Math.max(8, 1.5 * e, 3 * min), labio = 14 + e, cs = Math.cos(A), sn = Math.sin(A), tR = espigas(R, e), tG = espigas(g + a + e, e), zb = a + 14
    // en el plano del costado: el respaldo sube por (sn, cs) y la repisa sale por (−cs, sn)
    const o: P = [g + 2 * a + labio * 0.5, zb], pt = (s: number, u: number): P => [o[0] + s * sn - u * cs, o[1] + s * cs + u * sn], gira = (p: P[][]): P[][] => p.map((q) => q.map(([u, s]) => pt(s, u)).reverse())
    const perfil = gira([[[-a - e, -a - e], [g + a + e, -a - e], [g + a + e, labio], [g, labio], [g, 0], [0, 0], [0, R], [-a - e, R]]]), k0 = caja(perfil), fondo = Math.max(k0.x1, o[0] + R * sn * 0.85 + a) + a, pie: P[] = [[k0.x0, 0], [fondo, 0], [fondo, a], [o[0] + R * 0.55 * sn + a, zb + R * 0.42 * cs], [k0.x0, zb]]
    const sil = redondear(unirFiguras([...perfil, pie]), 1.5), solo = exteriores(sil).sort((p, q) => area(q) - area(p)).slice(0, 1)
    const ran = [...gira(ranurasY(c, tR, -e, 0)), ...gira(ranurasX(c, tG, -a, -e))]
    const costado = aliviar(c, restarC(restarC(solo, gira([rect(0, 0, g, 9 * R)])), ran)), U: Lugar["u"] = [1, 0, 0], y = (p: P): [number, number, number] => [0, p[0], p[1]]
    return {
      piezas: [
        { nombre: "Costado", corte: costado, en: [deLado(-e, 0, 0), deLado(X, 0, 0)] },
        { nombre: "Respaldo", corte: restarC(tabla(c, X, R, { izq: tR, der: tR }), redondear([rect(X * 0.3, R * 0.45, X * 0.7, R * 0.8)], 4)), en: [{ o: y(pt(0, -e)), u: U, v: [0, sn, cs] }], tono: "frente" },
        { nombre: "Repisa", corte: restarC(tabla(c, X, g + a + e, { izq: tG, der: tG }), redondear([rect(X / 2 - 8, a + 2, X / 2 + 8, a + g - 1)], 3)), en: [{ o: y(pt(0, -a)), u: U, v: [0, -cs, sn] }], tono: "fondo" },
      ],
      avisos: ["Fíjala al tablero con cinta automotriz, donde no tape la vista ni una bolsa de aire."], datos: [["Aparato", `hasta ${r1(X - 4)} mm de ancho`]],
    }
  },
}

// ───────────────────────── Cajonera para camioneta ─────────────────────────
const cajonera: Diseno2D = {
  icono: "M3 6h18v13H3zM3 12.500h18M12 6v13M7 9h1M16 9h1M7 16h1M16 16h1",
  letras: [], inicioMaquina: { proceso: "router", grueso: "15" }, grueso: [9, 19],
  secciones: [
    sec("Por fuera", [num("ancho", "Ancho", 1200, [400, 2000]), num("fondo", "Fondo", 900, [300, 2200]), num("alto", "Alto", 320, [150, 1000])], "Mide entre las salpicaderas y con la puerta cerrada."),
    sec("Cajones", [num("columnas", "Columnas", 2, [1, 4], { sufijo: "" }), num("filas", "Renglones", 1, [1, 4], { sufijo: "" }), num("holgura", "Aire a cada lado del cajón", 4, [2, 20])], "Con correderas deja lo que pida el fabricante, casi siempre 13 mm."),
    sec("Fijación", [num("barreno", "Barreno para anclar el piso", 10, [0, 20])]),
  ],
  hacer: (c) => {
    const e = c.e, W = c.n("ancho"), D = c.n("fondo"), H = c.n("alto"), nc = Math.round(c.n("columnas")), nf = Math.round(c.n("filas")), j = c.n("holgura"), w = (W - (nc + 1) * e) / nc, h = (H - (nf + 1) * e) / nf, Z = H - 2 * e, d = c.n("barreno") > 0 ? c.d(c.n("barreno")) : 0, dp = D - e, cw = w - 2 * j, ch = h - 2 * j - 4, cd = dp - 25 - e
    if (h < 90 || w < 160 || cd < 180) noSale("Los cajones salen muy chicos: pon menos o agranda el mueble.")
    const X = (i: number) => e + i * (w + e), Zc = (r: number) => e + r * (h + e), mano = redondear([rect(w / 2 - 55, h - 45, w / 2 + 55, h - 18)], Math.min(12, 13)), piso = [rect(0, 0, W, dp)], cels = Array.from({ length: nc * nf }, (_, i) => [i % nc, Math.floor(i / nc)])
    // un cajón se ve abierto
    const saca = (i: number) => (i === 0 ? cd * 0.35 : 0)
    return {
      piezas: [
        { nombre: "Piso", corte: restarC(piso, d ? [0, 1].flatMap((i) => [0, 1].map((k) => circulo(i ? W - e - 40 : e + 40, k ? dp - 60 : 60, d / 2, 40))) : []), en: [acostada(0, 0, 0)], tono: "fondo" }, { nombre: "Cubierta", corte: piso, en: [acostada(0, 0, H - e)], tono: "fondo" },
        { nombre: "Atrás", corte: [rect(0, 0, W, H)], en: [deFrente(0, dp + e, 0)] },
        { nombre: "Lado y divisiones", corte: [rect(0, 0, dp, Z)], en: Array.from({ length: nc + 1 }, (_, i) => deLado(i * (w + e), 0, e)) },
        ...(nf > 1 ? [{ nombre: "Entrepaño", corte: [rect(0, 0, w, dp)], en: Array.from({ length: nc * (nf - 1) }, (_, i) => acostada(X(i % nc), 0, Zc(Math.floor(i / nc) + 1) - e)), tono: "fondo" as const }] : []),
        { nombre: "Frente del cajón", corte: restarC([rect(2, 2, w - 2, h - 2)], mano), en: cels.map(([i, r], k) => deFrente(X(i), e - saca(k), Zc(r))), tono: "frente" },
        { nombre: "Lado del cajón", corte: [rect(0, 0, cd, ch)], en: cels.flatMap(([i, r], k) => [0, 1].map((s) => deLado(X(i) + j + s * (cw - e), e - saca(k), Zc(r)))) },
        { nombre: "Contra del cajón", corte: [rect(0, 0, cw - 2 * e, ch - e)], en: cels.flatMap(([i, r], k) => [0, 1].map((s) => deFrente(X(i) + j + e, 2 * e + s * (cd - e) - saca(k), Zc(r) + e))) },
        { nombre: "Fondo del cajón", corte: [rect(0, 0, cw - 2 * e, cd)], en: cels.map(([i, r], k) => acostada(X(i) + j + e, e - saca(k), Zc(r))), tono: "papel" },
      ],
      avisos: ["Va pegada y atornillada. Ánclala al chasis o a la caja con tornillo pasado: suelta, en un choque sale volando.", "Ponle a cada cajón un pestillo para que no se abra en las curvas."], datos: [["Cajones", String(nc * nf)], ["Cada cajón por dentro", `${r1(cw - 2 * e)} × ${r1(cd - 2 * e)} × ${r1(ch - e)} mm`]],
    }
  },
}

export const AUTO: Record<string, Diseno2D> = { "caja-bocina": bocina, "aros-bocina": aros, "emblema-club": emblema, "marco-estereo": baseRadio, "cajonera-camioneta": cajonera }
