// Diseños 2D › Regalos y familia: calendario de cumpleaños, línea de tiempo, onda de voz, porta
// cervezas con asa y alcancía con meta de ahorro. Puros (sin DOM), en mm; el frente mira hacia -y.
import { type P, poligonoRegular } from "../geo2d"
import { calar } from "../marcalugares"
import { DIAGONAL } from "../mesa"
import { aBarras, leerPicos, ondaDeMuestra } from "../ondaAudio"
import { circulo, corazon, estrella, rect, restarC, unirC, unirFiguras } from "../poligonos"
import { cajaTapa, hoyosColgar, margenColgar, montada, muesca, opMontaje, pared, placa, radioPlaca } from "./comunes"
import { A_PRESION } from "./escritorio"
import { type Ajena, type Diseno2D, DOS_LETRAS, MOLDE, type Pieza2D, type Tramo, aliviar, aud, cajon, espigas, lis, noSale, num, op, r1, ranurasX, ranurasY, redondear, sec, sw, txt } from "./kit"
import { acostada, deFrente, deLado } from "./solido"

// ───────────────────────── Calendario de cumpleaños ─────────────────────────
const MESES = { es: ["Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"], en: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"] }
const cumple: Diseno2D = {
  icono: "M3 4h18v6H3zM6 10v3M12 10v3M18 10v3M6 15.500a2.500 2.500 0 1 0 .01 0M12 15.500a2.500 2.500 0 1 0 .01 0M18 15.500a2.500 2.500 0 1 0 .01 0",
  letras: DOS_LETRAS, inicioMaquina: { proceso: "co2", grueso: "3" }, grueso: [1, 6.5],
  secciones: [
    sec("Tablero", [txt("titulo", "Título (/ = otro renglón)", "Cumpleaños / Familia Rivera", 50), op("idioma", [["es", "Meses en español"], ["en", "Meses en inglés"]], { columnas: 2 }), num("ancho", "Ancho", 540, [460, 900]), num("alto", "Alto", 150, [100, 300])]),
    sec("Fichas", [lis("fechas", "Una persona por renglón: nombre y día/mes", ["Ana 15/3", "Mateo 9/3", "Luis 2/7", "Abuela Carmen 28/11", "Sofía 4/12"], 2000), op("forma", [["redonda", "Redonda"], ["hexagonal", "Hexagonal"], ["placa", "Placa"]]), num("ficha", "Tamaño de la ficha", 40, [28, 48])], "Cada ficha cuelga de su mes con una argolla, y la que sigue cuelga de ella. Escribe día y mes así: Ana 15/3."),
  ],
  hacer: (c) => {
    const W = c.n("ancho"), H = c.n("alto"), D = c.n("ficha"), d = c.d(3), m = pared(c), meses = MESES[c.s("idioma") === "en" ? "en" : "es"], forma = c.s("forma"), C30 = Math.cos(Math.PI / 6)
    const gente: { nombre: string; dia: number; mes: number }[] = []
    for (const x of c.l("fechas", 60)) {
      const q = x.match(/^(.*?)[\s,]+(\d{1,2})\s*[/.-]\s*(\d{1,2})$/), dia = q ? Number(q[2]) : 0, mes = q ? Number(q[3]) : 0
      if (!q || !q[1].trim() || dia < 1 || dia > 31 || mes < 1 || mes > 12) c.avisa("Hay renglones que no se entendieron y se quitaron: escribe el nombre y luego día/mes, así: Ana 15/3.")
      else gente.push({ nombre: q[1].trim(), dia, mes })
    }
    gente.sort((a, b) => a.mes - b.mes || a.dia - b.dia)
    const mx = Math.max(10, W * 0.04), paso = (W - 2 * mx) / 12, yh = m + d / 2, xm = (i: number) => -W / 2 + mx + (i + 0.5) * paso
    // la ficha: media altura, y qué tan lejos del centro van sus dos agujeros para que les quede pared
    const hex = forma === "hexagonal", semi = hex ? D / 2 / C30 : D / 2, s = semi - (m + d / 2) / (hex ? C30 : 1)
    if (paso < D + 1) noSale("Las fichas chocarían entre sí: haz el tablero más ancho o las fichas más chicas.")
    // la argolla, tan larga que ni el tablero ni la ficha de arriba tapen a la que cuelga
    const L = Math.max(9, yh + semi - s + 2, 2 * (semi - s) + 2)
    const hm = Math.min(H * 0.14, paso * 0.42), ym = yh + d / 2 + 2.5, d4 = c.d(4), q = margenColgar(c, radioPlaca(W, H))
    const sil = restarC(placa("redondeada", W, H), [...meses.map((_, i) => circulo(xm(i), yh, d / 2, 24)), ...hoyosColgar(c, W, H, radioPlaca(W, H))])
    const rotulos = c.parejos(meses, meses.map((_, i) => ({ x0: xm(i) - paso * 0.42, x1: xm(i) + paso * 0.42, y0: ym, y1: ym + hm })), 2)
    const tablero = c.marca("Tablero", sil, [c.t(c.s("titulo"), { x0: -W / 2 + q + d4 + 6, x1: W / 2 - q - d4 - 6, y0: ym + hm + H * 0.08, y1: H - Math.max(8, H * 0.08) }), ...rotulos])
    // la ficha, centrada, con un agujero arriba y otro abajo
    const cuerpo = hex ? [poligonoRegular(0, 0, semi, 6, Math.PI / 2)] : forma === "placa" ? redondear([rect(-D * 0.42, -D / 2, D * 0.42, D / 2)], D * 0.12) : [circulo(0, 0, D / 2, 72)]
    const ficha = restarC(cuerpo, [circulo(0, s, d / 2, 24), circulo(0, -s, d / 2, 24)]), alto = s - d / 2 - 1.5
    if (alto < 5) noSale("La ficha es muy chica para sus dos agujeros: hazla más grande.")
    // un nombre de varias palabras se parte en dos renglones por el espacio más cercano a la mitad
    const partido = (x: string) => { if (x.includes("/")) return x; const cortes = [...x.matchAll(/ /g)].map((q) => q.index!); if (!cortes.length) return x; const k = cortes.reduce((a, b) => (Math.abs(b - x.length / 2) < Math.abs(a - x.length / 2) ? b : a)); return `${x.slice(0, k)}/${x.slice(k + 1)}` }
    const nombres = c.parejos(gente.map((g) => partido(g.nombre)), gente.map(() => ({ x0: -D * 0.36, x1: D * 0.36, y0: alto * 0.06, y1: alto }))), dias = c.parejos(gente.map((g) => String(g.dia)), gente.map(() => ({ x0: -D * 0.3, x1: D * 0.3, y0: -alto, y1: -alto * 0.08 })))
    const cuantas = Array.from({ length: 12 }, () => 0), aro = restarC([circulo(0, 0, (L - d) / 2 + 1, 32)], [circulo(0, 0, (L - d) / 2, 32)]), aros: Ajena["en"] = []
    const piezas: Pieza2D[] = gente.map((g, i) => {
      const k = cuantas[g.mes - 1]++, x = xm(g.mes - 1), z = yh - L - s - k * (2 * s + L)
      aros.push(deLado(x - 0.5, -c.e / 2, z + s + L / 2))
      return { ...c.marca(`Ficha de cumpleaños: ${g.nombre}`, ficha, [c.opcional(`El nombre «${g.nombre}»`, nombres[i]), dias[i]]), en: [deFrente(x, 0, z)], tono: "madera" }
    })
    return {
      piezas: [{ ...tablero, en: [deFrente(0, 0, 0)], tono: "frente" }, ...piezas], ajenas: aros.length ? [{ corte: aro, grueso: 1, en: aros, tono: "metal" }] : [],
      avisos: ["Las fichas se unen con argollas abiertas de bisutería, de la medida que dicen los datos: no vienen en el corte. Cuelga cada ficha de su mes, de la fecha más temprana a la más tardía.", "Cuelga el tablero de dos clavos o con un cordón por los agujeros de arriba."],
      datos: [["Tablero", `${r1(W)} × ${r1(H)} mm`], ["Fichas", String(gente.length)], ["Argollas", `${gente.length} de ${Math.ceil(L - d + 2)} mm`]],
    }
  },
}

// ───────────────────────── Línea de tiempo ─────────────────────────
/**
 * «fecha / qué pasó». Parte en la primera diagonal que tenga un espacio a un lado, para que una fecha
 * como 14/02/2015 quede entera; si ninguna lo tiene, en la última, salvo que después sólo haya números.
 */
export function momento(x: string): { fecha: string; que: string } {
  const m = /^(.*?)\s*(?:\s\/|\/\s)\s*(.*)$/.exec(x), k = x.lastIndexOf("/")
  const [fecha, que] = m ? [m[1], m[2]] : k < 0 || /^[\d\s]*$/.test(x.slice(k + 1)) ? [x, ""] : [x.slice(0, k), x.slice(k + 1)]
  // en la fecha la diagonal se escribe; en lo que pasó sigue partiendo el renglón
  return { fecha: fecha.trim().replaceAll("/", DIAGONAL), que: que.trim() }
}
const linea: Diseno2D = {
  icono: "M2 12h20M6 12v-4M12 12v4M18 12v-4M6 12.500h.01M12 12.500h.01M18 12.500h.01",
  letras: DOS_LETRAS, inicioMaquina: { proceso: "co2", grueso: "3" }, grueso: [1, 9],
  secciones: [
    sec("Historia", [txt("titulo", "Título (opcional)", "Nuestra historia", 40), lis("momentos", "Un momento por renglón: fecha / qué pasó", ["2015 / Nos conocimos", "2018 / Primer viaje", "2021 / Nuestra boda", "2024 / Llegó Mateo"], 900), op("marca", [["corazon", "Corazones"], ["estrella", "Estrellas"], ["punto", "Puntos"]])], "De dos a ocho momentos. Lo que va antes de la diagonal sale arriba de la línea, y lo demás abajo."),
    sec("Placa", [num("ancho", "Ancho", 400, [200, 900]), num("alto", "Alto", 140, [80, 300]), opMontaje()]),
  ],
  hacer: (c) => {
    const W = c.n("ancho"), H = c.n("alto"), titulo = c.s("titulo"), marca = c.s("marca")
    const momentos = c.l("momentos", 8).map(momento).filter((x) => x.fecha || x.que), n = momentos.length
    if (n < 2) noSale("Escribe al menos dos momentos.")
    const mx = Math.max(12, W * 0.07), paso = (W - 2 * mx) / n, yl = H * (titulo ? 0.46 : 0.52), r = Math.max(2.5, Math.min(paso * 0.13, H * 0.055)), g = Math.max(0.6, r * 0.18), x = (i: number) => -W / 2 + mx + (i + 0.5) * paso
    if (paso < 30) noSale("No caben tantos momentos: haz la placa más ancha o pon menos.")
    const punto = (cx: number): P[] => (marca === "corazon" ? corazon(cx, yl, r * 2.3, 10) : marca === "estrella" ? estrella(cx, yl, r * 1.35, r * 0.6, 5) : circulo(cx, yl, r, 32))
    const raya = unirFiguras([rect(x(0) - paso * 0.3, yl - g / 2, x(n - 1) + paso * 0.3, yl + g / 2), ...momentos.map((_, i) => punto(x(i)))])
    const hf = Math.min(H * 0.15, paso * 0.3), hq = Math.min(H * 0.13, paso * 0.26), zona = (i: number, y0: number, y1: number) => ({ x0: x(i) - paso * 0.45, x1: x(i) + paso * 0.45, y0, y1 })
    const fechas = c.parejos(momentos.map((q) => q.fecha), momentos.map((_, i) => zona(i, yl + r * 1.5 + 2, yl + r * 1.5 + 2 + hf)), 2), ques = c.parejos(momentos.map((q) => q.que), momentos.map((_, i) => zona(i, yl - r * 1.5 - 2 - hq, yl - r * 1.5 - 2)), 2)
    const cabeza = titulo ? c.t(titulo, { x0: -W * 0.36, x1: W * 0.36, y0: yl + r * 1.5 + hf + H * 0.08, y1: H - Math.max(7, H * 0.09) }) : []
    return {
      piezas: montada(c, "Placa", W, H, [cabeza, ...fechas, ...ques.map((q, i) => c.opcional(`El texto «${momentos[i].que}»`, q))], raya).piezas,
      avisos: ["Los textos largos salen con letra chica: usa pocas palabras, o parte el renglón con otra diagonal.", ...(c.s("montaje") === "pie" ? [A_PRESION] : [])],
      datos: [["Placa", `${r1(W)} × ${r1(H)} mm`], ["Momentos", String(n)]],
    }
  },
}

// ───────────────────────── Onda de voz ─────────────────────────
/** Barra de punta redonda, centrada en (x, y), de ancho w y media altura h. */
function barra(x: number, y: number, w: number, h: number): P[] {
  const r = w / 2, q = Math.max(0, h - r), arco = (cy: number, de: number): P[] => Array.from({ length: 9 }, (_, i): P => { const t = de + (Math.PI * i) / 8; return [x + r * Math.cos(t), cy + r * Math.sin(t)] })
  return [...arco(y + q, 0), ...arco(y - q, Math.PI)]
}
const onda: Diseno2D = {
  icono: "M3 12v.01M6 9v6M9 6v12M12 10v4M15 4v16M18 8v8M21 11v2",
  letras: DOS_LETRAS, inicioMaquina: { proceso: "co2", grueso: "3" }, grueso: [1, 9], caladoOpcional: () => true,
  secciones: [
    sec("Tu audio", [aud("audio", "Sube tu audio (mp3, m4a, wav u ogg)"), txt("frase", "Frase (opcional)", "Te amo", 50), txt("fecha", "Fecha o nombres (opcional)", "14 · 02 · 2027", 40)], "Graba un «te amo», la risa de tu bebé o el latido de un ultrasonido."),
    sec("Onda", [op("estilo", [["barras", "Barras"], ["silueta", "Silueta"]], { columnas: 2 }), num("barras", "Cuántas barras", 70, [24, 160], { sufijo: "", si: (v) => v.estilo !== "silueta" })]),
    sec("Placa", [num("ancho", "Ancho", 300, [120, 900]), num("alto", "Alto", 120, [60, 400]), opMontaje()]),
  ],
  hacer: (c) => {
    const W = c.n("ancho"), H = c.n("alto"), frase = c.s("frase"), fecha = c.s("fecha"), hayTexto = !!(frase || fecha), silueta = c.s("estilo") === "silueta"
    const leidos = leerPicos(c.s("audio")), picos = leidos.length >= 8 ? leidos : ondaDeMuestra()
    if (leidos.length < 8) c.avisa("Es una onda de muestra: sube tu audio para ver la tuya.")
    const mx = Math.max(10, W * 0.07), largo = W - 2 * mx, yc = H * (hayTexto ? 0.6 : 0.5), amp = H * (hayTexto ? 0.28 : 0.36), minimo = c.m.calado ? c.d(0) : 0.5
    let dibujo: P[][]
    if (silueta) {
      const n = Math.min(120, Math.max(24, Math.round(largo / 2.5))), alto = aBarras(picos, n).map((p) => Math.max(minimo / 2 + 0.3, p * amp)), arriba = alto.map((h, i): P => [-largo / 2 + ((i + 0.5) * largo) / n, yc + h])
      // en sentido contrario al reloj, como todo contorno que se cala
      dibujo = [[[-largo / 2, yc - minimo / 2], ...arriba.map(([x, y]): P => [x, 2 * yc - y]), [largo / 2, yc - minimo / 2], [largo / 2, yc + minimo / 2], ...[...arriba].reverse(), [-largo / 2, yc + minimo / 2]]]
    } else {
      // caladas, entre barra y barra tiene que quedar material que aguante
      const puente = c.m.calado ? Math.max(c.m.minimo, 1) : 0, cabe = c.m.calado ? Math.floor(largo / (minimo + puente)) : 999, n = Math.min(Math.round(c.n("barras")), cabe), paso = largo / n, w = Math.min(Math.max(paso * 0.58, minimo), paso - puente)
      if (n < 12) noSale("La placa es muy angosta para calar la onda con tu máquina: hazla más ancha.")
      if (n < Math.round(c.n("barras"))) c.avisa("Con tu máquina no caben tantas barras caladas y se pusieron menos: haz la placa más ancha para que quepan más.")
      dibujo = aBarras(picos, n).map((p, i) => barra(-largo / 2 + (i + 0.5) * paso, yc, w, Math.max(w / 2, p * amp)))
    }
    // la onda es el diseño: si la máquina no la puede calar, se dice (un adorno que no sale se quitaría callado)
    if (c.m.calado && !calar(dibujo, c.m.minimo)) noSale("Tu máquina no puede calar esa onda: hazla más grande, cámbiala a barras o déjala grabada.")
    const y0 = Math.max(6, H * 0.07), y1 = yc - amp - H * 0.05, medio = frase && fecha ? y0 + (y1 - y0) * 0.42 : y0
    const textos = [frase ? c.t(frase, { x0: -W * 0.36, x1: W * 0.36, y0: medio, y1 }) : [], fecha ? c.opcional("La fecha", c.t(fecha, { x0: -W * 0.3, x1: W * 0.3, y0, y1: frase ? medio - (y1 - y0) * 0.1 : y1 }, 2)) : []]
    return {
      piezas: montada(c, "Placa", W, H, textos, dibujo).piezas,
      avisos: ["Sirve cualquier audio corto, de 2 a 10 segundos: entre más largo, menos se distingue cada palabra.", ...(c.s("montaje") === "pie" ? [A_PRESION] : [])],
      datos: [["Placa", `${r1(W)} × ${r1(H)} mm`], ["Onda", `${r1(largo)} × ${r1(2 * amp)} mm`]],
    }
  },
}

// ───────────────────────── Porta cervezas ─────────────────────────
const cervezas: Diseno2D = {
  icono: "M3 11h18v10H3zM12 11V3M8 6a4 3 0 0 1 8 0M9 11v10M15 11v10",
  letras: MOLDE("anton", "Letra"), inicioMaquina: { proceso: "co2", grueso: "6" }, grueso: [3, 9],
  secciones: [
    sec("Frente", [txt("nombre", "Nombre o frase (/ = otro renglón)", "Las de / Papá", 40)]),
    sec("Botellas", [op("cuantas", [["6", "6 botellas"], ["4", "4 botellas"]], { columnas: 2 }), num("botella", "Diámetro de la botella", 62, [50, 95]), num("alto", "Alto de la caja", 130, [80, 200]), num("asa", "Alto hasta el asa", 280, [200, 380])], "Mide tu botella o lata en lo más ancho. El asa debe quedar más alta que la botella."),
  ],
  hacer: (c) => {
    const e = c.e, cols = c.s("cuantas") === "4" ? 2 : 3, celda = c.n("botella") + 5, X = cols * celda + (cols - 1) * e, Y = 2 * celda + e, Z = c.n("alto"), Hh = c.n("asa"), nombre = c.s("nombre")
    if (Hh < Z + 70) noSale("El asa queda muy baja: súbela o haz la caja más baja.")
    // la orilla de los costados va más ancha que el material: carga peso y así ningún puente queda delgado
    const k = cajon(c, X, Y, Z, { orilla: Math.max(6, 1.5 * e, c.m.minimo) }), tZ = espigas(Z, e), hd = Math.round(Z * 0.72), xi = Array.from({ length: cols - 1 }, (_, i) => (i + 1) * celda + i * e)
    // una espiga al piso por cada botella, lejos de donde cruzan las divisiones
    const te = Math.min(celda * 0.45, Math.max(16, 4 * e)), tB: Tramo[] = Array.from({ length: cols }, (_, i) => { const x = i * (celda + e) + celda / 2; return [x - te / 2, x + te / 2] })
    const mano = Math.min(100, X * 0.5), alma = Math.max(18, 3 * e), Wt = mano + 2 * Math.max(22, 3.5 * e), ha = 28
    const perfil = redondear([[[0, 0], [X, 0], [X, Z], [X / 2 + Wt / 2, Hh - ha - alma - 10], [X / 2 + Wt / 2, Hh], [X / 2 - Wt / 2, Hh], [X / 2 - Wt / 2, Hh - ha - alma - 10], [0, Z]]], Math.min(14, Wt * 0.14))
    const asa = aliviar(c, restarC(unirC([...perfil, ...tZ.flatMap(([a, b]) => [rect(-e, a, Math.min(e, X / 4), b), rect(X - Math.min(e, X / 4), a, X + e, b)]), ...tB.map(([a, b]) => rect(a, -e, b, e))]),
      [...redondear([rect(X / 2 - mano / 2, Hh - alma - ha, X / 2 + mano / 2, Hh - alma)], ha / 2 - 0.5), ...xi.map((x) => muesca(c, x, -e - 9, hd / 2 + c.h))]))
    const division = aliviar(c, restarC([rect(0, 0, Y, hd)], [muesca(c, celda, hd / 2 - c.h, hd + 9)]))
    const costados: Pieza2D = { ...k.costados, corte: restarC(k.costados.corte, ranurasY(c, tZ, k.a + e + celda, k.z0)) }, piso: Pieza2D = { ...k.fondo, corte: restarC(k.fondo.corte, ranurasX(c, tB, 0, celda + e)) }
    const frente = nombre ? { ...k.frente, ...c.marca("Frente", k.frente.corte, [c.t(nombre, { x0: X * 0.1, x1: X * 0.9, y0: Z * 0.2, y1: Z * 0.8 })]) } : k.frente
    return {
      piezas: [piso, frente, k.espalda, costados, { nombre: "Asa", corte: asa, en: [deFrente(0, celda + e, k.z0)], tono: "acento" }, ...(xi.length ? [{ nombre: "División", corte: division, en: xi.map((x) => deLado(x, 0, k.z0)), tono: "fondo" } as Pieza2D] : [])],
      avisos: ["Carga varios kilos: úsalo en triplay de 5 a 6 mm (no en MDF de 3) y pega con pegamento blanco todas las uniones, sobre todo las del asa. Déjalo secar un día.", "Antes de confiarle botellas de vidrio, pruébalo: cárgalo lleno, a poca altura y sobre algo blando, y revisa que ninguna unión se abra.", "Primero entra el asa en el piso y en los costados, y al final bajan las divisiones sobre ella."],
      datos: [["Por fuera", `${r1(X + 2 * e)} × ${r1(Y + 2 * e + 2 * k.a)} × ${r1(k.z0 + Hh)} mm`], ["Cada hueco", `${r1(celda)} × ${r1(celda)} mm`]],
    }
  },
}

// ───────────────────────── Alcancía con meta ─────────────────────────
const pesos = (x: number) => `$${(Math.round(x * 100) / 100).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",")}`
const alcancia: Diseno2D = {
  icono: "M5 4h14v17H5zM9 4V2.500h6V4M8 9h2v2H8zM12 9h2v2h-2zM8 13h2v2H8zM12 13h2v2h-2zM16 9v6",
  letras: DOS_LETRAS, inicioMaquina: { proceso: "co2", grueso: "3" }, grueso: [2.5, 6.5],
  secciones: [
    sec("Meta", [txt("nombre", "De quién es o para qué", "Mi bici", 30), num("meta", "Cuánto quieres juntar", 5000, [100, 1000000], { sufijo: "$" }), num("casillas", "Casillas para ir tachando", 50, [10, 100], { sufijo: "" }), sw("montos", "Escribir la meta y lo de cada casilla", true), op("idioma", [["es", "Texto en español"], ["en", "Texto en inglés"]], { columnas: 2, si: (v) => !!v.montos })], "Cada vez que metes lo de una casilla, la tachas o la rellenas con plumón. Cuando se llenan todas, llegaste."),
    sec("Caja por dentro", [num("ancho", "Ancho", 140, [100, 300]), num("fondo", "Fondo", 70, [50, 200]), num("alto", "Alto", 180, [120, 400]), num("ranura", "Largo de la ranura", 40, [30, 80])]),
  ],
  hacer: (c) => {
    const X = c.n("ancho"), Y = c.n("fondo"), Z = c.n("alto"), n = Math.round(c.n("casillas")), meta = c.n("meta"), montos = c.b("montos"), g = Math.max(4.5, c.m.fresa * 1.1), largo = Math.min(c.n("ranura"), X - 24)
    // la rejilla de casillas, lo más cuadradas que se pueda
    const x0 = X * 0.1, x1 = X * 0.9, y0 = Z * (montos ? 0.17 : 0.08), y1 = Z * 0.66, ideal = Math.max(2, Math.min(n, Math.round(Math.sqrt((n * (x1 - x0)) / (y1 - y0))))), cols = [0, 1, -1, 2, -2].map((k) => ideal + k).find((k) => k >= 2 && n % k === 0) ?? ideal, filas = Math.ceil(n / cols), lado = Math.min((x1 - x0) / cols, (y1 - y0) / filas), q = lado * 0.78, t = Math.max(0.5, Math.min(0.9, q * 0.08))
    if (q < 5) noSale("Las casillas quedan de menos de 5 mm: pon menos o haz la caja más grande.")
    const ancho = cols * lado, yt = y0 + (y1 - y0 + filas * lado) / 2, casillas = Array.from({ length: n }, (_, i) => { const cx = X / 2 - ancho / 2 + ((i % cols) + 0.5) * lado, cy = yt - (Math.floor(i / cols) + 0.5) * lado; return restarC([rect(cx - q / 2, cy - q / 2, cx + q / 2, cy + q / 2)], [rect(cx - q / 2 + t, cy - q / 2 + t, cx + q / 2 - t, cy + q / 2 - t)]) }).flat()
    const ingles = c.s("idioma") === "en"
    const textos = [c.t(c.s("nombre"), { x0: X * 0.1, x1: X * 0.9, y0: Z * (montos ? 0.8 : 0.72), y1: Z * 0.93 }), ...(montos ? [c.t(`${ingles ? "Goal" : "Meta"}: ${pesos(meta)}`, { x0: X * 0.14, x1: X * 0.86, y0: Z * 0.69, y1: Z * 0.77 }, 2), c.opcional("Lo de cada casilla", c.t(`${ingles ? "Each box" : "Cada casilla"}: ${pesos(meta / n)}`, { x0: X * 0.14, x1: X * 0.86, y0: Z * 0.06, y1: Z * 0.125 }, 2))] : [])]
    const boca = redondear([rect(X / 2 - largo / 2, Y / 2 - g / 2, X / 2 + largo / 2, Y / 2 + g / 2)], g / 2 - 0.2), k = cajaTapa(c, X, Y, Z, { frente: textos, adornoFrente: casillas, huecosTapa: boca })
    if (Y < g + 30) noSale("La caja es muy angosta para la ranura: dale más fondo.")
    return {
      piezas: k.piezas,
      avisos: [A_PRESION, "La tapa se levanta para sacar el dinero. Si quieres que no se abra hasta llegar a la meta, pégala.", "Por la ranura entran monedas y billetes doblados."],
      datos: [["Por fuera", `${r1(X + 2 * c.e)} × ${r1(Y + 2 * c.e + 2 * k.a)} × ${r1(k.alto)} mm`], ["Cada casilla", pesos(meta / n)], ["Ranura", `${r1(largo)} × ${r1(g)} mm`]],
    }
  },
}

export const FAMILIA_REGALOS: Record<string, Diseno2D> = { "calendario-cumpleanos": cumple, "linea-tiempo": linea, "onda-voz": onda, "porta-cervezas": cervezas, "alcancia-meta": alcancia }
