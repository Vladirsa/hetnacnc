// Diseños 2D › Juegos de mesa y música: torre y bandeja de dados, púas con nombre, caja de kalimba y
// soporte de pared para guitarra. Puros (sin DOM), en mm; el frente mira hacia -y.
import type { P } from "../geo2d"
import { bez, caja, circulo, rect, restarC, unirFiguras } from "../poligonos"
import { parado } from "./casaRegalos"
import { enPared, figuraFirme, fotoEn, type Forma, opForma, placa } from "./comunes"
import { A_PRESION } from "./escritorio"
import { type Figura, opcionesFigura } from "./figuras"
import { type Diseno2D, MOLDE, type Pieza2D, type Tramo, aliviar, cajon, espigas, lis, noSale, num, op, r1, ranurasY, ranurasX, redondear, sec, sw, tabla, txt } from "./kit"
import { type Lugar, acostada, deFrente, deLado } from "./solido"

const RAD = Math.PI / 180
const poligono = (n: number, R: number, giro = 0): P[] => Array.from({ length: n }, (_, i): P => [R * Math.cos(giro + (i * 2 * Math.PI) / n), R * Math.sin(giro + (i * 2 * Math.PI) / n)])

// ───────────────────────── Torre de dados ─────────────────────────
const DE_JUEGO: Figura[] = ["calavera", "estrella", "luna", "sol", "corazon", "gato", "ajolote", "montana", "arbol"]
const torre: Diseno2D = {
  icono: "M7 2h8v14H7zM7 6l6 3M15 11l-6 3M3 16h12v5H3zM4.500 18.500h.01",
  letras: MOLDE("anton", "Letra"), inicioMaquina: { proceso: "co2", grueso: "3" }, grueso: [2.5, 6.5],
  secciones: [
    sec("Frente", [txt("nombre", "Nombre o equipo (opcional)", "Mateo", 20), op("figura", [["ninguna", "Sin figura"], ...opcionesFigura(DE_JUEGO)], { ini: "calavera", columnas: 3 })]),
    sec("Torre", [num("ancho", "Ancho por dentro", 70, [55, 120]), num("fondo", "Fondo por dentro", 80, [75, 110]), num("alto", "Alto", 240, [200, 400]), num("bandeja", "Largo de la bandeja", 110, [60, 200])], "Echas los dados por arriba, rebotan en tres rampas y salen a la bandeja. Para dados de hasta 22 mm."),
  ],
  hacer: (c) => {
    const e = c.e, X = c.n("ancho"), Y = c.n("fondo"), H = c.n("alto"), T = c.n("bandeja"), a = Math.max(4, 1.25 * e + 0.5, c.m.minimo), z0 = a + e, S = 45, hb = 30, dl = 0.3, al = 38 * RAD, be = 24 * RAD
    const ys0 = -(2 * e + T + a), Ltot = 2 * a + 3 * e + T + Y, ca = Math.cos(al), sa = Math.sin(al), cb = Math.cos(be), sb = Math.sin(be)
    // la de salida nace en la bandeja y sube hasta la espalda; las otras dos bajan en zigzag
    const yF = -e - 4, L3 = (Y - dl - yF) / cb, sobre3 = (y: number) => z0 + dl + (y - yF) * (sb / cb) + e / cb
    const llega = 0.58 * Y, L1 = llega / ca, zA = z0 + H - 16 - e * ca, z1 = zA - llega * (sa / ca), y2 = Y - dl - e * sa - llega
    const zMin = sobre3(y2) + 30 + e / ca + llega * (sa / ca), zMax = z1 - 12
    if (zMax < zMin) noSale("La torre queda muy baja para sus tres rampas: hazla más alta o con menos fondo.")
    const zB = (zMin + zMax) / 2
    const una = (L: number, donde = 0.5): Tramo[] => { const t = Math.min(L * 0.4, Math.max(14, 4 * e)); return [[L * donde - t / 2, L * donde + t / 2]] }
    const t1 = una(L1), t3 = una(L3, 0.6)
    const rampas: { l: Lugar; t: Tramo[] }[] = [
      { l: { o: [0, dl, zA], u: [1, 0, 0], v: [0, ca, -sa] }, t: t1 },
      { l: { o: [0, Y - dl - e * sa, zB], u: [1, 0, 0], v: [0, -ca, -sa] }, t: t1 },
      { l: { o: [0, yF, z0 + dl], u: [1, 0, 0], v: [0, cb, sb] }, t: t3 },
    ]
    // la ranura de cada rampa en el costado, inclinada como ella
    const inclinadas = rampas.flatMap(({ l, t }) => t.map(([p, q]) => c.hueco(p, 0, q, e).map(([s, d]): P => [l.o[1] - ys0 + s * l.v[1] - d * l.v[2], l.o[2] + s * l.v[2] + d * l.v[1]])))
    const Lp = T + Y + 3 * e, tP = espigas(Lp, e), tB = espigas(hb, e), tF = espigas(H - S, e), tZ = espigas(H, e), xt = e + T
    const perfil = redondear([[[0, 0], [Ltot, 0], [Ltot, z0 + H], [xt, z0 + H], [xt, z0 + S + 30], [xt - Math.min(T * 0.6, 60), z0 + hb], [0, z0 + hb]]], 3)
    const costado = restarC(perfil, [...ranurasX(c, tP, a, a), ...ranurasY(c, tB, a, z0), ...ranurasY(c, tF, a + e + T, z0 + S), ...ranurasY(c, tZ, a + 2 * e + T + Y, z0), ...inclinadas])
    const Hf = H - S, hay = c.s("figura") !== "ninguna", nombre = c.s("nombre"), f = hay ? fotoEn(c, c.s("figura") as Figura, X / 2, Hf * (nombre ? 0.42 : 0.3), X * 0.62, Hf * 0.4) : null
    const frente = c.marca("Frente de la torre", tabla(c, X, Hf, { izq: tF, der: tF }), [!nombre ? [] : f ? c.t(nombre, { x0: X * 0.12, x1: X * 0.88, y0: Hf * 0.16, y1: Hf * 0.34 }) : parado(c, nombre, { x0: X * 0.22, x1: X * 0.78, y0: Hf * 0.12, y1: Hf * 0.88 })], f ? figuraFirme(c, f.sil) : [])
    const piezas: Pieza2D[] = [
      { nombre: "Piso", corte: tabla(c, X, Lp, { izq: tP, der: tP }), en: [acostada(0, -2 * e - T, a)], tono: "fondo" },
      { ...frente, en: [deFrente(0, 0, z0 + S)], tono: "frente" },
      { nombre: "Espalda", corte: tabla(c, X, H, { izq: tZ, der: tZ }), en: [deFrente(0, Y + e, z0)], tono: "frente" },
      { nombre: "Frente de la bandeja", corte: tabla(c, X, hb, { izq: tB, der: tB }), en: [deFrente(0, -e - T, z0)], tono: "frente" },
      { nombre: "Costado", corte: costado, en: [deLado(-e, ys0, 0), deLado(X, ys0, 0)] },
      { nombre: "Rampa", corte: tabla(c, X, L1, { izq: t1, der: t1 }), en: [rampas[0].l, rampas[1].l], tono: "acento" },
      { nombre: "Rampa de salida", corte: tabla(c, X, L3, { izq: t3, der: t3 }), en: [rampas[2].l], tono: "acento" },
    ]
    return {
      piezas, avisos: [A_PRESION, "Arma primero un costado con las tres rampas y las paredes, y al final cierra con el otro. Forra la bandeja con fieltro para que no suene tanto."],
      datos: [["Por fuera", `${r1(X + 2 * e)} × ${r1(Ltot)} × ${r1(z0 + H)} mm`], ["Salida", `${r1(S - (sobre3(0) - z0))} mm de alto`]],
    }
  },
}

// ───────────────────────── Bandeja de dados ─────────────────────────
const bandeja: Diseno2D = {
  icono: "M12 2l8.660 5v10L12 22l-8.660-5V7zM12 6l5.200 3v6L12 18l-5.200-3V9z",
  letras: MOLDE("anton", "Letra"), inicioMaquina: { proceso: "co2", grueso: "3" }, grueso: [2.5, 9],
  secciones: [
    sec("Bandeja", [op("forma", [["hexagonal", "Hexagonal"], ["octagonal", "Octagonal"], ["rectangular", "Rectangular"], ["redonda", "Redonda"]], { columnas: 2 }), txt("nombre", "Nombre o equipo", "Mateo", 24), num("ancho", "Ancho", 220, [140, 400]), num("fondo", "Fondo", 160, [100, 300], { si: (v) => v.forma === "rectangular" })]),
    sec("Orilla", [num("orilla", "Ancho de la orilla", 15, [10, 30]), num("capas", "Capas de la orilla", 3, [2, 8], { sufijo: "" })], "Es una base y varios aros pegados encima: entre más capas, más alta la orilla. El nombre va grabado en la orilla de arriba; en la redonda, en la base."),
  ],
  hacer: (c) => {
    const e = c.e, W = c.n("ancho"), F = c.n("fondo"), w = Math.max(c.n("orilla"), 3 * c.m.minimo), n = Math.round(c.n("capas")), forma = c.s("forma"), nombre = c.s("nombre"), C30 = Math.cos(Math.PI / 6), C22 = Math.cos(Math.PI / 8)
    // el contorno metido `d` mm, y su orilla de enfrente: de dónde a dónde corre y a qué altura
    const contorno = (d: number): P[][] => forma === "hexagonal" ? [poligono(6, W / 2 - d / C30)] : forma === "octagonal" ? [poligono(8, (W / 2 - d) / C22, Math.PI / 8)] : forma === "redonda" ? [circulo(0, 0, W / 2 - d, 120)] : redondear([rect(-W / 2 + d, -F / 2 + d, W / 2 - d, F / 2 - d)], Math.max(2, 12 - d))
    const alto = forma === "hexagonal" ? W * C30 : forma === "rectangular" ? F : W, largo = forma === "hexagonal" ? W / 2 : forma === "octagonal" ? W * Math.tan(Math.PI / 8) : forma === "rectangular" ? W - 24 : 0
    if (alto - 2 * w < 60) noSale("La orilla se come la bandeja: hazla más ancha o con la orilla más angosta.")
    const fuera = contorno(0), aro = restarC(fuera, contorno(w)), y0 = -alto / 2, enOrilla = largo > 0
    const tx = nombre ? (enOrilla ? c.t(nombre, { x0: -largo * 0.42, x1: largo * 0.42, y0: y0 + w * 0.2, y1: y0 + w * 0.8 }) : c.t(nombre, { x0: -W * 0.28, x1: W * 0.28, y0: -W * 0.09, y1: W * 0.09 })) : []
    return {
      piezas: [
        { ...c.marca("Base", fuera, [enOrilla ? [] : tx]), en: [acostada(0, 0, 0)], tono: "fondo" },
        ...(n > 1 ? [{ nombre: "Aro", corte: aro, en: Array.from({ length: n - 1 }, (_, i) => acostada(0, 0, (i + 1) * e)), tono: "madera" } as Pieza2D] : []),
        { ...c.marca("Aro de arriba", aro, [enOrilla ? tx : []]), en: [acostada(0, 0, n * e)], tono: "frente" },
      ],
      avisos: ["Pega los aros sobre la base, uno por uno, y prénsalos con peso mientras secan. Lo que sobra de adentro de los aros sirve para llaveros o fichas.", "Forra el fondo con fieltro adhesivo para que los dados no reboten ni suenen."],
      datos: [["Por fuera", `${r1(W)} × ${r1(alto)} × ${r1((n + 1) * e)} mm`], ["Orilla", `${r1(n * e)} mm de alto`], ["Fieltro", `${r1(W - 2 * w)} × ${r1(alto - 2 * w)} mm`]],
    }
  },
}

// ───────────────────────── Púas de guitarra ─────────────────────────
const PUAS: Record<string, { w: number; h: number; hombro: number; punta: number }> = { clasica: { w: 26, h: 31, hombro: 0.66, punta: 0.24 }, jazz: { w: 21, h: 26, hombro: 0.68, punta: 0.14 }, gota: { w: 20, h: 28, hombro: 0.72, punta: 0.1 } }
function pua(forma: string, k: number): { sil: P[][]; w: number; h: number } {
  const medida = (sil: P[][]) => { const q = caja(sil); return { sil: sil.map((p) => p.map(([x, y]) => [x, y - q.y0] as P)), w: q.x1 - q.x0, h: q.y1 - q.y0 } }
  if (forma === "triangular") return medida(redondear([poligono(3, 19.500 * k, -Math.PI / 2)], 5 * k))
  const q = PUAS[forma] || PUAS.clasica, w = q.w * k, h = q.h * k, y = h * q.hombro
  const der: P[] = [...bez([0, 0], [w * q.punta, 0], [w * 0.52, y - h * 0.34], [w / 2, y], 22), ...bez([w / 2, y], [w / 2, y + (h - y) * 0.62], [w * 0.28, h], [0, h], 22)]
  return medida([[...der, ...der.slice(1, -1).reverse().map(([a, b]): P => [-a, b])]])
}
const puas: Diseno2D = {
  icono: "M12 21c-1-4-7-7-7-12a7 7 0 0 1 14 0c0 5-6 8-7 12zM9 9h6",
  letras: MOLDE("anton", "Letra"), inicioMaquina: { proceso: "co2", grueso: "1" }, plana: true, grueso: [0.4, 3],
  secciones: [
    sec("Púas", [op("forma", [["clasica", "Clásica"], ["jazz", "Jazz"], ["triangular", "Triangular"], ["gota", "Gota"]], { columnas: 2 }), lis("nombres", "Un nombre o texto por renglón", ["Mateo", "Sofía", "Rock"], 1200), num("piezas", "Copias de cada una", 3, [1, 100], { sufijo: "" })], "Para regalar a la banda, vender en tu tienda de música o dar en la escuela: sale una púa por renglón."),
    sec("Detalles", [num("tamano", "Tamaño", 100, [80, 160], { sufijo: "%" }), sw("hoyo", "Con agujero para collar o llavero", false)]),
  ],
  hacer: (c) => {
    const k = c.n("tamano") / 100, p = pua(c.s("forma"), k), hoyo = c.b("hoyo"), d = c.d(2.5), nombres = c.l("nombres", 80), lista = nombres.length ? nombres : [""], n = Math.round(c.n("piezas")), tri = c.s("forma") === "triangular"
    const cy = p.h * (tri ? 0.6 : 0.64), zona = { x0: -p.w * 0.33, x1: p.w * 0.33, y0: cy - p.h * (hoyo ? 0.2 : 0.14), y1: cy + p.h * (hoyo ? 0.04 : 0.14) }
    const tx = c.parejos(lista, lista.map(() => zona)), sil = hoyo ? restarC(p.sil, [circulo(0, p.h - Math.max(d * 1.6, d / 2 + 2.2 * c.m.minimo), d / 2, 24)]) : p.sil
    return {
      piezas: lista.map((x, i): Pieza2D => ({ ...c.marca(x ? `Púa: ${x}` : "Púa", sil, [tx[i].length ? c.opcional(`El nombre «${x}»`, tx[i]) : []]), copias: n, en: enPared(i, lista.length, p.w, p.h), tono: "frente" })),
      avisos: ["Córtalas en acrílico o acetal de 0.5 a 1 mm, o en madera dura de 1.5 a 2 mm, y líjales la orilla. No cortes PVC ni vinil con láser: sueltan cloro.", "El grueso cambia el sonido: delgada para rasguear, gruesa para puntear."],
      datos: [["Cada púa", `${r1(p.w)} × ${r1(p.h)} mm`], ["Total", String(lista.length * n)]],
    }
  },
}

// ───────────────────────── Kalimba ─────────────────────────
const NOTAS: Record<string, string[]> = { letras: ["C", "D", "E", "F", "G", "A", "B"], solfeo: ["Do", "Re", "Mi", "Fa", "Sol", "La", "Si"], numeros: ["1", "2", "3", "4", "5", "6", "7"] }
const kalimba: Diseno2D = {
  icono: "M5 3h14v18H5zM8 6v9M10.500 6v11M13 6v12M15.500 6v10M12 19.500h.01",
  letras: MOLDE("lobster", "Letra"), inicioMaquina: { proceso: "co2", grueso: "3" }, grueso: [2.5, 6.5],
  secciones: [
    sec("Kalimba", [txt("nombre", "Nombre (opcional)", "Sofía", 24), num("teclas", "Teclas de tu juego", 17, [5, 21], { sufijo: "" }), op("notas", [["letras", "C D E"], ["solfeo", "Do Re Mi"], ["numeros", "1 2 3"], ["sin", "Sin marcas"]], { columnas: 2 })], "Es la caja de resonancia. Las teclas de acero y su puente se compran aparte, en juego: mide el tuyo antes de cortar."),
    sec("Caja por dentro", [num("ancho", "Ancho", 130, [80, 240]), num("largo", "Largo", 180, [140, 260]), num("alto", "Alto", 40, [25, 70]), num("boca", "Boca del sonido", 30, [15, 50])]),
  ],
  hacer: (c) => {
    const e = c.e, X = c.n("ancho"), Y = c.n("largo"), Z = c.n("alto"), n = Math.round(c.n("teclas")), paso = (X * 0.9) / n, k = cajon(c, X, Y, Z), d = Math.min(c.n("boca"), X * 0.5), nombre = c.s("nombre"), notas = NOTAS[c.s("notas")]
    if (paso < 6.5) noSale("No caben tantas teclas en ese ancho: hazla más ancha o usa un juego de menos teclas.")
    const yp = Y * 0.76, tapa = restarC(redondear([rect(-e, -e - k.a, X + e, Y + e + k.a)], 3), [circulo(X / 2, Y * 0.4, d / 2, 72)])
    // la más grave va al centro y las demás suben alternando a la izquierda y a la derecha
    const centro = Math.floor(n / 2), lugar = (p: number) => centro + (p % 2 ? -(p + 1) / 2 : p / 2), orden = Array.from({ length: n }, (_, p) => p).filter((p) => lugar(p) >= 0 && lugar(p) < n)
    const marcas = notas ? c.parejos(orden.map((p) => notas[p % 7]), orden.map((p) => { const x = X * 0.05 + (lugar(p) + 0.5) * paso; return { x0: x - paso * 0.42, x1: x + paso * 0.42, y0: Y * 0.9, y1: Y * 0.955 } })) : []
    const guia = [yp, yp + Y * 0.07].map((y) => rect(X * 0.05, y - 0.3, X * 0.95, y + 0.3))
    return {
      piezas: [
        k.fondo, k.frente, k.espalda, k.costados,
        { ...c.marca("Tapa", tapa, [nombre ? c.t(nombre, { x0: X * 0.15, x1: X * 0.85, y0: Y * 0.05, y1: Y * 0.17 }) : [], ...marcas], guia), en: [acostada(0, 0, k.z0 + Z)], tono: "frente" },
        { nombre: "Apoyo del puente", corte: [rect(0, 0, X * 0.9, 8)], en: [yp, yp + Y * 0.07].map((y) => acostada(X * 0.05, y - 4, k.z0 + Z + e)), tono: "oscuro" },
      ],
      avisos: ["Pega toda la caja, tapa incluida, para que no zumbe. En triplay de 3 mm suena claro; en MDF suena más apagado.", "Los apoyos van sobre las dos rayas; encima se atornilla el puente de tu juego. Afina con una aplicación, metiendo o sacando cada tecla.", "Las marcas siguen el acomodo común, con la nota más grave al centro: revisa el de tu juego."],
      datos: [["Por fuera", `${r1(X + 2 * e)} × ${r1(Y + 2 * e + 2 * k.a)} × ${r1(k.z0 + Z + e)} mm`], ["Entre teclas", `${r1(paso)} mm`]],
    }
  },
}

// ───────────────────────── Soporte de pared para guitarra ─────────────────────────
const soporte: Diseno2D = {
  icono: "M6 2h12v20H6zM9 10h2v6M15 10h-2v6M9 10h6M12 5h.01",
  letras: MOLDE("lobster", "Letra"), inicioMaquina: { proceso: "router", grueso: "15" }, grueso: [6, 19],
  secciones: [
    sec("Soporte", [op("instrumento", [["guitarra", "Guitarra"], ["bajo", "Bajo"], ["ukulele", "Ukulele o violín"]], { pone: { guitarra: { cuello: "52" }, bajo: { cuello: "48" }, ukulele: { cuello: "40" } } }), txt("nombre", "Nombre (opcional)", "Mateo", 24), opForma(["redondeada", "arco", "hexagonal"])]),
    sec("Medidas", [num("ancho", "Ancho de la placa", 190, [110, 260]), num("alto", "Alto de la placa", 250, [190, 380]), num("cuello", "Ancho del mástil junto a la cabeza", 52, [32, 70]), num("sale", "Lo que sale de la pared", 100, [80, 150])], "Mide el mástil donde se junta con la cabeza y deja 4 mm de más: ahí cuelga el instrumento."),
  ],
  hacer: (c) => {
    const e = c.e, W = c.n("ancho"), H = c.n("alto"), G = c.n("cuello"), Lf = c.n("sale"), diente = Math.max(30, 3.6 * e), Wf = G + 2 * diente, zf = H * 0.42, Lb = Lf * 0.7, Hb = Math.min(zf - 14, 80), nombre = c.s("nombre"), forma = c.s("forma") as Forma
    if (Wf > W - 16) noSale("La horquilla no cabe en la placa: hazla más ancha.")
    if (Hb < 40) noSale("La placa es muy baja para las escuadras: hazla más alta.")
    const espiga: Tramo[] = [[-Wf / 2 + 5, -G / 2 - 3], [G / 2 + 3, Wf / 2 - 5]], xs = [-1, 1].map((s) => s * (G / 2 + diente / 2) - e / 2), tD = espigas(Hb, e), tt = Math.min(Lb * 0.4, Math.max(20, 3 * e)), tA: Tramo[] = [[Lb * 0.25, Lb * 0.25 + tt]], d = c.d(5)
    const horquilla = aliviar(c, restarC(unirFiguras([...redondear([rect(-Wf / 2, -Lf, Wf / 2, 0)], 8), rect(-Wf / 2, -12, Wf / 2, 0), ...espiga.map(([a, b]) => rect(a, -1, b, e))]), [...redondear([rect(-G / 2, -Lf - 30, G / 2, -Lf * 0.3)], G / 2 - 1), ...xs.flatMap((x) => tA.map(([a, b]) => c.hueco(x, -Lb + a, x + e, -Lb + b)))]))
    const escuadra = restarC(tabla(c, Lb, Hb, { der: tD, arr: tA }), [[[-9, -9], [Lb * 0.78, -9], [-9, Hb * 0.78]]])
    const hoyos = [circulo(0, H - Math.max(16, 2 * d), d / 2, 32), circulo(0, zf - Hb * 0.5, d / 2, 32)]
    const placaP = restarC(placa(forma, W, H), [...espiga.map(([a, b]) => c.hueco(a, zf, b, zf + e)), ...xs.flatMap((x) => ranurasY(c, tD, x, zf - Hb)), ...hoyos])
    return {
      piezas: [
        { ...c.marca("Placa", placaP, [nombre ? c.t(nombre, { x0: -W * 0.26, x1: W * 0.26, y0: zf + e + 14, y1: H - Math.max(16, 2 * d) - d - 8 }) : []]), en: [deFrente(0, e, 0)], tono: "frente" },
        { nombre: "Horquilla", corte: horquilla, en: [acostada(0, 0, zf)], tono: "madera" },
        { nombre: "Escuadra", corte: escuadra, en: xs.map((x) => deLado(x, -Lb, zf - Hb)), tono: "fondo" },
      ],
      avisos: ["Pega todas las uniones y deja secar un día. Fíjalo con dos tornillos a un taquete firme en muro macizo: en tablaroca, sólo sobre el poste.", "Forra la horquilla con fieltro o hule espuma para no marcar el instrumento, y pruébalo con peso antes de colgarlo."],
      datos: [["Placa", `${r1(W)} × ${r1(H)} mm`], ["Horquilla", `${r1(G)} mm de abertura, sale ${r1(Lf + e)} mm`]],
    }
  },
}

export const JUEGOS: Record<string, Diseno2D> = { "torre-dados": torre, "bandeja-dados": bandeja }
export const MUSICA: Record<string, Diseno2D> = { "puas-guitarra": puas, kalimba, "soporte-guitarra": soporte }
