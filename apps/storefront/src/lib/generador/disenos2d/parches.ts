// Diseños 2D › Piel y grabado en redondo: parches para gorra en lote y el arte para grabar vasos y
// termos en el rodillo. Puros (sin DOM), en mm.
import type { P } from "../geo2d"
import { circulo, desplazarC, rect, restarC } from "../poligonos"
import { aire, enPared, figuraFirme, filete, fotoEn, type Forma, opForma, placa } from "./comunes"
import { type Figura, opcionesFigura } from "./figuras"
import { type Diseno2D, MOLDE, type Pieza2D, img, lis, noSale, num, op, r1, redondear, sec } from "./kit"

/** Un renglón que sólo trae diagonales no es un nombre. */
const conLetras = (x: string) => !!x.replace(/[\s/]/g, "")
const DE_GORRA: Figura[] = ["caballo", "toro", "gallo", "venado", "agave", "cactus", "montana", "sombrero", "estrella", "pez", "tuerca", "calavera"]
/** Puntos a cada `paso` mm sobre un contorno cerrado, repartidos parejo. */
function alLargo(p: P[], paso: number): P[] {
  const largos = p.map((a, i) => Math.hypot(p[(i + 1) % p.length][0] - a[0], p[(i + 1) % p.length][1] - a[1])), total = largos.reduce((s, x) => s + x, 0), n = Math.max(3, Math.round(total / paso)), out: P[] = []
  let i = 0, antes = 0
  for (let k = 0; k < n; k++) {
    const s = (k * total) / n
    while (antes + largos[i] < s) antes += largos[i++]
    const t = (s - antes) / (largos[i] || 1), a = p[i], b = p[(i + 1) % p.length]
    out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t])
  }
  return out
}

// ───────────────────────── Parches para gorra ─────────────────────────
const parche: Diseno2D = {
  icono: "M4 8a8 6 0 0 1 16 0v8a8 6 0 0 1-16 0zM8 11h8M9 14h6",
  letras: MOLDE("anton", "Letra"), inicioMaquina: { proceso: "co2", grueso: "1.5" }, plana: true, grueso: [0.5, 3.5],
  secciones: [
    sec("Texto y figura", [lis("nombres", "Un parche por renglón (/ = otro renglón)", ["Rancho / El Mezquite", "Taller Rivera", "Mateo"], 1500), num("piezas", "Copias de cada uno", 1, [1, 300], { sufijo: "" }), op("figura", [["ninguna", "Sin figura"], ...opcionesFigura(DE_GORRA)], { ini: "caballo", columnas: 3 }), img("foto", "O sube tu logo (fondo liso)")], "Para gorras, chamarras, mochilas y termos: sale un parche por renglón, todos con la misma letra."),
    sec("Parche", [opForma(["redondeada", "ovalada", "hexagonal", "redonda", "clasica"]), num("ancho", "Ancho", 70, [35, 120]), num("alto", "Alto", 50, [25, 100]), op("orilla", [["costura", "Agujeros para coser"], ["filete", "Filete grabado"], ["lisa", "Lisa"]])]),
  ],
  hacer: (c) => {
    const W = c.n("ancho"), H = c.n("alto"), forma = c.s("forma") as Forma, orilla = c.s("orilla"), nombres = c.l("nombres", 100).filter(conLetras), lista = nombres.length ? nombres : [""], n = Math.round(c.n("piezas")), hay = c.s("figura") !== "ninguna" || !!c.figura
    if (!hay && !nombres.length) noSale("Escribe un texto o elige una figura.")
    const sil = placa(forma, W, H), q = orilla === "lisa" ? 0 : orilla === "costura" ? 5 : 3.5, [ax, ay] = aire(forma, W, H).map((x) => x + q), adentro = desplazarC(sil, -3)
    if (!adentro.length || W - 2 * ax < 12 || H - 2 * ay < 8) noSale("El parche queda muy chico para esa orilla: hazlo más grande.")
    const hoyos = orilla === "costura" ? alLargo(adentro[0], 4).map(([x, y]) => circulo(x, y, 0.6, 8)) : [], raya = orilla === "filete" ? filete(c, sil, 2.5, [], 0.6) : []
    const alto = H - 2 * ay, yf = nombres.length ? ay + alto * 0.46 : ay, f = hay ? fotoEn(c, c.s("figura") === "ninguna" ? "estrella" : (c.s("figura") as Figura), 0, yf, W - 2 * ax, ay + alto - yf) : null
    const marca = f ? figuraFirme(c, c.figura && f.lineas.length ? restarC(f.sil, f.lineas) : f.sil) : []
    const tx = c.parejos(lista, lista.map(() => ({ x0: -W / 2 + ax, x1: W / 2 - ax, y0: ay, y1: f ? ay + alto * 0.4 : ay + alto })))
    return {
      piezas: lista.map((x, i): Pieza2D => ({ ...c.marca(x ? `Parche: ${x.replace(/\s*\/\s*/g, " ")}` : "Parche", restarC(sil, hoyos), [tx[i]], [...marca, ...raya]), copias: n, en: enPared(i, lista.length, W, H), tono: "madera" })),
      avisos: ["Usa piel sintética hecha para láser o piel curtida al vegetal. No cortes piel con PVC ni vinil: sueltan cloro, que es tóxico y daña la máquina.", "Pégalo con plancha si tu material trae adhesivo térmico, o cóselo por los agujeros. Haz una prueba de potencia en un retazo: cada piel graba distinto."],
      datos: [["Cada parche", `${r1(W)} × ${r1(H)} mm`], ["Total", String(lista.length * n)]],
    }
  },
}

// ───────────────────────── Arte para el rodillo ─────────────────────────
const DE_VASO: Figura[] = ["corazon", "estrella", "flor", "mariposa", "huella", "gato", "perro", "luna", "sol", "colibri", "cactus", "calavera"]
const rodillo: Diseno2D = {
  icono: "M7 3h10l-1 18H8zM3 12h4M17 12h4M9.500 9h5M10 13h4",
  letras: MOLDE("lobster", "Letra"), inicioMaquina: { proceso: "co2", grueso: "1" }, plana: true, grueso: [0.2, 3],
  secciones: [
    sec("Vaso", [op("vaso", [["termo20", "Termo de 20 oz"], ["termo30", "Termo de 30 oz"], ["taza", "Taza de 11 oz"], ["botella", "Botella o cilindro"], ["otro", "Otro: mide el tuyo"]], { columnas: 2, pone: { termo20: { diametro: "76", alto: "110" }, termo30: { diametro: "88", alto: "130" }, taza: { diametro: "82", alto: "80" }, botella: { diametro: "73", alto: "120" } } }), num("diametro", "Diámetro donde se graba", 76, [30, 220]), num("alto", "Alto de la franja", 110, [20, 300]), num("vuelta", "Cuánto rodea", 35, [10, 100], { sufijo: "%" })], "Las medidas de la lista son aproximadas: mide tu vaso con una cinta y divide el contorno entre 3.1416."),
    sec("Dibujo", [lis("nombres", "Un vaso por renglón (/ = otro renglón)", ["Sofía", "Mateo", "Abuela / Carmen"], 1500), op("figura", [["ninguna", "Sin figura"], ...opcionesFigura(DE_VASO)], { ini: "mariposa", columnas: 3 }), img("foto", "O tu dibujo o logo (fondo liso)")], "Sale una franja por renglón, todas con la misma letra, lista para mandarla al rodillo."),
  ],
  hacer: (c) => {
    const D = c.n("diametro"), h = c.n("alto"), v = c.n("vuelta") / 100, contorno = Math.PI * D, W = contorno * v, nombres = c.l("nombres", 100).filter(conLetras), lista = nombres.length ? nombres : [""], hay = c.s("figura") !== "ninguna" || !!c.figura, m = Math.max(3, Math.min(W, h) * 0.06)
    if (!hay && !nombres.length) noSale("Escribe un texto o elige una figura.")
    const sil = [rect(-W / 2, 0, W / 2, h)], f = hay ? fotoEn(c, c.s("figura") === "ninguna" ? "corazon" : (c.s("figura") as Figura), 0, nombres.length ? h * 0.46 : m, W - 4 * m, nombres.length ? h * 0.54 - m : h - 2 * m) : null
    const marca = f ? figuraFirme(c, c.figura && f.lineas.length ? restarC(f.sil, f.lineas) : f.sil) : []
    const tx = c.parejos(lista, lista.map(() => ({ x0: -W / 2 + 1.5 * m, x1: W / 2 - 1.5 * m, y0: m, y1: f ? h * 0.4 : h - m })))
    if (v > 0.95) c.avisa("Con la vuelta completa el principio y el final del dibujo se encuentran: deja un espacio para que no se encimen.")
    return {
      piezas: lista.map((x, i): Pieza2D => ({ ...c.marca(x ? `Franja: ${x.replace(/\s*\/\s*/g, " ")}` : "Franja", sil, [tx[i]], marca), en: enPared(i, lista.length, W, h), tono: "metal" })),
      avisos: ["El rectángulo es la guía de la franja, para centrar el dibujo: no lo grabes en el vaso. Si tu rodillo corre en el otro eje, gira el dibujo 90°.", "En vasos cónicos, calza el rodillo hasta que la cara de arriba quede a nivel y mide el diámetro a media franja.", "Haz una prueba sobre cinta de enmascarar antes de grabar el vaso bueno."],
      datos: [["Contorno del vaso", `${r1(contorno)} mm`], ["Franja", `${r1(W)} × ${r1(h)} mm`], ["Vuelta que abarca", `${r1(360 * v)}°`]],
    }
  },
}

export const PARCHES: Record<string, Diseno2D> = { "parche-gorra": parche, "grabado-rodillo": rodillo }
