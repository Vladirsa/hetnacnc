// Diseños 2D › Hogar y regalos: charola para servir, tabla con receta, sujetalibros, joyero y caja
// para botella. Puros (sin DOM), en mm; el frente mira hacia -y.
import type { P } from "../geo2d"
import { bez, caja, circulo, moverC, rect, restarC, unirFiguras } from "../poligonos"
import { cajaTapa, entera, figuraFirme, fotoEn, placa } from "./comunes"
import { A_PRESION } from "./escritorio"
import { type Figura, opcionesFigura } from "./figuras"
import { type Ctx, type Diseno2D, DOS_LETRAS, MOLDE, type Pieza2D, aliviar, cajon, espigas, img, lis, noSale, num, op, r1, ranurasX, ranurasY, redondear, sec, sw, tabla, txt } from "./kit"
import { acostada, deFrente, deLado } from "./solido"

/** Ranura abierta para un empalme a media madera: de `x` a `x + e`, con su holgura. */
export const muesca = (c: Ctx, x: number, y0: number, y1: number): P[] => rect(x - c.h, y0, x + c.e + c.h, y1)
/** Texto escrito a lo largo (de abajo hacia arriba) dentro de una zona. */
export const parado = (c: Ctx, texto: string, z: { x0: number; x1: number; y0: number; y1: number }, cual?: 1 | 2): P[][] =>
  texto ? c.t(texto, { x0: 0, x1: z.y1 - z.y0, y0: 0, y1: z.x1 - z.x0 }, cual).map((p) => p.map(([x, y]) => [z.x1 - y, z.y0 + x] as P)) : []
const COMIDA = "Si va a tocar comida, séllala con aceite mineral o cera para tablas, no con barniz común."

// ───────────────────────── Charola para servir ─────────────────────────
const charola: Diseno2D = {
  icono: "M2 10h20l-2 8H4zM8 10V6h8v4M9 14h6",
  letras: MOLDE("lobster", "Letra"), inicioMaquina: { proceso: "co2", grueso: "6" }, grueso: [3, 12],
  secciones: [
    sec("Charola", [txt("nombre", "Nombre o frase (/ = otro renglón)", "Familia / Rivera", 40), num("largo", "Largo por dentro", 380, [250, 600]), num("fondo", "Fondo por dentro", 260, [180, 400]), num("alto", "Alto de la orilla", 45, [30, 90])]),
    sec("Asas", [num("asa", "Hueco para la mano", 100, [80, 140])], "Las dos cabeceras suben para llevar el asa. El nombre va grabado en el piso."),
  ],
  hacer: (c) => {
    const X = c.n("largo"), Y = c.n("fondo"), Z = c.n("alto"), e = c.e, ha = 28, arriba = Math.max(14, 3 * c.m.minimo, 1.5 * e), sube = ha + arriba + 6
    let g = c.n("asa"), medio = 0, zt = 0
    const k = cajon(c, X, Y, Z, {
      orilla: Math.max(4, 1.25 * e + 0.5, c.m.minimo),
      perfil: (lat, alto) => {
        g = Math.min(g, lat - 90); medio = lat / 2; zt = alto
        const x0 = medio - g / 2 - 18, x1 = medio + g / 2 + 18
        return [[[0, 0], [lat, 0], [lat, alto], [x1 + 22, alto], ...bez([x1 + 22, alto], [x1 + 8, alto], [x1 + 14, alto + sube], [x1, alto + sube], 14), [x0, alto + sube], ...bez([x0, alto + sube], [x0 - 14, alto + sube], [x0 - 8, alto], [x0 - 22, alto], 14), [0, alto]]]
      },
    })
    if (g < 75) noSale("El fondo es muy chico para que quepa la mano en el asa.")
    const mano = redondear([rect(medio - g / 2, zt + 6, medio + g / 2, zt + 6 + ha)], ha / 2 - 1), prof = Y + 2 * e
    return {
      piezas: [
        { ...k.fondo, ...c.marca("Piso", k.fondo.corte, [c.t(c.s("nombre"), { x0: X * 0.15, x1: X * 0.85, y0: prof * 0.28, y1: prof * 0.72 })]) },
        { ...k.frente, nombre: "Orilla larga" }, { ...k.espalda, nombre: "Orilla larga" },
        { ...k.costados, nombre: "Cabecera con asa", corte: aliviar(c, restarC(k.costados.corte, mano)) },
      ],
      avisos: [A_PRESION, COMIDA],
      datos: [["Por fuera", `${r1(X + 2 * e)} × ${r1(Y + 2 * e + 2 * k.a)} × ${r1(k.z0 + Z + sube)} mm`], ["Por dentro", `${r1(X)} × ${r1(Y)} × ${r1(Z)} mm`]],
    }
  },
}

// ───────────────────────── Tabla con receta ─────────────────────────
const receta: Diseno2D = {
  icono: "M6 3h10a3 3 0 0 1 3 3v12a3 3 0 0 1-3 3H6zM9 8h7M9 12h7M9 16h4M11 3V1",
  letras: DOS_LETRAS, inicioMaquina: { proceso: "co2", grueso: "6" }, plana: true, grueso: [3, 30],
  secciones: [
    sec("Receta", [txt("titulo", "Título", "Mole de la abuela", 40), lis("ingredientes", "Ingredientes, uno por renglón", ["6 chiles mulatos", "4 chiles pasilla", "2 tablillas de chocolate", "1 taza de ajonjolí", "3 jitomates asados"], 600), lis("pasos", "Pasos, uno por renglón", ["Tuesta los chiles sin quemarlos", "Muele todo con caldo de pollo", "Cuece a fuego lento 40 minutos"], 900), txt("firma", "Firma (opcional)", "Con cariño, Carmen", 40)], "Escribe renglones cortos: todos salen con la misma letra, y el más largo decide el tamaño."),
    sec("Tabla", [op("forma", [["mango", "Con mango"], ["hoyo", "Con hoyo para colgar"], ["lisa", "Lisa"]]), num("ancho", "Ancho", 240, [160, 450]), num("alto", "Alto (sin mango)", 340, [200, 600])]),
  ],
  hacer: (c) => {
    const W = c.n("ancho"), H = c.n("alto"), forma = c.s("forma"), m = Math.max(W * 0.07, 10), ing = c.l("ingredientes", 14), pasos = c.l("pasos", 12), firma = c.s("firma"), titulo = c.s("titulo")
    if (!ing.length && !pasos.length && !titulo) noSale("Escribe el título o los renglones de la receta.")
    const d = c.d(12), hoyo = forma === "hoyo" ? [circulo(0, H - m - d / 2, d / 2, 40)] : forma === "mango" ? [circulo(0, H + 82, d / 2, 40)] : []
    const cuerpo = redondear([rect(-W / 2, 0, W / 2, H)], Math.min(14, W * 0.06))
    const sil = forma === "mango" ? redondear(unirFiguras([...cuerpo, ...redondear([rect(-24, H - 30, 24, H + 105)], 20)]), 0.5) : cuerpo
    const arriba = H - m - (forma === "hoyo" ? d + m * 0.6 : 0), ht = titulo ? H * 0.1 : 0, hf = firma ? H * 0.06 : 0, y1 = arriba - ht - (ht ? m * 0.5 : 0), y0 = m + hf + (hf ? m * 0.4 : 0)
    // un renglón vacío separa los ingredientes de los pasos
    const renglones = [...ing, ...(ing.length && pasos.length ? [""] : []), ...pasos.map((p, i) => `${i + 1}. ${p}`)], paso = renglones.length ? Math.min((y1 - y0) / renglones.length, H * 0.07) : 0, top = y1 - Math.max(0, (y1 - y0 - paso * renglones.length) / 2)
    const tx = c.parejos(renglones, renglones.map((_, i) => ({ x0: -W / 2 + m, x1: W / 2 - m, y0: top - (i + 1) * paso + paso * 0.18, y1: top - i * paso - paso * 0.18 })), 2, true)
    const alto = Math.max(0, ...tx.filter((q) => q.length).map((q) => caja(q).y1 - caja(q).y0))
    if (alto && alto < (c.m.fresa ? 5 : 2.2)) c.avisa("Las letras salen muy chicas para grabarlas bien: usa renglones más cortos, menos renglones o una tabla más grande.")
    return {
      piezas: [{ ...c.marca("Tabla", restarC(sil, hoyo), [titulo ? c.t(titulo, { x0: -W / 2 + m, x1: W / 2 - m, y0: arriba - ht, y1: arriba }) : [], ...tx, firma ? c.t(firma, { x0: -W * 0.1, x1: W / 2 - m, y0: m, y1: m + hf }) : []]), en: [acostada(0, 0, 0)], tono: "madera" }],
      avisos: ["Graba la cara que queda a la vista y pica del otro lado, para que la receta no se borre con el cuchillo.", COMIDA],
      datos: [["Tabla", `${r1(W)} × ${r1(H + (forma === "mango" ? 105 : 0))} mm`], ["Renglones", String(ing.length + pasos.length)]],
    }
  },
}

// ───────────────────────── Sujetalibros ─────────────────────────
const DE_LIBROS: Figura[] = ["gato", "perro", "arbol", "casa", "luna", "estrella", "corazon", "mariposa", "ajolote", "caballo", "montana", "birrete"]
const sujetalibros: Diseno2D = {
  icono: "M4 20h16M9 20V5h2v15M11 12l6 8M4 20V8h3v12",
  letras: MOLDE("lobster", "Letra"), inicioMaquina: { proceso: "co2", grueso: "6" }, grueso: [3, 19],
  secciones: [
    sec("Diseño", [op("estilo", [["silueta", "Figura recortada"], ["grabada", "Figura grabada"]], { columnas: 2 }), op("figura", opcionesFigura(DE_LIBROS), { ini: "arbol", columnas: 3 }), img("foto", "O sube tu figura o logo (fondo liso)"), txt("nombre", "Nombre o inicial (opcional)", "Sofía", 24)]),
    sec("Medidas", [num("ancho", "Ancho", 130, [100, 220]), num("alto", "Alto", 190, [130, 300]), num("fondo", "Fondo de la base", 150, [120, 260]), sw("par", "Cortar el par", true)], "Los libros pisan la base por detrás y eso lo detiene: entre más larga la base, mejor aguanta."),
  ],
  hacer: (c) => {
    const e = c.e, W = c.n("ancho"), H = c.n("alto"), D = c.n("fondo"), G = Math.min(D * 0.4, 70), Hg = Math.min(H * 0.5, 110), mg = Math.max(12, W * 0.1), xs = [mg, W - mg - e], copias = c.b("par") ? 2 : 1
    const tB = espigas(W, e), tA = espigas(G, e), tD = espigas(Hg, e), silueta = c.s("estilo") === "silueta", nombre = c.s("nombre"), id = c.s("figura") as Figura
    const patas = tB.map(([a, b]) => rect(a, -e, b, Math.min(e, 5)))
    let sil: P[][], adorno: P[][] = [], zona: { x0: number; x1: number; y0: number; y1: number }
    if (silueta) {
      const Hb = Math.max(Hg + 14, H * 0.42), f = fotoEn(c, id, W / 2, Hb - 3, W * 1.25, H - Hb + 3), bw = Math.min(f.w * 0.6, W * 0.56)
      sil = entera(c, unirFiguras([redondear([rect(0, 0, W, Hb)], 5)[0], rect(W / 2 - bw / 2, Hb - 6, W / 2 + bw / 2, Hb + f.h * 0.42), ...f.sil.filter((p) => p.length > 2)]))
      if (!sil.length) noSale("La figura quedó muy chica: haz el sujetalibros más alto.")
      if (!c.m.calado) adorno = f.lineas
      zona = { x0: xs[0] + e + 5, x1: xs[1] - 5, y0: Hb * 0.3, y1: Hb * 0.78 }
    } else {
      const f = fotoEn(c, id, W / 2, H * 0.46, W * 0.6, H * 0.4)
      sil = moverC(placa("arco", W, H), W / 2, 0)
      adorno = figuraFirme(c, c.figura && f.lineas.length ? restarC(f.sil, f.lineas) : f.sil)
      zona = { x0: xs[0] + e + 5, x1: xs[1] - 5, y0: H * 0.14, y1: H * 0.36 }
    }
    const cuerpo = aliviar(c, unirFiguras([...sil.filter((p) => p.length > 2), ...patas]))
    const respaldo = c.marca("Respaldo", restarC(cuerpo, xs.flatMap((x) => ranurasY(c, tD, x, 0))), [nombre ? c.t(nombre, zona) : []], adorno)
    const escuadra = restarC(tabla(c, G, Hg, { aba: tA, der: tD }), [[[-9, Hg * 0.3], [-9, Hg + 9], [G * 0.7, Hg + 9]]])
    const base = restarC(redondear([rect(0, 0, W, D)], 6), [...ranurasX(c, tB, 0, G), ...xs.flatMap((x) => ranurasY(c, tA, x, 0))])
    const piezas: Pieza2D[] = [
      { nombre: "Base", corte: base, en: [acostada(0, 0, 0)], copias, tono: "madera" },
      { ...respaldo, en: [deFrente(0, G + e, e)], copias, tono: "frente" },
      { nombre: "Escuadra", corte: escuadra, en: xs.map((x) => deLado(x, 0, e)), copias: 2 * copias, tono: "fondo" },
    ]
    return {
      piezas, avisos: [A_PRESION, "Pega las uniones y ponle hule antiderrapante abajo. Con libros grandes o pesados, hazlo en material de 6 mm o más."],
      datos: [["Cada uno", `${r1(W)} × ${r1(D)} × ${r1(H + e)} mm`]],
    }
  },
}

// ───────────────────────── Joyero ─────────────────────────
const joyero: Diseno2D = {
  icono: "M3 9h18v11H3zM3 9l2-4h14l2 4M9 9v11M15 9v11M3 14h18",
  letras: DOS_LETRAS, inicioMaquina: { proceso: "co2", grueso: "3" }, grueso: [2.5, 9],
  secciones: [
    sec("Tapa", [txt("nombre", "Nombre", "Valentina", 30), txt("frase", "Frase o fecha (opcional)", "Mis tesoros", 40)]),
    sec("Caja por dentro", [num("ancho", "Ancho", 200, [100, 400]), num("fondo", "Fondo", 140, [80, 300]), num("alto", "Alto", 50, [30, 140])]),
    sec("Divisiones", [num("columnas", "Espacios a lo ancho", 3, [1, 8], { sufijo: "" }), num("filas", "Espacios a lo hondo", 2, [1, 6], { sufijo: "" })], "Las divisiones se cruzan a media madera y se sacan para limpiar. Con 1 y 1 queda sin divisiones."),
  ],
  hacer: (c) => {
    const e = c.e, X = c.n("ancho"), Y = c.n("fondo"), Z = c.n("alto"), nx = Math.round(c.n("columnas")), ny = Math.round(c.n("filas")), frase = c.s("frase")
    if (X / nx - e < 22 || Y / ny - e < 22) noSale("Son muchas divisiones para esa caja: los espacios quedan de menos de 22 mm.")
    const k = cajaTapa(c, X, Y, Z, { abierta: Z * 0.9, tapa: [c.t(c.s("nombre"), { x0: X * 0.1, x1: X * 0.9, y0: Y * (frase ? 0.42 : 0.3), y1: Y * (frase ? 0.78 : 0.7) }), frase ? c.opcional("La frase", c.t(frase, { x0: X * 0.2, x1: X * 0.8, y0: Y * 0.2, y1: Y * 0.34 }, 2)) : []] })
    const hd = Z - e - 1.5, j = 0.3, xi = Array.from({ length: nx - 1 }, (_, i) => (X * (i + 1)) / nx - e / 2), yj = Array.from({ length: ny - 1 }, (_, i) => (Y * (i + 1)) / ny - e / 2)
    const piezas: Pieza2D[] = [...k.piezas]
    // las largas llevan la muesca arriba y las cortas abajo: así bajan unas sobre otras
    if (yj.length) piezas.push({ nombre: "División larga", corte: aliviar(c, restarC([rect(0, 0, X - 2 * j, hd)], xi.map((x) => muesca(c, x - j, hd / 2 - c.h, hd + 9)))), en: yj.map((y) => deFrente(j, y + e, k.z0)), tono: "fondo" })
    if (xi.length) piezas.push({ nombre: "División corta", corte: aliviar(c, restarC([rect(0, 0, Y - 2 * j, hd)], yj.map((y) => muesca(c, y - j, -9, hd / 2 + c.h)))), en: xi.map((x) => deLado(x, j, k.z0)), tono: "fondo" })
    const avisos = [A_PRESION, "Fórrala por dentro con fieltro o terciopelo adhesivo para que no se rayen las joyas."]
    if (xi.length + yj.length && !(xi.length && yj.length)) avisos.push("Con divisiones en un solo sentido, pégalas con una gota de pegamento para que no se muevan.")
    return { piezas, avisos, datos: [["Por fuera", `${r1(X + 2 * e)} × ${r1(Y + 2 * e + 2 * k.a)} × ${r1(k.alto)} mm`], ["Espacios", `${nx * ny} de ${r1(X / nx - e)} × ${r1(Y / ny - e)} mm`]] }
  },
}

// ───────────────────────── Caja para botella ─────────────────────────
const DE_BRINDIS: Figura[] = ["corazon", "estrella", "hoja", "arbol", "flor", "paloma", "agave", "sol"]
export const cajaVino: Diseno2D = {
  icono: "M4 4h16v16H4zM10 7h4v3c1 1 1 2 1 3v5H9v-5c0-1 0-2 1-3z",
  letras: DOS_LETRAS, inicioMaquina: { proceso: "co2", grueso: "3" }, grueso: [2.5, 9],
  secciones: [
    sec("Tapa", [txt("titulo", "Nombres o empresa", "Ana y Luis", 30), txt("frase", "Fecha o frase (opcional)", "12 de octubre de 2027", 40), op("figura", [["ninguna", "Sin figura"], ...opcionesFigura(DE_BRINDIS)], { ini: "corazon", columnas: 3 }), img("foto", "O tu logo (fondo liso)")], "El texto corre a lo largo de la tapa, como la botella."),
    sec("Botella", [num("botellas", "Botellas", 1, [1, 2], { sufijo: "" }), num("diametro", "Diámetro de la botella", 80, [60, 125]), num("largo", "Alto de la botella", 320, [200, 380])], "Mide tu botella: la de vino común anda en 75 a 80 mm de diámetro y 300 a 330 de alto. La caja deja 6 mm de más."),
  ],
  hacer: (c) => {
    const e = c.e, n = Math.round(c.n("botellas")), d = c.n("diametro") + 6, X = n * d + (n - 1) * e, Y = c.n("largo") + 6, Z = d, frase = c.s("frase"), hay = c.s("figura") !== "ninguna" || !!c.figura
    const f = hay ? fotoEn(c, c.s("figura") === "ninguna" ? "corazon" : (c.s("figura") as Figura), X / 2, Y * 0.74, X * 0.55, Y * 0.16) : null
    const tapa = [parado(c, c.s("titulo"), { x0: X * (frase ? 0.44 : 0.3), x1: X * (frase ? 0.82 : 0.7), y0: Y * 0.1, y1: Y * (hay ? 0.68 : 0.9) }), frase ? c.opcional("La frase", parado(c, frase, { x0: X * 0.2, x1: X * 0.37, y0: Y * 0.16, y1: Y * (hay ? 0.62 : 0.84) }, 2)) : []]
    const k = cajaTapa(c, X, Y, Z, { tapa, adorno: f ? figuraFirme(c, c.figura && f.lineas.length ? restarC(f.sil, f.lineas) : f.sil) : [] }), piezas: Pieza2D[] = [...k.piezas]
    if (n === 2) {
      const j = 0.3, hd = Z - e - 1.5, tD = espigas(Y - 2 * j, e), xd = d
      piezas[0] = { ...piezas[0], corte: restarC(piezas[0].corte, ranurasY(c, tD, xd, e + j)) }
      piezas.push({ nombre: "División", corte: tabla(c, Y - 2 * j, hd, { aba: tD }), en: [deLado(xd, j, k.z0)], tono: "fondo" })
    }
    return {
      piezas, avisos: [A_PRESION, "Acomoda la botella con viruta o papel para que no baile. La caja es de regalo: para enviarla por paquetería, empácala aparte."],
      datos: [["Por fuera", `${r1(X + 2 * e)} × ${r1(Y + 2 * e + 2 * k.a)} × ${r1(k.alto)} mm`], ["Cada botella", `hasta ${r1(d - 6)} mm de diámetro y ${r1(Y - 6)} mm de alto`]],
    }
  },
}

export const CASA_REGALOS: Record<string, Diseno2D> = { "charola-servir": charola, "tabla-receta": receta, sujetalibros, joyero }
