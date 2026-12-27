// Diseños 2D › Recuerdo y religión: cruces en lote, denario, caja para rosario y cruz de pared con
// ganchos. Puros (sin DOM), en mm; el frente mira hacia -y.
import { type EstiloCruz, ESTILOS_CRUZ, medidasCruz, partesCruz } from "../cruces"
import type { P } from "../geo2d"
import { anchoEnY, area, circulo, desplazarC, moverC, rect, restarC, unirC, unirFiguras } from "../poligonos"
import { cajaTapa, enPared, entera, filete, firme } from "./comunes"
import { type CampoIni, type Ctx, type Diseno2D, DOS_LETRAS, MOLDE, type Pieza2D, lis, noSale, num, op, r1, redondear, sec, txt } from "./kit"
import { acostada, deFrente, deLado } from "./solido"

const opEstilo = (ini: EstiloCruz = "recta"): CampoIni => op("estilo", ESTILOS_CRUZ.map((x) => [x[0], x[1]]), { ini, columnas: 3 })
const cruz = (estilo: string, H: number, t: number, W?: number): P[][] => sinHoyitos(unirFiguras(partesCruz(estilo as EstiloCruz, H, t, W)), t)
/** Quita los hoyitos que quedan entre dos lóbulos muy juntos; las ventanas de la celta se conservan. */
const sinHoyitos = (p: P[][], t: number) => p.filter((q) => area(q) > 0 || -area(q) > t * t * 0.05)
/** Lo que mide el brazo de abajo en su parte más angosta, entre y0 e y1. */
const angosto = (sil: P[][], y0: number, y1: number) => Math.min(...Array.from({ length: 9 }, (_, i) => anchoEnY(sil, y0 + ((y1 - y0) * i) / 8)))
/** Texto a lo largo de un brazo vertical: se lee de abajo hacia arriba. */
const aLoAlto = (c: Ctx, texto: string, x: number, y0: number, y1: number, ancho: number, cual?: 1 | 2): P[][] => c.t(texto, { x0: y0, x1: y1, y0: -ancho / 2, y1: ancho / 2 }, cual).map((p) => p.map(([a, b]) => [x - b, a] as P))
/** Los contornos se achican solos en las máquinas que no graban: si no se pueden calar, se quitan y se avisa. */
const nombreEn = (c: Ctx, texto: string, x: number, y0: number, y1: number, ancho: number): P[][] => (texto ? c.opcional(`El nombre «${texto}»`, aLoAlto(c, texto, x, y0, y1, ancho)) : [])

// ───────────────────────── Cruces en lote ─────────────────────────
const cruces: Diseno2D = {
  icono: "M10 4h4v5h5v4h-5v8h-4v-8H5V9h5zM12 2.500a1 1 0 1 0 0 .01",
  letras: MOLDE("anton", "Letra"), inicioMaquina: { proceso: "co2", grueso: "3" }, caladoOpcional: () => false, plana: true, grueso: [0.7, 9],
  secciones: [
    sec("Cruz", [opEstilo("trebol"), op("centro", [["lisa", "Lisa"], ["orilla", "Con filete"], ["calada", "Calada por dentro"]], { ini: "orilla", columnas: 3 }), num("alto", "Alto", 55, [30, 200]), num("barra", "Ancho de la barra", 10, [7, 50])]),
    sec("Nombres", [lis("nombres", "Un nombre por renglón (vacío = sin nombre)", ["Mateo", "Valentina", "Santiago"], 1500), num("piezas", "Copias de cada una", 6, [1, 200], { sufijo: "" }), num("ojo", "Agujero para la argolla", 3, [1.5, 8])], "Para rosarios, dijes, centros de mesa y recuerdos de bautizo o primera comunión."),
  ],
  hacer: (c) => {
    const H = c.n("alto"), t = Math.min(c.n("barra"), H * 0.25), min = c.m.minimo, d = c.d(c.n("ojo")), a = Math.max(1.6, 1.4 * min, Math.min(3.1, c.m.espesor + 0.1, H * 0.07)), { yc } = medidasCruz(H), nombres = c.l("nombres", 60), n = Math.round(c.n("piezas"))
    if (t < 3.2 * min) noSale("La barra es muy angosta para tu máquina: hazla más ancha.")
    const yo = H + d / 2 + a * 0.4, estilo = c.s("estilo"), sil = sinHoyitos(entera(c, unirC([...cruz(estilo, H, t), circulo(0, yo, d / 2 + a, 48), rect(-Math.min(t / 2, d / 2 + a) * 0.9, H - t * 0.6, Math.min(t / 2, d / 2 + a) * 0.9, H + a * 0.6)])), t), hoyo = circulo(0, yo, d / 2, 32)
    const borde = Math.max(1.5 * min, t * 0.2), dentro = desplazarC(cruz(estilo, H, t), -borde).filter((p) => area(p) > 0 && desplazarC([p], -Math.max(min, c.m.fresa) * 0.55).length)
    const calada = c.s("centro") === "calada"
    if (calada && !dentro.length) noSale("La barra es muy angosta para calarla: hazla más ancha.")
    // calada, el nombre no tiene dónde ir
    if (calada && nombres.length) c.avisa("Con la cruz calada no cabe el nombre: elige lisa o con filete para ponerlo.")
    const fig = restarC(sil, [hoyo, ...(calada ? firme(c, dentro) : [])]), orilla = c.s("centro") === "orilla" && !c.m.calado ? restarC(desplazarC(cruz(estilo, H, t), -t * 0.1), desplazarC(cruz(estilo, H, t), -t * 0.1 - 0.4)) : []
    const y0 = t * 0.55, y1 = yc - t * 0.1, alto = Math.min(t * 0.5, angosto(cruz(estilo, H, t), y0, y1) - (orilla.length ? t * 0.2 + 1.6 : t * 0.2)), lista = calada || !nombres.length ? [""] : nombres
    const piezas = lista.map((x, i): Pieza2D => ({ ...c.marca(x ? `Cruz: ${x}` : "Cruz", fig, [nombreEn(c, x, 0, y0, y1, alto)], orilla), copias: n, en: enPared(i, lista.length, H * 0.7, H + d + 2 * a), tono: "frente" }))
    return { piezas, avisos: ["Lija la orilla y sella la madera: el sudor la mancha."], datos: [["Cada cruz", `${r1(medidasCruz(H).W)} × ${r1(yo + d / 2 + a)} mm`], ["Total", String(lista.length * n)]] }
  },
}

// ───────────────────────── Denario ─────────────────────────
const denario: Diseno2D = {
  icono: "M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zM12 7v10M8.500 10.500h7M12 2v2",
  letras: MOLDE("anton", "Letra"), inicioMaquina: { proceso: "co2", grueso: "3" }, plana: true, grueso: [0.7, 9],
  secciones: [
    sec("Denario", [num("diametro", "Diámetro", 75, [45, 220]), num("barra", "Ancho de la cruz", 12, [6, 40]), txt("nombre", "Nombre en la cruz (opcional)", "Mateo", 20), num("ojo", "Agujero para el listón", 4, [2, 12]), num("piezas", "Cuántos", 10, [1, 300], { sufijo: "" })], "Diez bolitas para rezar una decena sin rosario, y una más grande con su agujero. Para el coche, la bolsa o de recuerdo."),
  ],
  hacer: (c) => {
    const R = c.n("diametro") / 2, min = c.m.minimo, t = Math.min(c.n("barra"), R * 0.5), rb = R * 0.13, aro = Math.max(R * 0.13, 2.4 * min), d = c.d(Math.min(c.n("ojo"), R * 0.3)), rg = Math.max(rb * 1.25, d / 2 + Math.max(1.8, 1.5 * min)), Rc = R - rb, dy = R * 0.24
    if (t < 3 * min) noSale("La cruz es muy angosta para tu máquina: hazla más ancha.")
    const bolas = Array.from({ length: 11 }, (_, i) => { const a = Math.PI / 2 + (i * 2 * Math.PI) / 11; return circulo(Rc * Math.cos(a), Rc * Math.sin(a) + (i ? 0 : rg - rb), i ? rb : rg, 40) })
    const ring = restarC([circulo(0, 0, Rc + aro / 2, 160)], [circulo(0, 0, Rc - aro / 2, 160)]), brazo = Math.sqrt(Rc * Rc - dy * dy)
    const sil = entera(c, unirFiguras([...ring.filter((p) => area(p) > 0), rect(-t / 2, -Rc, t / 2, Rc), rect(-brazo, dy - t / 2, brazo, dy + t / 2), ...bolas]))
    // el aro se une macizo y luego se vacía entre los brazos de la cruz
    const vacio = restarC([circulo(0, 0, Rc - aro / 2, 160)], [rect(-t / 2, -R, t / 2, R), rect(-R, dy - t / 2, R, dy + t / 2), ...bolas])
    const pieza = restarC(sil, [...redondear(vacio, Math.min(1.5, t * 0.1)).filter((p) => desplazarC([p], -Math.max(0.6 * min, c.m.fresa / 2 + 0.05)).length), circulo(0, Rc + rg - rb, d / 2, 32)])
    return { piezas: [{ ...c.marca("Denario", pieza, [nombreEn(c, c.s("nombre"), 0, -Rc + rb * 1.4, dy + t * 0.3, t * 0.55)]), copias: Math.round(c.n("piezas")), en: [deFrente(0, 0, 0)], tono: "frente" }], datos: [["Denario", `${r1(2 * R)} mm`], ["Total", String(Math.round(c.n("piezas")))]] }
  },
}

// ───────────────────────── Caja para rosario ─────────────────────────
const cajaRosario: Diseno2D = {
  icono: "M3 10l9-4 9 4v9H3zM3 10h18M12 11v7M9.500 13.500h5",
  letras: DOS_LETRAS, inicioMaquina: { proceso: "co2", grueso: "3" }, grueso: [2, 9],
  secciones: [
    sec("Recuerdo", [opEstilo("abierta"), op("puesta", [["relieve", "Cruz encimada"], ["grabada", "Cruz grabada o calada"]], { columnas: 2 }), txt("nombre", "Nombre", "Valentina", 30), txt("fecha", "Texto o fecha", "Primera comunión / 2027", 50)]),
    sec("Medidas por dentro", [num("ancho", "Ancho", 85, [50, 250]), num("fondo", "Fondo", 100, [60, 250]), num("alto", "Alto", 28, [18, 120])], "Un rosario de cuenta de 6 mm cabe en 80 × 80 × 25 mm; mide el tuyo."),
  ],
  hacer: (c) => {
    const X = c.n("ancho"), Y = c.n("fondo"), Z = c.n("alto"), e = c.e, k = cajaTapa(c, X, Y, Z).tapa, W = k.x1 - k.x0, L = k.y1 - k.y0, cx = X / 2, m = Math.min(W, L) * 0.09, hf = c.s("fecha") ? L * 0.15 : 0, hn = c.s("nombre") ? L * 0.13 : 0
    // de abajo hacia arriba: fecha, nombre y la cruz
    const y0 = k.y0 + m, y1 = y0 + hf + (hf ? L * 0.03 : 0), y2 = y1 + hn + (hn ? L * 0.035 : 0), Hc = Math.min(k.y1 - m - y2, W * 1.1), t = Hc * 0.19, z = (a: number, b: number) => ({ x0: k.x0 + m, x1: k.x1 - m, y0: a, y1: b })
    const pone = c.s("puesta") === "relieve", figura = moverC(cruz(c.s("estilo"), Hc, t), cx, y2 + (k.y1 - m - y2 - Hc) / 2)
    const tx = [hf ? c.opcional("El texto o fecha", c.t(c.s("fecha"), z(y0, y0 + hf), 2)) : [], hn ? c.t(c.s("nombre"), z(y1, y1 + hn)) : []], q = cajaTapa(c, X, Y, Z, { tapa: tx, adorno: pone ? [] : firme(c, figura) })
    const cortada = pone ? sinHoyitos(entera(c, figura), t) : []
    if (pone && !cortada.length) noSale("La cruz queda muy chica: haz la caja más grande o elige grabada.")
    return { piezas: [...q.piezas, ...(pone ? [{ nombre: "Cruz para pegar", corte: cortada, en: [acostada(0, 0, q.z0 + Z + e)], tono: "acento" } as Pieza2D] : [])], avisos: ["La tapa se quita hacia arriba. Fórrala por dentro con fieltro para que el rosario no suene ni se raye."], datos: [["Por fuera", `${r1(W)} × ${r1(L)} × ${r1(q.alto + (pone ? e : 0))} mm`]] }
  },
}

// ───────────────────────── Cruz de pared con ganchos ─────────────────────────
const cruzPared: Diseno2D = {
  icono: "M10 2h4v6h6v4h-6v10h-4V12H4V8h6zM12 15a2 2 0 1 0 2 2",
  letras: DOS_LETRAS, inicioMaquina: { proceso: "co2", grueso: "6" }, grueso: [3, 18],
  secciones: [
    sec("Cruz", [opEstilo("punta"), num("alto", "Alto", 320, [180, 900]), num("barra", "Ancho de la barra", 56, [30, 160]), txt("nombre", "Texto a lo alto", "Familia Rivera", 40), txt("fecha", "Texto en los brazos", "Bendice este hogar", 40)]),
    sec("Para colgar", [op("ganchos", [["1", "Un gancho"], ["3", "Tres ganchos"]], { columnas: 2 }), num("sale", "Lo que sale el gancho", 24, [14, 60]), num("tornillo", "Barreno para la pared", 5, [3, 10])], "Los ganchos entran a presión en la cruz: cuelga el rosario, un denario o una medalla."),
  ],
  hacer: (c) => {
    const H = c.n("alto"), t = Math.min(c.n("barra"), H * 0.24), e = c.e, min = c.m.minimo, { yc, W } = medidasCruz(H), d = c.d(c.n("tornillo")), tres = c.s("ganchos") === "3", alto = Math.max(12, 4 * min), grosor = Math.max(6, 2.5 * min), s = Math.max(c.n("sale"), 2 * grosor + Math.max(8, c.m.fresa + 2))
    if (t < 4 * min + e + 6) noSale("La barra es muy angosta para ese grueso: hazla más ancha.")
    if (s > c.n("sale") + 0.05) c.avisa("Con ese material el gancho sale más de lo que pusiste, para que quepa el rosario.")
    // con tres, dos van en las puntas de los brazos; el del centro queda abajo del cruce
    const lugares: P[] = [[0, yc - t * 0.95 - alto], ...(tres ? [-1, 1].map((q): P => [q * (W / 2 - t * 0.62), yc - alto / 2]) : [])], xT = tres ? W / 2 - t * 0.62 - e - 8 : W / 2 - t * 0.55
    const hoyos: P[] = [[0, H - t * 0.6], [0, t * 0.75]], sil = sinHoyitos(entera(c, cruz(c.s("estilo"), H, t)), t)
    const fuera = restarC(sil, [...hoyos.map(([x, y]) => circulo(x, y, d / 2, 32)), ...lugares.map(([x, y]) => c.hueco(x - e / 2, y, x + e / 2, y + alto))])
    const y0 = t * 0.75 + d / 2 + 8, y1 = lugares[0][1] - 8, limpio = filete(c, sil, Math.max(2, t * 0.08), [...hoyos.map(([x, y]) => circulo(x, y, d / 2 + 2, 32))], 0.7)
    const tx = [c.s("nombre") ? c.opcional("El texto a lo alto", aLoAlto(c, c.s("nombre"), 0, y0, y1, Math.min(t * 0.46, angosto(sil, y0, y1) - 2 * Math.max(2, t * 0.08) - 3))) : [], c.s("fecha") ? c.opcional("El texto de los brazos", c.t(c.s("fecha"), { x0: -xT, x1: xT, y0: yc - t * 0.22, y1: yc + t * 0.22 }, 2)) : []]
    // visto de costado: la espiga entra en la cruz y la punta sube para que no se resbale
    const gancho = unirFiguras([rect(-e, 0, 1, alto), rect(0, -grosor * 0.4, grosor, alto + 4), rect(0, -grosor * 0.4, s, grosor * 0.6), rect(s - grosor, -grosor * 0.4, s, alto)])
    const lado = redondear(gancho.map((p) => p.map(([y, z]) => [-y, z] as P).reverse()), 1)
    return {
      piezas: [{ ...c.marca("Cruz", fuera, tx, limpio), en: [deFrente(0, 0, 0)], tono: "frente" }, { nombre: "Gancho", corte: lado, en: lugares.map(([x, y]) => deLado(x - e / 2, -e, y)), tono: "acento" }],
      avisos: ["Pega los ganchos con una gota de pegamento antes de colgar la cruz: ya en la pared no se alcanza la parte de atrás."],
      datos: [["Cruz", `${r1(W)} × ${r1(H)} mm`], ["Sale de la pared", `${r1(e + s)} mm`]],
    }
  },
}

export const RELIGIOSOS: Record<string, Diseno2D> = { "cruces-lote": cruces, "denario-coche": denario, "caja-rosario": cajaRosario, "cruz-ganchos": cruzPared }
