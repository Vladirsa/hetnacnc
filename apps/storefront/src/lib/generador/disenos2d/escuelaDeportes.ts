// Diseños 2D › Escuela y deportes: adorno de birrete o cuadro de generación, tablero de tareas con
// correderas y cuadro de jugador con su número. Puros (sin DOM), en mm; el frente mira hacia -y.
import type { P } from "../geo2d"
import { circulo, estrella, rect, restarC } from "../poligonos"
import { figuraFirme, filete, fotoEn, hoyosColgar, margenColgar, montada, opMontaje, pared, placa } from "./comunes"
import { A_PRESION } from "./escritorio"
import { type Figura, opcionesFigura } from "./figuras"
import { type Diseno2D, DOS_LETRAS, MOLDE, type Pieza2D, lis, noSale, num, op, r1, redondear, sec, sw, txt } from "./kit"
import { deFrente } from "./solido"

// ───────────────────────── Graduación ─────────────────────────
const DE_GRADO: Figura[] = ["birrete", "estrella", "corazon", "mariposa", "flor", "sol"]
const graduacion: Diseno2D = {
  icono: "M2 9l10-5 10 5-10 5zM6 11.500V16c2 2 10 2 12 0v-4.500M21 9.500V15",
  letras: DOS_LETRAS, inicioMaquina: { proceso: "co2", grueso: "3" }, grueso: [1, 6.5],
  secciones: [
    sec("Texto", [txt("nombre", "Nombre (/ = otro renglón)", "Sofía Rivera", 40), txt("carrera", "Carrera, grado o escuela (opcional)", "Lic. en Enfermería", 50), txt("generacion", "Generación (opcional)", "Generación 2023 – 2027", 40)]),
    sec("Pieza", [op("uso", [["birrete", "Para el birrete"], ["pie", "Cuadro de pie"], ["colgar", "Para colgar"]], { columnas: 1 }), num("lado", "Lado", 230, [150, 400]), num("boton", "Agujero para el botón del birrete", 14, [0, 30], { si: (v) => v.uso === "birrete" }), op("figura", [["ninguna", "Sin figura"], ...opcionesFigura(DE_GRADO)], { ini: "birrete", columnas: 3 }), sw("filete", "Con filete en la orilla", true)], "El birrete mide unos 24 cm por lado: mide el tuyo. Con 0 queda sin agujero."),
  ],
  hacer: (c) => {
    const L = c.n("lado"), uso = c.s("uso"), enBirrete = uso === "birrete", nombre = c.s("nombre"), carrera = c.s("carrera"), gen = c.s("generacion"), db = enBirrete && c.n("boton") > 0 ? c.d(c.n("boton")) : 0, hay = c.s("figura") !== "ninguna"
    if (!nombre) noSale("Escribe el nombre.")
    const boton = db ? [circulo(0, L / 2, db / 2, 48)] : [], libre = db / 2 + Math.max(4, pared(c)), q = c.b("filete") ? Math.max(5, L * 0.035) : 0
    // arriba la figura y el nombre; abajo del botón, la carrera y la generación
    const f = hay ? fotoEn(c, c.s("figura") as Figura, 0, L * 0.78, L * 0.3, L * 0.15) : null
    const textos = [
      c.t(nombre, { x0: -L * 0.4, x1: L * 0.4, y0: Math.max(L * 0.54, L / 2 + libre), y1: L * (f ? 0.74 : 0.86) }),
      carrera ? c.opcional("La carrera", c.t(carrera, { x0: -L * 0.38, x1: L * 0.38, y0: L * 0.3, y1: Math.min(L * 0.44, L / 2 - libre) }, 2)) : [],
      gen ? c.opcional("La generación", c.t(gen, { x0: -L * 0.36, x1: L * 0.36, y0: L * 0.13, y1: L * 0.25 }, 2)) : [],
    ]
    // el filete sigue la misma orilla que la placa: recta en el birrete, redondeada en el cuadro
    const forma = enBirrete ? "recta" : "redondeada", raya = q ? filete(c, enBirrete ? redondear(placa(forma, L, L), L * 0.03) : placa(forma, L, L), q, [], Math.max(0.7, L * 0.004)) : []
    const m = montada(c, "Placa", L, L, textos, [...(f ? figuraFirme(c, f.sil) : []), ...raya], { montaje: enBirrete ? "lisa" : uso, huecos: boton, forma })
    return {
      piezas: m.piezas,
      avisos: enBirrete
        ? ["Pégalo al birrete con cinta de doble cara removible o cinta de contacto adhesiva, con el botón de la borla pasando por el agujero. Pregunta antes en tu escuela si dejan adornarlo.", "Que pese poco: cartulina gruesa, acrílico de 2 mm o MDF de 2.5 a 3 mm."]
        : [...(uso === "pie" ? [A_PRESION] : []), "Queda bien en acrílico espejo o en MDF pintado, con la letra grabada."],
      datos: [["Placa", `${r1(L)} × ${r1(L)} mm`], ...(db ? [["Agujero del botón", `${r1(db)} mm`] as [string, string]] : [])],
    }
  },
}

// ───────────────────────── Tablero de tareas ─────────────────────────
const tareas: Diseno2D = {
  icono: "M4 3h16v18H4zM7 8h5M7 12h5M7 16h5M14 8h3M14 12h3M14 16h3M17.500 8h.01M14.500 12h.01M17.500 16h.01",
  letras: DOS_LETRAS, inicioMaquina: { proceso: "co2", grueso: "3" }, grueso: [2.5, 6.5],
  secciones: [
    sec("Tareas", [txt("titulo", "Título", "Tareas de Mateo", 40), lis("tareas", "Una tarea por renglón", ["Tender mi cama", "Lavarme los dientes", "Hacer la tarea", "Dar de comer a Max", "Recoger mis juguetes"], 600)], "De dos a diez tareas. Cada una tiene una corredera: al recorrerla aparece su estrella."),
    sec("Tablero", [num("ancho", "Ancho", 320, [240, 600]), num("alto", "Alto", 300, [160, 700])]),
  ],
  hacer: (c) => {
    const e = c.e, W = c.n("ancho"), H = c.n("alto"), lista = c.l("tareas", 10), n = lista.length, j = c.h + 0.3
    if (n < 2) noSale("Escribe al menos dos tareas.")
    const cabeza = Math.max(34, H * 0.16), pie = Math.max(10, H * 0.04), hr = (H - cabeza - pie) / n, hc = Math.min(26, hr * 0.62), labio = Math.max(4, 1.6 * c.m.minimo), hs = hc - 2 * labio
    if (hr < 22 || hs < Math.max(5, c.m.fresa * 1.1)) noSale("No caben tantas tareas: haz el tablero más alto o pon menos.")
    const mx = Math.max(12, W * 0.05), carril = Math.max(90, W * 0.32), x1 = W / 2 - mx, x0 = x1 - carril, lb = hc * 1.25, z = (i: number) => H - cabeza - (i + 0.5) * hr
    const d = c.d(4), esquina = Math.min(14, W * 0.04), q = margenColgar(c, esquina), hoyos = hoyosColgar(c, W, H, esquina), sil = restarC(redondear([rect(-W / 2, 0, W / 2, H)], esquina), hoyos)
    const filas = lista.map((_, i) => i), canales = filas.map((i) => rect(x0, z(i) - hc / 2, x1, z(i) + hc / 2)), rendijas = filas.flatMap((i) => redondear([rect(x0 + labio, z(i) - hs / 2, x1 - labio, z(i) + hs / 2)], Math.min(2, hs * 0.3)))
    // la estrella va en el fondo, donde descansa la corredera: al recorrerla queda a la vista
    const re = Math.max(2.5, hs / 2 - 1), estrellas = filas.map((i) => estrella(x0 + lb / 2, z(i), re, re * 0.45, 5))
    const letras = c.parejos(lista, filas.map((i) => ({ x0: -W / 2 + mx, x1: x0 - 8, y0: z(i) - hr * 0.3, y1: z(i) + hr * 0.3 })), 2, true)
    const frente = c.marca("Frente", restarC(sil, rendijas), [c.t(c.s("titulo"), { x0: -W / 2 + q + d + 6, x1: W / 2 - q - d - 6, y0: H - cabeza + 6, y1: H - Math.max(7, cabeza * 0.16) }), ...letras.map((t, i) => c.opcional(`La tarea «${lista[i]}»`, t))])
    // la corredera en su carril: la primera ya recorrida, para que se vea su estrella
    const xb = (i: number) => (i === 0 ? x1 - lb - j : x0 + j), lc = lb - 2 * labio, boton = c.marca("Botón", [circulo(0, 0, hc / 2, 48)], [], [estrella(0, 0, hc * 0.3, hc * 0.13, 5)])
    return {
      piezas: [
        { ...frente, en: [deFrente(0, 0, 0)], tono: "frente" },
        { nombre: "Carriles", corte: restarC(sil, canales), en: [deFrente(0, e, 0)], tono: "madera" },
        { ...c.marca("Fondo", sil, [], estrellas), en: [deFrente(0, 2 * e, 0)], tono: "fondo" },
        { nombre: "Corredera", corte: [rect(0, 0, lb - 2 * j, hc - 2 * j)], en: filas.map((i) => deFrente(xb(i) + j, e, z(i) - hc / 2 + j)), tono: "acento" },
        { nombre: "Cuello de la corredera", corte: [rect(0, 0, lc - 2 * j, hs - 2 * j)], en: filas.map((i) => deFrente(xb(i) + labio + j, 0, z(i) - hs / 2 + j)), tono: "acento" },
        { ...boton, en: filas.map((i) => deFrente(xb(i) + lb / 2, -e, z(i))), tono: "acento" },
      ],
      avisos: ["Se pega en este orden: el fondo, los carriles, cada corredera suelta en su carril y el frente encima. Luego pega el cuello a la corredera por la rendija, y el botón al cuello. No le pongas pegamento a nada que deba correr.", "Si una corredera se atora, líjale las orillas. Cuélgalo de dos clavos por los agujeros de arriba.", "Los botones son piezas chicas: no es para menores de 3 años."],
      datos: [["Tablero", `${r1(W)} × ${r1(H)} × ${r1(3 * e)} mm`], ["Tareas", String(n)], ["Cada corredera recorre", `${r1(carril - lb)} mm`]],
    }
  },
}

// ───────────────────────── Cuadro de jugador ─────────────────────────
/** La playera, de ancho 1 y con el dobladillo en y = 0; `mangas`: con mangas cortas o de tirantes. */
function playera(mangas: boolean): P[] {
  const der: P[] = mangas
    ? [[0.31, 0], [0.31, 0.66], [0.44, 0.58], [0.5, 0.74], [0.2, 0.98], [0.14, 0.93], [0.07, 0.905], [0, 0.9]]
    : [[0.3, 0], [0.3, 0.6], [0.265, 0.72], [0.25, 0.98], [0.15, 0.98], [0.12, 0.86], [0.06, 0.79], [0, 0.77]]
  return [...der, ...der.slice(0, -1).reverse().map(([x, y]): P => [-x, y])]
}
const jugador: Diseno2D = {
  icono: "M8 3l-5 3 2 4 2-1v11h10V9l2 1 2-4-5-3c-1 2-5 2-6 0zM10 12h4v5h-4z",
  letras: MOLDE("anton", "Letra"), inicioMaquina: { proceso: "co2", grueso: "3" }, grueso: [1, 9],
  secciones: [
    sec("Jugador", [txt("nombre", "Nombre", "Mateo", 16), txt("numero", "Número", "10", 3), txt("equipo", "Equipo o liga (opcional)", "Halcones", 30), txt("temporada", "Temporada o categoría (opcional)", "Temporada 2027", 30)]),
    sec("Cuadro", [op("playera", [["mangas", "Con mangas"], ["tirantes", "Sin mangas"]], { columnas: 2 }), num("ancho", "Ancho", 220, [140, 500]), num("alto", "Alto", 280, [180, 600]), opMontaje()], "La playera es otra pieza que se pega encima del fondo: píntala del color de tu equipo antes de pegarla."),
  ],
  hacer: (c) => {
    const W = c.n("ancho"), H = c.n("alto"), nombre = c.s("nombre"), numero = c.s("numero"), equipo = c.s("equipo"), temporada = c.s("temporada"), mangas = c.s("playera") !== "tirantes"
    if (!nombre && !numero) noSale("Escribe el nombre o el número.")
    const arriba = temporada ? H * 0.12 : H * 0.06, abajo = equipo ? H * 0.17 : H * 0.07, Wj = Math.min(W * 0.84, (H - arriba - abajo) / 0.98), yj = abajo + (H - arriba - abajo - Wj * 0.98) / 2
    if (Wj < 90) noSale("El cuadro es muy chico para la playera: hazlo más grande.")
    const sil = redondear([playera(mangas).map(([x, y]): P => [x * Wj, y * Wj])], Wj * 0.012), ancho = mangas ? 0.25 : 0.22
    const camisa = c.marca("Playera", sil, [
      nombre ? c.t(nombre, { x0: -Wj * ancho, x1: Wj * ancho, y0: Wj * (mangas ? 0.69 : 0.6), y1: Wj * (mangas ? 0.8 : 0.71) }) : [],
      numero ? c.t(numero, { x0: -Wj * ancho, x1: Wj * ancho, y0: Wj * 0.16, y1: Wj * (mangas ? 0.63 : 0.55) }) : [],
    ], filete(c, sil, Math.max(2.5, Wj * 0.018), [], Math.max(0.6, Wj * 0.004)))
    const m = montada(c, "Fondo", W, H, [equipo ? c.t(equipo, { x0: -W * 0.36, x1: W * 0.36, y0: H * 0.05, y1: H * 0.14 }) : [], temporada ? c.opcional("La temporada", c.t(temporada, { x0: -W * 0.3, x1: W * 0.3, y0: H * 0.915, y1: H * 0.965 })) : []], [])
    const l = m.lugar
    return {
      piezas: [...m.piezas, { ...camisa, en: [deFrente(0, l.o[1] - c.e, l.o[2] + yj)], tono: "acento" } as Pieza2D],
      avisos: ["Pega la playera centrada sobre el fondo. Contrasta más si las cortas en dos colores, o si pintas una antes de pegar.", ...(c.s("montaje") === "pie" ? [A_PRESION] : [])],
      datos: [["Fondo", `${r1(W)} × ${r1(H)} mm`], ["Playera", `${r1(Wj)} × ${r1(Wj * 0.98)} mm`]],
    }
  },
}

export const GRADUACION_TAREAS: Record<string, Diseno2D> = { "graduacion-birrete": graduacion, "tablero-tareas": tareas }
export const JUGADOR: Record<string, Diseno2D> = { "cuadro-jugador": jugador }
