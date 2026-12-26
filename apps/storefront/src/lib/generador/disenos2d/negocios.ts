// Diseños 2D › Negocios y mostrador. Puros (sin DOM), en mm.
import { siluetaPlaca, type FormaPlaca } from "../marcalugares"
import { caja, circulo, engrosar, rect, restarC, unirC, unirTexto } from "../poligonos"
import { codigoQR } from "../qr"
import { contornos } from "../trazado"
import { type CampoIni, type Ctx, type Diseno2D, CURSIVA, DOS_LETRAS, MOLDE, type P, type Pieza2D, alReves, aliviar, cajon, conPie, encoger, espigas, lis, noSale, num, op, r1, ranurasX, ranurasY, redondear, sec, sw, tabla, txt } from "./kit"
import { type Lugar, acostada, deFrente, deLado } from "./solido"

// ───────────────────────── QR ─────────────────────────
type Tipo = "whatsapp" | "liga" | "wifi" | "texto"
const camposQR = (x: string, ini: Tipo, si: (v: Record<string, string | boolean>) => boolean = () => true): CampoIni[] => {
  const es = (t: Tipo) => (v: Record<string, string | boolean>) => si(v) && v[`tipo${x}`] === t
  return [
    op(`tipo${x}`, [["whatsapp", "WhatsApp"], ["liga", "Liga de pago o página"], ["wifi", "Wifi"], ["texto", "CLABE o texto"]], { ini, columnas: 2, si }),
    txt(`tel${x}`, "Número de WhatsApp (10 dígitos)", "5512345678", 16, es("whatsapp")),
    txt(`mensaje${x}`, "Mensaje que llega escrito (opcional)", "Hola, quiero hacer un pedido", 80, es("whatsapp")),
    txt(`liga${x}`, "Liga que abre el QR", "https://hetnacnc.com", 200, es("liga")),
    txt(`red${x}`, "Nombre de la red", "Mi Negocio", 32, es("wifi")),
    txt(`clave${x}`, "Contraseña del wifi", "bienvenidos", 63, es("wifi")),
    txt(`dato${x}`, "Lo que dice el QR", "CLABE 000000000000000000 a nombre de Mi Negocio", 200, es("texto")),
  ]
}
/** Lo que lleva adentro el QR. */
export function contenidoQR(c: Ctx, x: string): string {
  const tipo = c.s(`tipo${x}`) as Tipo
  if (tipo === "whatsapp") {
    const d = c.s(`tel${x}`).replace(/\D/g, "")
    if (d.length < 10 || d.length > 15) return noSale("Escribe el número de WhatsApp con sus 10 dígitos.")
    const m = c.s(`mensaje${x}`)
    return `https://wa.me/${d.length === 10 ? `52${d}` : d}${m ? `?text=${encodeURIComponent(m)}` : ""}`
  }
  if (tipo === "wifi") {
    const esc = (t: string) => t.replace(/([\\;,:"])/g, "\\$1"), red = c.s(`red${x}`), clave = c.s(`clave${x}`)
    if (!red) noSale("Escribe el nombre de la red.")
    return clave ? `WIFI:T:WPA;S:${esc(red)};P:${esc(clave)};;` : `WIFI:T:nopass;S:${esc(red)};;`
  }
  return c.s(tipo === "liga" ? `liga${x}` : `dato${x}`) || noSale("Escribe la liga o el texto del QR.")
}
/** Los cuadritos negros del QR, unidos, con la esquina de abajo a la izquierda en (x, y). */
export function qrEn(c: Ctx, texto: string, x: number, y: number, lado: number): P[][] {
  let m: boolean[][] = []
  try { m = codigoQR(texto) } catch { noSale("El texto es demasiado largo para un QR. Usa una liga corta.") }
  const n = m.length, k = lado / n, mascara = Uint8Array.from({ length: n * n }, (_, i) => (m[(i / n) | 0][i % n] ? 1 : 0))
  if (k < 0.6) c.avisa("Los cuadritos del QR miden menos de 0.6 mm: hazlo más grande o usa una liga más corta.")
  else if (c.m.fresa && k < 1.5) c.avisa("Con router, los cuadritos del QR piden al menos 1.5 mm y fresa V: hazlo más grande.")
  c.avisa("Prueba el QR con tu celular antes de grabar, y otra vez ya grabado: necesita contraste entre lo claro y lo oscuro.")
  return unirTexto(contornos(mascara, n, n).map((l) => l.pts.map(([a, b]) => [x + a * k, y + (n - b) * k] as P)))
}

const letreroQR: Diseno2D = {
  icono: "M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2h-2zM18 18h2v2h-2zM14 18h2v2h-2zM18 14h2v2h-2z",
  letras: DOS_LETRAS,
  secciones: [
    sec("¿Qué abre el QR?", camposQR("", "whatsapp")),
    sec("Textos", [txt("titulo", "Arriba del QR (/ = otro renglón)", "Pídelo por WhatsApp", 40), txt("pie", "Abajo del QR", "Mi Negocio", 40), txt("base", "En la base (opcional)", "", 40)]),
    sec("Segundo QR", [sw("dos", "Poner otro QR al lado", false), ...camposQR("2", "liga", (v) => v.dos === true), txt("pie2", "Abajo del segundo QR", "Paga aquí", 30, (v) => v.dos === true)]),
    sec("Tamaño y forma", [op("forma", [["recta", "Recta"], ["arco", "Arco"], ["clasica", "Clásica"]]), num("lado", "Lado del QR", 80, [40, 200])]),
  ],
  hacer: (c) => {
    const L = c.n("lado"), dos = c.b("dos"), cols = dos ? 2 : 1, m = Math.max(9, L * 0.14), forma = c.s("forma") as FormaPlaca
    const W = cols * L + (cols + 1) * m, tit = c.s("titulo") ? Math.max(14, Math.min(W, 1.5 * L) * 0.2) * (c.s("titulo").includes("/") ? 1.6 : 1) : 0
    const pie = c.s("pie") || dos ? Math.max(9, L * 0.13) : 0, esquina = forma === "clasica" ? Math.min(W, 160) * 0.13 : 0
    const y0 = m + esquina * 0.5 + (pie ? pie + m * 0.5 : 0), yT = y0 + L + m * 0.6
    const H = yT + tit + m + (forma === "arco" ? W * 0.2 : esquina * 0.6)
    const sil = siluetaPlaca(forma, W, H), x = (i: number) => -W / 2 + m + i * (L + m)
    const aire = forma === "arco" ? W * 0.17 : Math.max(m, esquina * 1.25)
    const textos = [tit ? c.t(c.s("titulo"), { x0: -W / 2 + aire, x1: W / 2 - aire, y0: yT, y1: yT + tit }) : []]
    const zona = (i: number) => ({ x0: x(i) + (cols === 1 ? esquina : 0), x1: x(i) + L - (cols === 1 ? esquina : 0), y0: y0 - m * 0.5 - pie, y1: y0 - m * 0.5 })
    if (pie) textos.push(...c.parejos(dos ? [c.s("pie"), c.s("pie2")] : [c.s("pie")], dos ? [zona(0), zona(1)] : [zona(0)], 2))
    const qr = [qrEn(c, contenidoQR(c, ""), x(0), y0, L), ...(dos ? [qrEn(c, contenidoQR(c, "2"), x(1), y0, L)] : [])].flat()
    const p = conPie(c, sil, -W / 2 + esquina, W / 2 - esquina, { texto: c.s("base") })
    const frente = c.marca("Letrero", p.sil, textos, qr)
    return { piezas: [{ ...frente, en: [p.lugar], tono: "frente" }, p.base], datos: [["Letrero", `${r1(W)} × ${r1(H)} mm`]] }
  },
}

// ───────────────────────── Porta menú ─────────────────────────
const HOJAS: Record<string, [number, number]> = { media: [140, 216], carta: [216, 279], tercio: [93, 216], postal: [102, 152] }
const portaMenu: Diseno2D = {
  icono: "M6 3h12v16H6zM4 21h16M9 7h6M9 11h6M9 15h3",
  letras: MOLDE(), grueso: [0.9, 6],
  secciones: [
    sec("Tu hoja", [op("hoja", [["media", "Media carta"], ["carta", "Carta"], ["tercio", "Tercio de carta"], ["postal", "Postal 10 × 15"], ["otra", "Otra medida"]], { columnas: 2 }), num("ancho", "Ancho de la hoja", 140, [60, 300], { si: (v) => v.hoja === "otra" }), num("alto", "Alto de la hoja", 216, [80, 420], { si: (v) => v.hoja === "otra" })], "La hoja entra por arriba, entre los dos marcos. Caben dos espalda con espalda."),
    sec("Tu nombre", [txt("texto", "Arriba del menú (opcional)", "Mi Restaurante", 32)]),
    sec("Marco", [num("marco", "Ancho del marco", 14, [8, 40])]),
  ],
  hacer: (c) => {
    const [w, a] = HOJAS[c.s("hoja")] ?? [c.n("ancho"), c.n("alto")], M = Math.max(c.n("marco"), 3 * c.m.minimo), cubre = 4, aire = 1.5
    const tit = c.s("texto") ? Math.max(20, w * 0.16) : 0
    // la hoja mide w + aire; el marco la tapa `cubre` por lado
    const W = w + 2 * aire + 2 * (M - cubre), H = M - cubre + a + (tit ? tit : 0) + 4, x0 = -W / 2, yH = M - cubre
    const fuera = redondear([rect(x0, 0, W / 2, H)], 6), ventana = redondear([rect(x0 + M, M, W / 2 - M, yH + a - cubre)], 3)
    const p = conPie(c, fuera, x0, W / 2, { fondo: Math.max(70, a * 0.4), capas: 3 })
    const tx = tit ? c.t(c.s("texto"), { x0: x0 + M, x1: W / 2 - M, y0: yH + a + 3, y1: H - 6 }) : []
    const marco = c.marca("Marco", restarC(p.sil, ventana), [tx])
    // separador en U, abierto arriba; el marco de atrás va volteado para que también se lea
    const u = restarC(p.sil, [rect(-w / 2 - aire, yH, w / 2 + aire, H + 5)]), yA = p.capa(1).o[1]
    return {
      piezas: [
        { ...marco, copias: 2, en: [p.capa(0), alReves(p.capa(1), c.e)], tono: "frente" },
        { nombre: "Separador", corte: u, en: [p.capa(1)], tono: "fondo" },
        p.base,
      ],
      ajenas: [{ corte: [rect(-w / 2, yH, w / 2, yH + a)], grueso: 0.4, en: [deFrente(0, yA - c.e / 2, c.e)], tono: "papel" }],
      avisos: ["Pega los dos marcos al separador, con la orilla de arriba libre para meter la hoja."],
      datos: [["Hoja", `${w} × ${a} mm`], ["Por fuera", `${r1(W)} × ${r1(H)} mm`]],
    }
  },
}

// ───────────────────────── Precios ─────────────────────────
const precios: Diseno2D = {
  icono: "M3 5h18M3 12h18M3 19h18M16 7v3M19 7v3M16 14v3M19 14v3",
  letras: MOLDE(), inicioMaquina: { proceso: "co2", grueso: "3" }, grueso: [2.5, 6],
  secciones: [
    sec("Tus productos", [lis("lista", "Un producto por renglón (hasta 12)", ["Tortilla kilo", "Masa kilo", "Totopos", "Salsa"]), txt("titulo", "Título (opcional)", "Precios", 30)]),
    sec("Precio", [op("cifras", [["3", "3 lugares"], ["4", "4 lugares"], ["5", "5 lugares"], ["6", "6 lugares"]], { ini: "4", columnas: 2 }), num("juegos", "Juegos de números del 0 al 9", 3, [1, 10], { sufijo: "" })], "Cada juego trae del 0 al 9 y un punto."),
    sec("Tamaño", [num("ancho", "Ancho del tablero", 420, [260, 1200]), num("alto", "Alto de cada número", 36, [22, 90])]),
  ],
  hacer: (c) => {
    const lista = c.l("lista", 12)
    if (!lista.length) noSale("Escribe al menos un producto.")
    const W = c.n("ancho"), A = c.n("alto"), k = Number(c.s("cifras")), w = Math.round(A * 0.62), agarre = 3, g = Math.max(6, 2 * c.m.minimo), juego = 0.8
    const P0 = k * (w + 0.4) + 6, paso = A + 2 * juego + g, xP = W - P0, tit = c.s("titulo") ? A * 1.25 : 0, n = lista.length, m = 12
    if (xP < W * 0.35) noSale("No caben los precios: haz el tablero más ancho, los números más chicos o con menos lugares.")
    const H = n * paso + g + tit + 6, y = (i: number) => H - 3 - tit - (i + 1) * paso // renglón i: su riel de abajo empieza aquí
    const zonas = lista.map((_, i) => ({ x0: m, x1: xP - A * 0.75 - 4, y0: y(i) + g + juego + A * 0.24, y1: y(i) + g + juego + A * 0.76 }))
    const pesos = lista.map((_, i) => c.t("$", { x0: xP - A * 0.62, x1: xP - 6, y0: y(i) + g + juego + A * 0.12, y1: y(i) + g + juego + A * 0.88 }))
    const colgar = [m, W - m].map((x) => circulo(x, H - m, c.d(5.5) / 2))
    const placa = restarC(redondear([rect(0, 0, W, H)], 6), colgar)
    const tablero = c.marca("Tablero", placa, [tit ? c.t(c.s("titulo"), { x0: W * 0.15, x1: W * 0.85, y0: H - tit + 2, y1: H - 9 }) : [], ...c.parejos(lista, zonas, 1, true), ...pesos])
    const riel = [rect(0, 0, P0, g)], labio = [rect(0, 0, P0, g + 2 * agarre)], orilla = [rect(0, 0, P0, g + agarre)]
    const ys = Array.from({ length: n + 1 }, (_, i) => H - 3 - tit - i * paso), e = c.e
    const nums = [..."0123456789."].map((d): Pieza2D => {
      const z = d === "." ? { x0: w * 0.36, x1: w * 0.64, y0: A * 0.16, y1: A * 0.36 } : { x0: w * 0.12, x1: w * 0.88, y0: agarre + A * 0.08, y1: A - agarre - A * 0.08 }
      return { ...c.marca(d === "." ? "Punto" : `Número ${d}`, [rect(0, 0, w, A)], [c.t(d, z)]), copias: Math.round(c.n("juegos")), tono: "papel" }
    })
    // en la vista, un precio de muestra por renglón
    const muestra = ["28", "24", "35", "18", "42", "15", "60", "12", "20", "75", "33", "50"]
    lista.forEach((_, i) => [...muestra[i]].forEach((d, j) => { const p = nums[Number(d)]; p.en = [...(p.en || []), deFrente(xP + 1 + j * (w + 0.4), -e, y(i) + g + juego)] }))
    return {
      piezas: [
        { ...tablero, en: [deFrente(0, 0, 0)] },
        { nombre: "Separador del riel", corte: riel, en: ys.map((q) => deFrente(xP, -e, q - 0)), tono: "fondo" },
        { nombre: "Labio de en medio", corte: labio, en: ys.slice(1, -1).map((q) => deFrente(xP, -2 * e, q - agarre)), tono: "fondo" },
        { nombre: "Labio de la orilla", corte: orilla, en: [deFrente(xP, -2 * e, ys[n]), deFrente(xP, -2 * e, ys[0] - agarre)], tono: "fondo" },
        ...nums,
      ],
      avisos: ["Los números corren entre el tablero y el labio. Como todo es del mismo grueso, pega una tira de cartulina bajo cada separador para que entren sin forzarse."],
      datos: [["Tablero", `${r1(W)} × ${r1(H)} mm`], ["Cada número", `${w} × ${A} mm`]],
    }
  },
}

// ───────────────────────── Exhibidor escalonado ─────────────────────────
const escalonado: Diseno2D = {
  icono: "M3 20V15h6v-5h6V5h6v15z",
  letras: MOLDE(), grueso: [2.5, 18],
  secciones: [
    sec("Escalones", [op("niveles", [["2", "2 niveles"], ["3", "3 niveles"], ["4", "4 niveles"], ["5", "5 niveles"]], { ini: "3", columnas: 2 }), num("ancho", "Ancho por dentro", 300, [100, 900]), num("fondo", "Fondo de cada escalón", 70, [35, 250]), num("alto", "Alto de cada escalón", 45, [30, 200])], "Mide tu producto: el fondo debe ser un poco más grande que su base."),
    sec("Tu marca", [txt("texto", "En el primer escalón (opcional)", "Mi Marca", 32)]),
  ],
  hacer: (c) => {
    const N = Number(c.s("niveles")), X = c.n("ancho"), F = c.n("fondo"), A = c.n("alto"), e = c.e, a = Math.max(4, c.m.minimo, e * 0.8)
    if (A < 3 * e + 12) noSale("El escalón queda muy bajo para ese grueso: súbelo o usa material más delgado.")
    const ladoP: P[] = [[-a, 0], [N * F + e + a, 0], [N * F + e + a, N * A + a]]
    for (let i = N - 1; i >= 0; i--) ladoP.push([i * F - a, (i + 1) * A + a], [i * F - a, i * A + (i ? a : 0)])
    const tH = espigas(F + e, e), tV = espigas(A - e, e)
    const cuadro = redondear([ladoP.slice(0, -1)], 2.5)
    const costado = restarC(cuadro, Array.from({ length: N }, (_, i) => [...ranurasX(c, tH, i * F, (i + 1) * A - e), ...ranurasY(c, tV, i * F, i * A)]).flat())
    const peralte = tabla(c, X, A - e, { izq: tV, der: tV })
    const p1 = c.marca("Primer frente", peralte, [c.t(c.s("texto"), { x0: X * 0.12, x1: X * 0.88, y0: (A - e) * 0.24, y1: (A - e) * 0.76 })])
    return {
      piezas: [
        { nombre: "Costado", corte: costado, en: [deLado(-e, 0, 0), deLado(X, 0, 0)] },
        { nombre: "Escalón", corte: tabla(c, X, F + e, { izq: tH, der: tH }), en: Array.from({ length: N }, (_, i) => acostada(0, i * F, (i + 1) * A - e)), tono: "frente" },
        { ...p1, en: [deFrente(0, e, 0)], tono: "frente" },
        { nombre: "Frente", corte: peralte, en: Array.from({ length: N - 1 }, (_, i) => deFrente(0, (i + 1) * F + e, (i + 1) * A)), tono: "frente" },
      ],
      datos: [["Armado", `${r1(X + 2 * e)} × ${r1(N * F + e + 2 * a)} × ${r1(N * A + a)} mm`]],
    }
  },
}

// ───────────────────────── Aretes ─────────────────────────
const aretes: Diseno2D = {
  icono: "M5 21V6a7 7 0 0 1 14 0v15M3 21h18M9 9v.01M15 9v.01M9 14v.01M15 14v.01",
  letras: CURSIVA(), grueso: [0.9, 6],
  secciones: [
    sec("¿Qué exhibes?", [op("que", [["aretes", "Aretes"], ["collares", "Collares y pulseras"]])]),
    sec("Lugares", [num("columnas", "Columnas", 4, [2, 14], { sufijo: "" }), num("filas", "Filas", 4, [1, 12], { sufijo: "", si: (v) => v.que === "aretes" }), num("paso", "Espacio entre columnas", 32, [18, 80]), num("bajo", "Espacio entre filas", 38, [18, 120], { si: (v) => v.que === "aretes" }), num("largo", "Alto del panel", 240, [120, 500], { si: (v) => v.que === "collares" })]),
    sec("Tu marca", [txt("texto", "Arriba (opcional)", "Mi Joyería", 28), op("forma", [["recta", "Recta"], ["arco", "Arco"]])]),
  ],
  hacer: (c) => {
    const k = Math.round(c.n("columnas")), paso = c.n("paso"), m = 14, collares = c.s("que") === "collares", d = c.d(1.8), sep = Math.max(9, d * 3)
    const f = collares ? 1 : Math.round(c.n("filas")), bajo = c.n("bajo")
    if (paso < sep + d + Math.max(3, c.m.minimo)) noSale("Los barrenos quedan muy juntos para tu máquina: separa más las columnas.")
    const W = k * paso + 2 * m, tit = c.s("texto") ? Math.max(16, W * 0.13) : 0, arco = c.s("forma") === "arco"
    // collares: el arco va liso y las muescas a la orilla de arriba, por eso sólo en recta
    const cuerpo = collares ? c.n("largo") : f * bajo + 26, H = cuerpo + tit + 14 + (arco && !collares ? W * 0.2 : 0)
    const sil = siluetaPlaca(arco && !collares ? "arco" : "recta", W, H), x = (i: number) => (i - (k - 1) / 2) * paso
    const huecos: P[][] = []
    if (collares) for (let i = 0; i < k; i++) huecos.push(...unirC([circulo(x(i), H - 9, Math.max(1.6, d * 0.8), 32), rect(x(i) - Math.max(0.8, d / 2), H - 9, x(i) + Math.max(0.8, d / 2), H + 2)]))
    else for (let j = 0; j < f; j++) for (let i = 0; i < k; i++) for (const s of [-1, 1]) huecos.push(circulo(x(i) + (s * sep) / 2, cuerpo - 10 - j * bajo, d / 2, 24))
    const p = conPie(c, sil, -W / 2, W / 2, { fondo: Math.max(60, H * 0.36) })
    const aire = arco ? W * 0.2 : m, yT = collares ? H - 24 - tit : cuerpo + 4
    if (collares && arco) c.avisa("Con collares la orilla de arriba va recta: ahí se hacen las muescas.")
    return {
      piezas: [{ ...c.marca("Panel", restarC(p.sil, huecos), [c.t(c.s("texto"), { x0: -W / 2 + aire, x1: W / 2 - aire, y0: yT, y1: yT + tit * 0.85 })]), en: [p.lugar], tono: "frente" }, p.base],
      datos: [["Lugares", collares ? String(k) : `${k * f} pares`], ["Barreno", collares ? "Muesca" : `${r1(d)} mm`]],
    }
  },
}

// ───────────────────────── Lentes, gorras, llaveros ─────────────────────────
/** Gancho de panel: brazo de `L` con punta hacia arriba y una espiga de `alto` que entra al panel. */
function gancho(c: Ctx, L: number, alto: number): P[][] {
  const g = Math.max(6, 2 * c.m.minimo, c.e), y = 2
  const cuerpo = redondear(unirC([rect(0, 0, L, g), rect(L - g, 0, L, g + Math.max(6, L * 0.16)), [[0, 0], [Math.min(L * 0.5, alto), 0], [0, alto + 2 * y]]]), 1.2)
  return aliviar(c, unirC([...cuerpo, rect(0, 0, 2, alto + 2 * y), rect(-c.e, y, 2, alto + y)]))
}
const lentes: Diseno2D = {
  icono: "M12 3v18M7 21h10M4 8h16M4 14h16",
  letras: MOLDE(), grueso: [2.5, 12],
  secciones: [
    sec("¿Qué exhibes?", [op("que", [["lentes", "Lentes"], ["llaveros", "Llaveros"], ["gorras", "Gorras"]], { pone: { lentes: { niveles: "5" }, llaveros: { niveles: "4", columnas: "4" }, gorras: { niveles: "3", columnas: "1" } } })]),
    sec("Lugares", [num("niveles", "Niveles", 5, [1, 10], { sufijo: "" }), num("columnas", "Columnas", 4, [1, 10], { sufijo: "", si: (v) => v.que !== "lentes" })]),
    sec("Tu marca", [txt("texto", "Arriba (opcional)", "Mi Marca", 28)]),
  ],
  hacer: (c) => {
    const que = c.s("que"), N = Math.round(c.n("niveles")), e = c.e
    const cols = que === "lentes" ? 1 : Math.round(c.n("columnas"))
    const [dx, dz, brazo] = ({ lentes: [105, 62, 34], llaveros: [45, 95, 45], gorras: [190, 130, 95] } as Record<string, number[]>)[que]
    const W = Math.max(que === "lentes" ? 105 : 120, cols * dx + 20), tit = c.s("texto") ? Math.max(22, W * 0.16) : 0, H = N * dz + 45 + tit
    if (H > 1800) noSale("Queda de más de 1.80 m de alto: ponle menos niveles.")
    const p = conPie(c, redondear([rect(-W / 2, 0, W / 2, H)], 8), -W / 2, W / 2, { fondo: Math.max(110, H * 0.42, brazo * 1.8), largo: Math.max(W * 0.95, H * 0.3) })
    const y = p.lugar.o[1] - e, z = (i: number) => 40 + i * dz + (que === "llaveros" ? dz * 0.55 : 0), x = (j: number) => (j - (cols - 1) / 2) * dx
    const piezas: Pieza2D[] = [], ranuras: P[][] = []
    const niveles = Array.from({ length: N }, (_, i) => i)
    if (que === "lentes") {
      // la nariz: una lengua que sale del panel; el puente de los lentes descansa ahí y las patas abrazan el panel
      const an = 24, t: [number, number][] = [[5, 19]]
      const nariz = aliviar(c, unirC([...redondear([rect(0, -8, an, brazo)], 7), rect(0, 0, an, brazo * 0.5), rect(5, -e, 19, 4)].map((q) => q)))
      const limpia = restarC(nariz, [rect(-1, -9, 5, 0), rect(19, -9, an + 1, 0), rect(-1, -9, an + 1, -e)])
      niveles.forEach((i) => ranuras.push(...ranurasX(c, t, -an / 2, z(i) - e)))
      piezas.push({ nombre: "Nariz", corte: limpia, en: niveles.map((i) => ({ o: [-an / 2, y, z(i) + e], u: [1, 0, 0], v: [0, -1, 0] })), tono: "acento" })
    } else {
      const alto = que === "gorras" ? 26 : 15, g = gancho(c, brazo, alto)
      niveles.forEach((i) => { for (let j = 0; j < cols; j++) ranuras.push(c.hueco(x(j) - e / 2, z(i) + 2, x(j) + e / 2, z(i) + 2 + alto)) })
      piezas.push({ nombre: "Gancho", corte: g, en: niveles.flatMap((i) => Array.from({ length: cols }, (_, j): Lugar => ({ o: [x(j) + e / 2, y, z(i) + e], u: [0, -1, 0], v: [0, 0, 1] }))), tono: "acento" })
    }
    return {
      piezas: [{ ...c.marca("Panel", restarC(p.sil, ranuras), [c.t(c.s("texto"), { x0: -W * 0.42, x1: W * 0.42, y0: H - tit, y1: H - 10 })]), en: [p.lugar], tono: "frente" }, p.base, ...piezas],
      avisos: [...(H > 700 ? ["Es alto: fija la base al mostrador o ponle peso para que no se voltee."] : []), "Pega con resistol o resina las espigas de los apoyos: ahí carga el producto."],
      datos: [["Lugares", String(N * cols)], ["Armado", `${r1(W)} × ${r1(H + e)} mm`]],
    }
  },
}

// ───────────────────────── Porta tarjetas ─────────────────────────
const tarjetas: Diseno2D = {
  icono: "M4 10h16v9H4zM6 10V6h12v4M8 14h5",
  letras: MOLDE(), grueso: [2, 6],
  secciones: [
    sec("Tu nombre", [txt("texto", "Al frente", "Mi Negocio", 32)]),
    sec("Tarjetas", [num("ancho", "Ancho de la tarjeta", 90, [50, 150]), num("alto", "Alto de la tarjeta", 50, [40, 120]), num("monton", "Grueso del montón", 25, [8, 60])], "Una tarjeta común mide 90 × 50 mm; 25 mm son unas 70 tarjetas."),
  ],
  hacer: (c) => {
    const X = c.n("ancho") + 3, Y = c.n("monton") + 2, Z = Math.round(c.n("alto") * 0.8), F = Math.max(20, Math.round(c.n("alto") * 0.45)), k = cajon(c, X, Y, Z, { frente: F })
    return {
      piezas: [{ ...k.frente, ...c.marca("Frente", k.frente.corte, [c.t(c.s("texto"), { x0: X * 0.1, x1: X * 0.9, y0: F * 0.25, y1: F * 0.75 })]) }, k.espalda, k.fondo, k.costados],
      ajenas: [{ corte: [rect(1.5, 0, X - 1.5, c.n("alto"))], grueso: c.n("monton"), en: [deFrente(0, Y - 1, k.z0)], tono: "papel" }],
      datos: [["Armado", `${r1(X + 2 * c.e)} × ${r1(Y + 2 * c.e + 2 * k.a)} × ${r1(k.z0 + Z)} mm`]],
    }
  },
}

// ───────────────────────── Abierto / cerrado ─────────────────────────
const abierto: Diseno2D = {
  icono: "M4 9h16v10H4zM12 3L6 9M12 3l6 6M8 14h8",
  letras: MOLDE(), caladoOpcional: () => true,
  secciones: [
    sec("Modelo", [op("modelo", [["voltear", "De dos caras"], ["deslizar", "Con regla que se desliza"]], { columnas: 2 })]),
    sec("Textos", [txt("si", "Cuando está abierto", "ABIERTO", 14), txt("no", "Cuando está cerrado", "CERRADO", 14), txt("negocio", "Tu negocio (opcional)", "Mi Negocio", 30), lis("horario", "Horario (hasta 4 renglones)", ["Lunes a viernes 9 a 7", "Sábado 9 a 3"], 200)]),
    sec("Tamaño", [num("ancho", "Ancho", 260, [140, 800]), num("barreno", "Barreno para colgar", 5, [3, 20])]),
  ],
  hacer: (c) => {
    const W = c.n("ancho"), dB = c.d(c.n("barreno")), hor = c.l("horario", 4), neg = c.s("negocio"), desliza = c.s("modelo") === "deslizar"
    const m = Math.max(10, W * 0.05, 1.5 * c.m.minimo), zN = neg ? W * 0.1 : 0, zP = W * 0.24, rH = W * 0.062, zH = hor.length * rH * 1.45
    const arriba = dB * 2 + m * 0.7
    if (!c.s("si") || !c.s("no")) noSale("Escribe los dos textos: el de abierto y el de cerrado.")
    const tn = (z: { x0: number; x1: number; y0: number; y1: number }) => c.opcional("El nombre del negocio", c.t(neg, z))
    if (!desliza) {
      const H = m + zH + (hor.length ? m * 0.6 : 0) + zP + (neg ? zN + m * 0.6 : 0) + arriba, yP = m + zH + (hor.length ? m * 0.6 : 0)
      const placa = restarC(redondear([rect(0, 0, W, H)], Math.min(14, W * 0.05)), [m + dB, W - m - dB].map((x) => circulo(x, H - m * 0.6 - dB * 0.7, dB / 2, 40)))
      const hr0 = c.parejos(hor, hor.map((_, i) => ({ x0: m, x1: W - m, y0: m + (hor.length - 1 - i) * rH * 1.45, y1: m + (hor.length - 1 - i) * rH * 1.45 + rH }))), hr = [c.opcional("El horario", hr0.flat())]
      const cara = (n: string, palabra: string) => c.marca(n, placa, [c.t(palabra, { x0: m, x1: W - m, y0: yP, y1: yP + zP }), neg ? tn({ x0: m * 1.5, x1: W - m * 1.5, y0: yP + zP + m * 0.6, y1: yP + zP + m * 0.6 + zN }) : [], ...hr])
      const e = c.e
      return {
        piezas: [{ ...cara("Cara abierto", c.s("si")), en: [deFrente(0, 0, 0)], tono: "frente" }, { ...cara("Cara cerrado", c.s("no")), en: c.m.calado ? [deFrente(W + 20, 0, 0)] : [{ o: [W, 0, 0], u: [-1, 0, 0], v: [0, 0, 1] }], tono: "frente" }],
        avisos: [c.m.calado ? "Como el texto va cortado de lado a lado, salen dos letreros sueltos: cuelga el que toque." : "Pega las dos caras espalda con espalda y cuélgalo con cordón: sólo lo volteas."],
        datos: [["Letrero", `${r1(W)} × ${r1(H)} mm`], ["Grueso", `${r1(c.m.calado ? e : 2 * e)} mm`]],
      }
    }
    // regla que corre entre el fondo y el frente
    const V = W - 2 * m, jue = 1, g = Math.max(8, 2 * c.m.minimo), regla = zP + 8, e = c.e, tapa = 4
    const H = m + zH + (hor.length ? m * 0.4 : 0) + g + regla + 2 * jue + g + (neg ? zN + m * 0.6 : 0) + arriba, yR = m + zH + (hor.length ? m * 0.4 : 0) + g
    const contorno = redondear([rect(0, 0, W, H)], Math.min(14, W * 0.05)), hoyos = [m + dB, W - m - dB].map((x) => circulo(x, H - m * 0.6 - dB * 0.7, dB / 2, 40))
    const placa = restarC(contorno, hoyos)
    const ventana = redondear([rect(m, yR + jue + tapa, W - m, yR + regla + jue - tapa)], 3)
    const hr0 = c.parejos(hor, hor.map((_, i) => ({ x0: m, x1: W - m, y0: m * 0.8 + (hor.length - 1 - i) * rH * 1.45, y1: m * 0.8 + (hor.length - 1 - i) * rH * 1.45 + rH }))), hr = [c.opcional("El horario", hr0.flat())]
    const frente = c.marca("Frente", restarC(placa, ventana), [neg ? tn({ x0: m * 1.5, x1: W - m * 1.5, y0: yR + regla + 2 * jue + g + m * 0.4, y1: yR + regla + 2 * jue + g + m * 0.4 + zN }) : [], ...hr])
    const guia = restarC(placa, [rect(-1, yR, W + 1, yR + regla + 2 * jue)])
    const partes = guia.filter((q) => caja([q]).x1 - caja([q]).x0 > W * 0.5).sort((a, b) => caja([a]).y0 - caja([b]).y0)
    const conHoyos = (q: P[]) => restarC([q], hoyos)
    // la regla mide dos ventanas; lo que sobra asoma de un lado y sirve de jaladera
    const L = 2 * V + 3 * m
    const r = c.marca("Regla", redondear([rect(0, 0, L, regla)], 6), c.parejos([c.s("si"), c.s("no")], [{ x0: m * 1.5, x1: V + m * 0.5, y0: 8, y1: regla - 8 }, { x0: V + 2.5 * m, x1: 2 * V + 1.5 * m, y0: 8, y1: regla - 8 }]))
    return {
      piezas: [
        { ...frente, en: [deFrente(0, 0, 0)], tono: "frente" },
        ...partes.map((q, i): Pieza2D => ({ nombre: i ? "Guía de arriba" : "Guía de abajo", corte: conHoyos(q), en: [deFrente(0, e, 0)], tono: "fondo" })),
        { nombre: "Fondo", corte: placa, en: [deFrente(0, 2 * e, 0)] },
        { ...r, en: [deFrente(0, e, yR + jue)], tono: "papel" },
      ],
      avisos: ["Pega fondo, guías y frente. La regla va suelta: lija sus caras para que corra, porque es del mismo grueso que las guías."],
      datos: [["Letrero", `${r1(W)} × ${r1(H)} mm`], ["Largo de la regla", `${r1(L)} mm`]],
    }
  },
}

// ───────────────────────── Letrero colgante ─────────────────────────
const curva = (a: P, b: P, c: P, n = 24): P[] => Array.from({ length: n + 1 }, (_, i) => { const t = i / n, u = 1 - t; return [u * u * a[0] + 2 * u * t * b[0] + t * t * c[0], u * u * a[1] + 2 * u * t * b[1] + t * t * c[1]] as P })
const colgante: Diseno2D = {
  icono: "M4 3v18M4 6h16M8 6v3M18 6v3M7 9h12v9H7z",
  letras: MOLDE(), caladoOpcional: () => true, inicioMaquina: { proceso: "plasma", calibre: "14" }, grueso: [0.9, 12],
  secciones: [
    sec("Letrero", [op("forma", [["recta", "Recta"], ["arco", "Arco"], ["clasica", "Clásica"], ["redonda", "Redonda"]], { columnas: 2 }), txt("texto", "Nombre (/ = otro renglón)", "Café / Rivera", 40), txt("abajo", "Abajo (opcional)", "Desde 1998", 30)]),
    sec("Tamaño", [num("ancho", "Ancho del letrero", 500, [250, 1000]), num("tornillo", "Barreno para la pared", 10, [5, 20])]),
  ],
  hacer: (c) => {
    const W = c.n("ancho"), forma = c.s("forma"), e = c.e, H = forma === "redonda" ? W : W * (forma === "arco" ? 0.72 : 0.6), gr = Math.max(16, W * 0.045, 4 * c.m.minimo), ojo = Math.max(8, c.m.minimo * 1.5)
    const placa0 = forma === "redonda" ? [circulo(0, W / 2, W / 2, 128)] : siluetaPlaca(forma as FormaPlaca, W, H)
    const xO = W * (forma === "redonda" ? 0.18 : forma === "arco" ? 0.24 : 0.36), yO = forma === "redonda" ? W / 2 + Math.sqrt((W / 2) ** 2 - xO ** 2) - ojo * 1.6 : H - ojo * 1.6 - (forma === "arco" ? H * 0.45 * (1 - Math.sqrt(1 - (xO / (W / 2)) ** 2)) : 0)
    const placa = restarC(placa0, [-1, 1].map((s) => circulo(s * xO, yO, ojo / 2, 40)))
    const an = forma === "redonda" ? 0.36 : 0.4, aba = c.s("abajo")
    const textos = [c.t(c.s("texto") || noSale("Escribe el nombre del letrero."), { x0: -W * an, x1: W * an, y0: H * (aba ? 0.34 : 0.22), y1: H * (forma === "recta" ? 0.8 : 0.7) }), aba ? c.opcional("El texto de abajo", c.t(aba, { x0: -W * 0.27, x1: W * 0.27, y0: H * 0.14, y1: H * 0.26 })) : []]
    const cara = c.marca("Letrero", placa, textos)
    // brazo: barra abajo, montante y un tirante curvo con su rizo arriba, para que no estorbe al letrero
    const L = W + gr * 2.4, alto = Math.max(140, W * 0.42), y0 = alto - gr / 2
    const rizo: P[] = Array.from({ length: 40 }, (_, i) => { const t = (i / 39) * Math.PI * 1.75, r = gr * (2.1 - (1.05 * i) / 39); return [L * 0.62 - gr * 0.2 + r * Math.sin(t) * 0.9, y0 - gr * 2.15 + r * Math.cos(t)] as P })
    const volteado = (q: P[]) => q.map(([x, y]) => [x, alto - y] as P).reverse()
    const brazo0 = unirC([rect(0, y0 - gr / 2, L, y0 + gr / 2), rect(0, 0, gr, alto), ...engrosar([curva([gr * 0.5, gr * 0.7], [L * 0.1, alto * 0.72], [L * 0.62, y0 - gr * 0.1]), rizo], gr * 0.62)]).map(volteado)
    const xs = [-1, 1].map((s) => L - gr * 0.9 - W / 2 + s * xO), t = espigas(alto, e)
    const brazo = aliviar(c, unirC([...restarC(redondear(brazo0.length ? brazo0 : [], 1.5), xs.map((x) => circulo(x, gr / 2, ojo / 2, 40))), ...t.map(([a, b]) => rect(-e, a, 2, b))]))
    const wM = Math.max(70, gr * 3.2), hM = alto + 60, tor = c.d(c.n("tornillo"))
    const muro = restarC(redondear([rect(0, 0, wM, hM)], 8), [...ranurasY(c, t, wM / 2 - e / 2, 30), ...[14 + tor / 2, wM - 14 - tor / 2].flatMap((x) => [14 + tor / 2, hM - 14 - tor / 2].map((y) => circulo(x, y, tor / 2, 40)))])
    const zB = -(yO + W * 0.09) + gr / 2, x0 = L - gr * 0.9 - W / 2
    const dos = !c.m.calado, caras: Lugar[] = dos ? [deFrente(x0, 0, zB), { o: [x0, 0, zB], u: [-1, 0, 0], v: [0, 0, 1] }] : [deFrente(x0, -e / 2, zB), { o: [x0, e / 2, zB], u: [-1, 0, 0], v: [0, 0, 1] }]
    return {
      piezas: [
        { ...cara, copias: 2, en: caras, tono: "frente" },
        ...(dos ? [] : [{ nombre: "Lámina de en medio", corte: placa, en: [deFrente(x0, e / 2, zB)], tono: "oscuro" } as Pieza2D]),
        { nombre: "Brazo", corte: brazo, en: [deFrente(0, e / 2, 0)], tono: "metal" },
        { nombre: "Placa de pared", corte: muro, en: [deLado(-e, -wM / 2, -30)], tono: "metal" },
      ],
      avisos: [
        dos ? "Las dos caras van espalda con espalda, para que se lea de los dos lados." : "El texto va cortado: la lámina lisa de en medio hace que se lea bien por los dos lados.",
        "Cuélgalo con eslabones o cadena. Va sobre la gente: usa taquetes para tu tipo de muro, revisa que aguante el peso y el viento, y pregunta en tu municipio si pide permiso.",
      ],
      datos: [["Letrero", `${r1(W)} × ${r1(H)} mm`], ["Largo del brazo", `${r1(L)} mm`]],
    }
  },
}

// ───────────────────────── Sello ─────────────────────────
const sello: Diseno2D = {
  icono: "M9 3h6v6l2 4H7l2-4zM5 17h14v3H5z",
  letras: CURSIVA(), grueso: [0.9, 12],
  secciones: [
    sec("Tipo", [op("tipo", [["tinta", "Para tinta (en relieve)"], ["lacre", "Para lacre (hundido)"]], { columnas: 2, pone: { lacre: { ancho: "25" }, tinta: { ancho: "45" } } }), op("forma", [["redonda", "Redondo"], ["recta", "Rectangular"]], { columnas: 2 })]),
    sec("Texto", [txt("texto", "Nombre o iniciales (/ = otro renglón)", "Ana / y Luis", 40), sw("aro", "Aro alrededor", true)]),
    sec("Tamaño", [num("ancho", "Ancho del sello", 45, [15, 120]), num("mango", "Alto del mango", 45, [0, 90])], "Mango en 0: sale sólo la cara, para pegarla a un mango que ya tengas."),
  ],
  hacer: (c) => {
    const W = c.n("ancho"), red = c.s("forma") === "redonda", H = red ? W : W * 0.55, min = Math.min(W, H), an = Math.max(0.8, min * 0.03), aro = c.b("aro")
    const sil = red ? [circulo(0, 0, W / 2, 128)] : redondear([rect(-W / 2, -H / 2, W / 2, H / 2)], Math.min(4, H * 0.12))
    const anillo = aro ? restarC(encoger(sil, an), encoger(sil, 2 * an)) : [], q = aro ? 3.4 * an : 2 * an
    const z = red ? { x0: -W * 0.36 + q * 0.3, x1: W * 0.36 - q * 0.3, y0: -W * 0.24, y1: W * 0.24 } : { x0: -W / 2 + q + 1, x1: W / 2 - q - 1, y0: -H / 2 + q + 1, y1: H / 2 - q - 1 }
    const tx = c.t(c.s("texto") || noSale("Escribe el nombre o las iniciales."), z)
    // en espejo, para que al sellar se lea derecho
    const tinta = [...tx, ...anillo].map((p) => p.map(([x, y]) => [-x, y] as P).reverse())
    const grabado = c.s("tipo") === "tinta" ? restarC(encoger(sil, 0.05), tinta) : tinta
    const m = c.n("mango"), n = Math.round(m / c.e), base = Math.min(min * 0.42, 22), piezas: Pieza2D[] = [{ nombre: "Cara del sello", corte: sil, grabado, en: [{ o: [W * 1.25, 0, 0], u: [1, 0, 0], v: [0, 1, 0] }], tono: "frente" }]
    if (n) {
      piezas.push({ nombre: "Respaldo", corte: sil, en: [acostada(0, 0, 0)] })
      // el perfil del mango, disco por disco: cintura abajo y bola arriba
      const radio = (t: number) => base * (t < 0.12 ? 1 : 0.55 + 0.4 * Math.sin(Math.PI * Math.min(1, Math.max(0, (t - 0.25) / 0.8))) ** 2)
      const discos = new Map<number, Lugar[]>()
      for (let i = 0; i < n; i++) { const r = Math.max(6, Math.round(radio((i + 0.5) / n))); discos.set(r, [...(discos.get(r) || []), acostada(0, 0, c.e * (i + 1))]) }
      ;[...discos].forEach(([r, en]) => piezas.push({ nombre: `Disco de ${2 * r} mm`, corte: [circulo(0, 0, r, 72)], en }))
    }
    if (c.m.fresa) c.avisa("Con router usa fresa V de punta fina: una fresa recta se come las letras chicas.")
    return {
      piezas, avisos: [
        "El texto sale en espejo a propósito: al sellar se lee derecho.",
        c.s("tipo") === "tinta" ? "Graba el fondo a 1 o 1.5 mm de profundidad, para que sólo manche el relieve." : "Para lacre usa metal o madera dura, graba de 0.8 a 1.2 mm y moja o enfría el sello antes de cada uso.",
        ...(n ? ["Pega los discos centrados, del más ancho al más angosto, y lija el escalón si lo quieres liso."] : []),
      ],
      datos: [["Sello", `${r1(W)} × ${r1(H)} mm`]],
    }
  },
}
export const NEGOCIOS: Record<string, Diseno2D> = {
  "letrero-qr": letreroQR, "porta-menu": portaMenu, "precios-intercambiables": precios, "exhibidor-escalonado": escalonado, "exhibidor-aretes": aretes,
  "exhibidor-lentes": lentes, "porta-tarjetas": tarjetas, "abierto-cerrado": abierto, "letrero-colgante": colgante, sello,
}
