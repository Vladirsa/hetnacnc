// Diseños 2D › Identificación en lote: placas para el collar de la mascota y etiquetas de maleta o
// mochila. Sale una pieza por renglón, todas con la misma letra. Puros (sin DOM), en mm.
import type { P } from "../geo2d"
import { caja, circulo, corazon, desplazarC, rect, restarC, unirFiguras } from "../poligonos"
import { enPared, filete, pared } from "./comunes"
import { type Ctx, type Diseno2D, MOLDE, type Pieza2D, type Zona, conLetras, lis, noSale, num, op, r1, redondear, sec, sw } from "./kit"

/** Más piezas que esto en un solo dibujo traban el navegador. */
const TOPE_LOTE = 2000
const enUno = (x: string) => x.replace(/\s*\/\s*/g, " ")

// ───────────────────────── Placas para mascota ─────────────────────────
type FormaPlaca = "hueso" | "redonda" | "corazon" | "placa"
const ALTO: Record<FormaPlaca, number> = { hueso: 0.6, redonda: 1, corazon: 0.9, placa: 0.62 }
/** La placa centrada en (0, 0), dónde va su agujero y dónde se escribe. */
function placaMascota(c: Ctx, forma: FormaPlaca, W: number, d: number): { sil: P[][]; hoyo: P; zona: Zona; H: number } {
  const H = W * ALTO[forma], m = pared(c)
  if (forma === "hueso") {
    // dos bolas en cada punta y el cuerpo en medio; el agujero va donde se juntan las de un lado
    const r = H * 0.3, hb = H * 0.27, xb = W / 2 - r, sil = desplazarC(desplazarC(unirFiguras([rect(-xb, -hb, xb, hb), ...[-1, 1].flatMap((s) => [-1, 1].map((t) => circulo(s * xb, t * (H / 2 - r), r, 48)))]), 1.2), -1.2)
    return { sil, hoyo: [-xb, 0], zona: { x0: -xb + d / 2 + m, x1: xb + r * 0.2, y0: -hb * 0.78, y1: hb * 0.78 }, H }
  }
  if (forma === "corazon") {
    const q = corazon(0, 0, W, 16), k = caja([q]), sil = [q.map(([x, y]) => [x, y - (k.y0 + k.y1) / 2] as P)], hendidura = Math.max(...sil[0].filter(([x]) => Math.abs(x) < 0.01).map(([, y]) => y)), y = hendidura - m - d / 2
    return { sil, hoyo: [0, y], zona: { x0: -W * 0.25, x1: W * 0.25, y0: -H * 0.12, y1: y - d / 2 - 1.2 }, H }
  }
  const y = H / 2 - m - d / 2, techo = y - d / 2 - 1.2
  if (forma === "redonda") return { sil: [circulo(0, 0, W / 2, 96)], hoyo: [0, y], zona: { x0: -W * 0.36, x1: W * 0.36, y0: -H * 0.3, y1: Math.min(techo, H * 0.22) }, H }
  return { sil: redondear([rect(-W / 2, -H / 2, W / 2, H / 2)], H * 0.22), hoyo: [0, y], zona: { x0: -W * 0.42, x1: W * 0.42, y0: -H * 0.38, y1: techo }, H }
}
const mascota: Diseno2D = {
  icono: "M5 9a2.500 2.500 0 1 1 3-3h8a2.500 2.500 0 1 1 3 3v6a2.500 2.500 0 1 1-3 3H8a2.500 2.500 0 1 1-3-3zM9 12h6",
  letras: MOLDE("anton", "Letra"), inicioMaquina: { proceso: "co2", grueso: "3" }, plana: true, grueso: [0.5, 4],
  secciones: [
    sec("Placas", [lis("nombres", "Una placa por renglón (/ = otro renglón)", ["Firulais / 55 1234 5678", "Luna / 55 8765 4321", "Max"], 1500), num("piezas", "Copias de cada una", 1, [1, 200], { sufijo: "" })], "Pon el nombre y, después de una diagonal, tu teléfono: si se pierde, así te lo regresan."),
    sec("Forma", [op("forma", [["hueso", "Hueso"], ["redonda", "Redonda"], ["corazon", "Corazón"], ["placa", "Placa"]], { columnas: 2 }), op("talla", [["chica", "Chica"], ["mediana", "Mediana"], ["grande", "Grande"]], { ini: "mediana", pone: { chica: { ancho: "30" }, mediana: { ancho: "38" }, grande: { ancho: "48" } } }), num("ancho", "Ancho", 38, [24, 70]), num("hoyo", "Agujero del aro", 4, [3, 7])]),
  ],
  hacer: (c) => {
    const W = c.n("ancho"), forma = c.s("forma") as FormaPlaca, d = c.d(c.n("hoyo")), nombres = c.l("nombres", 100).filter(conLetras), n = Math.round(c.n("piezas"))
    if (!nombres.length) noSale("Escribe al menos un nombre.")
    if (nombres.length * n > TOPE_LOTE) noSale("Son demasiadas piezas para un solo archivo: baja las copias o divide la lista.")
    const p = placaMascota(c, forma, W, d)
    if (p.zona.y1 - p.zona.y0 < 5 || p.zona.x1 - p.zona.x0 < 10) noSale("La placa queda muy chica para ese agujero: hazla más ancha.")
    const sil = restarC(p.sil, [circulo(p.hoyo[0], p.hoyo[1], d / 2, 32)]), tx = c.parejos(nombres, nombres.map(() => p.zona))
    return {
      piezas: nombres.map((x, i): Pieza2D => ({ ...c.marca(`Placa de mascota: ${enUno(x)}`, sil, [tx[i]]), copias: n, en: enPared(i, nombres.length, W, p.H), tono: "metal" })),
      avisos: ["Para que dure a la intemperie: acrílico de dos capas, aluminio anodizado o acero inoxidable. El MDF y el triplay se hinchan con el agua.", "Lija la orilla hasta que no raspe y usa un aro partido que cierre bien. La placa no sustituye al microchip.", "Si quieres el teléfono por atrás, voltea la pieza y graba otro archivo con sólo ese renglón."],
      datos: [["Cada placa", `${r1(W)} × ${r1(p.H)} mm`], ["Total", String(nombres.length * n)]],
    }
  },
}

// ───────────────────────── Etiquetas de maleta ─────────────────────────
type FormaEtiqueta = "redondeada" | "punta" | "maleta"
/** La etiqueta con la esquina de abajo a la izquierda en (0, 0), su ojal para la correa y dónde se escribe. */
function etiqueta(c: Ctx, forma: FormaEtiqueta, W: number, H: number, ojal: number): { sil: P[][]; ojal: P[][]; zona: Zona; alto: number } {
  const m = pared(c) + 1, g = Math.max(3.5, c.m.minimo, c.m.fresa * 1.02), r = g / 2, ranura = (x0: number, y0: number, x1: number, y1: number) => redondear([rect(x0, y0, x1, y1)], r * 0.98)
  if (forma === "maleta") {
    // el asa hace de ojal: la correa pasa por su hueco
    const wa = Math.max(ojal + 2 * (m + 1), W * 0.34), ha = g + 2 * m, asa = redondear([rect(W / 2 - wa / 2, H - 4, W / 2 + wa / 2, H + ha)], Math.min(5, ha * 0.4))
    return { sil: unirFiguras([...redondear([rect(0, 0, W, H)], Math.min(W, H) * 0.14), ...asa]), ojal: ranura(W / 2 - ojal / 2, H + m - 1, W / 2 + ojal / 2, H + m - 1 + g), zona: { x0: W * 0.07, x1: W * 0.93, y0: H * 0.12, y1: H * 0.86 }, alto: H + ha }
  }
  const x0 = m + 1, x1 = x0 + g, q = Math.min(H * 0.3, W * 0.16)
  const sil = forma === "punta" ? redondear([[[q, 0], [W, 0], [W, H], [q, H], [0, H - q], [0, q]]], 2.5) : redondear([rect(0, 0, W, H)], Math.min(W, H) * 0.16)
  return { sil, ojal: ranura(x0, H / 2 - ojal / 2, x1, H / 2 + ojal / 2), zona: { x0: x1 + m + 1, x1: W - Math.max(4, W * 0.05), y0: H * 0.14, y1: H * 0.86 }, alto: H }
}
const maleta: Diseno2D = {
  icono: "M4 8h16v12H4zM9 8V5h6v3M8 13h8M8 16h5",
  letras: MOLDE("anton", "Letra"), inicioMaquina: { proceso: "co2", grueso: "3" }, plana: true, grueso: [0.5, 6],
  secciones: [
    sec("Etiquetas", [lis("nombres", "Una etiqueta por renglón (/ = otro renglón)", ["Familia Rivera / 55 1234 5678", "Sofía / 3.° B", "Mateo"], 1500), num("piezas", "Copias de cada una", 1, [1, 300], { sufijo: "" })], "Para maletas, mochilas, loncheras y estuches: nombre y teléfono, grupo o correo."),
    sec("Forma", [op("forma", [["redondeada", "Redondeada"], ["punta", "Con punta"], ["maleta", "Maleta"]]), num("ancho", "Ancho", 95, [50, 160]), num("alto", "Alto", 55, [30, 100]), num("ojal", "Largo del ojal para la correa", 14, [8, 30]), sw("filete", "Con filete en la orilla", true)]),
  ],
  hacer: (c) => {
    const W = c.n("ancho"), H = c.n("alto"), forma = c.s("forma") as FormaEtiqueta, nombres = c.l("nombres", 100).filter(conLetras), n = Math.round(c.n("piezas")), largo = c.n("ojal")
    if (!nombres.length) noSale("Escribe al menos un nombre.")
    if (nombres.length * n > TOPE_LOTE) noSale("Son demasiadas piezas para un solo archivo: baja las copias o divide la lista.")
    if (forma !== "maleta" && largo > H - 2 * pared(c) - 6) noSale("El ojal no cabe en ese alto: hazla más alta o el ojal más corto.")
    const p = etiqueta(c, forma, W, H, largo)
    if (p.zona.x1 - p.zona.x0 < 24) noSale("Queda muy poco lugar para el nombre: hazla más ancha.")
    const sil = restarC(p.sil, p.ojal), raya = c.b("filete") ? filete(c, p.sil, 2.2, p.ojal, 0.6) : [], q = c.b("filete") ? 2.4 : 0, zona = { x0: p.zona.x0 + q, x1: p.zona.x1 - q, y0: p.zona.y0 + q, y1: p.zona.y1 - q }
    const tx = c.parejos(nombres, nombres.map(() => zona))
    return {
      piezas: nombres.map((x, i): Pieza2D => ({ ...c.marca(`Etiqueta de equipaje: ${enUno(x)}`, sil, [tx[i]], raya), copias: n, en: enPared(i, nombres.length, W, p.alto), tono: "frente" })),
      avisos: ["Córtalas en acrílico, triplay o piel para láser, y pásales una correa de silicón o un cincho. No cortes PVC ni vinil con láser: sueltan cloro.", "Por seguridad, hay quien pone sólo el nombre y el teléfono, sin la dirección de su casa."],
      datos: [["Cada etiqueta", `${r1(W)} × ${r1(p.alto)} mm`], ["Total", String(nombres.length * n)]],
    }
  },
}

export const PLACAS_MASCOTA: Record<string, Diseno2D> = { "placa-mascota": mascota }
export const ETIQUETAS: Record<string, Diseno2D> = { "etiqueta-maleta": maleta }
