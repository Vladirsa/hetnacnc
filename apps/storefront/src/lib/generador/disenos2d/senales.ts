// Diseños 2D › Señales y avisos. Puros (sin DOM), en mm.
import { visible } from "../letreros"
import { caja, circulo, desplazarC, engrosar, rect, restarC, unirC } from "../poligonos"
import { aire, barrenos, camposQR, contenidoQR, enPared, filete, firme, type Forma, opBarrenos, opForma, placa, qrEn, rieles } from "./comunes"
import { type Figura, figura } from "./figuras"
import { type Ctx, type Diseno2D, MOLDE, type P, type Pieza2D, type Zona, conPie, lis, noSale, num, op, r1, redondear, sec, sw, txt } from "./kit"
import { deFrente } from "./solido"


// ───────────────────────── Señal con figura ─────────────────────────
type Senal = { nombre: string; texto: string; figs: Figura[]; no?: boolean }
const SENALES: Record<string, Senal> = {
  hombres: { nombre: "Baño hombres", texto: "Hombres", figs: ["hombre"] }, mujeres: { nombre: "Baño mujeres", texto: "Mujeres", figs: ["mujer"] }, mixto: { nombre: "Baño mixto", texto: "Baño", figs: ["mujer", "hombre"] },
  silla: { nombre: "Accesible", texto: "Baño / accesible", figs: ["silla"] }, cambiador: { nombre: "Cambiador", texto: "Cambiador / de bebé", figs: ["bebe"] }, salida: { nombre: "Salida", texto: "Salida", figs: ["corre", "flecha"] },
  fumar: { nombre: "No fumar", texto: "No fumar", figs: ["cigarro"], no: true }, celular: { nombre: "No usar celular", texto: "Apaga / tu celular", figs: ["celular"], no: true }, perros: { nombre: "No mascotas", texto: "No se aceptan / mascotas", figs: ["perro"], no: true },
  camaras: { nombre: "Cámaras", texto: "Cámaras / grabando", figs: ["camara"] }, extintor: { nombre: "Extintor", texto: "Extintor", figs: ["extintor"] }, basura: { nombre: "Basura", texto: "Basura", figs: ["basura"] },
  casco: { nombre: "Usa casco", texto: "Uso obligatorio / de casco", figs: ["casco"] }, wifi: { nombre: "Wifi", texto: "Wifi gratis", figs: ["wifi"] }, cafe: { nombre: "Cafetería", texto: "Cafetería", figs: ["taza"] }, ninguna: { nombre: "Sólo texto", texto: "Privado", figs: [] },
}
const senal: Diseno2D = {
  icono: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM5.6 5.6l12.8 12.8",
  letras: MOLDE(), caladoOpcional: () => true, grueso: [0.7, 12],
  secciones: [
    sec("Señal", [op("que", Object.entries(SENALES).map(([k, s]) => [k, s.nombre]), { ini: "mixto", columnas: 2, pone: Object.fromEntries(Object.entries(SENALES).map(([k, s]) => [k, { texto: s.texto }])) })]),
    sec("Texto", [txt("texto", "Texto (/ = otro renglón)", "Baño", 40)]),
    sec("Tamaño y forma", [opForma(["redondeada", "recta", "redonda"]), num("ancho", "Ancho", 180, [90, 600]), op("fijar", [["2", "2 barrenos"], ["4", "4 barrenos"], ["0", "Con adhesivo"], ["pie", "De mesa"]], { ini: "0", columnas: 2 }), num("tornillo", "Barreno", 5, [3, 12], { si: (v) => v.fijar === "2" || v.fijar === "4" })]),
  ],
  hacer: (c) => {
    const s = SENALES[c.s("que")] ?? SENALES.mixto, W = c.n("ancho"), forma = c.s("forma") as Forma, T = c.s("texto"), fijar = c.s("fijar")
    if (!T && !s.figs.length) noSale("Escribe el texto de la señal.")
    const redonda = forma === "redonda", dos = T.includes("/"), d = c.d(c.n("tornillo"))
    const conT = T ? W * (dos ? 0.3 : 0.2) : 0, H = redonda ? W : Math.round(s.figs.length ? W * 0.86 + conT : conT * 1.7 + W * 0.1)
    const [ax, ay] = redonda ? [W * 0.2, W * 0.12] : [W * 0.11 + (fijar === "2" || fijar === "4" ? d * 0.5 : 0), W * 0.1]
    const yT = redonda ? W * 0.17 : ay, altoT = redonda ? W * (dos ? 0.2 : 0.14) : conT * (s.figs.length ? 0.8 : 1.4)
    const y0 = T ? yT + altoT + W * 0.05 : ay, y1 = H - ay, cy = (y0 + y1) / 2, alto = y1 - y0, n = s.figs.length
    let ad: P[][] = []
    const libre = Math.min(W - 2 * ax, redonda ? W * 0.56 : W)
    if (s.no) {
      const R = Math.min(alto, libre) / 2, g = Math.max(R * 0.13, c.m.minimo * 1.15), raya: P[][] = [[[-R * 0.65, cy + R * 0.65], [R * 0.65, cy - R * 0.65]]]
      const aro = unirC([...restarC([circulo(0, cy, R, 120)], [circulo(0, cy, R - g, 120)]), ...engrosar(raya, g)])
      const dentro = restarC(figura(s.figs[0], 0, cy, (R - g) * 1.5, (R - g) * 1.25), engrosar(raya, g * 2.6))
      ad = [...aro, ...dentro]
    } else s.figs.forEach((f, i) => { const w = libre / n; ad.push(...figura(f, -libre / 2 + w * (i + 0.5), cy, w * 0.86, alto)) })
    const sil = placa(forma, W, H), zona: Zona = { x0: -W / 2 + ax, x1: W / 2 - ax, y0: yT, y1: yT + altoT }
    const textos = [firme(c, ad), c.t(T, zona)]
    if (fijar === "pie") {
      if (redonda) noSale("De mesa sale en recta o redondeada: la redonda no tiene dónde pararse.")
      const p = conPie(c, sil, -W * 0.44, W * 0.44)
      return { piezas: [{ ...c.marca("Señal", p.sil, textos), en: [p.lugar], tono: "frente" }, p.base], datos: [["Señal", `${r1(W)} × ${r1(H)} mm`]] }
    }
    const hoyos = barrenos(c, forma, W, H, fijar, d), choca = hoyos.length && restarC([rect(zona.x0, 0, zona.x1, H)], hoyos).length !== 1
    if (choca) c.avisa("Revisa que el tornillo no tape la figura: usa un barreno más chico.")
    // el barreno manda: la figura le deja su lugar
    const libreDe = desplazarC(hoyos, Math.max(1.5, c.m.minimo)), limpio = textos.map((t) => (hoyos.length && t.length ? restarC(t, libreDe) : t))
    return { piezas: [{ ...c.marca("Señal", restarC(sil, hoyos), limpio, filete(c, sil, W * 0.03, hoyos)), en: [deFrente(0, 0, 0)], tono: "frente" }], datos: [["Señal", `${r1(W)} × ${r1(H)} mm`]] }
  },
}

// ───────────────────────── Números en serie ─────────────────────────
const serie: Diseno2D = {
  icono: "M4 6h7v5H4zM13 6h7v5h-7zM4 13h7v5H4zM13 13h7v5h-7z",
  letras: MOLDE(), caladoOpcional: () => true, plana: true, grueso: [0.7, 19],
  secciones: [
    sec("¿Cuáles números?", [num("del", "Del", 101, [0, 99999], { sufijo: "" }), num("al", "Al", 120, [0, 99999], { sufijo: "" }), txt("antes", "Antes del número (opcional)", "", 8), txt("abajo", "Abajo del número (opcional)", "", 20), op("cifras", [["1", "7"], ["2", "07"], ["3", "007"]], { etiqueta: "Ceros a la izquierda" })], "Hasta 200 de una vez: cuartos, casilleros, mesas, estacionamiento, medidores."),
    sec("Tamaño y forma", [opForma(["redondeada", "recta", "ovalada", "redonda", "hexagonal"]), num("ancho", "Ancho", 100, [30, 400]), num("alto", "Alto", 60, [25, 300]), opBarrenos(), num("tornillo", "Barreno", 4, [2, 12], { si: (v) => v.barrenos !== "0" })]),
  ],
  hacer: (c) => {
    const a = Math.round(c.n("del")), z = Math.round(c.n("al")), n = z - a + 1
    if (n < 1) noSale("El último número debe ser mayor que el primero.")
    if (n > 200) noSale("Son más de 200: hazlos en varias tandas.")
    const W = c.n("ancho"), H = c.n("alto"), forma = c.s("forma") as Forma, d = c.d(c.n("tornillo")), hoyos = barrenos(c, forma, W, H, c.s("barrenos"), d)
    const [ax, ay] = aire(forma, W, H), sil = restarC(placa(forma, W, H), hoyos), lleva = hoyos.length && forma !== "arco" ? caja(hoyos) : null
    const lado = lleva ? Math.max(ax, W / 2 + lleva.x0 + d + c.m.minimo) : ax, abajo = c.s("abajo"), base = abajo ? ay + (H - 2 * ay) * 0.3 : ay
    if (W / 2 - lado < Math.max(6, 3 * c.m.minimo)) noSale("Los barrenos no dejan lugar para el número: haz la placa más ancha o sin barrenos.")
    const lugar: Zona = { x0: -W / 2 + lado, x1: W / 2 - lado, y0: base, y1: H - ay }
    const nums = Array.from({ length: n }, (_, i) => `${c.s("antes")}${String(a + i).padStart(Number(c.s("cifras")), "0")}`), tx = c.parejos(nums, nums.map(() => lugar))
    const pie = abajo ? c.opcional("El texto de abajo", c.t(abajo, { ...lugar, y0: ay, y1: ay + (H - 2 * ay) * 0.22 })) : [], borde = forma === "redonda" || c.s("barrenos") === "4" ? [] : filete(c, placa(forma, W, H), Math.min(W, H) * 0.045, hoyos)
    return { piezas: nums.map((t, i) => ({ ...c.marca(t, sil, [tx[i], pie], borde), en: enPared(i, n, W, H) })), datos: [["Placas", String(n)], ["Cada una", `${r1(W)} × ${r1(H)} mm`]] }
  },
}

// ───────────────────────── Directorio ─────────────────────────
const directorio: Diseno2D = {
  icono: "M4 3h16v18H4zM7 7h10M7 11h10M7 15h10",
  letras: MOLDE(), inicioMaquina: { proceso: "co2", grueso: "3" }, grueso: [2.5, 6],
  secciones: [
    sec("Renglones", [lis("lista", "Un renglón por tira (hasta 16)", ["PB  Recepción", "1  Dr. Rivera", "2  Contabilidad", "3  Ventas", "4  Sala de juntas"]), txt("titulo", "Título", "Directorio", 30)], "Las tiras entran por un lado: cuando cambia alguien, sólo cortas la suya."),
    sec("Tamaño", [num("ancho", "Ancho", 320, [180, 900]), num("alto", "Alto de cada tira", 32, [20, 90]), num("extra", "Tiras en blanco de repuesto", 2, [0, 20], { sufijo: "" })]),
  ],
  hacer: (c) => {
    const lista = c.l("lista", 16), n = lista.length
    if (!n) noSale("Escribe al menos un renglón.")
    const W = c.n("ancho"), A = c.n("alto"), agarre = 3, g = Math.max(6, 2 * c.m.minimo), juego = 0.8, paso = A + 2 * juego + g, m = Math.max(10, g), tit = c.s("titulo") ? Math.max(28, W * 0.13) : 0
    const H = n * paso + g + tit + 2 * m, ys = Array.from({ length: n + 1 }, (_, i) => H - m - tit - g - i * paso), L = W - 2 * m, d = c.d(5), e = c.e
    const y = (i: number) => ys[i + 1] + g + juego
    const tablero = c.marca("Tablero", restarC(redondear([rect(0, 0, W, H)], 8), [m * 0.9 + d / 2, W - m * 0.9 - d / 2].map((x) => circulo(x, H - m * 0.7 - d / 2, d / 2, 40))), [c.t(c.s("titulo"), { x0: W * 0.14, x1: W * 0.86, y0: H - tit, y1: H - m - 2 })])
    // el tope de la derecha detiene la tira
    const tope = Math.max(6, 2 * c.m.minimo), largo = L - tope
    const tx = c.parejos(lista, lista.map(() => ({ x0: A * 0.35, x1: largo - A * 0.35, y0: agarre + A * 0.14, y1: A - agarre - A * 0.14 })), 1, true)
    return {
      piezas: [
        { ...tablero, en: [deFrente(0, 0, 0)] }, ...rieles(c, m, L, ys, g, agarre),
        { nombre: "Tope", corte: [rect(0, 0, tope, A + 2 * juego)], en: lista.map((_, i) => deFrente(m + largo, -e, ys[i + 1] + g)), tono: "fondo" },
        ...lista.map((t, i): Pieza2D => ({ ...c.marca(`Tira ${t}`, [rect(0, 0, largo, A)], [tx[i]]), en: [deFrente(m, -e, y(i))], tono: "papel" })),
        ...(c.n("extra") >= 1 ? [{ nombre: "Tira en blanco", corte: [rect(0, 0, largo, A)], copias: Math.round(c.n("extra")) }] : []),
      ],
      avisos: ["Pega los separadores al tablero y encima los labios. Pon una tira de cartulina bajo cada separador para que las tiras corran."],
      datos: [["Tablero", `${r1(W)} × ${r1(H)} mm`], ["Cada tira", `${r1(largo)} × ${A} mm`]],
    }
  },
}

// ───────────────────────── Estacionamiento ─────────────────────────
const reservado: Diseno2D = {
  icono: "M4 4h16v16H4zM9 17V7h4a3 3 0 0 1 0 6H9",
  letras: MOLDE(), caladoOpcional: () => true, plana: true, grueso: [0.7, 12],
  secciones: [
    sec("Señal", [op("figura", [["E", "Letra E"], ["silla", "Silla de ruedas"], ["ninguna", "Sin figura"]], { columnas: 2 }), txt("titulo", "Título", "RESERVADO", 24), txt("quien", "Para quién (/ = otro renglón)", "Familia Rivera", 40), txt("nota", "Nota de abajo (opcional)", "Se usará grúa", 40)]),
    sec("Tamaño", [num("ancho", "Ancho", 300, [150, 900]), opForma(["redondeada", "recta"]), op("barrenos", [["poste", "Para poste"], ["4", "4 esquinas"], ["0", "Sin barrenos"]]), num("tornillo", "Barreno", 8, [3, 14], { si: (v) => v.barrenos !== "0" })]),
  ],
  hacer: (c) => {
    const W = c.n("ancho"), fig = c.s("figura"), d = c.d(c.n("tornillo")), m = Math.max(W * 0.08, d * 1.8), forma = c.s("forma") as Forma, fijar = c.s("barrenos")
    const partes: [number, (z: Zona) => P[][]][] = [], quien = c.s("quien"), nota = c.s("nota"), x0 = -W / 2 + m, x1 = W / 2 - m
    if (nota) partes.push([W * 0.07, (z) => c.opcional("La nota", c.t(nota, z))])
    if (quien) partes.push([W * (quien.includes("/") ? 0.26 : 0.13), (z) => c.t(quien, z)])
    if (c.s("titulo")) partes.push([W * 0.17, (z) => c.t(c.s("titulo"), z)])
    if (fig !== "ninguna") partes.push([W * 0.42, (z) => {
      const R = W * 0.21, cy = (z.y0 + z.y1) / 2
      if (fig === "silla") return figura("silla", 0, cy, R * 2, R * 2)
      const g = Math.max(R * 0.11, c.m.minimo * 1.15)
      return [...restarC([circulo(0, cy, R, 120)], [circulo(0, cy, R - g, 120)]), ...c.t("E", { x0: -R * 0.5, x1: R * 0.5, y0: cy - R * 0.55, y1: cy + R * 0.55 })]
    }])
    if (!partes.length) noSale("Ponle al menos un texto o la figura.")
    const sep = W * 0.045, poste = fijar === "poste" ? d + c.m.minimo : 0, H = partes.reduce((s, [h]) => s + h + sep, -sep) + 2 * m * 0.85 + 2 * poste
    let y = m * 0.85 + poste
    const textos = partes.map(([h, f]) => { const t = f({ x0, x1, y0: y, y1: y + h }); y += h + sep; return t })
    const hoyos = fijar === "poste" ? [m * 0.5 + d * 0.3, H - m * 0.5 - d * 0.3].map((q) => circulo(0, q, d / 2, 40)) : barrenos(c, forma, W, H, fijar, d, m * 0.55)
    return { piezas: [{ ...c.marca("Placa", restarC(placa(forma, W, H), hoyos), textos), en: [deFrente(0, 0, 0)], tono: "frente" }], avisos: ["En la calle, reservar un lugar necesita permiso del municipio. En lo privado, pinta la placa con esmalte o pintura en polvo para que no se oxide."], datos: [["Placa", `${r1(W)} × ${r1(H)} mm`]] }
  },
}

// ───────────────────────── Placas desde una lista ─────────────────────────
const deLista: Diseno2D = {
  icono: "M4 5h16v6H4zM4 13h16v6H4zM8 8h8M8 16h8",
  letras: [{ etiqueta: "Letra del nombre", inicio: "anton", primero: "Molde" }, { etiqueta: "Letra de abajo", inicio: "anton", primero: "Molde" }], caladoOpcional: () => true, plana: true, grueso: [0.7, 12],
  secciones: [
    sec("Tu lista", [lis("lista", "Una placa por renglón: nombre | puesto", ["Ana Rivera | Gerencia", "Luis Soto | Ventas", "Marta Díaz | Almacén", "Baño", "Cocina"], 4000)], "Pégala desde Excel. Lo que va después de | sale abajo, más chico. Hasta 150."),
    sec("Tamaño y forma", [opForma(["redondeada", "recta", "ovalada", "clasica", "hexagonal"]), num("ancho", "Ancho", 180, [30, 600]), num("alto", "Alto", 55, [12, 300]), opBarrenos("0"), num("tornillo", "Barreno", 4, [2, 12], { si: (v) => v.barrenos !== "0" }), sw("borde", "Filete alrededor", true)]),
  ],
  hacer: (c) => {
    const filas = c.l("lista", 150).map((x) => x.split(/[|\t]/).map(visible)), W = c.n("ancho"), H = c.n("alto"), forma = c.s("forma") as Forma, d = c.d(c.n("tornillo"))
    if (!filas.length) noSale("Escribe al menos un renglón en la lista.")
    const hoyos = barrenos(c, forma, W, H, c.s("barrenos"), d), [ax, ay] = aire(forma, W, H), lado = hoyos.length ? Math.max(ax, W / 2 + caja(hoyos).x0 + d + c.m.minimo) : ax
    if (W / 2 - lado < Math.max(8, 3 * c.m.minimo)) noSale("No queda lugar para el texto: haz la placa más ancha o sin barrenos.")
    const alto = H - 2 * ay, hay = filas.some((f) => f[1]), sil = restarC(placa(forma, W, H), hoyos)
    const z = (a: number, b: number): Zona => ({ x0: -W / 2 + lado, x1: W / 2 - lado, y0: ay + alto * a, y1: ay + alto * b })
    const noms = c.parejos(filas.map((f) => f[0] || ""), filas.map((f) => (f[1] ? z(0.42, 1) : z(hay ? 0.21 : 0.1, hay ? 0.79 : 0.9))))
    const abajo = c.parejos(filas.map((f) => f[1] || ""), filas.map(() => z(0, 0.3)), 2), borde = c.b("borde") && c.s("barrenos") !== "4" && !(c.s("barrenos") === "2" && forma === "clasica") ? filete(c, placa(forma, W, H), Math.min(W, H) * 0.05, hoyos) : []
    return { piezas: filas.map((f, i) => ({ ...c.marca(f[0] || `Placa ${i + 1}`, sil, [noms[i], c.opcional("El renglón de abajo", abajo[i])], borde), en: enPared(i, filas.length, W, H) })), datos: [["Placas", String(filas.length)], ["Cada una", `${r1(W)} × ${r1(H)} mm`]] }
  },
}

// ───────────────────────── Etiquetas con QR o número de serie ─────────────────────────
const etiquetas: Diseno2D = {
  icono: "M3 6h18v12H3zM6 9h5v6H6zM14 10h4M14 14h4",
  letras: MOLDE(), plana: true, grueso: [0.5, 6],
  secciones: [
    sec("¿Qué lleva cada etiqueta?", [op("que", [["serie", "QR y número distinto"], ["igual", "El mismo QR en todas"], ["numero", "Sólo número de serie"]], { columnas: 1 })]),
    sec("Números", [txt("antes", "Antes del número", "EQ-", 12), num("del", "Del", 1, [0, 999999], { sufijo: "" }), num("cuantas", "¿Cuántas?", 12, [1, 100], { sufijo: "" }), op("cifras", [["1", "7"], ["3", "007"], ["4", "0007"]], { ini: "3", etiqueta: "Ceros a la izquierda" }), txt("liga", "Liga que se le pone antes (opcional)", "", 120, (v) => v.que === "serie")], "Con liga, cada QR abre tu página con su número al final; sin liga, el QR dice sólo el número.", (v) => v.que !== "igual"),
    sec("QR", [...camposQR("", "liga"), num("copias", "¿Cuántas?", 12, [1, 200], { sufijo: "" })], undefined, (v) => v.que === "igual"),
    sec("Etiqueta", [txt("texto", "Texto (opcional)", "Propiedad de Mi Taller", 40), num("ancho", "Ancho", 60, [25, 200]), num("alto", "Alto", 30, [15, 120]), opBarrenos("0"), num("tornillo", "Barreno", 3, [1.5, 8], { si: (v) => v.barrenos !== "0" })]),
  ],
  hacer: (c) => {
    const que = c.s("que"), W = c.n("ancho"), H = c.n("alto"), m = Math.max(2, H * 0.09), d = c.d(c.n("tornillo")), hoyos = barrenos(c, "redondeada", W, H, c.s("barrenos"), d, Math.max(d, d / 2 + c.m.minimo * 1.2))
    const lado = m + (hoyos.length ? caja([hoyos[0]]).x1 + W / 2 : 0), sil = restarC(redondear([rect(-W / 2, 0, W / 2, H)], Math.min(3, H * 0.1)), hoyos)
    const conQR = que !== "numero", Q = conQR ? Math.min(H - 2 * m, (W - 2 * lado) * 0.6) : 0
    if (W - 2 * lado < 12 || (conQR && Q < 9)) noSale("La etiqueta queda muy chica para el QR: hazla más grande o sin barrenos.")
    const xT = -W / 2 + lado + (conQR ? Q + m : 0), z = (a: number, b: number): Zona => ({ x0: xT, x1: W / 2 - lado, y0: m + (H - 2 * m) * a, y1: m + (H - 2 * m) * b })
    const T = c.s("texto"), hay = z(0, 1), angosto = hay.x1 - hay.x0 < 5
    if (que === "igual") {
      const p = c.marca("Etiqueta", sil, [angosto ? [] : c.t(T, z(0.2, 0.8))], qrEn(c, contenidoQR(c, ""), -W / 2 + lado, (H - Q) / 2, Q)), n = Math.round(c.n("copias"))
      return { piezas: [{ ...p, copias: n, en: Array.from({ length: Math.min(n, 12) }, (_, i) => enPared(i, n, W, H)[0]) }], datos: [["Etiquetas", String(n)], ["Lado del QR", `${r1(Q)} mm`]] }
    }
    const n = Math.round(c.n("cuantas")), a = Math.round(c.n("del")), nums = Array.from({ length: n }, (_, i) => `${c.s("antes")}${String(a + i).padStart(Number(c.s("cifras")), "0")}`)
    const tx = c.parejos(nums, nums.map(() => (T ? z(0.42, 1) : z(0.15, 0.85)))), t2 = T && !angosto ? c.t(T, z(0, 0.3)) : []
    if (conQR && !c.s("liga")) c.avisa("Cada QR dice sólo su número. Si quieres que abra una página, escribe la liga.")
    return {
      piezas: nums.map((t, i) => ({ ...c.marca(t, sil, [tx[i], t2], conQR ? qrEn(c, c.s("liga") + t, -W / 2 + lado, (H - Q) / 2, Q) : []), en: enPared(i, n, W, H) })),
      datos: [["Etiquetas", String(n)], ...(conQR ? [["Lado del QR", `${r1(Q)} mm`] as [string, string]] : [])],
    }
  },
}

export const SENALES_2D: Record<string, Diseno2D> = { "senal-aviso": senal, "numeros-serie": serie, directorio, "placa-reservado": reservado, "placas-lista": deLista, "etiquetas-qr": etiquetas }
