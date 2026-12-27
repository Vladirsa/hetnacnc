// Diseños 2D › Papel, vinil, piel y tela. Puros (sin DOM), en mm.
import { PARCHES } from "./parches"
import type { P } from "../geo2d"
import { area, bez, caja, circulo, desplazarC, engrosar, exteriores, moverC, rect, restarC, unirC, unirFiguras } from "../poligonos"
import { entera, firme, fotoEn, type Forma, placa } from "./comunes"
import { type Figura, elipse, figura, opcionesFigura } from "./figuras"
import { type Ajena, type Diseno2D, DOS_LETRAS, MOLDE, type Pieza2D, img, lis, noSale, num, op, r1, redondear, sec, sw, txt } from "./kit"
import { acostada, deFrente } from "./solido"

const FIGURAS = opcionesFigura(["corazon", "estrella", "flor", "mariposa", "huella", "gato", "perro", "luna", "sol", "colibri", "cactus", "calavera"])

// ───────────────────────── Calcomanías ─────────────────────────
const calcomanias: Diseno2D = {
  icono: "M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM20 13v4l-3 3h-4v-7z",
  letras: MOLDE("lobster", "Letra"), inicioMaquina: { proceso: "co2", grueso: "0.2" }, plana: true, grueso: [0.05, 1.5],
  secciones: [
    sec("Calcomanías", [lis("textos", "Una por renglón (/ = otro renglón)", ["Sofía / Rivera", "Mateo / Rivera", "Hecho / a mano", "Gracias"], 1500), num("copias", "Copias de cada una", 6, [1, 100], { sufijo: "" })], "Hasta 40 distintas. Sirven para marcar útiles, frascos o empaques."),
    sec("Dibujo", [op("figura", [["ninguna", "Sin figura"], ...FIGURAS], { ini: "corazon" }), img("foto", "O tu logotipo (fondo liso)")]),
    sec("Forma", [op("forma", [["contorno", "Sigue el dibujo"], ["ovalada", "Ovalada"], ["redonda", "Redonda"], ["redondeada", "Rectangular"]], { columnas: 2 }), num("ancho", "Ancho", 60, [20, 300]), num("alto", "Alto", 35, [12, 300]), num("orilla", "Orilla blanca", 3, [1, 15], { si: (v) => v.forma === "contorno" })]),
  ],
  hacer: (c) => {
    const f = c.s("forma"), W = c.n("ancho"), H = f === "redonda" ? W : c.n("alto"), tt = c.l("textos", 40), hayF = c.s("figura") !== "ninguna" || !!c.figura, o = c.n("orilla")
    if (!tt.length) noSale("Escribe al menos un texto.")
    const k = f === "ovalada" || f === "redonda" ? 0.72 : f === "contorno" ? 1 : 0.88, w = W * k - (f === "contorno" ? 2 * o : 0), h = H * k - (f === "contorno" ? 2 * o : 0)
    if (w < 8 || h < 5) noSale("La calcomanía es muy chica para esa orilla.")
    const arriba = f === "redonda", fw = hayF ? (arriba ? w * 0.5 : Math.min(h, w * 0.3)) : 0, z = arriba ? { x0: -w / 2, x1: w / 2, y0: -h * 0.38, y1: hayF ? h * 0.06 : h * 0.3 } : { x0: -w / 2 + (fw ? fw + w * 0.04 : 0), x1: w / 2, y0: -h / 2, y1: h / 2 }
    const tx = c.parejos(tt, tt.map(() => z)), q = hayF ? fotoEn(c, c.s("figura") === "ninguna" ? "corazon" : (c.s("figura") as Figura), 0, 0, fw, arriba ? h * 0.36 : h * 0.9) : null, fx = arriba ? 0 : -w / 2 + fw / 2, fy = arriba ? h * 0.3 : 0
    const dib = q ? moverC(c.figura && q.lineas.length ? restarC(q.sil, q.lineas) : q.sil, fx, fy - q.h / 2) : [], base = moverC(placa(f === "contorno" ? "recta" : (f as Forma), W, H), 0, -H / 2)
    return {
      piezas: tt.map((t, i) => {
        const g = [...tx[i], ...dib], sil = f === "contorno" ? exteriores(desplazarC(desplazarC(unirFiguras([...exteriores(g), ...(dib.length && tx[i].length ? [(() => { const a = caja(tx[i]); return rect(Math.min(fx, a.x0), -0.6, Math.max(fx, a.x0 + 1), 0.6) })()] : [])]), o + 1.5), -1.5)).sort((a, b) => area(b) - area(a)).slice(0, 1) : base
        const dentro = restarC(g, restarC([rect(-3 * W, -3 * W, 3 * W, 3 * W)], sil))
        return { nombre: t.replace(/\s*\/\s*/g, " "), corte: sil, grabado: dentro, copias: Math.round(c.n("copias")), tono: "papel" as const }
      }),
      avisos: ["Imprime o graba el dibujo y corta sólo el vinil, sin llegar al papel de atrás. Haz una prueba de potencia en una orilla.", "No cortes con láser vinil de PVC: suelta cloro, que es tóxico y daña la máquina. Usa vinil para láser o un plotter."], datos: [["Calcomanías", String(tt.length * Math.round(c.n("copias")))]],
    }
  },
}

// ───────────────────────── Vinil para vasos ─────────────────────────
const vasos: Diseno2D = {
  icono: "M7 3h10l-1.500 18h-7zM7.700 11h8.600M8 15h8",
  letras: MOLDE("lobster", "Letra"), inicioMaquina: { proceso: "co2", grueso: "0.2" }, plana: true, grueso: [0.05, 1.5], caladoOpcional: () => true,
  secciones: [
    sec("Vaso", [op("vaso", [["termo20", "Termo cónico 20 oz"], ["taza", "Taza de 11 oz"], ["vaso", "Vaso de plástico"], ["otro", "Otro: mide el tuyo"]], { columnas: 2, pone: { termo20: { arriba: "87", abajo: "70", alto: "110" }, taza: { arriba: "82", abajo: "82", alto: "85" }, vaso: { arriba: "88", abajo: "60", alto: "100" } } }), num("arriba", "Diámetro arriba de la franja", 87, [30, 200]), num("abajo", "Diámetro abajo de la franja", 70, [30, 200]), num("alto", "Alto de la franja", 110, [20, 300]), num("vuelta", "Cuánto rodea", 50, [15, 100], { sufijo: "%" })], "Las medidas de arriba son aproximadas: mide tu vaso con una cinta y divide el contorno entre 3.1416."),
    sec("Dibujo", [txt("texto", "Texto (/ = otro renglón)", "Sofía", 40), op("figura", [["ninguna", "Sin figura"], ...FIGURAS], { ini: "mariposa" }), img("foto", "O tu dibujo (fondo liso)"), sw("espejo", "Al revés, para plancha o vidrio por dentro", false), num("copias", "Copias", 1, [1, 100], { sufijo: "" })]),
  ],
  hacer: (c) => {
    const D1 = c.n("arriba"), D2 = c.n("abajo"), h = c.n("alto"), v = c.n("vuelta") / 100, s = Math.hypot(h, (D1 - D2) / 2), Dm = (D1 + D2) / 2, W = Math.PI * Dm * v, cono = Math.abs(D1 - D2) > 0.8, Rm = cono ? (s * Dm) / Math.abs(D1 - D2) : 0, up = D1 > D2
    if (Math.abs(D1 - D2) / 2 > h * 1.2) noSale("El vaso se abre demasiado: revisa los diámetros y el alto.")
    // el dibujo derecho se curva como el vaso, para que ya puesto se vea parejo
    const parte = (p: P[]): P[] => p.flatMap((a, i): P[] => { const b = p[(i + 1) % p.length], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 1.5)); return Array.from({ length: n }, (_, j): P => [a[0] + ((b[0] - a[0]) * j) / n, a[1] + ((b[1] - a[1]) * j) / n]) })
    const curva = (q: P[][]): P[][] => !cono ? q : q.map((p) => parte(p).map(([x, y]): P => { const t = x / Rm, r = up ? Rm + (y - s / 2) : Rm - (y - s / 2); return up ? [r * Math.sin(t), r * Math.cos(t) - Rm] : [r * Math.sin(t), Rm - r * Math.cos(t)] }))
    const e = c.b("espejo") ? (q: P[][]) => q.map((p) => p.map(([x, y]) => [-x, y] as P).reverse()) : (q: P[][]) => q
    const hayF = c.s("figura") !== "ninguna" || !!c.figura, t = c.s("texto"), m = 6
    if (!hayF && !t) noSale("Escribe un texto o elige una figura.")
    const q = hayF ? fotoEn(c, c.s("figura") === "ninguna" ? "corazon" : (c.s("figura") as Figura), 0, t ? s * 0.42 : m, W - 4 * m, t ? s * 0.58 - 2 * m : s - 2 * m) : null
    const tx = t ? c.t(t, { x0: -W / 2 + m * 1.5, x1: W / 2 - m * 1.5, y0: m, y1: hayF ? s * 0.38 : s - m }) : [], dib = q ? firme(c, c.figura && q.lineas.length ? restarC(q.sil, q.lineas) : q.sil) : []
    const sil = curva([rect(-W / 2, 0, W / 2, s)])
    return { piezas: [{ ...c.marca("Vinil", e(sil), [e(curva(tx)), e(curva(dib))]), copias: Math.round(c.n("copias")), tono: "papel" }], avisos: ["Corta a media profundidad, quita lo que sobra y pásalo con cinta de transferencia. Calado sirve de plantilla para pintar o para chorro de arena.", "No cortes con láser vinil de PVC: suelta cloro, que es tóxico y daña la máquina."], datos: [["Franja", `${r1(W)} × ${r1(s)} mm`], ["Forma", cono ? "Curva, para vaso cónico" : "Recta, para vaso parejo"]] }
  },
}

// ───────────────────────── Tarjeta que se abre en 3D ─────────────────────────
const popup: Diseno2D = {
  icono: "M3 20l9-3 9 3M3 20V8l9-3v12M21 20V8l-9-3M8 13h8v5",
  letras: MOLDE("lobster", "Letra"), inicioMaquina: { proceso: "co2", grueso: "0.3" }, grueso: [0.15, 0.6],
  secciones: [
    sec("Tarjeta", [num("ancho", "Ancho", 150, [90, 300]), num("alto", "Alto doblada", 105, [70, 210]), num("pisos", "Pisos que se levantan", 3, [1, 4], { sufijo: "" })], "Queda como un pastel de pisos cuando la abres a la mitad."),
    sec("Dibujo", [txt("texto", "Texto en el primer piso", "Felicidades", 30), op("figura", opcionesFigura(["corazon", "estrella", "flor", "mariposa", "gato", "arbol", "calavera"])), sw("forro", "Con forro de otro color", true)]),
  ],
  hacer: (c) => {
    const W = c.n("ancho"), H = c.n("alto"), n = Math.round(c.n("pisos")), s = 0.3, pisos: { F: number; a: number; b: number; w: number }[] = []
    let F = 0, a = H * (n === 1 ? 0.4 : 0.27), b = H * (n === 1 ? 0.5 : 0.62), w = W * 0.72
    for (let i = 0; i < n; i++) { pisos.push({ F, a, b, w }); F += a; b *= 0.66; a *= 0.86; w *= 0.7 }
    const ult = pisos[n - 1], sil = rect(-W / 2, -H, W / 2, H), hF = Math.min(ult.b * 0.86, ult.w * 0.8, H * 0.92 - (ult.F + ult.a)), y1 = ult.F + ult.a - ult.b
    if (hF < 7) noSale("La figura queda muy chica: haz la tarjeta más grande o con menos pisos.")
    // en cada piso: dos cortes a los lados; se dobla en la pared, en la orilla del escalón y en el piso
    const cortes = pisos.flatMap((p) => [-1, 1].map((q) => rect(q * p.w / 2 - s / 2, p.F - p.b, q * p.w / 2 + s / 2, p.F + p.a)))
    const fg = entera(c, figura(c.s("figura") as Figura, 0, y1 + hF / 2 - hF * 0.03, ult.w * 0.8, hF * 1.0)).slice(0, 1), k = caja(fg), firmeF = entera(c, unirC([...fg, rect(-Math.max(3, (k.x1 - k.x0) * 0.16), y1 - 0.5, Math.max(3, (k.x1 - k.x0) * 0.16), y1 + hF * 0.3)])).slice(0, 1), figA = restarC(firmeF, [rect(-W, -3 * H, W, y1)])
    const raja = restarC(desplazarC(figA, s), [...figA, rect(-W, -3 * H, W, y1 + 0.05)]), bf = caja(figA.map((p) => p.filter(([, y]) => y < y1 + 0.2)))
    const texto = c.t(c.s("texto"), { x0: -pisos[0].w * 0.42, x1: pisos[0].w * 0.42, y0: -pisos[0].b + pisos[0].a * 0.2, y1: -pisos[0].b + pisos[0].a * 0.8 })
    const corte = restarC([sil], [...cortes, ...raja]), dob: P[][] = []
    const linea = (y: number, x0: number, x1: number) => { if (x1 - x0 > 1) dob.push([[x0, y], [x1, y]]) }
    // el doblez del centro sólo va donde no hay escalón
    linea(0, -W / 2, -pisos[0].w / 2); linea(0, pisos[0].w / 2, W / 2)
    pisos.forEach((p, i) => {
      const sig = pisos[i + 1], x = p.w / 2, corta = (y: number) => { if (sig) { linea(y, -x, -sig.w / 2); linea(y, sig.w / 2, x) } else linea(y, -x, x) }
      corta(p.F + p.a); linea(p.F - p.b, -x, x)
      if (i === n - 1) { linea(y1, -x, bf.x0); linea(y1, bf.x1, x) } else linea(p.F + p.a - p.b, -x, x)
    })
    // así se ve abierta en escuadra
    const e = c.e, aj: Ajena[] = [{ corte: [rect(-W / 2, 0, W / 2, H)], grueso: e, en: [acostada(0, -H, 0)], tono: "papel" }, { corte: [rect(-W / 2, 0, W / 2, H)], grueso: e, en: [deFrente(0, 0, 0)], tono: "papel" }]
    // el piso de cada escalón es la cubierta del anterior: alto acumulado y salida
    let z = 0
    for (const [i, p] of pisos.entries()) { aj.push({ corte: [rect(-p.w / 2, 0, p.w / 2, p.a)], grabado: i ? [] : moverC(texto, 0, p.b), grueso: e, en: [deFrente(0, -p.b, z)], tono: i % 2 ? "acento" : "frente" }, { corte: [rect(-p.w / 2, 0, p.w / 2, p.b)], grueso: e, en: [acostada(0, -p.b, z + p.a)], tono: "papel" }); if (i === n - 1) aj.push({ corte: moverC(figA, 0, -y1), grueso: e, en: [deFrente(0, -p.b, z + p.a)], tono: "acento" }); z += p.a }
    const piezas: Pieza2D[] = [{ nombre: "Tarjeta", corte, grabado: restarC(texto, restarC([rect(-W, -2 * H, W, 2 * H)], corte)), doblez: dob, tono: "papel" }]
    if (c.b("forro")) piezas.push({ nombre: "Forro", corte: [rect(-W / 2 - 3, -H - 3, W / 2 + 3, H + 3)], doblez: [[[-W / 2 - 3, 0], [W / 2 + 3, 0]]], tono: "acento" })
    return { piezas, ajenas: aj, avisos: ["Marca los dobleces a baja potencia, empuja cada piso hacia ti y cierra la tarjeta para asentarlos. El forro se pega atrás, sin poner pegamento en los pisos."], datos: [["Doblada", `${r1(W)} × ${r1(H)} mm`]] }
  },
}

// ───────────────────────── Sobre y etiqueta ─────────────────────────
const sobre: Diseno2D = {
  icono: "M3 6h18v12H3zM3 6l9 7 9-7",
  letras: DOS_LETRAS, inicioMaquina: { proceso: "co2", grueso: "0.3" }, grueso: [0.1, 3],
  secciones: [
    sec("Pieza", [op("modelo", [["sobre", "Sobre"], ["etiqueta", "Etiqueta colgante"]], { columnas: 2, pone: { sobre: { ancho: "180", alto: "130", copias: "1" }, etiqueta: { ancho: "50", alto: "90", copias: "12" } } }), num("ancho", "Ancho", 180, [30, 330]), num("alto", "Alto", 130, [30, 330]), num("copias", "Copias", 1, [1, 200], { sufijo: "" })], "En el sobre pon la medida de tu tarjeta; se le dejan 3 mm de aire."),
    sec("Dibujo", [txt("texto", "Texto", "Ana y Luis", 40), txt("abajo", "Segundo renglón", "20 de mayo 2027", 40), op("figura", [["ninguna", "Sin figura"], ...FIGURAS], { ini: "corazon" }), op("punta", [["recortada", "Esquinas cortadas"], ["arco", "Arco"], ["redondeada", "Redondeada"]], { si: (v) => v.modelo === "etiqueta" })]),
  ],
  hacer: (c) => {
    const n = Math.round(c.n("copias")), F = c.s("figura")
    if (c.s("modelo") === "etiqueta") {
      const W = c.n("ancho"), H = c.n("alto"), p = c.s("punta"), k = W * 0.24, d = c.d(4), sil: P[][] = p === "recortada" ? [[[-W / 2, 0], [W / 2, 0], [W / 2, H - k], [W / 2 - k, H], [-W / 2 + k, H], [-W / 2, H - k]]] : placa(p as Forma, W, H), yH = H - Math.max(d, W * 0.13), y1 = yH - d - 3, hay = F !== "ninguna"
      if (y1 < 15) noSale("La etiqueta es muy chica.")
      const tx = [c.t(c.s("abajo"), { x0: -W * 0.38, x1: W * 0.38, y0: y1 * 0.1, y1: y1 * 0.2 }, 2), c.t(c.s("texto"), { x0: -W * 0.42, x1: W * 0.42, y0: y1 * 0.28, y1: hay ? y1 * 0.55 : y1 * 0.8 }), hay ? firme(c, figura(F as Figura, 0, y1 * 0.78, W * 0.5, y1 * 0.34)) : []]
      return { piezas: [{ ...c.marca("Etiqueta", restarC(sil, [circulo(0, yH, d / 2, 32)]), tx), copias: n, en: [deFrente(0, 0, 0)], tono: "papel" }], datos: [["Etiqueta", `${r1(W)} × ${r1(H)} mm`], ["Total", String(n)]] }
    }
    const W = c.n("ancho") + 3, H = c.n("alto") + 3, sol = H * 0.55, lat = Math.min(W * 0.32, H * 0.5), aba = H * 0.72, r = Math.min(8, H * 0.08)
    if (Math.min(W, H) < 53) noSale("El sobre es muy chico: hazlo de 50 mm o más.")
    if (c.e > 0.8) noSale("Para un sobre usa papel o cartulina de menos de 0.8 mm.")
    const cuerpo = redondear(unirC([rect(0, 0, W, H), ([[2, H - 0.5], [W - 2, H - 0.5], [W / 2 + r * 2, H + sol], [W / 2 - r * 2, H + sol]]), ([[8, 0.5], [6 + 14, -aba], [W - 20, -aba], [W - 8, 0.5]]), ([[0.5, 4], [0.5, H - 4], [-lat, H * 0.72], [-lat, H * 0.28]]), ([[W - 0.5, 4], [W + lat, H * 0.28], [W + lat, H * 0.72], [W - 0.5, H - 4]])]), 2)
    const tx = [c.t(c.s("texto"), { x0: W * 0.15, x1: W * 0.85, y0: H * 0.42, y1: H * 0.64 }), c.t(c.s("abajo"), { x0: W * 0.25, x1: W * 0.75, y0: H * 0.28, y1: H * 0.36 }, 2), F !== "ninguna" ? firme(c, figura(F as Figura, W / 2, H + sol * 0.6, H * 0.18, H * 0.18)) : []]
    return { piezas: [{ ...c.marca("Sobre", cuerpo, tx), doblez: [[[2, H], [W - 2, H]], [[8, 0], [W - 8, 0]], [[0, 4], [0, H - 4]], [[W, 4], [W, H - 4]]], copias: n, en: [deFrente(0, 0, 0)], tono: "papel" }], avisos: ["Dobla primero los lados, luego la solapa de abajo con pegamento sólo en las orillas."], datos: [["Le cabe", `${r1(W - 3)} × ${r1(H - 3)} mm`]] }
  },
}

// ───────────────────────── Piel ─────────────────────────
/** Agujeros de costura repartidos en una línea abierta. */
function puntadas(linea: P[], paso: number, d: number): P[][] {
  const L = linea.slice(1).map((p, i) => Math.hypot(p[0] - linea[i][0], p[1] - linea[i][1])), T = L.reduce((a, b) => a + b, 0), n = Math.max(1, Math.round(T / paso))
  return Array.from({ length: n + 1 }, (_, i) => { let s = (T * i) / n, k = 0; while (k < L.length - 1 && s > L[k]) s -= L[k++]; const t = L[k] ? s / L[k] : 0; return circulo(linea[k][0] + (linea[k + 1][0] - linea[k][0]) * t, linea[k][1] + (linea[k + 1][1] - linea[k][1]) * t, d / 2, 16) })
}
const costura = (): ReturnType<typeof sec> => sec("Costura", [num("paso", "Entre puntadas", 5, [3, 10]), num("hilo", "Agujero", 1.2, [0.8, 3]), num("margen", "De la orilla a la costura", 4, [2.5, 10])], "Los agujeros quedan iguales en las dos piezas, así que coinciden al coser.")
const AVISO_PIEL = "Usa piel natural curtida al vegetal. No cortes con láser vinipiel ni piel sintética con PVC: sueltan cloro. La piel curtida al cromo también suelta humos dañinos."

const cartera: Diseno2D = {
  icono: "M3 6h18v13H3zM12 6v13M5 10h5M14 10h5M5 13h5M14 13h5",
  letras: MOLDE("lobster", "Letra"), inicioMaquina: { proceso: "co2", grueso: "1.5" }, grueso: [0.6, 3],
  secciones: [
    sec("Pieza", [op("modelo", [["cartera", "Cartera de doblar"], ["tarjetero", "Tarjetero"]], { columnas: 2 }), num("bolsas", "Bolsas para tarjetas por lado", 2, [1, 4], { sufijo: "" }), txt("texto", "Iniciales o nombre", "S. R.", 24)], "Hecha para tarjetas de 86 × 54 mm y billetes mexicanos."),
    costura(),
  ],
  hacer: (c) => {
    const m = c.n("margen"), d = c.d(c.n("hilo")), paso = Math.max(c.n("paso"), d + 1.6 * c.m.minimo), n = Math.round(c.n("bolsas")), e = c.e, r = 6
    if (m < d / 2 + c.m.minimo) noSale("La costura queda muy pegada a la orilla: súbele a la distancia.")
    const w = 86 + 4 + 2 * m + d, muesca = (x: number, y: number) => circulo(x, y, 9, 40)
    if (c.s("modelo") === "tarjetero") {
      const H = 54 + 10 + 2 * m + (n - 1) * 9, orilla = (h: number): P[] => [[m, h - m], [m, m], [w - m, m], [w - m, h - m]], cose = puntadas(orilla(H), paso, d), piezas: Pieza2D[] = []
      const cap = (h: number) => cose.filter((p) => caja([p]).y1 < h - c.m.minimo)
      piezas.push({ nombre: "Atrás", corte: restarC(redondear([rect(0, 0, w, H)], r), cose), en: [deFrente(0, 0, 0)] })
      for (let i = 0; i < n; i++) { const h = H - 12 - i * 9; piezas.push({ ...c.marca(i === n - 1 ? "Bolsa del frente" : `Bolsa ${i + 1}`, restarC(redondear([rect(0, 0, w, h)], r), [...cap(h), ...(i === n - 1 ? [muesca(w / 2, h + 2)] : [])]), i === n - 1 ? [c.t(c.s("texto"), { x0: w * 0.25, x1: w * 0.75, y0: h * 0.25, y1: h * 0.55 })] : []), en: [deFrente(0, -e * (i + 1), 0)], tono: i % 2 ? "frente" : "acento" }) }
      return { piezas, avisos: [AVISO_PIEL], datos: [["Tarjetero", `${r1(w)} × ${r1(H)} mm`]] }
    }
    const H = 95, W = 2 * w + 8 + 2 * e, sil = redondear([rect(0, 0, W, H)], r), u = puntadas([[m, H - m], [m, m], [w - m * 0.2, m]], paso, d), espejo = (q: P[][]) => q.map((p) => p.map(([x, y]) => [W - x, y] as P).reverse()), ext = [...u, ...espejo(u)], piezas: Pieza2D[] = []
    piezas.push({ ...c.marca("Exterior", restarC(sil, ext), [c.t(c.s("texto"), { x0: W - w * 0.62, x1: W - w * 0.12, y0: H * 0.14, y1: H * 0.3 })]), en: [deFrente(0, 0, 0)] })
    // cada bolsa sube menos que la de atrás
    for (let i = 0; i < n; i++) { const h = H - 12 - i * 13, b = restarC(redondear([rect(0, 0, w, h)], 3), [...u.filter((p) => caja([p]).y1 < h - c.m.minimo && caja([p]).x1 < w - c.m.minimo), ...(i === n - 1 ? [muesca(w / 2, h + 3)] : [])]); piezas.push({ nombre: `Bolsa ${i + 1}`, corte: b, en: [deFrente(0, -e * (i + 1), 0)], tono: i % 2 ? "frente" : "acento" }, { nombre: `Bolsa ${i + 1} derecha`, corte: espejo(b), en: [deFrente(0, -e * (i + 1), 0)], tono: i % 2 ? "frente" : "acento" }) }
    return { piezas, avisos: [AVISO_PIEL, "Adelgaza la piel donde se juntan las bolsas para que no quede gruesa. El nombre va por la cara de afuera: voltea esa pieza."], datos: [["Abierta", `${r1(W)} × ${r1(H)} mm`], ["Tarjetas", `${2 * n} bolsas`]] }
  },
}

const piel: Diseno2D = {
  icono: "M8 3h8v12l-4 6-4-6zM12 6v.01M4 12h2M18 12h2",
  letras: MOLDE("lobster", "Letra"), inicioMaquina: { proceso: "co2", grueso: "3" }, grueso: [1, 5],
  secciones: [
    sec("Pieza", [op("modelo", [["llavero", "Llavero"], ["correa", "Correa o cinturón"], ["funda", "Funda para herramienta"]], { columnas: 1, pone: { llavero: { copias: "6" }, correa: { copias: "1" }, funda: { copias: "1" } } }), txt("texto", "Texto", "Firulais", 30), num("copias", "Copias", 6, [1, 100], { sufijo: "" })]),
    sec("Llavero", [num("lw", "Ancho", 32, [18, 80]), num("lh", "Largo", 85, [40, 160])], undefined, (v) => v.modelo === "llavero"),
    sec("Correa", [num("largo", "Largo de cuello o cintura", 400, [150, 1300]), num("cw", "Ancho", 25, [10, 60]), num("hoyos", "Agujeros de ajuste", 7, [3, 15], { sufijo: "" })], "Se le suma lo de la hebilla y la punta.", (v) => v.modelo === "correa"),
    sec("Funda", [num("fw", "Ancho de la herramienta", 45, [15, 200]), num("fh", "Alto que tapa", 140, [40, 350]), num("fg", "Grueso de la herramienta", 6, [1, 40])], undefined, (v) => v.modelo === "funda"),
    { ...costura(), si: (v) => v.modelo === "funda" },
  ],
  hacer: (c) => {
    const n = Math.round(c.n("copias")), mod = c.s("modelo"), t = c.s("texto"), min = c.m.minimo
    if (mod === "llavero") {
      const w = c.n("lw"), h = c.n("lh"), d = c.d(6), sil = entera(c, unirFiguras([elipse(0, w * 0.62, w / 2, w * 0.62), [[-w / 2, w * 0.62], [w / 2, w * 0.62], [w * 0.28, h - w * 0.28], [-w * 0.28, h - w * 0.28]], circulo(0, h - w * 0.28, w * 0.28, 48)]))
      if (h < w * 1.4 || w * 0.28 < d / 2 + min) noSale("El llavero es muy corto o muy angosto para la argolla.")
      const giro = c.t(t, { x0: w * 0.3, x1: h - w * 0.62, y0: -w * 0.2, y1: w * 0.2 }).map((p) => p.map(([x, y]) => [-y, x] as P))
      return { piezas: [{ ...c.marca("Llavero", restarC(sil, [circulo(0, h - w * 0.28, d / 2, 32)]), [giro]), copias: n, en: [deFrente(0, 0, 0)] }], avisos: [AVISO_PIEL], datos: [["Llavero", `${r1(w)} × ${r1(h)} mm`]] }
    }
    if (mod === "correa") {
      const W = c.n("cw"), L = c.n("largo"), k = Math.round(c.n("hoyos")), p = 25, d = c.d(Math.min(5, W * 0.16)), hebilla = 60, punta = Math.max(110, ((k - 1) / 2) * p + W * 0.6 + d), T = hebilla + L + punta, dr = c.d(4), sil: P[] = [[0, 0], [T - W * 0.8, 0], ...bez([T - W * 0.8, 0], [T - W * 0.3, 0], [T, W * 0.25], [T, W / 2], 12), ...bez([T, W / 2], [T, W * 0.75], [T - W * 0.3, W], [T - W * 0.8, W], 12), [0, W]]
      if ((k - 1) * p > L * 0.8) noSale("No caben tantos agujeros en ese largo.")
      const cx = hebilla + L, ajuste = Array.from({ length: k }, (_, i) => circulo(cx - ((k - 1) / 2 - i) * p, W / 2, d / 2, 32)), gw = Math.min(6, W * 0.3), rx = [12, 48].flatMap((x) => [0.25, 0.75].map((q) => circulo(x, W * q, dr / 2, 24)))
      if (W / 2 - dr / 2 < min * 1.5) noSale("La correa es muy angosta para tu máquina.")
      const a = hebilla + 40, z = cx - ((k - 1) / 2) * p - 25
      const tx = z - a > 40 ? c.t(t, { x0: a, x1: z, y0: W * 0.2, y1: W * 0.8 }) : []
      if (!tx.length && t) c.avisa("El texto no cabe en la correa y se quitó.")
      return { piezas: [{ ...c.marca("Correa", restarC([sil], [...ajuste, ...rx, ...redondear([rect(22, W / 2 - gw / 2, 38, W / 2 + gw / 2)], gw * 0.45)]), [tx]), copias: n, en: [deFrente(0, 0, 0)] }], avisos: [AVISO_PIEL, "La ranura es para la hebilla: dobla esa punta y fíjala con dos remaches."], datos: [["Correa", `${r1(T)} × ${r1(W)} mm`]] }
    }
    const m = c.n("margen"), d = c.d(c.n("hilo")), paso = Math.max(c.n("paso"), d + 1.6 * min), W = c.n("fw") + c.n("fg") * 1.1 + 2 * (m + d) + 4, H = c.n("fh") + m + 6, r = Math.min(W * 0.28, H * 0.3), e = c.e
    if (m < d / 2 + min) noSale("La costura queda muy pegada a la orilla: súbele a la distancia.")
    const forma = (h: number) => unirFiguras([rect(0, r, W, h), rect(r, 0, W - r, r + 1), circulo(r, r, r, 64), circulo(W - r, r, r, 64)]), ri = r - m, arco = (cx: number, g0: number): P[] => Array.from({ length: 13 }, (_, i) => { const g = g0 + (i * Math.PI) / 24; return [cx + ri * Math.cos(g), r + ri * Math.sin(g)] as P })
    if (ri < 1) noSale("La funda es muy angosta para esa costura.")
    const cose = puntadas([[m, H - 4 - m], ...arco(r, Math.PI), ...arco(W - r, 1.5 * Math.PI), [W - m, H - 4 - m]], paso, d), cinto = 55, lw = Math.min(W * 0.55, 45), atras = unirC([...forma(H), rect(W / 2 - lw / 2, H - 1, W / 2 + lw / 2, H + 2 * cinto + 20)]), rem = [-1, 1].flatMap((s) => [H + 2 * cinto + 10, H - 14].map((y) => circulo(W / 2 + s * lw * 0.28, y, c.d(4) / 2, 24)))
    return { piezas: [{ nombre: "Atrás", corte: restarC(atras, [...cose, ...rem]), copias: n, en: [deFrente(0, 0, 0)] }, { ...c.marca("Frente", restarC(forma(H), cose), [c.t(t, { x0: W * 0.2, x1: W * 0.8, y0: H * 0.4, y1: H * 0.62 })]), copias: n, en: [deFrente(0, -e, 0)], tono: "acento" }], avisos: [AVISO_PIEL, "La lengüeta de atrás se dobla hacia abajo y se remacha para pasar el cinturón. Para algo con filo, mete una tira de piel en la orilla de la costura."], datos: [["Funda", `${r1(W)} × ${r1(H)} mm`]] }
  },
}

// ───────────────────────── Costura de tela ─────────────────────────
const tela: Diseno2D = {
  icono: "M6 8h12l1 13H5zM9 8V6a3 3 0 0 1 6 0v2",
  letras: MOLDE("lobster", "Letra"), inicioMaquina: { proceso: "co2", grueso: "0.5" }, plana: true, grueso: [0.1, 3],
  secciones: [
    sec("Patrón", [op("modelo", [["bolsa", "Bolsa de mandado"], ["cojin", "Funda de cojín"], ["mandil", "Mandil con bolsa"]], { columnas: 1, pone: { bolsa: { ancho: "380", alto: "420" }, cojin: { ancho: "450", alto: "450" }, mandil: { ancho: "700", alto: "850" } } }), num("ancho", "Ancho ya cosido", 380, [150, 1000]), num("alto", "Alto ya cosido", 420, [150, 1100]), num("costura", "Para la costura", 10, [5, 25]), sw("marcas", "Marcar por dónde se cose", true)]),
    sec("Dibujo", [txt("texto", "Texto (opcional)", "Hecho en casa", 30), op("figura", [["ninguna", "Sin figura"], ...FIGURAS], { ini: "ninguna" })], "Sale en la capa de grabado: en algodón marca suave, o úsalo como guía para bordar o pintar."),
  ],
  hacer: (c) => {
    const W = c.n("ancho"), H = c.n("alto"), s = c.n("costura"), mod = c.s("modelo"), cose = c.b("marcas"), F = c.s("figura"), dob = 30
    const dibujo = (cx: number, cy: number, w: number, h: number) => { const hay = F !== "ninguna", t = c.s("texto"); return [t ? c.t(t, { x0: cx - w / 2, x1: cx + w / 2, y0: cy - h / 2, y1: hay ? cy - h * 0.05 : cy + h / 2 }) : [], hay ? figura(F as Figura, cx, t ? cy + h * 0.28 : cy, w * 0.8, t ? h * 0.44 : h) : []] }
    // la línea de costura va por dentro del corte
    const guia = (x0: number, y0: number, x1: number, y1: number): P[][] => cose ? [[[x0, y1], [x0, y0], [x1, y0], [x1, y1]]] : []
    if (mod === "bolsa") {
      const w = W + 2 * s, h = H + s + dob, asa = 60 + 2 * s
      return { piezas: [{ ...c.marca("Cara", [rect(0, 0, w, h)], dibujo(w / 2, s + H * 0.45, W * 0.66, H * 0.34)), copias: 1, lineas: [...guia(s, s, w - s, h), ...(cose ? [[[0, h - dob], [w, h - dob]] as P[]] : [])], tono: "tela" }, { nombre: "Cara de atrás", corte: [rect(0, 0, w, h)], lineas: [...guia(s, s, w - s, h), ...(cose ? [[[0, h - dob], [w, h - dob]] as P[]] : [])], tono: "tela" }, { nombre: "Asa", corte: [rect(0, 0, 600, asa)], copias: 2, lineas: cose ? [[[0, asa / 2], [600, asa / 2]]] : [], tono: "tela" }], avisos: ["Dobla las asas a lo largo antes de coserlas. Corta la tela lavada, porque encoge."], datos: [["Bolsa", `${r1(W)} × ${r1(H)} mm`]] }
    }
    if (mod === "cojin") {
      const w = W + 2 * s, h = H + 2 * s, a = H * 0.6 + s + dob
      return { piezas: [{ ...c.marca("Frente", [rect(0, 0, w, h)], dibujo(w / 2, h / 2, W * 0.66, H * 0.36)), lineas: cose ? [[[s, s], [w - s, s], [w - s, h - s], [s, h - s], [s, s]]] : [], tono: "tela" }, { nombre: "Solapa de atrás", corte: [rect(0, 0, w, a)], copias: 2, lineas: cose ? [...guia(s, s, w - s, a), [[0, a - dob], [w, a - dob]]] : [], tono: "tela" }], avisos: ["Las dos solapas se enciman atrás, sin cierre: por ahí entra el relleno."], datos: [["Cojín", `${r1(W)} × ${r1(H)} mm`]] }
    }
    const w = W + 2 * s, h = H + 2 * s, pe = Math.max(120, W * 0.4) / 2, sisa = h * 0.62, bw = W * 0.5, bh = Math.min(H * 0.24, 220)
    const lado: P[] = [[w / 2, 0], [w / 2, sisa], ...bez([w / 2, sisa], [w / 2 - (w / 2 - pe) * 0.55, sisa], [pe + s, sisa + (h - sisa) * 0.35], [pe + s, h], 26)], mandil: P[] = [...lado, ...[...lado].reverse().map(([x, y]) => [-x, y] as P)]
    return { piezas: [{ ...c.marca("Mandil", [mandil], dibujo(0, sisa + (h - sisa) * 0.52, pe * 1.35, (h - sisa) * 0.4)), lineas: cose ? [[[-bw / 2, sisa * 0.45 + bh], [-bw / 2, sisa * 0.45], [bw / 2, sisa * 0.45], [bw / 2, sisa * 0.45 + bh]]] : [], tono: "tela" }, { nombre: "Bolsa", corte: redondear([rect(0, 0, bw + 2 * s, bh + s + dob)], 6), lineas: [...guia(s, s, bw + s, bh + s + dob)], tono: "tela" }, { nombre: "Tira", corte: [rect(0, 0, 700, 30 + 2 * s)], copias: 3, tono: "tela" }], avisos: ["Las tres tiras son una para el cuello y dos para la cintura."], datos: [["Mandil", `${r1(W)} × ${r1(H)} mm`]] }
  },
}

// ───────────────────────── Aretes y dijes ─────────────────────────
const aretes: Diseno2D = {
  icono: "M8 3a2 2 0 1 0 .01 0M8 7l-4 8a4 4 0 1 0 8 0zM17 5a1.500 1.500 0 1 0 .01 0M17 8l-3 6 3 5 3-5z",
  letras: MOLDE("lobster", "Letra"), inicioMaquina: { proceso: "co2", grueso: "3" }, plana: true, grueso: [0.5, 6],
  secciones: [
    sec("Modelo", [op("modelo", [["figura", "Figura"], ["gota", "Gota calada"], ["aro", "Aro con figura"], ["nombre", "Dije con nombre"]], { columnas: 2, pone: { figura: { alto: "38" }, gota: { alto: "55" }, aro: { alto: "45" }, nombre: { alto: "18" } } }), op("figura", FIGURAS, { si: (v) => v.modelo !== "gota" && v.modelo !== "nombre" }), img("foto", "O tu dibujo (fondo liso)", (v) => v.modelo === "figura"), lis("nombres", "Un nombre por renglón", ["Sofía", "Valeria", "Mateo"], 800, (v) => v.modelo === "nombre")]),
    sec("Tamaño", [num("alto", "Alto", 38, [12, 100]), num("barreno", "Agujero de la argolla", 2, [1, 5]), num("pares", "Pares o copias", 10, [1, 200], { sufijo: "" })], "Los aretes salen en pares, uno volteado."),
  ],
  hacer: (c) => {
    const H = c.n("alto"), mod = c.s("modelo"), d = c.d(c.n("barreno")), min = c.m.minimo, ro = d / 2 + Math.max(1.5, 1.3 * min), n = Math.round(c.n("pares")), g = Math.max(H * 0.05, 1.6 * min), hoyo = (x: number, y: number) => circulo(x, y, d / 2, 32), esp = (q: P[][]) => q.map((p) => p.map(([x, y]) => [-x, y] as P).reverse())
    const limpia = (q: P[][]) => entera(c, q).filter((p) => area(p) > 0 || desplazarC([[...p].reverse()], -Math.max(0.3, c.m.fresa / 2 + 0.05)).length > 0)
    if (mod === "nombre") {
      const tt = c.l("nombres", 40); if (!tt.length) noSale("Escribe al menos un nombre.")
      const tx = c.parejos(tt, tt.map(() => ({ x0: 0, x1: H * 6, y0: 0, y1: H })))
      return { piezas: tt.map((t, i) => {
        // las letras se engordan tantito y una barra une las que no se tocan
        const q = desplazarC(tx[i], Math.max(0.25, min * 0.35)), k = caja(q); let s = entera(c, q)
        if (exteriores(q).length > 1 || caja(s).x1 - caja(s).x0 < (k.x1 - k.x0) * 0.95) { const y = k.y0 + (k.y1 - k.y0) * 0.24; s = unirC([...q, rect(k.x0 + 1, y - g / 2, k.x1 - 1, y + g / 2)]) }
        // los puntos y acentos sueltos se amarran con un puente
        for (let v = 0; v < 6 && exteriores(s).length > 1; v++) { const [, ...r] = exteriores(s).sort((x, y) => area(y) - area(x)), b = caja([r[0]]), cx = (b.x0 + b.x1) / 2; s = unirC([...s, rect(cx - g / 2, k.y0 + (k.y1 - k.y0) * 0.24, cx + g / 2, (b.y0 + b.y1) / 2)]) }
        const ys = (x: number) => { const col = restarC(s, restarC([rect(-999, -999, 9999, 999)], [rect(x - 0.6, -99, x + 0.6, 999)])); return col.length ? caja(col).y1 : k.y1 }, x0 = k.x0 + Math.max(ro * 0.4, 1), y0 = ys(x0) + ro * 0.35, oj = circulo(x0, y0, ro, 48)
        const todo = limpia(restarC(unirC([...s, oj]), [hoyo(x0, y0)]))
        return { nombre: t, corte: todo, copias: n, tono: "acento" as const }
      }), datos: [["Dijes", String(tt.length * n)]] }
    }
    let sil: P[][]
    if (mod === "gota") {
      const w = H * 0.62, gota = (k: number): P[] => { const h = H * k, a = w * k, m: P[] = bez([0, h], [a * 0.08, h * 0.72], [a / 2, h * 0.5], [a / 2, h * 0.3], 22), b = bez([a / 2, h * 0.3], [a / 2, h * 0.02], [a * 0.22, 0], [0, 0], 16), der = [...m, ...b.slice(1)]; return [...der, ...der.slice(1, -1).reverse().map(([x, y]) => [-x, y] as P)].reverse() }
      const base = [gota(1)], dentro = desplazarC(base, -g), radios = engrosar(Array.from({ length: 7 }, (_, i) => { const t = Math.PI * (0.08 + (i * 0.84) / 6); return [[0, H * 0.1], [H * Math.cos(t), H * 0.1 + H * Math.sin(t)]] as P[] }), g * 0.8), nudo = circulo(0, H * 0.1, H * 0.09, 40), aro = restarC([circulo(0, H * 0.1, H * 0.34 + g * 0.4, 80)], [circulo(0, H * 0.1, H * 0.34 - g * 0.4, 80)])
      const r = Math.max(0.35, c.m.fresa / 2 + 0.05, min * 0.4), hue = desplazarC(desplazarC(restarC(dentro, unirC([...radios, nudo, ...aro])), -r), r).filter((p) => area(p) > min * min)
      sil = restarC(base, hue)
    } else if (mod === "aro") {
      const f = figura(c.s("figura") as Figura, 0, H / 2, H * 0.72, H * 0.72), aro = restarC([circulo(0, H / 2, H / 2, 120)], [circulo(0, H / 2, H / 2 - g, 120)]), b = caja(f)
      // la figura cuelga de arriba y se apoya abajo
      sil = unirC([...f, ...aro, rect(-g / 2, H / 2, g / 2, H - g / 2), rect(-g / 2, g / 2, g / 2, b.y0 + (b.y1 - b.y0) * 0.3)])
    } else sil = fotoEn(c, c.s("figura") as Figura, 0, 0, H * 1.4, H).sil
    sil = entera(c, sil)
    if (!sil.length) noSale("La figura quedó muy chica: hazla más grande.")
    // la argolla va arriba, donde la figura es más alta cerca del centro
    const k = caja(sil), xm = (k.x0 + k.x1) / 2, corte = restarC(sil, restarC([rect(-999, -999, 999, 999)], [rect(xm - ro * 0.5, -99, xm + ro * 0.5, 999)])), y = (corte.length ? caja(corte).y1 : k.y1) + ro * (mod === "aro" ? 0.2 : 0.3), todo = limpia(restarC(unirC([...sil, circulo(xm, y, ro, 48)]), [hoyo(xm, y)]))
    return { piezas: [{ nombre: "Izquierdo", corte: todo, copias: n, tono: "acento" }, { nombre: "Derecho", corte: esp(todo), copias: n, tono: "acento" }], avisos: ["Usa ganchos de acero quirúrgico o plata para que no irriten la piel."], datos: [["Cada uno", `${r1(k.x1 - k.x0)} × ${r1(caja(todo).y1 - caja(todo).y0)} mm`], ["Pares", String(n)]] }
  },
}

export const PAPEL: Record<string, Diseno2D> = { calcomanias, "vinil-vasos": vasos, "tarjeta-3d": popup, "sobre-etiqueta": sobre, "cartera-piel": cartera, "llavero-correa-funda": piel, "patron-tela": tela, "aretes-dijes": aretes, ...PARCHES }
