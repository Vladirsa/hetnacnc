// Diseños 2D › Tocador y cocina: organizador de maquillaje con porta labiales y caja para té o
// cápsulas con divisiones. Puros (sin DOM), en mm; el frente mira hacia -y.
import type { P } from "../geo2d"
import { circulo, restarC } from "../poligonos"
import { cajaTapa, figuraFirme, rejilla } from "./comunes"
import { A_PRESION } from "./escritorio"
import { figura } from "./figuras"
import { type Diseno2D, DOS_LETRAS, MOLDE, type Pieza2D, type Tramo, cajon, espigas, noSale, num, op, orillaCajon, r1, ranurasX, ranurasY, sec, tabla, txt } from "./kit"
import { acostada, deFrente, deLado } from "./solido"

// ───────────────────────── Organizador de maquillaje ─────────────────────────
const maquillaje: Diseno2D = {
  icono: "M3 21V9h7v12M10 21V13h11v8zM5 9V4M8 9V5M13 17h.01M16 17h.01M19 17h.01",
  letras: MOLDE("lobster", "Letra"), inicioMaquina: { proceso: "co2", grueso: "3" }, grueso: [2.5, 6.5],
  secciones: [
    sec("Frente", [txt("nombre", "Nombre (opcional)", "Valentina", 24)]),
    sec("Medidas por dentro", [num("ancho", "Ancho", 240, [160, 400]), num("fondo", "Fondo", 150, [110, 240]), num("alto", "Alto de atrás", 110, [80, 180]), num("frente", "Alto del frente", 55, [45, 90])]),
    sec("Espacios", [num("labial", "Diámetro del labial", 22, [16, 32]), num("vasos", "Espacios para brochas", 3, [1, 5], { sufijo: "" })], "Atrás van las brochas y los lápices de pie; adelante, una repisa con agujeros donde cada labial entra parado."),
  ],
  hacer: (c) => {
    const e = c.e, X = c.n("ancho"), Y = c.n("fondo"), Z = c.n("alto"), F = Math.min(c.n("frente"), Z - 25), nv = Math.round(c.n("vasos")), dl = c.n("labial") + 1.5, nombre = c.s("nombre")
    const a = orillaCajon(c), Yf = Math.round(Y * 0.5), Yb = Y - Yf - e, xk = a + e + Yf
    // el costado baja de la división hacia el frente
    const k = cajon(c, X, Y, Z, { frente: F, orilla: a, perfil: (lateral, zZ, zF) => [[[0, 0], [lateral, 0], [lateral, zZ], [xk, zZ], [0, zF]]] })
    const tD = espigas(Z, e), tS = espigas(Yf, e), zs = k.z0 + Math.round(F * 0.6), paso = dl + Math.max(5, 2 * c.m.minimo), nx = Math.floor((X - 6 + paso - dl) / paso), ny = Math.floor((Yf - 6 + paso - dl) / paso)
    if (nx < 1 || ny < 1) noSale("El labial no cabe en la repisa: hazla más ancha o con más fondo.")
    if (F * 0.4 < e + 6) noSale("El frente es muy bajo para la repisa: hazlo más alto.")
    const hoyos = Array.from({ length: nx * ny }, (_, i) => circulo(X / 2 + ((i % nx) - (nx - 1) / 2) * paso, Yf / 2 + (Math.floor(i / nx) - (ny - 1) / 2) * paso, dl / 2, 40))
    const xv = Array.from({ length: nv - 1 }, (_, i) => ((i + 1) * X) / nv - e / 2), hv = Math.round(Z * 0.85), tv: Tramo[] = [[Yb * 0.3, Yb * 0.7]]
    if ((X - (nv - 1) * e) / nv < 30) noSale("Son muchos espacios para ese ancho: quedan de menos de 30 mm.")
    const costados: Pieza2D = { ...k.costados, corte: restarC(k.costados.corte, [...ranurasY(c, tD, xk, k.z0), ...ranurasX(c, tS, a + e, zs)]) }
    const piso: Pieza2D = { ...k.fondo, corte: restarC(k.fondo.corte, xv.flatMap((x) => ranurasY(c, tv, x, Yf + 2 * e))) }
    const frente = nombre ? { ...k.frente, ...c.marca("Frente", k.frente.corte, [c.t(nombre, { x0: X * 0.12, x1: X * 0.88, y0: F * 0.2, y1: F * 0.8 })]) } : k.frente
    return {
      piezas: [
        piso, frente, k.espalda, costados,
        { nombre: "División", corte: tabla(c, X, Z, { izq: tD, der: tD }), en: [deFrente(0, Yf + e, k.z0)], tono: "fondo" },
        { nombre: "Repisa de labiales", corte: restarC(tabla(c, X, Yf, { izq: tS, der: tS }), hoyos), en: [acostada(0, 0, zs)], tono: "acento" },
        ...(xv.length ? [{ nombre: "Separador de brochas", corte: tabla(c, Yb, hv, { aba: tv }), en: xv.map((x) => deLado(x, Yf + e, k.z0)), tono: "fondo" } as Pieza2D] : []),
      ],
      avisos: [A_PRESION, "En acrílico se limpia con un trapo húmedo; en MDF, séllalo con barniz para que el maquillaje no lo manche.", "Arma primero un costado con el piso, la división, la repisa y las paredes, y cierra con el otro."],
      datos: [["Por fuera", `${r1(X + 2 * e)} × ${r1(Y + 2 * e + 2 * a)} × ${r1(k.z0 + Z)} mm`], ["Labiales", String(nx * ny)], ["Cada espacio de brochas", `${r1((X - (nv - 1) * e) / nv)} × ${r1(Yb)} mm`]],
    }
  },
}

// ───────────────────────── Caja para té o cápsulas ─────────────────────────
const te: Diseno2D = {
  icono: "M3 8h18v12H3zM3 8l2-4h14l2 4M9 8v12M15 8v12M3 14h18",
  letras: DOS_LETRAS, inicioMaquina: { proceso: "co2", grueso: "3" }, grueso: [2.5, 9],
  secciones: [
    sec("Tapa", [txt("nombre", "Nombre o frase", "Hora del té", 30), txt("frase", "Segundo renglón (opcional)", "Familia Rivera", 40), op("adorno", [["taza", "Con taza"], ["ninguno", "Sin dibujo"]], { columnas: 2 })]),
    sec("¿Qué guardas?", [op("para", [["te", "Sobres de té"], ["chicas", "Cápsulas chicas"], ["grandes", "Cápsulas grandes"], ["otro", "Otra cosa: mide la tuya"]], { columnas: 2, pone: { te: { celdaAncho: "70", celdaFondo: "78", alto: "80" }, chicas: { celdaAncho: "40", celdaFondo: "40", alto: "40" }, grandes: { celdaAncho: "56", celdaFondo: "56", alto: "45" } } }), num("celdaAncho", "Ancho de cada espacio", 70, [25, 150]), num("celdaFondo", "Fondo de cada espacio", 78, [25, 150]), num("alto", "Alto por dentro", 80, [30, 150])], "Las medidas de la lista son aproximadas: mide tu sobre o tu cápsula y deja 3 mm de más."),
    sec("Espacios", [num("columnas", "A lo ancho", 3, [1, 8], { sufijo: "" }), num("filas", "A lo hondo", 2, [1, 6], { sufijo: "" })]),
  ],
  hacer: (c) => {
    const e = c.e, cw = c.n("celdaAncho"), cf = c.n("celdaFondo"), Z = c.n("alto"), nx = Math.round(c.n("columnas")), ny = Math.round(c.n("filas")), X = nx * cw + (nx - 1) * e, Y = ny * cf + (ny - 1) * e, frase = c.s("frase"), nombre = c.s("nombre")
    if (X > 600 || Y > 450) noSale("La caja queda muy grande: pon menos espacios o hazlos más chicos.")
    const conTaza = c.s("adorno") === "taza", lado = Math.min(X * 0.3, Y * 0.32), taza: P[][] = conTaza ? figuraFirme(c, figura("taza", X / 2, Y * 0.72, lado)) : []
    const y1 = conTaza ? Y * 0.52 : Y * 0.74, y0 = Y * 0.14, medio = frase ? y0 + (y1 - y0) * 0.4 : y0
    const k = cajaTapa(c, X, Y, Z, { abierta: Z * 0.9, adorno: taza, tapa: [nombre ? c.t(nombre, { x0: X * 0.1, x1: X * 0.9, y0: medio, y1 }) : [], frase ? c.opcional("El segundo renglón", c.t(frase, { x0: X * 0.18, x1: X * 0.82, y0, y1: medio - (y1 - y0) * 0.08 }, 2)) : []] })
    const xi = Array.from({ length: nx - 1 }, (_, i) => (i + 1) * cw + i * e), yj = Array.from({ length: ny - 1 }, (_, i) => (i + 1) * cf + i * e)
    return {
      piezas: [...k.piezas, ...rejilla(c, X, Y, Z - e - 1.5, k.z0, xi, yj)],
      avisos: [A_PRESION, "Las divisiones se cruzan a media madera y se sacan para limpiar. No la laves con agua: pásale un trapo seco.", "Si usas barniz, deja que seque y se ventile varios días antes de guardar té: agarra olores."],
      datos: [["Por fuera", `${r1(X + 2 * e)} × ${r1(Y + 2 * e + 2 * k.a)} × ${r1(k.alto)} mm`], ["Espacios", `${nx * ny} de ${r1(cw)} × ${r1(cf)} mm`]],
    }
  },
}

export const TOCADOR: Record<string, Diseno2D> = { "organizador-maquillaje": maquillaje, "caja-te": te }
