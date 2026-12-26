// Diseños 2D › Jardín y campo. Puros (sin DOM), en mm.
import { type P, area, bez, caja, circulo, desplazarC, engrosar, rect, restarC, unirC, unirFiguras } from "../poligonos"
import { camposPatron, casita, entera, firme, fotoEn, huecosDe, placa } from "./comunes"
import { type Figura, figura, opcionesFigura } from "./figuras"
import { type Diseno2D, MOLDE, type Pieza2D, cajon, img, lis, noSale, num, op, r1, redondear, sec, sw, txt } from "./kit"
import { deFrente } from "./solido"

/** Estaca con punta: baja de `y` hasta −L. */
const estaca = (x: number, y: number, g: number, L: number): P[] => [[x - g / 2, y], [x - g / 2, -L + g * 1.2], [x, -L], [x + g / 2, -L + g * 1.2], [x + g / 2, y]]
/** Quita los huecos donde no entra el corte. */
const sinRendijas = (q: P[][], r: number): P[][] => q.filter((p) => area(p) > 0 || desplazarC([[...p].reverse()], -r).length > 0)

// ───────────────────────── Casita y comedero ─────────────────────────
const pajaros: Diseno2D = {
  icono: "M4 11l8-7 8 7M6 10v10h12V10M12 11a2.200 2.200 0 1 0 0 4.400 2.200 2.200 0 0 0 0-4.400z",
  letras: MOLDE("lobster", "Letra"), inicioMaquina: { proceso: "router", grueso: "9" }, grueso: [3, 19],
  secciones: [
    sec("Casita", [op("modelo", [["nido", "Casita para anidar"], ["comedero", "Comedero"]], { columnas: 2, pone: { nido: { ancho: "120", fondo: "120", alto: "200" }, comedero: { ancho: "200", fondo: "160", alto: "170" } } }), num("ancho", "Ancho por dentro", 120, [90, 400]), num("fondo", "Fondo por dentro", 120, [90, 400]), num("alto", "Alto de las paredes", 200, [110, 450])]),
    sec("Entrada", [num("entrada", "Diámetro de la entrada", 32, [25, 70])], "28 mm para pájaros muy chicos, 32 para saltaparedes y gorriones, 45 o más para los grandes.", (v) => v.modelo === "nido"),
    sec("Detalles", [txt("texto", "Texto (opcional)", "", 24), num("vuelo", "Cuánto sale el techo", 35, [10, 90])]),
  ],
  hacer: (c) => {
    const X = c.n("ancho"), Y = c.n("fondo"), Z = c.n("alto"), nido = c.s("modelo") === "nido", d = c.n("entrada"), G = X * 0.5, min = c.m.minimo
    const cara = (frente: boolean) => ({ sil, z0, Hw, W }: { sil: P[][]; z0: number; Hw: number; W: number }): Pieza2D => {
      const cuelga = frente ? [] : [circulo(0, Hw + G * 0.45, c.d(7) / 2, 32)]
      if (nido) {
        const y = z0 + Math.min(Z * 0.7, Z - d / 2 - 12), aire = [-1, 1].map((s) => circulo(s * W * 0.2, Hw - Math.max(2, G * 0.02), c.d(6) / 2, 32))
        const tx = c.s("texto") ? [c.t(c.s("texto"), { x0: -X * 0.38, x1: X * 0.38, y0: z0 + Z * 0.1, y1: z0 + Math.min(Z * 0.3, Z * 0.7 - d / 2 - 4) })] : []
        return frente ? c.marca("Frente", restarC(sil, [circulo(0, y, d / 2, 80), ...aire]), tx) : { nombre: "Atrás", corte: restarC(sil, [...cuelga, ...aire]) }
      }
      // el comedero va abierto por los dos lados y con un borde que detiene la semilla
      const y0 = z0 + Math.max(25, 3 * min), y1 = Hw + G * 0.12, w = X * 0.78, vent = redondear([rect(-w / 2, y0, w / 2, y1)], Math.min(20, (y1 - y0) / 3))
      const tx = frente && c.s("texto") ? [c.t(c.s("texto"), { x0: -X * 0.22, x1: X * 0.22, y0: Hw + G * 0.25, y1: Hw + G * 0.5 })] : []
      return { ...c.marca(frente ? "Frente" : "Atrás", restarC(sil, [...vent, ...cuelga]), tx) }
    }
    if (nido && d > X * 0.7) noSale("La entrada es muy grande para esa casita.")
    const k = casita(c, { X, Y, Z, G, vuelo: c.n("vuelo"), pata: 0, frente: cara(true), atras: cara(false) })
    // el piso lleva barrenos para que salga el agua
    const piezas = k.piezas.map((p) => p.nombre === "Piso" ? { ...p, corte: restarC(p.corte, [[0.2, 0.2], [0.8, 0.2], [0.2, 0.8], [0.8, 0.8]].map(([a, b]) => circulo(X * a, Y * b, c.d(6) / 2, 32))) } : p)
    return { piezas, avisos: [nido ? "Atornilla un lado del techo, sin pegarlo, para limpiarla cada año. No lleva percha: a los que anidan no les hace falta y ayuda a los que atacan el nido." : "Límpialo seguido: la semilla mojada enferma a los pájaros.", "Usa madera sin tratar por dentro y pintura a base de agua sólo por fuera."], datos: [["Por fuera", k.fuera.map((x) => r1(x)).join(" × ") + " mm"]] }
  },
}

// ───────────────────────── Etiquetas con estaca ─────────────────────────
const etiquetas: Diseno2D = {
  icono: "M6 3h12v8H6zM11 11v7l1 3 1-3v-7M8.500 7h7",
  letras: MOLDE("lobster", "Letra"), inicioMaquina: { proceso: "co2", grueso: "3" }, plana: true, grueso: [0.7, 9],
  secciones: [
    sec("Plantas", [lis("nombres", "Una planta por renglón", ["Albahaca", "Cilantro", "Hierbabuena", "Romero", "Tomillo", "Chile serrano", "Jitomate", "Lavanda"], 1200), num("copias", "Juegos iguales", 1, [1, 50], { sufijo: "" })], "Hasta 60 nombres."),
    sec("Etiqueta", [op("forma", [["hoja", "Hoja"], ["ovalada", "Ovalada"], ["recta", "Rectangular"]]), num("ancho", "Ancho", 80, [35, 250]), num("alto", "Alto de la etiqueta", 32, [15, 120]), num("estaca", "Largo de la estaca", 90, [40, 400])]),
  ],
  hacer: (c) => {
    const W = c.n("ancho"), H = c.n("alto"), L = c.n("estaca"), g = Math.max(8, 3.5 * c.m.minimo, W * 0.1), nombres = c.l("nombres", 60), f = c.s("forma")
    if (!nombres.length) noSale("Escribe los nombres de las plantas.")
    const hoja: P[] = [...bez([-W / 2, H * 0.42], [-W * 0.32, H * 1.02], [W * 0.18, H * 1.1], [W / 2, H * 0.62], 26), ...bez([W / 2, H * 0.62], [W * 0.3, H * 0.02], [-W * 0.2, -H * 0.1], [-W / 2, H * 0.42], 26)]
    const sil = entera(c, unirFiguras([...(f === "hoja" ? [hoja] : f === "ovalada" ? placa("ovalada", W, H) : placa("redondeada", W, H)), estaca(0, H * 0.3, g, L)])), k = f === "recta" ? 0.44 : 0.36
    const tx = c.parejos(nombres, nombres.map(() => ({ x0: -W * k, x1: W * k, y0: H * (f === "recta" ? 0.18 : 0.26), y1: H * (f === "recta" ? 0.82 : 0.76) })))
    return { piezas: nombres.map((n, i) => ({ ...c.marca(n, sil, [tx[i]]), copias: Math.round(c.n("copias")) })), avisos: ["A la intemperie dura más en acrílico, acero o madera sellada."], datos: [["Etiquetas", String(nombres.length * Math.round(c.n("copias")))], ["Cada una", `${r1(W)} × ${r1(H + L)} mm`]] }
  },
}

// ───────────────────────── Jardinera ─────────────────────────
const jardinera: Diseno2D = {
  icono: "M3 11h18v8H3zM5 19v2M19 19v2M8 11c-1-3 0-5 2-6M12 11V5M16 11c1-3 0-5-2-6",
  letras: MOLDE("lobster", "Letra"), inicioMaquina: { proceso: "router", grueso: "15" }, grueso: [5, 19],
  secciones: [
    sec("Jardinera", [num("ancho", "Largo por dentro", 600, [120, 1800]), num("fondo", "Fondo por dentro", 200, [90, 700]), num("alto", "Alto por dentro", 220, [80, 600]), num("patas", "Alto de las patas", 80, [0, 700])]),
    sec("Frente", [txt("texto", "Texto (opcional)", "Mi jardín", 30), op("figura", [["ninguna", "Sin figura"], ...opcionesFigura(["hoja", "flor", "mariposa", "colibri", "cactus", "agave", "sol", "arbol"])], { ini: "hoja" })]),
  ],
  hacer: (c) => {
    const X = c.n("ancho"), Y = c.n("fondo"), Z = c.n("alto"), L = c.n("patas") >= 20 ? c.n("patas") : 0, k = cajon(c, X, Y, Z), D = Y + 2 * (k.a + c.e), w = Math.max(D * 0.16, 30, 4 * c.m.minimo), hayF = c.s("figura") !== "ninguna", tx = c.s("texto"), h = Z * 0.42, cy = Z * 0.52, wf = hayF ? Math.min(h * 1.5, X * 0.22) : 0
    const frente = c.marca("Frente", k.frente.corte, [tx ? c.t(tx, { x0: X * 0.14 + (hayF ? wf : 0), x1: X * 0.86, y0: cy - h / 2, y1: cy + h / 2 }) : [], hayF ? firme(c, figura(c.s("figura") as Figura, tx ? X * 0.12 + wf / 2 : X / 2, cy, wf, h * 1.1)) : []])
    if (L && w * 2 + 20 > D) noSale("El fondo es muy angosto para llevar patas.")
    const nx = Math.max(2, Math.round(X / 150)), dren = Array.from({ length: nx * 2 }, (_, i) => circulo((X * ((i % nx) + 0.5)) / nx, Y * (i < nx ? 0.28 : 0.72), c.d(12) / 2, 40))
    const costado = L ? redondear(unirC([...k.costados.corte, rect(0, -L, w, 2), rect(D - w, -L, D, 2)]), 0.5) : k.costados.corte
    return {
      piezas: [{ ...k.fondo, corte: restarC(k.fondo.corte, dren) }, { ...k.frente, ...frente }, k.espalda, { ...k.costados, corte: costado }],
      avisos: ["Fórrala por dentro con plástico grueso, con agujeros en los barrenos del piso, para que la madera no se pudra.", `La tierra mojada pesa: llena serían unos ${Math.round((X * Y * Z * 1.6) / 1e6)} kg.`], datos: [["Por fuera", `${r1(X + 2 * c.e)} × ${r1(D)} × ${r1(Z + k.z0 + L)} mm`], ["Tierra", `${r1((X * Y * Z) / 1e6)} L`]],
    }
  },
}

// ───────────────────────── Panel para enredadera ─────────────────────────
const enredadera: Diseno2D = {
  icono: "M12 21V6M12 21L5 4M12 21l7-17M6.500 9h11M8.500 14h7",
  letras: [], inicioMaquina: { proceso: "router", grueso: "12" }, plana: true, grueso: [1.2, 19],
  secciones: [
    sec("Panel", [op("modelo", [["abanico", "Abanico"], ["arco", "Panel con arco"]], { columnas: 2 }), num("ancho", "Ancho", 500, [200, 1220]), num("alto", "Alto sin estaca", 1000, [300, 2200]), num("tira", "Ancho de las tiras", 25, [8, 70]), num("estaca", "Largo de la estaca", 200, [80, 500])]),
    sec("Abanico", [num("varas", "Varas", 5, [3, 9], { sufijo: "" }), num("cruces", "Travesaños", 4, [2, 8], { sufijo: "" })], undefined, (v) => v.modelo === "abanico"),
    sec("Dibujo", camposPatron(110, 14, [40, 300]), undefined, (v) => v.modelo === "arco"),
  ],
  hacer: (c) => {
    const W = c.n("ancho"), H = c.n("alto"), g = Math.max(c.n("tira"), 2.5 * c.m.minimo), L = c.n("estaca"), r = Math.max(4, c.m.fresa)
    let sil: P[][]
    if (c.s("modelo") === "abanico") {
      const n = Math.round(c.n("varas")), k = Math.round(c.n("cruces")), pie = W * 0.2
      if ((W - g) / (n - 1) < g * 1.5) noSale("Las varas quedan muy juntas: pon menos o hazlas más angostas.")
      const u = Array.from({ length: n }, (_, i) => -1 + (2 * i) / (n - 1)), x = (q: number, t: number) => q * (pie / 2 + ((W - g) / 2 - pie / 2) * t ** 1.35), arr = (q: number) => H - g / 2 - H * 0.12 * q * q
      const varas = u.map((q) => Array.from({ length: 25 }, (_, i): P => { const t = i / 24; return [x(q, t), g / 2 + (arr(q) - g / 2) * t] }))
      const cruz = Array.from({ length: k }, (_, j) => { const t = 0.3 + (0.58 * j) / Math.max(1, k - 1); return Array.from({ length: 21 }, (_, i): P => { const q = -1 + i / 10; return [x(q, t), g / 2 + (arr(q) - g / 2) * t] }) })
      sil = unirC([...engrosar([...varas, ...cruz], g), rect(-pie / 2 - g / 2, 0, pie / 2 + g / 2, g * 1.6), ...[-1, 1].map((s) => estaca((s * pie) / 2, g, g, L))])
    } else {
      if (W < 4 * g + 60) noSale("Las tiras son muy anchas para ese panel.")
      const p = placa("arco", W, H), dentro = desplazarC(p, -g), h = restarC(huecosDe(c, -W / 2, 0, W / 2, H), restarC([rect(-W, -W, W, 2 * H + W)], dentro))
      sil = unirC([...restarC(p, h), ...[-1, 1].map((s) => estaca(s * (W / 2 - g), g * 0.9, g * 1.3, L))])
    }
    // esquinas de adentro y rendijas que la herramienta no alcanza
    const ext = sil.filter((p) => area(p) > 0), hue = sil.filter((p) => area(p) < 0).map((p) => [...p].reverse()), abre = desplazarC(desplazarC(hue, -r), r * 0.98).filter((p) => area(p) > 60)
    return { piezas: [{ nombre: "Panel", corte: entera(c, restarC(ext, abre)) }], avisos: ["Con mucha planta y viento, amárralo a la pared además de clavarlo."], datos: [["Panel", `${r1(W)} × ${r1(H + L)} mm`]] }
  },
}

// ───────────────────────── Figuras con estaca ─────────────────────────
const figuras: Diseno2D = {
  icono: "M12 14v7M12 14c-5 0-7-4-6-8 4 0 6 2 6 5 0-3 2-5 6-5 1 4-1 8-6 8z",
  letras: MOLDE("lobster", "Letra"), inicioMaquina: { proceso: "co2", grueso: "6" }, plana: true, grueso: [1.2, 15],
  secciones: [
    sec("Figura", [op("figura", opcionesFigura(["mariposa", "colibri", "gallo", "gato", "perro", "flor", "cactus", "agave", "venado", "caballo", "pajaro", "sol"])), img("foto", "O tu dibujo o foto (fondo liso)"), num("alto", "Alto de la figura", 300, [80, 1500]), num("piezas", "Piezas iguales", 2, [1, 50], { sufijo: "" })]),
    sec("Estaca", [num("estaca", "Largo de la estaca", 200, [60, 600]), sw("dos", "Dos estacas", false), txt("texto", "Letrero abajo (opcional)", "", 30)], "Con dos estacas no gira con el viento."),
  ],
  hacer: (c) => {
    const H = c.n("alto"), L = c.n("estaca"), min = c.m.minimo, g = Math.max(H * 0.06, 14, 3.5 * min), q = fotoEn(c, c.s("figura") as Figura, 0, 0, H * 1.8, H), t = c.s("texto"), k = caja(q.sil), cx = (k.x0 + k.x1) / 2, w = k.x1 - k.x0, hL = t ? Math.max(H * 0.16, 30, 7 * min) : g, wL = t ? Math.max(w * 0.85, hL * 3) : Math.max(w * (c.b("dos") ? 0.66 : 0.34), g * 1.5)
    const barra = redondear([rect(cx - wL / 2, -hL * 0.75, cx + wL / 2, hL * 0.25)], hL * 0.2), xs = c.b("dos") ? [-1, 1].map((s) => cx + s * (wL / 2 - g * 0.8)) : [cx]
    // un poste sube hasta tocar la figura por si sus patas no llegan al centro
    const poste = rect(cx - g / 2, 0, cx + g / 2, H * 0.32), sil = entera(c, unirC([...q.sil, ...barra, ...(t ? [] : [poste]), ...xs.map((x) => estaca(x, 0, g, L + hL * 0.75))]))
    if (caja(sil).y1 < H * 0.8) noSale("La figura no toca la estaca: prueba con otra o con un dibujo más ancho abajo.")
    const pieza = c.marca("Figura", sinRendijas(sil, Math.max(0.5, c.m.fresa / 2 + 0.05)), [t ? c.t(t, { x0: cx - wL * 0.44, x1: cx + wL * 0.44, y0: -hL * 0.62, y1: hL * 0.1 }) : []], c.m.calado ? [] : restarC(q.lineas, restarC([rect(k.x0 - 9, k.y0 - 9, k.x1 + 9, k.y1 + 9)], sil)))
    return { piezas: [{ ...pieza, copias: Math.round(c.n("piezas")), en: [deFrente(0, 0, 0)] }], avisos: ["En lámina quita bien el filo de las orillas y píntala para que no se oxide."], datos: [["Figura", `${r1(w)} × ${r1(H)} mm`]] }
  },
}

export const JARDIN: Record<string, Diseno2D> = { "casita-pajaros": pajaros, "etiquetas-plantas": etiquetas, jardinera, enredadera, "figura-jardin": figuras }
