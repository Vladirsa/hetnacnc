// Diseños 2D › Herrería. Puros (sin DOM), en mm. Las piezas que cargan o protegen llevan su aviso:
// aquí sale el corte, no el cálculo.
import type { P } from "../geo2d"
import { area, bez, caja, circulo, desplazarC, engrosar, exteriores, rect, restarC, unirC, unirFiguras } from "../poligonos"
import { cabeEnHoja, camposPatron, despejar, firme, huecosDe } from "./comunes"
import { type Figura, figura, opcionesFigura, parada } from "./figuras"
import { type Ctx, type Diseno2D, MOLDE, type Pieza2D, aliviar, espigas, noSale, num, op, r1, ranurasX, redondear, sec, sw, txt, sinRendijas } from "./kit"
import { type Lugar, acostada, deFrente, deLado } from "./solido"

const PLACA_METAL = { proceso: "plasma" as const, calibre: "12" }
const aro = (cx: number, cy: number, R: number, g: number): P[][] => restarC([circulo(cx, cy, R, 120)], [circulo(cx, cy, R - g, 120)])

// ───────────────────────── Panel para portón ─────────────────────────
const FIGS_PANEL: Figura[] = ["caballo", "toro", "gallo", "venado", "perro", "flor", "sol", "agave", "cactus", "estrella"]
const panel: Diseno2D = {
  icono: "M4 3h16v18H4zM8 7l4-3 4 3v10l-4 3-4-3z",
  letras: MOLDE(), inicioMaquina: PLACA_METAL, plana: true, grueso: [0.7, 19],
  secciones: [
    sec("Medidas", [num("ancho", "Ancho", 800, [200, 2440]), num("alto", "Alto", 1200, [200, 3050]), num("marco", "Orilla sin calar", 50, [20, 300]), op("fijar", [["0", "Para soldar"], ["4", "Barrenos en la orilla"]], { columnas: 2 }), num("tornillo", "Barreno", 10, [4, 20], { si: (v) => v.fijar === "4" })]),
    sec("Patrón", camposPatron(90, 16, [25, 300])),
    sec("Al centro", [op("centro", [["nada", "Nada"], ["texto", "Inicial o número"], ["figura", "Figura"]]), txt("texto", "Texto", "R", 10, (v) => v.centro === "texto"), op("figura", opcionesFigura(FIGS_PANEL), { si: (v) => v.centro === "figura" }), num("medallon", "Tamaño del centro", 320, [100, 1200], { si: (v) => v.centro !== "nada" })]),
  ],
  hacer: (c) => {
    const W = c.n("ancho"), H = c.n("alto"), M = Math.max(c.n("marco"), 3 * c.m.minimo), d = c.d(c.n("tornillo")), centro = c.s("centro")
    if (Math.min(W, H) < 2 * M + 40) noSale("La orilla se come el panel: hazla más angosta.")
    let huecos = huecosDe(c, M, M, W - M, H - M)
    const adorno: P[][][] = [], R = c.n("medallon") / 2
    if (centro !== "nada") {
      if (2 * R > Math.min(W, H) - 2 * M) noSale("El centro no cabe en el panel: hazlo más chico.")
      const zona = [circulo(W / 2, H / 2, R + Math.max(4, c.n("puente")), 120)]
      huecos = despejar(c, huecos, zona)
      adorno.push(centro === "texto" ? c.t(c.s("texto"), { x0: W / 2 - R * 0.75, x1: W / 2 + R * 0.75, y0: H / 2 - R * 0.6, y1: H / 2 + R * 0.6 }) : firme(c, figura(c.s("figura") as Figura, W / 2, H / 2, R * 1.45, R * 1.35)))
    }
    if (!huecos.length) noSale("No cabe ni un dibujo del patrón: hazlo más chico.")
    if (c.s("fijar") === "4") { const k = Math.max(2, Math.round((H - M) / 600) + 1); if (M < d + 2 * c.m.minimo) noSale("La orilla es muy angosta para ese barreno."); for (const x of [M / 2, W - M / 2]) for (let i = 0; i < k; i++) huecos.push(circulo(x, M / 2 + (i * (H - M)) / (k - 1), d / 2, 40)) }
    cabeEnHoja(c, W, H)
    const abierto = huecos.reduce((s, p) => s + Math.abs(area(p)), 0), p = c.marca("Panel", restarC([rect(0, 0, W, H)], huecos), adorno)
    return { piezas: [p], avisos: ["La lámina delgada se tuerce con el calor: corta salteado y suelda por puntos a un marco de PTR."], datos: [["Huecos", String(huecos.length)], ["Deja pasar", `${Math.round((100 * abierto) / (W * H))}% de luz y aire`]] }
  },
}

// ───────────────────────── Protección para ventana ─────────────────────────
const proteccion: Diseno2D = {
  icono: "M4 4h16v16H4zM9 4v16M15 4v16M4 12h16",
  letras: [], inicioMaquina: { proceso: "plasma", calibre: "1/4\"" }, plana: true, grueso: [2.6, 19],
  secciones: [
    sec("Ventana", [num("ancho", "Ancho del claro", 1000, [300, 2400]), num("alto", "Alto del claro", 1000, [300, 2400]), op("va", [["fuera", "Por fuera, con orejas"], ["dentro", "Dentro del claro, para soldar"]], { columnas: 1 })]),
    sec("Dibujo", [op("dibujo", [["recta", "Barrotes"], ["onda", "Barrotes en onda"], ["aros", "Con aros"], ["rombos", "Rombos"], ["sol", "Sol al centro"]], { columnas: 2 }), num("claro", "Hueco más grande", 110, [70, 150]), num("barra", "Ancho de la barra", 22, [12, 60])], "Para que no pase una cabeza, el hueco no debe ser de más de 110 a 120 mm."),
  ],
  hacer: (c) => {
    const fuera = c.s("va") === "fuera", W = c.n("ancho") + (fuera ? 60 : -10), H = c.n("alto") + (fuera ? 60 : -10), b = Math.max(c.n("barra"), 2 * c.m.minimo), pedido = c.n("claro"), dib = c.s("dibujo"), R = b * 1.4
    const marco = restarC([rect(0, 0, W, H)], [rect(b, b, W - b, H - b)]), libre = Math.max(4, c.m.fresa * 1.5)
    /** La reja con barrotes separados a lo más `claro`, y lo que quedó entre ellos. */
    const arma = (claro: number): { limpia: P[][]; entre: number } => {
      const paso = claro + b, lineas: P[][] = [], extra: P[][] = [], n = Math.max(1, Math.ceil((W - 2 * b - claro) / paso)), x = (i: number) => b / 2 + ((i + 1) * (W - b)) / (n + 1), real = (W - b) / (n + 1)
      const vertical = (f: (y: number) => number, i: number) => Array.from({ length: 49 }, (_, k): P => { const y = (k / 48) * (H - b) + b / 2; return [x(i) + f(y), y] })
      if (dib === "rombos") {
        const a = paso * 1.35, cols = Math.max(1, Math.round((W - b) / a)), A = (W - b) / cols, fil = Math.max(1, Math.round((H - b) / (A * 1.3))), B = (H - b) / fil
        for (let i = 0; i < cols; i++) for (let j = 0; j < fil; j++) { const X = b / 2 + i * A, Y = b / 2 + j * B; lineas.push([[X, Y], [X + A, Y + B]], [[X, Y + B], [X + A, Y]]) }
      } else if (dib === "sol") {
        const r = Math.min(Math.min(W, H) * 0.16, claro * 1.1), k = Math.max(8, Math.ceil((Math.PI * (Math.hypot(W, H) * 0.72)) / paso / 2) * 2), tope = Math.hypot(W, H)
        extra.push(...aro(W / 2, H / 2, r + b / 2, b), ...aro(W / 2, H / 2, r * 0.45 + b / 2, b))
        for (let i = 0; i < k; i++) { const t = ((i + 0.5) * 2 * Math.PI) / k; lineas.push([[W / 2 + r * Math.cos(t), H / 2 + r * Math.sin(t)], [W / 2 + tope * Math.cos(t), H / 2 + tope * Math.sin(t)]]) }
        for (let i = 0; i < 8; i++) { const t = (i * Math.PI) / 4; lineas.push([[W / 2 + r * 0.45 * Math.cos(t), H / 2 + r * 0.45 * Math.sin(t)], [W / 2 + r * Math.cos(t), H / 2 + r * Math.sin(t)]]) }
      } else {
        for (let i = 0; i < n; i++) lineas.push(vertical(dib === "onda" ? (y) => Math.sin((y / (H - b)) * 4 * Math.PI) * Math.min(real * 0.28, 40) : () => 0, i))
        const t = dib === "recta" ? [0.5] : [1 / 3, 2 / 3]
        if (H > 700 || dib === "aros") t.forEach((q) => lineas.push([[0, H * q], [W, H * q]]))
        if (dib === "aros") for (let i = 0; i <= n; i++) { const cx = b / 2 + (i + 0.5) * real, r = Math.min(real / 2, H / 7); extra.push(...aro(cx, H / 2, r + b * 0.1, b * 0.9)) }
      }
      const reja = unirC([...marco, ...restarC(unirC([...engrosar(lineas, b), ...extra]), restarC([rect(-9999, -9999, 9999, 9999)], [rect(0, 0, W, H)]))])
      return { limpia: sinRendijas(reja, libre / 2), entre: real - b }
    }
    // el dibujo mueve los barrotes: se mide la bola más grande que pasa y, si no cumple, se cierran más
    const pasa = (q: P[][], D: number) => q.some((p) => area(p) < 0 && desplazarC([[...p].reverse()], -D / 2).length > 0)
    let claro = pedido, hecha = arma(claro)
    while (pasa(hecha.limpia, pedido + 1)) { claro *= 0.94; if (claro < pedido * 0.4) noSale("Con esas medidas quedan huecos muy grandes: usa otro dibujo."); hecha = arma(claro) }
    const { limpia, entre } = hecha
    if (pedido > 120) c.avisa(`Pediste huecos de ${r1(pedido)} mm: con más de 120 mm puede pasar la cabeza de un niño.`)
    const oreja = (px: number, py: number, s: number): P[][] => unirFiguras([circulo(px + s * R, py, R), rect(Math.min(px - s * 3, px + s * R), py - R, Math.max(px - s * 3, px + s * R), py + R)])
    const m = Math.max(1, Math.ceil(H / 900)), ys = Array.from({ length: m + 1 }, (_, i) => R + 30 + (i * (H - 2 * R - 60)) / m), d = Math.min(10.5, 2 * R - 3 * c.m.minimo)
    const corte = fuera ? restarC(unirC([...limpia, ...ys.flatMap((y) => [...oreja(0, y, -1), ...oreja(W, y, 1)])]), ys.flatMap((y) => [circulo(-R, y, d / 2, 40), circulo(W + R, y, d / 2, 40)])) : limpia
    cabeEnHoja(c, W + (fuera ? 4 * R : 0), H)
    return {
      piezas: [{ nombre: "Protección", corte }],
      avisos: ["Una recámara necesita por dónde salir en un incendio: deja al menos una ventana con protección que se abra desde adentro.", ...(fuera ? ["Fíjala con taquete expansivo de 3/8 y suelda la tuerca para que no la quiten."] : [])],
      datos: [["Por fuera", `${r1(caja(corte).x1 - caja(corte).x0)} × ${r1(H)} mm`], ...(dib === "sol" || dib === "rombos" ? [] : [["Entre barrotes", `${Math.round(entre)} mm`] as [string, string]])],
    }
  },
}

// ───────────────────────── Barandal ─────────────────────────
const barandal: Diseno2D = {
  icono: "M3 6h18M4 6v14M12 6v14M20 6v14M6 10h4v7H6zM14 10h4v7h-4z",
  letras: [], inicioMaquina: PLACA_METAL, grueso: [1.8, 8],
  secciones: [
    sec("Medidas", [num("largo", "Largo total", 3000, [600, 20000]), num("alto", "Alto del barandal", 1050, [900, 1300]), num("tramo", "Separación entre postes (máximo)", 1100, [500, 1500]), num("poste", "Lado del poste de PTR", 51, [25, 102])], "Sale un panel por tramo y las placas de sus postes. Los postes y el pasamanos son PTR."),
    sec("Patrón", camposPatron(95, 16, [30, 130])),
  ],
  hacer: (c) => {
    const L = c.n("largo"), H = c.n("alto"), b = c.n("poste"), n = Math.max(1, Math.ceil((L - b) / c.n("tramo"))), paso = (L - b) / n, W = paso - b - 6, bajo = 90, A = H - 50 - bajo - 40, M = 45, d = c.d(9), e = c.e
    if (W < 200) noSale("Los tramos quedan muy angostos: separa más los postes.")
    const huecos = huecosDe(c, M, M, W - M, A - M), tope = Math.max(...huecos.map((p) => { const k = caja([p]); return Math.min(k.x1 - k.x0, k.y1 - k.y0) }), 0)
    if (!huecos.length) noSale("No cabe ni un dibujo del patrón: hazlo más chico.")
    if (tope > 100) c.avisa("Hay huecos de más de 100 mm: donde haya niños, hazlos más chicos.")
    const ys = [M / 2, A / 2, A - M / 2], fija = [M / 2, W - M / 2].flatMap((x) => ys.map((y) => circulo(x, y, d / 2, 32)))
    const base = Math.max(120, b + 90), q = base / 2 - 20, D = c.d(13), placaBase = restarC(redondear([rect(0, 0, base, base)], 10), [-1, 1].flatMap((s) => [-1, 1].map((t) => circulo(base / 2 + s * q, base / 2 + t * q, D / 2, 40))))
    const A2 = M + 6, oreja = restarC(redondear([rect(0, 0, A2, 40)], 6), [circulo(A2 / 2, 20, d / 2, 32)]), y0 = (b - 2 * e) / 2, ver = Math.min(n, 5) // en 3D bastan unos tramos: todos trababan el celular
    return {
      piezas: [
        { nombre: "Panel", corte: restarC(redondear([rect(0, 0, W, A)], 8), [...huecos, ...fija]), en: Array.from({ length: ver }, (_, i) => deFrente(b + 3 + i * paso, y0 + e, bajo)), tono: "frente" },
        { nombre: "Placa del poste", corte: placaBase, en: Array.from({ length: ver + 1 }, (_, i) => acostada(i * paso + b / 2 - base / 2, b / 2 - base / 2, -e)), tono: "metal" },
        { nombre: "Oreja para soldar al poste", corte: oreja, copias: n * 6, en: Array.from({ length: ver * 6 }, (_, k) => deFrente(b + Math.floor(k / 6) * paso + (k % 2 ? paso - b - A2 : 0), y0 + 2 * e, bajo + ys[(k >> 1) % 3] - 20)), tono: "metal" },
      ],
      ajenas: [
        { corte: [rect(0, 0, b, b)], grueso: H - 40, en: Array.from({ length: ver + 1 }, (_, i) => acostada(i * paso, 0, 0)), tono: "oscuro" },
        { corte: [rect(-10, 0, ver * paso + b + 10, 40)], grueso: b, en: [deFrente(0, b, H - 40)], tono: "oscuro" },
      ],
      avisos: ["Un barandal sostiene a la gente: postes, anclas y soldaduras los debe calcular y revisar un ingeniero o herrero con experiencia. Aquí salen el dibujo y los cortes, no el cálculo.", "El reglamento de tu municipio manda en el alto y los huecos; lo común es de 1.00 a 1.10 m y huecos de no más de 100 mm."],
      datos: [...(ver < n ? [["En la vista 3D", `${ver} de los ${n} tramos`] as [string, string]] : []), ["Tramos", `${n} de ${Math.round(paso)} mm`], ["Panel", `${Math.round(W)} × ${Math.round(A)} mm`], ["Postes", `${n + 1} de ${Math.round(H - 40)} mm`]],
    }
  },
}

// ───────────────────────── Letrero de rancho ─────────────────────────
const FIGS_RANCHO: Figura[] = ["caballo", "toro", "vaca", "gallo", "venado", "borrego", "chivo", "agave", "cactus", "arbol"]
const rancho: Diseno2D = {
  icono: "M4 21V6M20 21V6M3 7c5-4 13-4 18 0M7 11h10",
  letras: MOLDE(), inicioMaquina: PLACA_METAL, grueso: [0.7, 12],
  secciones: [
    sec("Texto", [txt("nombre", "Nombre (/ = otro renglón)", "Rancho / Los Rivera", 50), txt("abajo", "Abajo (opcional)", "Desde 1985", 40)]),
    sec("Figuras", [op("izq", [["nada", "Ninguna"], ...opcionesFigura(FIGS_RANCHO)], { ini: "caballo", etiqueta: "A la izquierda" }), op("der", [["nada", "Ninguna"], ...opcionesFigura(FIGS_RANCHO)], { ini: "toro", etiqueta: "A la derecha" })]),
    sec("Tamaño", [num("ancho", "Ancho del letrero", 2000, [600, 3000]), num("entrada", "Ancho de la entrada", 4500, [1000, 8000]), num("libre", "Paso libre de altura", 4500, [2200, 6000]), sw("arco", "Orilla de arriba en arco", true)], "Para que pase un camión, deja 4.50 m libres."),
  ],
  hacer: (c) => {
    const W = c.n("ancho"), arco = c.b("arco"), izq = c.s("izq") as Figura | "nada", der = c.s("der") as Figura | "nada", d = c.d(11), m = W * 0.035
    const dos = c.s("nombre").includes("/"), hT = W * (dos ? 0.2 : 0.13), hA = c.s("abajo") ? W * 0.05 : 0, y0 = m + (hA ? hA + m * 0.7 : 0), H = y0 + hT + m + (arco ? W * 0.06 : 0)
    if (W > c.n("entrada") - 100) noSale("El letrero es más ancho que la entrada.")
    if (!c.s("nombre")) noSale("Escribe el nombre.")
    const lado = W * 0.17, xi = -W / 2 + m + (izq === "nada" ? 0 : lado), xd = W / 2 - m - (der === "nada" ? 0 : lado)
    const cuerpo: P[][] = arco ? [[[-W / 2, 0], [W / 2, 0], [W / 2, H - W * 0.07], ...bez([W / 2, H - W * 0.07], [W * 0.25, H + W * 0.02], [-W * 0.25, H + W * 0.02], [-W / 2, H - W * 0.07], 48).slice(1)]] : redondear([rect(-W / 2, 0, W / 2, H)], W * 0.02)
    const alto = H - 2 * m - (arco ? W * 0.05 : 0), fig = (f: Figura | "nada", x: number): P[][] => (f === "nada" ? [] : firme(c, figura(f, x, m + alto / 2, lado * 0.88, alto)))
    const volteada = (p: P[][], x: number): P[][] => p.map((q) => q.map(([a, b]) => [2 * x - a, b] as P).reverse()), cx = W / 2 - m - lado / 2
    // orejas para colgarlo del travesaño
    const ox = [-W * 0.36, W * 0.36], arribaEn = (x: number) => Math.max(...cuerpo[0].filter((_, i, a) => { const b = a[(i + 1) % a.length]; return (a[i][0] - x) * (b[0] - x) <= 0 }).map((p) => p[1]))
    const orejas = ox.flatMap((x) => { const y = arribaEn(x), r = Math.max(22, d * 1.6); return [circulo(x, y + r * 0.9, r), rect(x - r, y - r, x + r, y + r * 0.9)] }), hoyos = ox.map((x) => circulo(x, arribaEn(x) + Math.max(22, d * 1.6) * 0.9, d / 2, 40))
    const sil = restarC(unirFiguras([...cuerpo, ...orejas]), hoyos)
    const p = c.marca("Letrero", sil, [c.t(c.s("nombre"), { x0: xi + m * 0.4, x1: xd - m * 0.4, y0, y1: y0 + hT }), hA ? c.opcional("El texto de abajo", c.t(c.s("abajo"), { x0: xi + m, x1: xd - m, y0: m, y1: m + hA })) : [], fig(izq, -cx), volteada(fig(der, cx), cx)])
    cabeEnHoja(c, W, H)
    const E = c.n("entrada"), Z = c.n("libre"), T = 102, zT = Z + H + 120
    return {
      piezas: [{ ...p, en: [deFrente(0, T / 2 + c.e / 2, Z)], tono: "frente" }],
      ajenas: [{ corte: [rect(0, 0, T, T)], grueso: zT + T, en: [acostada(-E / 2 - T, 0, 0), acostada(E / 2, 0, 0)], tono: "metal" }, { corte: [rect(-E / 2, 0, E / 2, T)], grueso: T, en: [deFrente(0, T, zT)], tono: "metal" }],
      avisos: ["Los postes, el travesaño y sus zapatas cargan el viento: que los calcule quien los va a levantar. Pide permiso si da a una carretera."],
      datos: [["Letrero", `${Math.round(W)} × ${Math.round(H)} mm`], ["Paso libre", `${Math.round(Z)} mm`]],
    }
  },
}

// ───────────────────────── Fogatero y asador ─────────────────────────
/**
 * Cuatro lados que se cruzan a media altura, sin tornillos: los de los costados (A) llevan la ranura
 * por arriba y los de frente y atrás (B) por abajo; el piso entra con espigas en los A antes de bajar los B.
 */
function cruzado(c: Ctx, X: number, Y: number, H: number, sale: number, zPiso: number, patas: number) {
  const e = c.e, h = c.h, medio = H / 2, r = Math.min(18, sale * 0.5)
  // A corre sobre Y (de costado); B sobre X (de frente). Ranura en cada cruce.
  const lado = (L: number, arriba: boolean) => {
    const T = L + 2 * (e + sale), sil = redondear(patas ? restarC([rect(0, 0, T, H)], [[[sale + e + L * 0.16, -1], [T - sale - e - L * 0.16, -1], [T - sale - e - L * 0.24, patas], [sale + e + L * 0.24, patas]]]) : [rect(0, 0, T, H)], r)
    return restarC(sil, [sale, sale + e + L].map((x) => (arriba ? rect(x - h, medio - h, x + e + h, H + 5) : rect(x - h, -5, x + e + h, medio + h))))
  }
  const t = espigas(Y - 4, e), piso = aliviar(c, unirC([rect(0, 0, X, Y - 4), ...t.flatMap(([a, b]) => [rect(-e, a, 2, b), rect(X - 2, a, X + e, b)])]))
  return {
    A: restarC(lado(Y, true), ranurasX(c, t, sale + e + 2, zPiso)), B: lado(X, false), piso,
    enA: [deLado(-e, -e - sale, 0), deLado(X, -e - sale, 0)], enB: [deFrente(-e - sale, 0, 0), deFrente(-e - sale, Y + e, 0)], enPiso: acostada(0, 2, zPiso),
  }
}
const FIGS_FUEGO: Figura[] = ["caballo", "toro", "venado", "gallo", "sol", "agave", "cactus", "estrella", "calavera", "pino"]
const fogatero: Diseno2D = {
  icono: "M4 20h16M6 20V11h12v9M12 9c-2-2 0-3 0-6 2 2 3 4 0 6z",
  letras: MOLDE(), inicioMaquina: { proceso: "plasma", calibre: "11" }, grueso: [1.8, 6.5],
  secciones: [
    sec("Medidas", [num("ancho", "Ancho por dentro", 500, [280, 900]), num("fondo", "Fondo por dentro", 500, [280, 900]), num("alto", "Alto", 320, [220, 500])]),
    sec("Frente y atrás", [op("que", [["figura", "Figura"], ["texto", "Texto"], ["liso", "Liso"]]), op("figura", opcionesFigura(FIGS_FUEGO), { si: (v) => v.que === "figura" }), txt("texto", "Texto", "Familia Rivera", 24, (v) => v.que === "texto")]),
    sec("Costados", [op("lados", [["flamas", "Respiraderos"], ["liso", "Lisos"]], { columnas: 2 })]),
  ],
  hacer: (c) => {
    const X = c.n("ancho"), Y = c.n("fondo"), H = c.n("alto"), sale = Math.max(35, 5 * c.e), zP = Math.round(H * 0.24), k = cruzado(c, X, Y, H, sale, zP, Math.round(H * 0.13)), e = c.e
    const xm = e + sale + X / 2, cy = zP + e + (H - zP) * 0.5, alto = (H - zP) * 0.55, que = c.s("que")
    const ad = que === "figura" ? firme(c, figura(c.s("figura") as Figura, xm, cy, X * 0.6, alto)) : que === "texto" ? c.t(c.s("texto"), { x0: xm - X * 0.4, x1: xm + X * 0.4, y0: cy - alto * 0.4, y1: cy + alto * 0.4 }) : []
    const frente = c.marca("Frente y atrás", k.B, [ad])
    const gota = (x: number, y: number, a: number): P[] => [...bez([x, y + a], [x + a * 0.42, y + a * 0.45], [x + a * 0.36, y], [x, y]), ...bez([x, y], [x - a * 0.36, y], [x - a * 0.42, y + a * 0.45], [x, y + a]).slice(1, -1)]
    const cuantas = Math.max(3, Math.floor((Y * 0.8) / 70)), flamas = c.s("lados") === "flamas" ? Array.from({ length: cuantas }, (_, i) => gota(e + sale + Y / 2 + (i - (cuantas - 1) / 2) * ((Y * 0.8) / cuantas), zP + e + (H - zP) * 0.24, (H - zP) * (i % 2 ? 0.42 : 0.32))) : []
    const barras = Math.max(3, Math.floor((X - 60) / 38)), aire = Array.from({ length: barras }, (_, i) => redondear([rect(30 + (i * (X - 60)) / barras + 9, 35, 30 + ((i + 1) * (X - 60)) / barras - 9, Y - 39)], 5)).flat()
    return {
      piezas: [{ ...frente, copias: 2, en: k.enB, tono: "frente" }, { nombre: "Costado", corte: restarC(k.A, flamas), en: k.enA }, { nombre: "Piso", corte: restarC(k.piso, aire), en: [k.enPiso], tono: "fondo" }],
      avisos: ["Se arma sin soldar: para un costado, mete el piso, pon el otro costado y baja el frente y la parte de atrás en las ranuras.", "Úsalo sólo al aire libre, sobre piso que no se queme y a más de 3 m de lo que prenda. No uses lámina galvanizada: al calentarse suelta humo tóxico."],
      datos: [["Armado", `${Math.round(X + 2 * (e + sale))} × ${Math.round(Y + 2 * (e + sale))} × ${Math.round(H)} mm`]],
    }
  },
}
const asador: Diseno2D = {
  icono: "M4 9h16M6 9v5h12V9M8 14l-2 7M16 14l2 7M8 6h.01M12 6h.01M16 6h.01",
  letras: MOLDE(), inicioMaquina: { proceso: "plasma", calibre: "12" }, grueso: [1.4, 5],
  secciones: [
    sec("Medidas", [num("ancho", "Largo de la parrilla", 450, [250, 900]), num("fondo", "Fondo", 280, [200, 600]), num("alto", "Alto total", 330, [240, 900]), num("carbon", "Del carbón a la parrilla", 100, [70, 180])], "Anafre que se desarma y se guarda plano. La parrilla son varillas que atraviesan los costados."),
    sec("Parrilla", [num("varilla", "Grueso de la varilla", 6.35, [4, 13]), num("paso", "Separación entre varillas", 25, [15, 60])]),
    sec("Tu marca", [txt("texto", "Al frente (opcional)", "Los Rivera", 24)]),
  ],
  hacer: (c) => {
    const X = c.n("ancho"), Y = c.n("fondo"), H = c.n("alto"), e = c.e, sale = Math.max(25, 5 * e), zV = H - 35, zP = Math.round(zV - c.n("carbon") - e), patas = Math.max(0, zP - 45), dv = c.d(c.n("varilla") + 1), paso = Math.max(c.n("paso"), dv + 2 * c.m.minimo)
    if (zP < 40) noSale("Es muy bajo para esa separación del carbón: hazlo más alto.")
    const k = cruzado(c, X, Y, H, sale, zP, patas > 25 ? patas : 0), n = Math.floor((Y - 30) / paso) + 1, y = (i: number) => (Y - (n - 1) * paso) / 2 + i * paso
    const hoyos = Array.from({ length: n }, (_, i) => circulo(e + sale + y(i), zV, dv / 2, 32)), xm = e + sale + X / 2, alto = c.n("carbon")
    const frente = c.marca("Frente y atrás", k.B, [c.t(c.s("texto"), { x0: xm - X * 0.36, x1: xm + X * 0.36, y0: zP + e + alto * 0.3, y1: zP + e + alto * 0.75 })])
    const f = Math.max(2, Math.floor((X - 40) / 45)), g = Math.max(2, Math.floor((Y - 44) / 45)), aire = Array.from({ length: f * g }, (_, i) => circulo(X / 2 + ((i % f) - (f - 1) / 2) * 45, (Y - 4) / 2 + (Math.floor(i / f) - (g - 1) / 2) * 45, 6, 32))
    const lado = Math.max(2, Math.floor((Y * 0.7) / 40)), tiro = Array.from({ length: lado }, (_, i) => circulo(e + sale + Y / 2 + (i - (lado - 1) / 2) * 40, zP + e + 22, 7, 32))
    return {
      piezas: [{ ...frente, copias: 2, en: k.enB, tono: "frente" }, { nombre: "Costado", corte: restarC(k.A, [...hoyos, ...tiro]), en: k.enA }, { nombre: "Charola del carbón", corte: restarC(k.piso, aire), en: [k.enPiso], tono: "fondo" }],
      ajenas: [{ corte: [circulo(0, 0, c.n("varilla") / 2, 16)], grueso: X + 2 * e + 40, en: Array.from({ length: n }, (_, i): Lugar => ({ o: [-e - 20, y(i), zV], u: [0, 1, 0], v: [0, 0, 1] })), tono: "papel" }],
      avisos: ["Las varillas van en contacto con la comida: usa acero inoxidable o cold rolled sin pintar, nunca galvanizado ni varilla corrugada.", "Sólo al aire libre: el carbón encendido adentro de un cuarto mata por monóxido.", "La primera vez, préndelo vacío una hora para quemar aceite y pintura."],
      datos: [["Varillas", `${n} de ${Math.round(X + 2 * e + 40)} mm`], ["Armado", `${Math.round(X + 2 * (e + sale))} × ${Math.round(Y + 2 * (e + sale))} × ${Math.round(H)} mm`]],
    }
  },
}

// ───────────────────────── Veleta ─────────────────────────
const FIGS_VELETA: Figura[] = ["gallo", "caballo", "toro", "venado", "perro", "gato", "pez", "pajaro", "colibri", "vaca", "conejo", "mariposa"]
const veleta: Diseno2D = {
  icono: "M12 21V9M4 9h13l3-3M17 9l3 3M8 15h8M12 4l3 5H9z",
  letras: MOLDE(), inicioMaquina: PLACA_METAL, grueso: [1.2, 6.5],
  secciones: [
    sec("Figura", [op("figura", opcionesFigura(FIGS_VELETA)), num("ancho", "Largo de la flecha", 600, [300, 1500])]),
    sec("Rumbos", [sw("rumbos", "Con los cuatro rumbos", true), op("oeste", [["O", "N S E O"], ["W", "N S E W"]], { columnas: 2, si: (v) => v.rumbos === true })]),
    sec("Mástil", [num("varilla", "Grueso de la varilla", 12.7, [6, 25])]),
  ],
  hacer: (c) => {
    const L = c.n("ancho"), e = c.e, g = Math.max(L * 0.028, 2.2 * c.m.minimo), v = c.n("varilla"), id = c.s("figura") as Figura
    // la cola es más grande que la punta: así el viento la acomoda
    const flecha = [rect(-L * 0.42, 0, L * 0.4, g), [[L * 0.36, g / 2 - L * 0.055], [L * 0.5, g / 2], [L * 0.36, g / 2 + L * 0.055]] as P[], [[-L * 0.5, g / 2 + L * 0.1], [-L * 0.32, g / 2 + L * 0.1], [-L * 0.25, g / 2], [-L * 0.32, g / 2 - L * 0.1], [-L * 0.5, g / 2 - L * 0.1], [-L * 0.43, g / 2]] as P[]]
    const alto = L * 0.36, fig = firme({ ...c, m: { ...c.m, calado: true } }, parada(id, -L * 0.02, g * 0.75, alto)), k = caja(fig)
    // si sólo toca con las patas, un pedestal la amarra
    const cuerpo = unirFiguras([...flecha, ...fig, rect(Math.max(-L * 0.2, k.x0 + (k.x1 - k.x0) * 0.15), 0, Math.min(L * 0.2, k.x1 - (k.x1 - k.x0) * 0.15), g * 1.6)]), z0 = 420
    const piezas: Pieza2D[] = [{ nombre: "Flecha", corte: cuerpo.filter((p) => area(p) > 0 || desplazarC([[...p].reverse()], -c.m.minimo / 2).length), en: [deFrente(0, e / 2, z0 + 60)], tono: "metal" }]
    const tubo = v / 2 + 4
    if (c.b("rumbos")) {
      const B = L * 0.31, l = L * 0.12, W = Math.max(g, 2.4 * c.m.minimo), zR = z0 - 170, o = c.s("oeste")
      // cuatro brazos que se sueldan a un tubo suelto en la varilla, cada uno con su letra
      const brazo = (t: string, s: number): P[][] => {
        const x = s * (B - l * 0.5), q = c.t(t, { x0: x - l, x1: x + l, y0: W * 0.7, y1: W * 0.7 + l }), islas = q.filter((p) => area(p) < 0).map((p) => [...p].reverse()).filter((p) => desplazarC([p], -Math.max(0.2, c.m.fresa / 2)).length)
        return sinRendijas(restarC(unirFiguras([rect(Math.min(s * tubo, s * B), 0, Math.max(s * tubo, s * B), W), ...exteriores(q)]), islas), Math.max(0.2, c.m.fresa / 2))
      }
      piezas.push({ nombre: "Rumbo E", corte: brazo("E", 1), en: [deFrente(0, e / 2, zR)], tono: "metal" }, { nombre: `Rumbo ${o}`, corte: brazo(o, -1), en: [deFrente(0, e / 2, zR)], tono: "metal" }, { nombre: "Rumbo N", corte: brazo("N", 1), en: [deLado(-e / 2, 0, zR)], tono: "metal" }, { nombre: "Rumbo S", corte: brazo("S", -1), en: [deLado(-e / 2, 0, zR)], tono: "metal" })
    }
    const D = Math.max(v + 6 * c.m.minimo, v * 2.6)
    piezas.push({ nombre: "Rondana", corte: restarC([circulo(0, 0, D / 2)], [circulo(0, 0, c.d(v + 0.8) / 2, 48)]), copias: 2 })
    return {
      piezas, ajenas: [{ corte: [circulo(0, 0, v / 2, 24)], grueso: z0 + 60, en: [acostada(0, 0, 0)], tono: "oscuro" }, ...(c.b("rumbos") ? [{ corte: restarC([circulo(0, 0, tubo, 24)], [circulo(0, 0, v / 2 + 0.2, 24)]), grueso: 60, en: [acostada(0, 0, z0 - 180)], tono: "metal" as const }] : [])],
      avisos: ["Suelda un tubo a la flecha donde se equilibre (cerca de la figura) y mételo en la varilla con un balín adentro para que gire. Los rumbos se sueldan a otro tubo que se fija a la varilla con un prisionero, entre las dos rondanas.", "Al ponerla, busca el norte con la brújula del celular. En un techo alto es un pararrayos: pregunta por la tierra física."],
      datos: [["Flecha", `${Math.round(L)} mm`], ["Alto", `${Math.round(caja(cuerpo).y1)} mm`]],
    }
  },
}

// ───────────────────────── Placa base ─────────────────────────
const placaBase: Diseno2D = {
  icono: "M4 4h16v16H4zM8 8v.01M16 8v.01M8 16v.01M16 16v.01M10 10h4v4h-4z",
  letras: [], inicioMaquina: { proceso: "plasma", calibre: "1/4\"" }, plana: true, grueso: [0.7, 25],
  secciones: [
    sec("Placa", [num("ancho", "Ancho", 200, [40, 1000]), num("alto", "Alto", 200, [40, 1000]), num("radio", "Redondeo de esquinas", 10, [0, 100]), num("copias", "¿Cuántas?", 4, [1, 200], { sufijo: "" })]),
    sec("Barrenos", [op("cuantos", [["4", "4"], ["6", "6"], ["8", "8"], ["2", "2"]], { columnas: 2 }), num("barreno", "Diámetro del barreno", 16, [3, 60]), num("orilla", "Del centro del barreno a la orilla", 30, [5, 200])]),
    sec("Al centro", [op("centro", [["nada", "Sin hueco"], ["redondo", "Redondo"], ["cuadrado", "Para PTR"]]), num("hueco", "Medida del hueco", 60, [5, 600], { si: (v) => v.centro !== "nada" })]),
  ],
  hacer: (c) => {
    const W = c.n("ancho"), H = c.n("alto"), d = c.d(c.n("barreno")), o = c.n("orilla"), k = c.s("cuantos"), hu = c.n("hueco"), x = W / 2 - o, y = H / 2 - o
    if (o < d / 2 + c.m.minimo * 0.9) noSale("El barreno queda muy pegado a la orilla: aléjalo o hazlo más chico.")
    if (x < d / 2 + c.m.minimo || y < (k === "2" ? -1e9 : d / 2 + c.m.minimo)) noSale("Los barrenos se enciman: acércalos a la orilla o haz la placa más grande.")
    const pts: P[] = k === "2" ? [[-x, 0], [x, 0]] : [[-x, -y], [x, -y], [x, y], [-x, y]]
    if (k === "6") pts.push(...(H >= W ? [[-x, 0], [x, 0]] : [[0, -y], [0, y]]) as P[])
    if (k === "8") pts.push([-x, 0], [x, 0], [0, -y], [0, y])
    const hoyos = pts.map(([a, b]) => circulo(a, b, d / 2, 48)), medio: P[][] = c.s("centro") === "redondo" ? [circulo(0, 0, hu / 2, 96)] : c.s("centro") === "cuadrado" ? redondear([rect(-hu / 2, -hu / 2, hu / 2, hu / 2)], Math.max(2, hu * 0.06)) : []
    if (medio.length && restarC(desplazarC(medio, c.m.minimo), restarC([rect(-W / 2, -H / 2, W / 2, H / 2)], hoyos)).some((p) => area(p) > 0.5)) noSale("El hueco del centro choca con los barrenos o la orilla: hazlo más chico.")
    if (d < c.e && c.s("centro") !== "x") c.avisa("El barreno es menor que el grueso de la placa: con plasma o láser sale cónico. Márcalo y hazlo con broca.")
    const r = Math.min(c.n("radio"), Math.min(W, H) / 2 - 1), sil = r > 0.5 ? redondear([rect(-W / 2, -H / 2, W / 2, H / 2)], r) : [rect(-W / 2, -H / 2, W / 2, H / 2)]
    const kg = (Math.abs(area(sil[0])) - pts.length * Math.PI * (d / 2) ** 2 - (medio.length ? area(medio[0]) : 0)) * c.e * 7.85e-6, n = Math.round(c.n("copias"))
    if (n * (W + 6) * (H + 6) > 40 * 1220 * 2440) noSale("Son demasiadas para una sola tanda: haz menos.")
    return { piezas: [{ nombre: "Placa", corte: restarC(sil, [...hoyos, ...medio]), copias: n }], datos: [["Entre barrenos", `${r1(2 * x)} × ${r1(k === "2" ? 0 : 2 * y)} mm`], ["Peso de cada una", `${r1(kg)} kg en acero`]] }
  },
}

// ───────────────────────── Cartelas ─────────────────────────
const cartelas: Diseno2D = {
  icono: "M5 4v16h16zM8 14v3h3",
  letras: [], inicioMaquina: { proceso: "plasma", calibre: "3/16\"" }, plana: true, grueso: [0.7, 25],
  secciones: [
    sec("Forma", [op("forma", [["recta", "Recta"], ["curva", "Curva"], ["punta", "Con puntas cortadas"]], { columnas: 2 }), num("a", "Lado de abajo", 100, [20, 800]), num("b", "Lado de arriba", 100, [20, 800])]),
    sec("Detalles", [num("alivio", "Recorte para la soldadura", 12, [0, 60]), num("punta", "Ancho de la punta", 12, [4, 100], { si: (v) => v.forma !== "recta" }), op("hueco", [["nada", "Sin barreno"], ["uno", "Un barreno"]], { columnas: 2 }), num("barreno", "Diámetro del barreno", 20, [4, 200], { si: (v) => v.hueco === "uno" }), num("copias", "¿Cuántas?", 8, [1, 300], { sufijo: "" })]),
  ],
  hacer: (c) => {
    const a = c.n("a"), b = c.n("b"), f = c.s("forma"), t = f === "recta" ? 0 : Math.min(Math.max(c.n("punta"), 1.2 * c.m.minimo), Math.min(a, b) * 0.45), s = Math.min(c.n("alivio"), Math.min(a, b) * 0.35)
    const hip: P[] = f === "curva" ? bez([a, t], [a * 0.56, t + b * 0.04], [t + a * 0.04, b * 0.56], [t, b], 32) : f === "punta" ? [[a, t], [t, b]] : [[a, 0], [0, b]]
    let corte: P[][] = [[...(s > 0.5 ? [[0, s], [s, 0]] as P[] : [[0, 0]] as P[]), ...(f === "recta" ? [] : [[a, 0]] as P[]), ...hip, ...(f === "recta" ? [] : [[0, b]] as P[])]]
    if (f === "recta") corte = desplazarC(corte, 0)
    if (c.s("hueco") === "uno") {
      const d = c.d(c.n("barreno")), q = f === "curva" ? 0.23 : 0.32, h = circulo(a * q, b * q, d / 2, 48)
      if (restarC(desplazarC([h], c.m.minimo), corte).some((p) => area(p) > 0.5)) noSale("El barreno no cabe en la cartela: hazlo más chico.")
      corte = restarC(corte, [h])
    }
    const n = Math.round(c.n("copias"))
    return { piezas: [{ nombre: "Cartela", corte, copias: n }], avisos: ["Las puntas filosas se queman al soldar: córtalas o usa «Con puntas cortadas»."].slice(f === "recta" ? 0 : 1), datos: [["Cartelas", String(n)], ["Peso de cada una", `${r1(Math.abs(corte.reduce((q, p) => q + area(p), 0)) * c.e * 7.85e-6)} kg en acero`]] }
  },
}

// ───────────────────────── Bridas, arandelas y lainas ─────────────────────────
const bridas: Diseno2D = {
  icono: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM12 6v.01M12 18v.01M6 12h.01M18 12h.01",
  letras: [], inicioMaquina: { proceso: "plasma", calibre: "1/4\"" }, plana: true, grueso: [0.5, 25],
  secciones: [
    sec("Pieza", [op("que", [["brida", "Brida"], ["arandela", "Arandela"], ["laina", "Laina en U"]], { pone: { brida: { fuera: "150", dentro: "60" }, arandela: { fuera: "40", dentro: "13", copias: "20" }, laina: { copias: "10" } } }), num("copias", "¿Cuántas?", 2, [1, 300], { sufijo: "" })]),
    sec("Medidas", [num("fuera", "Diámetro de afuera", 150, [12, 1000]), num("dentro", "Diámetro de adentro", 60, [2, 900])], undefined, (v) => v.que !== "laina"),
    sec("Barrenos", [num("n", "Cuántos", 4, [2, 36], { sufijo: "" }), num("circulo", "Diámetro del círculo de barrenos", 110, [10, 980]), num("barreno", "Diámetro del barreno", 14, [2, 60])], undefined, (v) => v.que === "brida"),
    sec("Laina", [num("largo", "Largo", 75, [20, 400]), num("ancho", "Ancho", 50, [15, 300]), num("ranura", "Ancho de la ranura", 17, [3, 100])], "Para nivelar motores y máquinas: entra sin sacar el tornillo.", (v) => v.que === "laina"),
  ],
  hacer: (c) => {
    const que = c.s("que"), n = Math.round(c.n("copias")), min = c.m.minimo
    let corte: P[][]
    const datos: [string, string][] = []
    if (que === "laina") {
      const L = c.n("largo"), A = c.n("ancho"), r = Math.max(c.n("ranura"), min, c.m.fresa) / 2
      if (A < 2 * r + 2.2 * min || L < r + 10 + 2 * min) noSale("La ranura es muy ancha para esa laina.")
      const x = L * 0.6
      corte = restarC(redondear([rect(0, -A / 2, L, A / 2)], Math.min(4, A * 0.1)), unirFiguras([circulo(x, 0, r, 48), rect(-5, -r, x, r)]))
    } else {
      const D = c.n("fuera"), d = c.d(c.n("dentro"))
      if (D < d + 2 * min) noSale("El hueco casi es del tamaño de la pieza: haz más grande la de afuera.")
      const hoyos: P[][] = [circulo(0, 0, d / 2, 120)]
      if (que === "brida") {
        const k = Math.round(c.n("n")), C = c.n("circulo"), b = c.d(c.n("barreno"))
        if (C / 2 + b / 2 + min * 0.9 > D / 2 || C / 2 - b / 2 - min * 0.9 < d / 2) noSale("El círculo de barrenos no cabe entre el hueco y la orilla.")
        if (C * Math.sin(Math.PI / k) < b + min) noSale("Los barrenos se enciman: pon menos o hazlos más chicos.")
        for (let i = 0; i < k; i++) { const t = Math.PI / 2 + (i * 2 * Math.PI) / k; hoyos.push(circulo((C / 2) * Math.cos(t), (C / 2) * Math.sin(t), b / 2, 48)) }
        datos.push(["Entre barrenos", `${r1(C * Math.sin(Math.PI / k))} mm`])
      }
      corte = restarC([circulo(0, 0, D / 2, 180)], hoyos)
    }
    return { piezas: [{ nombre: que === "brida" ? "Brida" : que === "laina" ? "Laina" : "Arandela", corte, copias: n }], avisos: que === "brida" ? ["Si va en una línea a presión, usa brida de norma (ANSI o DIN) con su material certificado; ésta es para mecánica y ductos."] : [], datos: [...datos, ["Peso de cada una", `${r1(corte.reduce((q, p) => q + area(p), 0) * c.e * 7.85e-6)} kg en acero`]] }
  },
}

// ───────────────────────── Rejilla y tapa de registro ─────────────────────────
const rejilla: Diseno2D = {
  icono: "M3 6h18v12H3zM7 9v6M11 9v6M15 9v6M19 9v6",
  letras: MOLDE(), inicioMaquina: { proceso: "plasma", calibre: "3/16\"" }, plana: true, grueso: [0.7, 13],
  secciones: [
    sec("¿Qué necesitas?", [op("que", [["rejilla", "Rejilla para agua"], ["tapa", "Tapa de registro"]], { columnas: 2, pone: { rejilla: { ancho: "300", largo: "600" }, tapa: { ancho: "400", largo: "600" } } })]),
    sec("Medidas", [num("ancho", "Ancho", 300, [80, 1200]), num("largo", "Largo", 600, [80, 2400]), num("orilla", "Orilla lisa", 25, [12, 150])]),
    sec("Rejilla", [num("ranura", "Ancho de la ranura", 12, [5, 40]), num("barra", "Barra entre ranuras", 14, [6, 60])], undefined, (v) => v.que === "rejilla"),
    sec("Tapa", [txt("texto", "Texto", "AGUA", 24), op("jala", [["llave", "Hueco para gancho"], ["dedos", "Para meter los dedos"], ["nada", "Sin hueco"]], { columnas: 1 }), sw("barrenos", "Barrenos para atornillar", false)], undefined, (v) => v.que === "tapa"),
  ],
  hacer: (c) => {
    const W = c.n("largo"), H = c.n("ancho"), M = Math.max(c.n("orilla"), 2 * c.m.minimo), sil = redondear([rect(0, 0, W, H)], 4)
    if (c.s("que") === "rejilla") {
      const r = Math.max(c.n("ranura"), c.m.fresa * 1.1, c.m.minimo), b = Math.max(c.n("barra"), c.m.minimo * 1.2), n = Math.floor((W - 2 * M + b) / (r + b)), filas = Math.max(1, Math.ceil((H - 2 * M) / 260)), hB = Math.max(b * 1.4, 16), alto = (H - 2 * M - (filas - 1) * hB) / filas
      if (n < 1 || alto < 2 * r) noSale("No caben las ranuras: haz la orilla más angosta o la rejilla más grande.")
      const x0 = (W - n * (r + b) + b) / 2, hue = Array.from({ length: n * filas }, (_, i) => redondear([rect(x0 + (i % n) * (r + b), M + Math.floor(i / n) * (alto + hB), x0 + (i % n) * (r + b) + r, M + Math.floor(i / n) * (alto + hB) + alto)], r * 0.48)).flat()
      const libre = hue.reduce((s, p) => s + Math.abs(area(p)), 0)
      return { piezas: [{ nombre: "Rejilla", corte: restarC(sil, hue) }], avisos: [...(r > 13 ? ["Con ranuras de más de 13 mm se atora un tacón, una llanta de bici o de silla de ruedas."] : []), "Si le pasan carros encima, una lámina sola se dobla: va sobre un marco con solera de canto."], datos: [["Ranuras", String(n * filas)], ["Pasa el agua por", `${Math.round(libre / 100)} cm²`]] }
    }
    const jala = c.s("jala"), d = c.d(8), hoyos: P[][] = c.b("barrenos") ? [[M, M], [W - M, M], [M, H - M], [W - M, H - M]].map(([x, y]) => circulo(x, y, d / 2, 40)) : []
    const medio = Math.max(M + 10, W * 0.09), xs = [medio, W - medio], tam = Math.min(35, H * 0.3)
    if (jala === "llave") hoyos.push(...xs.flatMap((x) => unirFiguras([circulo(x, H / 2 + 8, 8, 40), rect(x - 3.5, H / 2 - 16, x + 3.5, H / 2 + 8)])))
    if (jala === "dedos") hoyos.push(...xs.flatMap((x) => redondear([rect(x - 13, H / 2 - tam, x + 13, H / 2 + tam)], 12.5)))
    const xT = jala === "nada" ? M * 1.5 : medio + 30
    if (W - 2 * xT < 30 && c.s("texto")) noSale("No queda lugar para el texto: haz la tapa más larga o sin huecos.")
    return { piezas: [c.marca("Tapa", restarC(sil, hoyos), [c.t(c.s("texto"), { x0: xT, x1: W - xT, y0: Math.max(H * 0.28, M), y1: H - Math.max(H * 0.28, M) })])], avisos: ["Apóyala en un marco de ángulo por los cuatro lados. Si le pasan carros, pide placa de 1/4 o más y refuerzos por abajo.", "En una tapa de luz o donde caminen, usa placa antiderrapante."], datos: [["Peso", `${r1(W * H * c.e * 7.85e-6)} kg en acero`]] }
  },
}

export const HERRERIA: Record<string, Diseno2D> = { "panel-porton": panel, "proteccion-ventana": proteccion, barandal, "letrero-rancho": rancho, fogatero, asador, veleta, "placa-base": placaBase, cartelas, bridas, "rejilla-registro": rejilla }
