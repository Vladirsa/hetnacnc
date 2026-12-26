// Diseños 2D › Recuerdo y religión. Puros (sin DOM), en mm.
import type { P } from "../geo2d"
import { bez, caja, circulo, corazon, desplazarC, engrosar, estrella, moverC, rect, restarC, unirFiguras } from "../poligonos"
import { barrenos, casita, enPared, entera, filete, firme, type Forma, fotoEn, opForma, placa } from "./comunes"
import { cruzSombra } from "./cruzSombra"
import { type Figura, elipse, figura } from "./figuras"
import { type Diseno2D, DOS_LETRAS, MOLDE, type Pieza2D, conPie, img, lis, noSale, num, op, r1, sec, sw, txt } from "./kit"
import { deFrente } from "./solido"

const SIMBOLOS: [string, string][] = [["cruz", "Cruz"], ["paloma", "Paloma"], ["caliz", "Cáliz"], ["corazon", "Corazón"], ["flor", "Flor"], ["estrella", "Estrella"]]
/** Símbolo centrado en (cx, cy) dentro de w × h. */
function simbolo(id: string, cx: number, cy: number, w: number, h: number): P[][] {
  if (id === "caliz") {
    const k = Math.min(w / 60, h / 100), m: P[] = [[24, 62], ...bez([22, 40], [18, 30], [8, 28], [4, 26], 10), [4, 14], ...bez([6, 9], [12, 7], [18, 6], [18, 0], 8)]
    const copa: P[] = [...[...m].reverse(), ...m.map(([x, y]) => [-x, y] as P)]
    return moverC([copa, circulo(0, 82, 15, 60)].map((p) => p.map(([x, y]) => [x * k, (y - 48) * k] as P)), cx, cy)
  }
  return figura(({ paloma: "pajaro" } as Record<string, Figura>)[id] ?? (id as Figura), cx, cy, w, h)
}

// ───────────────────────── Placa conmemorativa ─────────────────────────
const conmemorativa: Diseno2D = {
  icono: "M5 4h14v16H5zM12 6v4M10.500 7.500h3M8 13h8M9 16h6",
  letras: DOS_LETRAS, inicioMaquina: { proceso: "co2", grueso: "6" }, caladoOpcional: () => true, plana: true, grueso: [0.7, 19],
  secciones: [
    sec("Texto", [txt("arriba", "Arriba", "En memoria de", 50), txt("nombre", "Nombre (/ = otro renglón)", "José Rivera / Hernández", 60), txt("fechas", "Fechas", "1948 - 2026", 40), txt("frase", "Frase (/ = otro renglón)", "Tu familia / te recuerda siempre", 90), op("simbolo", [["ninguno", "Ninguno"], ...SIMBOLOS], { ini: "cruz" })], "También sirve para inauguraciones y reconocimientos: cambia los textos y quita el símbolo."),
    sec("Placa", [opForma(["clasica", "arco", "recta", "ovalada"]), num("ancho", "Ancho", 300, [120, 900]), num("alto", "Alto", 300, [120, 900]), num("tornillo", "Barreno (0 = sin barrenos)", 6, [0, 14])]),
  ],
  hacer: (c) => {
    const W = c.n("ancho"), H = c.n("alto"), forma = c.s("forma") as Forma, d = c.n("tornillo") > 0 ? c.d(c.n("tornillo")) : 0, sil = placa(forma, W, H), M = W * (forma === "ovalada" ? 0.17 : 0.11) + d * 0.5, hoyos = d ? barrenos(c, forma, W, H, "4", d, Math.max(d * 1.3, Math.min(W, H) * 0.05 + d / 2)) : [], hay = c.s("simbolo") !== "ninguno"
    const y0 = H * (forma === "ovalada" ? 0.16 : 0.09), y1 = H * (forma === "ovalada" ? 0.86 : forma === "arco" ? 0.9 : 0.91), h = y1 - y0, z = (a: number, b: number, k = 0) => ({ x0: -W / 2 + M + k * W, x1: W / 2 - M - k * W, y0: y0 + h * a, y1: y0 + h * b }), t = hay ? 0.76 : 0.96
    const tx = [c.opcional("La frase", c.t(c.s("frase"), z(0, t * 0.27, 0.05), 2)), c.opcional("Las fechas", c.t(c.s("fechas"), z(t * 0.34, t * 0.45, 0.06), 2)), c.t(c.s("nombre"), z(t * 0.5, t * 0.85)), c.opcional("El texto de arriba", c.t(c.s("arriba"), z(t * 0.9, t, 0.1), 2)), hay ? firme(c, simbolo(c.s("simbolo"), 0, y0 + h * 0.895, W * 0.3, h * 0.19)) : []]
    return { piezas: [c.marca("Placa", restarC(sil, hoyos), tx, filete(c, sil, W * 0.025, hoyos))], avisos: ["A la intemperie usa acero inoxidable, granito compuesto o acrílico: la madera y el MDF se echan a perder."], datos: [["Placa", `${r1(W)} × ${r1(H)} mm`]] }
  },
}

// ───────────────────────── Nicho ─────────────────────────
const nicho: Diseno2D = {
  icono: "M4 11l8-7 8 7M6 10v11h12V10M9 21v-6a3 3 0 0 1 6 0v6M12 6v3M11 7.200h2",
  letras: MOLDE("lobster", "Letra"), inicioMaquina: { proceso: "co2", grueso: "6" }, grueso: [3, 15],
  secciones: [
    sec("Imagen", [num("figura", "Alto de la imagen", 200, [60, 700]), num("ancho", "Ancho de la imagen", 100, [40, 500]), num("fondo", "Fondo por dentro", 110, [40, 500])], "Mide el santo o la foto que va adentro; se le deja aire alrededor."),
    sec("Capilla", [op("simbolo", SIMBOLOS.filter(([i]) => i !== "estrella")), txt("texto", "Texto al pie", "Familia Rivera", 40), sw("aire", "Respiradero atrás", true)]),
  ],
  hacer: (c) => {
    const w = c.n("ancho") + 30, X = w + 24 + 2 * c.m.minimo, pieH = c.s("texto") ? Math.max(20, X * 0.17) : Math.max(8, 3 * c.m.minimo), A = Math.max(c.n("figura") + 25, w * 0.8), Z = pieH + A - w * 0.25, G = X * 0.55
    const k = casita(c, {
      X, Y: c.n("fondo"), Z, G, vuelo: Math.max(12, X * 0.1), pata: 0,
      frente: ({ sil, z0, Hw, W }) => {
        const alto = Math.min(A, Hw - z0 - pieH + w * 0.12), yA = z0 + pieH, rv = Math.min(w, alto) / 2, puerta = unirFiguras([rect(-w / 2, yA, w / 2, yA + alto - rv), elipse(0, yA + alto - rv, w / 2, rv)]), y2 = yA + alto, tam = (Hw + G - y2) * 0.4
        return c.marca("Frente", restarC(sil, puerta), [c.t(c.s("texto"), { x0: -X * 0.42, x1: X * 0.42, y0: z0 + pieH * 0.14, y1: yA - pieH * 0.16 }), tam > 7 ? firme(c, simbolo(c.s("simbolo"), 0, y2 + (Hw + G - y2) * 0.36, W * 0.14, tam)) : []])
      },
      atras: ({ sil, Hw }) => ({ nombre: "Atrás", corte: restarC(sil, c.b("aire") ? [circulo(0, Hw + G * 0.2, Math.max(6, c.m.fresa * 1.5), 40)] : []) }),
    })
    return { piezas: k.piezas, avisos: ["Con veladora de verdad se puede prender: usa vela de led, sobre todo si es de madera."], datos: [["Por fuera", `${r1(k.fuera[0])} × ${r1(k.fuera[1])} × ${r1(k.fuera[2])} mm`], ["Le cabe", `${r1(c.n("ancho"))} × ${r1(c.n("fondo"))} × ${r1(c.n("figura"))} mm`]] }
  },
}

// ───────────────────────── Recuerdo de bautizo o comunión ─────────────────────────
const recuerdo: Diseno2D = {
  icono: "M12 3v12M8 7h8M6 18h12v3H6z",
  letras: DOS_LETRAS, inicioMaquina: { proceso: "co2", grueso: "3" }, grueso: [2, 12],
  secciones: [
    sec("Recuerdo", [op("modelo", [["base", "De pie con base"], ["liston", "Para colgar con listón"]], { columnas: 2, pone: { base: { alto: "110" }, liston: { alto: "80" } } }), op("simbolo", SIMBOLOS), txt("arriba", "Texto", "Mi bautizo", 30), txt("nombre", "Nombre", "Sofía", 30), txt("fecha", "Fecha", "20 de mayo 2027", 40)]),
    sec("Tamaño", [num("alto", "Alto", 110, [50, 300]), num("piezas", "Cuántos recuerdos", 20, [1, 300], { sufijo: "" })]),
  ],
  hacer: (c) => {
    const H = c.n("alto"), W = H * 0.72, n = Math.round(c.n("piezas")), pie = c.s("modelo") === "base", sil = placa("arco", W, H), d = c.d(4), a = Math.max(4, 2 * c.m.minimo), z = (p: number, q: number, k = 0.13) => ({ x0: -W / 2 + W * k, x1: W / 2 - W * k, y0: H * p, y1: H * q }), y1 = pie ? 0.92 : 1 - (d + 2 * a) / H
    const tx = [c.t(c.s("fecha"), z(0.09, 0.15, 0.16), 2), c.t(c.s("nombre"), z(0.2, 0.36)), c.t(c.s("arriba"), z(0.4, 0.48), 2), firme(c, simbolo(c.s("simbolo"), 0, (H * (0.52 + y1)) / 2, W * 0.5, H * (y1 - 0.54)))], raya = filete(c, sil, W * 0.035, [], 0.5)
    if (!pie) return { piezas: [{ ...c.marca("Recuerdo", restarC(sil, [circulo(0, H - a - d / 2, d / 2, 32)]), tx), copias: n, en: [deFrente(0, 0, 0)], tono: "papel" }], datos: [["Recuerdo", `${r1(W)} × ${r1(H)} mm`], ["Total", String(n)]] }
    const p = conPie(c, sil, -W * 0.46, W * 0.46)
    return { piezas: [{ ...c.marca("Recuerdo", p.sil, tx, raya), copias: n, en: [p.lugar], tono: "papel" }, { ...p.base, copias: n }], datos: [["Recuerdo", `${r1(W)} × ${r1(H)} mm`], ["Total", String(n)]] }
  },
}

// ───────────────────────── Vía crucis y cuadros por capas ─────────────────────────
const ESTACIONES = ["Jesús es / condenado a muerte", "Jesús carga / con la cruz", "Jesús cae / por primera vez", "Jesús encuentra / a su Madre", "Simón ayuda / a cargar la cruz", "La Verónica / limpia su rostro", "Jesús cae / por segunda vez", "Jesús consuela / a las mujeres", "Jesús cae / por tercera vez", "Jesús es despojado / de sus vestiduras", "Jesús es clavado / en la cruz", "Jesús muere / en la cruz", "Jesús es bajado / de la cruz", "Jesús es puesto / en el sepulcro"]
const ROMANOS = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII", "XIII", "XIV"]
const capas: Diseno2D = {
  icono: "M12 2v4M12 18v4M2 12h4M18 12h4M5 5l3 3M16 16l3 3M19 5l-3 3M8 16l-3 3M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z",
  letras: DOS_LETRAS, inicioMaquina: { proceso: "co2", grueso: "3" }, grueso: [2, 15],
  secciones: [
    sec("Pieza", [op("modelo", [["capas", "Cuadro por capas con resplandor"], ["viacrucis", "Las 14 estaciones del vía crucis"]], { columnas: 1, pone: { capas: { ancho: "260" }, viacrucis: { ancho: "180" } } }), num("ancho", "Ancho", 260, [100, 700])]),
    sec("Centro", [op("simbolo", [["corazon", "Corazón"], ["cruz", "Cruz"], ["paloma", "Paloma"], ["caliz", "Cáliz"]]), img("foto", "O la silueta de tu imagen (fondo liso)"), num("rayos", "Rayos", 24, [10, 48], { sufijo: "" }), txt("texto", "Texto abajo", "Bendice este hogar", 40)], undefined, (v) => v.modelo === "capas"),
    sec("Estaciones", [lis("titulos", "Un título por renglón", ESTACIONES, 1200)], "Son los títulos de siempre; cámbialos si en tu parroquia se usan otros.", (v) => v.modelo === "viacrucis"),
  ],
  hacer: (c) => {
    const W = c.n("ancho"), e = c.e
    if (c.s("modelo") === "viacrucis") {
      const H = W * 1.25, sil = placa("arco", W, H), filas = c.l("titulos", 14), d = c.d(4), hoyo = [circulo(0, H * 0.94, d / 2, 32)], tx = c.parejos(filas, filas.map(() => ({ x0: -W * 0.42, x1: W * 0.42, y0: H * 0.08, y1: H * 0.24 })), 2), num1 = c.parejos(ROMANOS.slice(0, filas.length), filas.map(() => ({ x0: -W * 0.2, x1: W * 0.2, y0: H * 0.29, y1: H * 0.42 })))
      if (!filas.length) noSale("Escribe los títulos de las estaciones.")
      // la cruz va encima, en otra capa
      const cruz = moverC(figura("cruz", 0, 0, W * 0.5, H * 0.4), 0, H * 0.67)
      return { piezas: filas.flatMap((_, i): Pieza2D[] => { const en = enPared(i, filas.length, W, H), x = en[0]; return [{ ...c.marca(`Estación ${ROMANOS[i]}`, restarC(sil, hoyo), [tx[i], num1[i]], filete(c, sil, W * 0.03, hoyo)), en, tono: "papel" }, { nombre: `Cruz ${ROMANOS[i]}`, corte: cruz, en: x ? [{ ...x, o: [x.o[0], x.o[1] - e, x.o[2]] }] : [], tono: "acento" }] }), datos: [["Estaciones", String(filas.length)], ["Cada una", `${r1(W)} × ${r1(H)} mm`]] }
    }
    const R = W * 0.36, hT = c.s("texto") ? W * 0.16 : 0, H = W * 1.02 + hT, cy = hT + W * 0.51, n = Math.round(c.n("rayos")), sil = placa("arco", W, H)
    const picos = entera(c, [estrella(0, cy, R * 1.22, R * 0.86, n)]), ondas = unirFiguras([circulo(0, cy, R * 0.72, 120), ...Array.from({ length: 14 }, (_, i) => circulo(R * 0.72 * Math.cos((i * Math.PI) / 7), cy + R * 0.72 * Math.sin((i * Math.PI) / 7), R * 0.135, 40))])
    const q = c.figura ? fotoEn(c, "corazon", 0, 0, R * 1.05, R * 1.1) : null, centro = entera(c, q ? moverC(q.sil, 0, cy - q.h / 2) : c.s("simbolo") === "corazon" ? moverC([corazon(0, 0, R * 1.0)], 0, cy - R * 0.02) : simbolo(c.s("simbolo"), 0, cy, R * 1.05, R * 1.1)).slice(0, 1)
    if (!centro.length) noSale("La figura quedó muy chica: haz más grande el cuadro.")
    // el corazón lleva su cruz y sus llamas en una capa más
    const k = caja(centro), llama = (x: number, h: number, w: number): P[] => [...bez([x - w, k.y1 - R * 0.17], [x - w * 1.5, k.y1 + h * 0.4], [x - w * 0.2, k.y1 + h * 0.5], [x, k.y1 + h], 12), ...bez([x, k.y1 + h], [x + w * 0.5, k.y1 + h * 0.4], [x + w * 1.4, k.y1 + h * 0.4], [x + w, k.y1 - R * 0.17], 12)]
    const encima = !q && c.s("simbolo") === "corazon" ? entera(c, unirFiguras([llama(0, R * 0.36, R * 0.13), llama(-R * 0.13, R * 0.18, R * 0.09), llama(R * 0.13, R * 0.18, R * 0.09), rect(-R * 0.2, k.y1 - R * 0.3, R * 0.2, k.y1 - R * 0.15)])).slice(0, 1) : []
    const espinas = encima.length ? c.m.calado ? [] : restarC(engrosar([bez([-R * 0.42, cy + R * 0.02], [-R * 0.14, cy - R * 0.14], [R * 0.14, cy - R * 0.14], [R * 0.42, cy + R * 0.02], 24), bez([-R * 0.42, cy - R * 0.07], [-R * 0.14, cy - R * 0.02], [R * 0.14, cy - R * 0.02], [R * 0.42, cy - R * 0.07], 24)], Math.max(0.8, R * 0.025)), restarC([rect(-W, 0, W, H)], desplazarC(centro, -1))) : []
    return {
      piezas: [
        { ...c.marca("Respaldo", sil, [hT ? c.t(c.s("texto"), { x0: -W * 0.42, x1: W * 0.42, y0: hT * 0.35, y1: hT * 0.92 }) : []], filete(c, sil, W * 0.025)), en: [deFrente(0, 0, 0)] },
        { nombre: "Resplandor", corte: picos, en: [deFrente(0, -e, 0)], tono: "acento" }, { nombre: "Nube", corte: ondas, en: [deFrente(0, -2 * e, 0)], tono: "papel" },
        { nombre: "Figura", corte: centro, grabado: espinas, en: [deFrente(0, -3 * e, 0)], tono: "frente" }, ...(encima.length ? [{ nombre: "Llamas", corte: encima, en: [deFrente(0, -4 * e, 0)], tono: "acento" as const }] : []),
      ],
      avisos: ["Pinta cada capa de su color y pégalas de atrás hacia adelante."], datos: [["Cuadro", `${r1(W)} × ${r1(H)} mm`], ["Capas", encima.length ? "5" : "4"]],
    }
  },
}

export const RECUERDO: Record<string, Diseno2D> = { "placa-conmemorativa": conmemorativa, "nicho-capilla": nicho, "recuerdo-bautizo": recuerdo, "cuadro-capas": capas, "cruz-sombra": cruzSombra }
