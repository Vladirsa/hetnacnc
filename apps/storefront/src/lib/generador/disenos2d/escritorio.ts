// Diseños 2D › Escritorio y oficina: organizador, porta celular, elevador de monitor, base para
// laptop, revistero y soporte para audífonos. Se arman a presión. Puros (sin DOM), en mm; el frente mira hacia -y.
import type { P } from "../geo2d"
import { circulo, rect, restarC, unirFiguras } from "../poligonos"
import { cabeEnHoja, entera, fotoEn } from "./comunes"
import { type Figura, opcionesFigura } from "./figuras"
import { type Ctx, type Diseno2D, MOLDE, type Pieza2D, aliviar, cajon, espigas, img, lis, noSale, num, op, r1, ranurasX, ranurasY, redondear, sec, tabla, txt } from "./kit"
import { acostada, deFrente, deLado } from "./solido"

const RAD = Math.PI / 180
/** Ranura para un empalme a media madera, centrada en x. */
const media = (c: Ctx, x: number, y0: number, y1: number): P[] => rect(x - c.e / 2 - c.h, y0, x + c.e / 2 + c.h, y1)
export const A_PRESION = "Se arma a presión: corta primero dos piezas de prueba y ajusta la holgura. Si queda flojo, ponle una gota de pegamento blanco."

// ───────────────────────── Organizador ─────────────────────────
const organizador: Diseno2D = {
  icono: "M3 9h18v11H3zM3 9l3-5h12l3 5M12 9v11M3 14h9",
  letras: MOLDE("lobster", "Letra del nombre"), inicioMaquina: { proceso: "co2", grueso: "3" }, grueso: [2.5, 12],
  secciones: [
    sec("Organizador", [txt("nombre", "Nombre o texto", "Sofía", 30), num("ancho", "Ancho por dentro", 220, [120, 500]), num("fondo", "Fondo por dentro", 140, [100, 300]), num("alto", "Alto atrás", 100, [60, 200]), num("frente", "Alto al frente", 45, [25, 120])]),
    sec("Divisiones", [num("atras", "Espacios atrás", 3, [1, 6], { sufijo: "" }), num("adelante", "Espacios adelante", 2, [1, 5], { sufijo: "" })], "Atrás van plumas, tijeras y reglas; adelante, clips, tarjetas y notas."),
  ],
  hacer: (c) => {
    const X = c.n("ancho"), Y = c.n("fondo"), Z = c.n("alto"), F = Math.min(c.n("frente"), Z * 0.8), e = c.e, k = cajon(c, X, Y, Z, { frente: F }), na = Math.round(c.n("atras")), nd = Math.round(c.n("adelante"))
    // el tabique va donde el costado ya llegó a su altura
    const yt = Y * 0.62, alto = Z - 4, tT = espigas(alto, e), detras = Y - yt - e, tD = espigas(alto * 0.9, e), Fd = F - 3, hondo = yt, tP = espigas(hondo, e)
    if (detras < 25) noSale("El fondo es muy chico para que quepan plumas atrás.")
    if (X / Math.max(na, nd) < 25 + e) noSale("Son muchas divisiones para ese ancho.")
    const xs = (n: number) => Array.from({ length: n - 1 }, (_, i) => (X * (i + 1)) / n - e / 2), xa = xs(na), xd = xs(nd)
    const ran = (x: number[], t: [number, number][], y = 0) => x.flatMap((q) => ranurasY(c, t, q, y))
    const piezas: Pieza2D[] = [
      { ...k.fondo, corte: restarC(k.fondo.corte, ran(xd, tP, e)) },
      { ...k.frente, ...c.marca("Frente", k.frente.corte, [c.t(c.s("nombre"), { x0: X * 0.1, x1: X * 0.9, y0: F * 0.2, y1: F * 0.82 })]) },
      { ...k.espalda, corte: restarC(k.espalda.corte, ran(xa, tD)) },
      { ...k.costados, corte: restarC(k.costados.corte, ranurasY(c, tT, k.a + e + yt, k.z0)) },
      { nombre: "Tabique", corte: restarC(tabla(c, X, alto, { izq: tT, der: tT }), ran(xa, tD)), en: [deFrente(0, yt + e, k.z0)], tono: "frente" },
      ...(xa.length ? [{ nombre: "División de atrás", corte: tabla(c, detras, alto * 0.9, { izq: tD, der: tD }), en: xa.map((x) => deLado(x, yt + e, k.z0)), tono: "fondo" } as Pieza2D] : []),
      // las de adelante se agarran del piso: así no topan con las de atrás en el tabique ni cruzan el nombre
      ...(xd.length ? [{ nombre: "División de adelante", corte: tabla(c, hondo, Fd, { aba: tP }), en: xd.map((x) => deLado(x, 0, k.z0)), tono: "fondo" } as Pieza2D] : []),
    ]
    return { piezas, avisos: [A_PRESION], datos: [["Por fuera", `${r1(X + 2 * e)} × ${r1(Y + 2 * e + 2 * k.a)} × ${r1(k.z0 + Z)} mm`], ["Espacios", String(na + nd)]] }
  },
}

// ───────────────────────── Porta celular de dos piezas ─────────────────────────
const APOYOS: Figura[] = ["gato", "perro", "corazon", "estrella", "balon", "huella", "mariposa", "cactus", "ajolote", "casa", "flor", "calavera"]
const portaCelular: Diseno2D = {
  icono: "M8 3h8v14H8zM5 21l14-6M11 14h2",
  letras: MOLDE("lobster", "Letra"), inicioMaquina: { proceso: "co2", grueso: "3" }, grueso: [2.5, 12],
  secciones: [
    sec("Diseño", [op("respaldo", [["figura", "Con figura"], ["liso", "Liso"]], { columnas: 2 }), op("figura", opcionesFigura(APOYOS), { ini: "gato", columnas: 3, si: (v) => v.respaldo === "figura" }), img("foto", "O sube tu figura o logo", (v) => v.respaldo === "figura"), txt("nombre", "Nombre (opcional)", "Sofía", 24)]),
    sec("Medidas", [num("ancho", "Ancho", 90, [60, 220]), num("alto", "Alto del respaldo", 170, [110, 320]), num("grosor", "Grosor del equipo (con funda)", 13, [6, 30]), num("angulo", "Inclinación", 66, [55, 75], { sufijo: "°" }), num("cable", "Paso del cable (0 = sin)", 16, [0, 30])], "Dos tablitas que se cruzan: la de abajo pasa por la ventana de la otra y el peso del celular las aprieta."),
  ],
  hacer: (c) => {
    const e = c.e, W = c.n("ancho"), L = c.n("alto"), a = c.n("angulo") * RAD, s = Math.sin(a), co = Math.cos(a), min = c.m.minimo, m = Math.max(10, 3 * min), cola = W - 2 * m - 2 * c.h
    // la ventana, a `tv` mm de la orilla de abajo; el asiento sale derecho del respaldo y su cola baja al piso
    const zv = Math.max(46, W * 0.42), tv = zv / s, hondo = c.n("grosor") + 4, Lcola = zv / co, q = Math.min(c.n("cable"), W * 0.35)
    if (cola < 25) noSale("Es muy angosto para tu máquina: hazlo más ancho.")
    if (tv + e + 45 > L) noSale("El respaldo queda muy chico: hazlo más alto.")
    let sil: P[][] = redondear([rect(-W / 2, 0, W / 2, L * (c.s("respaldo") === "figura" ? 0.55 : 1))], 6)
    let adorno: P[][] = []
    if (c.s("respaldo") === "figura") {
      const f = fotoEn(c, c.s("figura") as Figura, 0, tv + e + 6, W * 1.5, L - tv - e - 6)
      sil = entera(c, unirFiguras([redondear([rect(-W / 2, 0, W / 2, tv + e + 20)], 6)[0], rect(-W * 0.28, tv, W * 0.28, tv + e + 6 + f.h * 0.45), ...f.sil.filter((p) => p.length > 2)]))
      if (!c.m.calado) adorno = f.lineas
      if (!sil.length) noSale("La figura quedó muy chica: haz más alto el respaldo.")
    }
    const ventana = c.hueco(-cola / 2, tv, cola / 2, tv + e), legibles = Math.min(18, tv * 0.4)
    const respaldo = c.marca("Respaldo", restarC(sil, [ventana]), [c.s("nombre") ? c.t(c.s("nombre"), { x0: -W / 2 + m * 0.8, x1: W / 2 - m * 0.8, y0: tv * 0.5 - legibles / 2, y1: tv * 0.5 + legibles / 2 }) : []], adorno)
    // el asiento: cabeza al frente, hombros contra el respaldo y cola hasta el piso
    const asiento = aliviar(c, restarC(unirFiguras([redondear([rect(-W / 2, 0, W / 2, hondo)], 4)[0], rect(-W / 2, 0, W / 2, hondo * 0.5), rect(-cola / 2, -e - Lcola, cola / 2, 1)]), q > 0 ? [redondear([rect(-q / 2, hondo * 0.25, q / 2, hondo + 9)], 3)[0]] : []))
    // en la vista, el respaldo se recarga hacia atrás y el asiento sube hacia el frente
    return {
      piezas: [
        { ...respaldo, en: [{ o: [0, 0, 0], u: [1, 0, 0], v: [0, co, s] }], tono: "frente" },
        { nombre: "Asiento", corte: asiento, en: [{ o: [0, tv * co - e * s, tv * s + e * co], u: [-1, 0, 0], v: [0, -s, co] }], tono: "madera" },
      ],
      avisos: ["Se arma sin pegamento. Si se resbala en tu escritorio, ponle gomitas adhesivas abajo."],
      datos: [["Le cabe", `equipo de hasta ${r1(c.n("grosor"))} mm de grueso`], ["Fondo en la mesa", `${r1(zv / Math.tan(a) + zv * Math.tan(a))} mm`]],
    }
  },
}

// ───────────────────────── Elevador de monitor ─────────────────────────
const elevador: Diseno2D = {
  icono: "M4 3h16v9H4zM12 12v3M2 16h20M5 16v5M19 16v5",
  letras: MOLDE("montserrat", "Letra"), inicioMaquina: { proceso: "router", grueso: "15" }, grueso: [6, 25],
  secciones: [
    sec("Elevador", [num("ancho", "Ancho", 600, [300, 1200]), num("fondo", "Fondo", 230, [150, 400]), num("alto", "Alto libre abajo", 90, [50, 200]), num("vuelo", "Lo que sobresale la tapa a los lados", 20, [15, 80])], "Abajo se guarda el teclado: mide su ancho y su alto."),
    sec("Detalles", [txt("texto", "Texto en el respaldo (opcional)", "", 40), num("cable", "Hueco para cables (0 = sin)", 40, [0, 80])]),
  ],
  hacer: (c) => {
    const e = c.e, L = c.n("ancho"), D = c.n("fondo"), H = c.n("alto"), v = c.n("vuelo"), xi = v + e, Li = L - 2 * xi, yb = D - Math.max(25, 2 * e), ht = H * 0.72
    if (Li < 150) noSale("Queda muy angosto por dentro: hazlo más ancho.")
    const tC = espigas(D, e), tH = espigas(ht, e), tT = espigas(Li, e), centro = Li > 45 * e
    const arco = H > 70 && D > 170 ? [redondear([rect(D * 0.24, -20, D * 0.76, H * 0.2)], Math.min(8, H * 0.09))[0]] : []
    // con mucho claro la tapa se pandea: lleva un apoyo al centro, agarrado de la tapa y del respaldo
    const pc = yb - e - 25, tA = espigas(pc, e), xc = L / 2 - e / 2, dc = c.n("cable") > 0 ? c.d(c.n("cable")) : 0, xh = centro ? L * 0.3 : L / 2
    const lado = (tabla(c, D, H, { arr: tC }))
    const piezas: Pieza2D[] = [
      { nombre: "Tapa", corte: restarC(redondear([rect(0, 0, L, D)], 8), [...ranurasY(c, tC, v, 0), ...ranurasY(c, tC, L - v - e, 0), ...ranurasX(c, tT, xi, yb - e), ...(centro ? ranurasY(c, tA, xc, 25) : []), ...(dc ? [circulo(xh, yb - e - dc / 2 - 14, dc / 2, 64)] : [])]), en: [acostada(0, 0, H)], tono: "frente" },
      { nombre: "Costado", corte: restarC(lado, [...ranurasY(c, tH, yb - e, H - ht), ...arco]), en: [deLado(v, 0, 0), deLado(L - v - e, 0, 0)] },
      { ...c.marca("Respaldo", restarC(tabla(c, Li, ht, { izq: tH, der: tH, arr: tT }), centro ? ranurasY(c, tH, xc - xi, 0) : []), [c.s("texto") ? c.t(c.s("texto"), centro ? { x0: Li * 0.05, x1: Li * 0.42, y0: ht * 0.25, y1: ht * 0.75 } : { x0: Li * 0.15, x1: Li * 0.85, y0: ht * 0.25, y1: ht * 0.75 }) : []]), en: [deFrente(xi, yb, H - ht)], tono: "fondo" },
      ...(centro ? [{ nombre: "Apoyo del centro", corte: aliviar(c, unirFiguras([...tabla(c, pc, H, { arr: tA }), ...tH.map(([p, q]) => rect(pc - 2, H - ht + p, pc + e, H - ht + q))])), en: [deLado(xc, 25, 0)] } as Pieza2D] : []),
    ]
    cabeEnHoja(c, L, D)
    if (centro) c.avisa("Con ese ancho lleva un apoyo al centro para que la tapa no se pandee: el teclado cabe de un lado.")
    return {
      piezas, avisos: [A_PRESION, "Ponle gomitas abajo y prueba con peso antes de subir el monitor. Usa triplay o MDF de 15 mm o más si pesa más de 8 kg."],
      datos: [["Por fuera", `${r1(L)} × ${r1(D)} × ${r1(H + e)} mm`], ["Espacio abajo", `${r1(centro ? xc - xi : Li)} × ${r1(yb - e)} × ${r1(H)} mm`]],
    }
  },
}

// ───────────────────────── Base para laptop ─────────────────────────
const baseLaptop: Diseno2D = {
  icono: "M3 20h18M4 20L20 10v10M3 15l1 5M6 15L19 6",
  letras: MOLDE("montserrat", "Letra"), inicioMaquina: { proceso: "co2", grueso: "6" }, grueso: [4, 19],
  secciones: [
    sec("Base", [num("ancho", "Ancho", 260, [180, 420]), num("fondo", "Fondo de la laptop", 225, [150, 320]), num("angulo", "Inclinación", 15, [5, 28], { sufijo: "°" }), num("frente", "Alto al frente", 32, [25, 120]), num("tope", "Tope para que no se resbale", 12, [6, 25])]),
    sec("Texto", [txt("texto", "Texto al frente (opcional)", "Sofía", 40)], "La laptop descansa en dos filos: por en medio corre el aire y se calienta menos."),
  ],
  hacer: (c) => {
    const e = c.e, L = c.n("ancho"), D = c.n("fondo"), t = Math.tan(c.n("angulo") * RAD), zf = c.n("frente"), w = Math.max(10, 3 * c.m.minimo, 1.2 * e), T = D + w, arriba = (y: number) => zf + (y - w) * t
    const y1 = w + 14, y2 = T - 14 - e, H1 = arriba(y1) - 3, H2 = arriba(y2) - 3, xs = [22, L - 22 - e]
    const perfil: P[] = [[0, 0], [T, 0], [T, arriba(T)], [w, zf], [w, zf + c.n("tope")], [0, zf + c.n("tope")]]
    // se aligera por dentro con una ventana que sigue la inclinación
    const a = y1 + e + 16, b = y2 - 16, base = 14, techo = (y: number) => arriba(y) - 18, x0 = techo(a) - base < 8 ? Math.max(a, w + (base + 8 + 18 - zf) / t) : a
    const ventana = b - x0 > 40 ? redondear([[[x0, base], [b, base], [b, techo(b)], [x0, techo(x0)]]], 4) : []
    const costado = aliviar(c, restarC(redondear([perfil], 1.5), [media(c, y1 + e / 2, H1 / 2 - c.h, arriba(y1) + 50), media(c, y2 + e / 2, H2 / 2 - c.h, arriba(y2) + 50), ...ventana]))
    const larguero = (H: number) => aliviar(c, restarC(redondear([rect(0, 0, L, H)], 3), xs.map((x) => media(c, x + e / 2, -9, H / 2 + c.h))))
    return {
      piezas: [
        { nombre: "Costado", corte: costado, en: xs.map((x) => deLado(x, 0, 0)) },
        { ...c.marca("Larguero de adelante", larguero(H1), [c.s("texto") ? c.t(c.s("texto"), { x0: xs[0] + e + 12, x1: xs[1] - 12, y0: H1 * 0.2, y1: H1 * 0.82 }) : []]), en: [deFrente(0, y1 + e, 0)], tono: "frente" },
        { nombre: "Larguero de atrás", corte: larguero(H2), en: [deFrente(0, y2 + e, 0)], tono: "fondo" },
      ],
      avisos: ["Son cuatro piezas a media madera y se desarma para llevarla. Pega tiras de fieltro o silicón donde toca la laptop."],
      datos: [["Por fuera", `${r1(L)} × ${r1(T)} × ${r1(arriba(T))} mm`], ["Sube la pantalla", `${r1(arriba(T))} mm`]],
    }
  },
}

// ───────────────────────── Revistero y charolas ─────────────────────────
const revistero: Diseno2D = {
  icono: "M4 21V10l7-7v18zM13 21v-4h8v4M13 15v-4h8v4M13 9V5h8v4",
  letras: MOLDE("montserrat", "Letra"), inicioMaquina: { proceso: "co2", grueso: "3" }, grueso: [2.5, 15],
  secciones: [
    sec("Modelo", [op("modelo", [["revistero", "Revistero parado"], ["charolas", "Charolas apiladas"]], { columnas: 2, pone: { revistero: { ancho: "90", fondo: "250", alto: "300" }, charolas: { ancho: "235", fondo: "310", alto: "65" } } })]),
    sec("Medidas por dentro", [num("ancho", "Ancho", 90, [50, 380]), num("fondo", "Fondo", 250, [150, 400]), num("alto", "Alto", 300, [40, 340]), num("frente", "Alto al frente", 110, [40, 250], { si: (v) => v.modelo === "revistero" }), num("niveles", "Charolas", 3, [2, 6], { sufijo: "", si: (v) => v.modelo === "charolas" })], "Para hojas carta deja 235 × 310 mm; para oficio, 235 × 370 mm. En las charolas, el alto es el de cada una."),
    sec("Texto", [txt("texto", "Texto al frente", "2027", 30, (v) => v.modelo === "revistero"), lis("etiquetas", "Un letrero por charola, de arriba hacia abajo", ["Entrada", "Pendientes", "Salida"], 200, (v) => v.modelo === "charolas")]),
  ],
  hacer: (c) => {
    const e = c.e, X = c.n("ancho"), Y = c.n("fondo"), Z = c.n("alto")
    if (c.s("modelo") === "revistero") {
      const F = Math.min(c.n("frente"), Z * 0.8), k = cajon(c, X, Y, Z, { frente: F }), D = Math.min(30, X * 0.3), hoyo = X > 60 ? [circulo(X / 2, Z - D * 1.2, D / 2, 48)] : []
      return {
        piezas: [k.fondo, { ...k.frente, ...c.marca("Frente", k.frente.corte, [c.t(c.s("texto"), { x0: X * 0.12, x1: X * 0.88, y0: F * 0.3, y1: F * 0.7 })]) }, { ...k.espalda, corte: restarC(k.espalda.corte, hoyo) }, k.costados],
        avisos: [A_PRESION], datos: [["Por fuera", `${r1(X + 2 * e)} × ${r1(Y + 2 * e + 2 * k.a)} × ${r1(k.z0 + Z)} mm`]],
      }
    }
    const n = Math.round(c.n("niveles")), paso = Z + e, a = Math.max(5, e, c.m.minimo), hl = Math.min(24, Z * 0.42), H = a + n * paso - Z * 0.25, zs = Array.from({ length: n }, (_, i) => a + i * paso)
    const tY = espigas(Y, e), tL = espigas(hl, e), Hb = H - a - 6, tB = espigas(Hb, e), prof = Y + 2 * a + e, textos = c.l("etiquetas", n), letra = c.parejos(zs.map((_, i) => textos[n - 1 - i] ?? ""), zs.map(() => ({ x0: X * 0.15, x1: X * 0.85, y0: hl * 0.2, y1: hl * 0.82 })))
    const costado = restarC(redondear([rect(0, 0, prof, H)], 5), [...zs.flatMap((z) => [...ranurasX(c, tY, a, z), ...ranurasY(c, tL, a, z + e)]), ...ranurasY(c, tB, a + Y, a)])
    return {
      piezas: [
        { nombre: "Costado", corte: costado, en: [deLado(-e, -a, 0), deLado(X, -a, 0)] },
        { nombre: "Charola", corte: tabla(c, X, Y, { izq: tY, der: tY }), en: zs.map((z) => acostada(0, 0, z)), tono: "fondo" },
        { nombre: "Espalda", corte: tabla(c, X, Hb, { izq: tB, der: tB }), en: [deFrente(0, Y + e, a)], tono: "frente" },
        ...zs.map((z, i): Pieza2D => ({ ...c.marca(`Frente de charola ${n - i}`, tabla(c, X, hl, { izq: tL, der: tL }), [letra[i]]), en: [deFrente(0, e, z + e)], tono: "frente" })),
      ],
      avisos: [A_PRESION], datos: [["Por fuera", `${r1(X + 2 * e)} × ${r1(prof)} × ${r1(H)} mm`], ["Cada charola", `${r1(X)} × ${r1(Y - e)} × ${r1(Z)} mm`]],
    }
  },
}

// ───────────────────────── Soporte para audífonos ─────────────────────────
const audifonos: Diseno2D = {
  icono: "M5 12a7 7 0 0 1 14 0v5h-3v-5M5 12v5h3v-5M12 5v14M7 21h10",
  letras: MOLDE("lobster", "Letra"), inicioMaquina: { proceso: "co2", grueso: "3" }, grueso: [2.5, 12],
  secciones: [
    sec("Soporte", [txt("nombre", "Nombre en la base", "Sofía", 24), num("alto", "Alto", 235, [170, 330]), num("banda", "Ancho de la diadema", 38, [25, 70]), num("base", "Lado de la base", 170, [140, 260])], "La diadema descansa en tres arcos, así no se marca ni se vence."),
  ],
  hacer: (c) => {
    const e = c.e, min = c.m.minimo, H = c.n("alto"), B = c.n("base"), col = Math.max(38, 6 * min + e), R = 62, w = 84, hc = Math.max(26, 6 * min), T = Math.max(c.n("banda") + 2 * e + 2 * Math.max(5, 2 * min), 5 * e), pieA = Math.min(100, B * 0.62), pieB = Math.min(74, B * 0.45), medio = (H - hc) * 0.5
    if (H - hc < 110) noSale("Queda muy bajo: hazlo más alto.")
    const f = Math.asin(w / 2 / R), arco: P[] = [...Array.from({ length: 33 }, (_, i): P => { const t = Math.PI / 2 - f + (2 * f * i) / 32; return [R * Math.cos(t), H - R + R * Math.sin(t)] }), [-w / 2 + 6, H - hc], [w / 2 - 6, H - hc]]
    const columna = (pie: number): P[][] => { const g = Math.max(14, 3 * min), x = pie / 2 - g - 4; return [rect(-col / 2, 0, col / 2, H - hc + 2), [[-pie / 2, 0], [pie / 2, 0], [pie / 2, 8], [col / 2, 48], [-col / 2, 48], [-pie / 2, 8]], ...[-1, 1].map((s) => rect(s * (x + g / 2) - g / 2, -e, s * (x + g / 2) + g / 2, 3))] }
    const espiga = (pie: number) => { const g = Math.max(14, 3 * min), x = pie / 2 - g - 4; return [-1, 1].map((s) => [s * (x + g / 2) - g / 2, s * (x + g / 2) + g / 2]) }
    // los arcos y la barra se cruzan a media madera; la barra queda 4 mm abajo para que sólo toquen los arcos
    const mitad = H - hc / 2 - 2, ya = T / 2 - e / 2 - Math.max(5, 2 * min)
    if (ya < e * 1.6 + 2 * min) noSale("La diadema es muy angosta para ese grueso de material.")
    const A = aliviar(c, restarC(unirFiguras([arco, ...columna(pieA)]), [media(c, 0, -e - 9, medio + c.h)]))
    const barra: P[] = [[-T / 2, H - hc], [-col / 2, H - hc - 22], [col / 2, H - hc - 22], [T / 2, H - hc], [T / 2, H - 4], [-T / 2, H - 4]], ancha = T > col ? [barra] : [rect(-T / 2, H - hc - 2, T / 2, H - 4)]
    const Bp = aliviar(c, restarC(unirFiguras([...ancha, ...columna(pieB)]), [media(c, 0, medio - c.h, H + 9), ...[-1, 1].map((s) => media(c, s * ya, mitad - c.h, H + 9))]))
    const extra = aliviar(c, restarC([arco], [media(c, 0, H - hc - 9, mitad + c.h)]))
    const base = restarC(redondear([rect(-B / 2, -B / 2, B / 2, B / 2)], 14), [...espiga(pieA).map(([p, q]) => c.hueco(p, -e / 2, q, e / 2)), ...espiga(pieB).map(([p, q]) => c.hueco(-e / 2, p, e / 2, q))])
    return {
      piezas: [
        { nombre: "Columna de frente", corte: A, en: [deFrente(0, e / 2, e)], tono: "frente" },
        { nombre: "Columna de lado", corte: Bp, en: [deLado(-e / 2, 0, e)] },
        { nombre: "Arco", corte: extra, en: [deFrente(0, ya + e / 2, e), deFrente(0, -ya + e / 2, e)], tono: "frente" },
        { ...c.marca("Base", base, [c.t(c.s("nombre"), { x0: -B * 0.4, x1: B * 0.4, y0: -B / 2 + 9, y1: -pieB / 2 - 7 })]), en: [acostada(0, 0, 0)], tono: "madera" },
      ],
      avisos: [A_PRESION, "Lija el canto de los arcos o pégales una tira de fieltro para cuidar la diadema."],
      datos: [["Por fuera", `${r1(B)} × ${r1(B)} × ${r1(H + e)} mm`], ["Diadema", `hasta ${r1(T)} mm de ancho`]],
    }
  },
}

export const ESCRITORIO: Record<string, Diseno2D> = { "organizador-armable": organizador, "porta-celular-cruzado": portaCelular, "elevador-monitor": elevador, "base-laptop": baseLaptop, "revistero-charolas": revistero, "soporte-diadema": audifonos }
