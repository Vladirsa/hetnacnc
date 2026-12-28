// Diseños 2D › Hogar y decoración. Puros (sin DOM), en mm.
import type { P } from "../geo2d"
import { area, bez, caja, circulo, desplazarC, engrosar, exteriores, girar, moverC, rect, restarC, unirC, unirFiguras } from "../poligonos"
import { barrenos, camposPatron, despejar, entera, filete, firme, fotoEn, huecosDe, opForma, opPatron, type Forma, placa, ramas } from "./comunes"
import { type Figura, elipse, figura, opcionesFigura } from "./figuras"
import { type Diseno2D, DOS_LETRAS, MOLDE, type Pieza2D, type Tramo, aliviar, cajon, conPie, espigas, img, lis, noSale, num, op, r1, ranurasX, ranurasY, redondear, sec, sw, tabla, txt } from "./kit"
import { type Lugar, acostada, deFrente, deLado } from "./solido"
import { CASA_REGALOS } from "./casaRegalos"
import { MUEBLES } from "./muebles"
import { TOCADOR } from "./tocador"

// ───────────────────────── Árbol genealógico ─────────────────────────
const genealogico: Diseno2D = {
  icono: "M12 21v-7M12 14L6 9M12 14l6-5M4 5h5v4H4zM15 5h5v4h-5zM9.500 2h5v4h-5z",
  letras: DOS_LETRAS, inicioMaquina: { proceso: "co2", grueso: "3" }, grueso: [2, 15],
  secciones: [
    sec("Familia", [lis("familia", "Una generación por renglón, de abuelos a nietos", ["Carmen y José, Rosa y Luis", "Ana y Pablo, Elena, Mario y Lucía", "Sofía, Mateo, Diego, Valeria"], 1500), txt("titulo", "Título", "Familia Rivera", 40), txt("frase", "Abajo del título", "desde 1962", 40)], "Separa con comas. Los mayores van abajo, cerca del tronco. Hasta 6 generaciones de 10."),
    sec("Tamaño", [num("ancho", "Ancho", 500, [220, 1200]), op("ficha", [["ovalada", "Óvalos"], ["redondeada", "Rectángulos"]], { columnas: 2 })], "Los nombres van en fichas aparte que se pegan sobre las ramas; así puedes agregar más después."),
  ],
  hacer: (c) => {
    const W = c.n("ancho"), gen = c.l("familia", 6).map((x) => x.split(",").map((q) => q.trim()).filter(Boolean)).filter((x) => x.length)
    if (!gen.length) noSale("Escribe los nombres de la familia.")
    const max = Math.max(...gen.map((g) => g.length))
    if (max > 10) noSale("Caben hasta 10 nombres por generación: parte el renglón en dos.")
    const m = W * 0.05, w = Math.min((W - 2 * m) / max - W * 0.015, W * 0.24), h = Math.max(w * 0.42, 12), paso = Math.max(h * 1.75, W * 0.15), pie = W * 0.36, H = pie + gen.length * paso + h * 0.4 + m, sil = placa("redondeada", W, H), hoyos = barrenos(c, "redondeada", W, H, "4", c.d(5), m * 0.8)
    if (w < 16) noSale("Las fichas salen muy chicas: hazlo más ancho.")
    // cada generación se abre un poco más que la de abajo
    const lug = gen.flatMap((g, i) => g.map((nombre, k): { nombre: string; x: number; y: number } => { const abre = Math.max(((g.length - 1) * (w + W * 0.015)) / 2, g.length > 1 ? (W / 2 - m - w / 2) * (0.62 + (0.38 * (i + 1)) / gen.length) : 0); return { nombre, x: g.length > 1 ? -abre + (2 * abre * k) / (g.length - 1) : 0, y: pie + (i + 0.5) * paso } }))
    const tronco = ramas(0, W * 0.2, lug.map((q) => [q.x, q.y] as P), W * 0.026, Math.max(W * 0.0045, c.m.minimo * 0.6)), forma = moverC(placa(c.s("ficha") as Forma, w, h), 0, -h / 2), dentroP = (q: P[][]) => restarC(q, restarC([rect(-W, -W, W, 9 * W)], desplazarC(sil, -m * 0.4)))
    const tx = c.parejos(lug.map((q) => q.nombre.replace(/ y /, " / y ")), lug.map(() => ({ x0: -w * 0.39, x1: w * 0.39, y0: -h * 0.32, y1: h * 0.32 })))
    const chico = tx.find((q) => q.length); if (chico && caja(chico).y1 - caja(chico).y0 < 2) c.avisa("Los nombres salen muy chicos: hazlo más ancho.")
    return {
      piezas: [{ ...c.marca("Tablero", restarC(sil, hoyos), [c.t(c.s("titulo"), { x0: -W * 0.4, x1: W * 0.4, y0: W * 0.085, y1: W * 0.17 }), c.t(c.s("frase"), { x0: -W * 0.25, x1: W * 0.25, y0: W * 0.035, y1: W * 0.065 }, 2)], dentroP(tronco)), en: [deFrente(0, 0, 0)] }, ...lug.map((q, i) => ({ ...c.marca(q.nombre, forma, [tx[i]], filete(c, forma, Math.max(1.2, h * 0.05), [], 0.5)), en: [deFrente(q.x, -c.e, q.y)], tono: "papel" as const }))],
      datos: [["Tablero", `${r1(W)} × ${r1(H)} mm`], ["Fichas", String(lug.length)]],
    }
  },
}

// ───────────────────────── Mapa de calles ─────────────────────────
const mapaCalles: Diseno2D = {
  icono: "M4 4h16v16H4zM4 10l16-3M9 4v16M4 16h16M15 6v14",
  letras: DOS_LETRAS, inicioMaquina: { proceso: "co2", grueso: "3" }, grueso: [2, 15],
  secciones: [
    sec("Mapa", [img("foto", "Sube tu mapa: calles negras sobre fondo blanco"), num("zoom", "Acercar el mapa", 100, [100, 400], { sufijo: "%" }), sw("pin", "Corazón en el centro", true)], "Usa una captura de un mapa que tengas permiso de usar, en blanco y negro y sin letreros. Sin imagen sale un mapa de ejemplo que no es de ningún lugar."),
    sec("Cuadro", [op("forma", [["recta", "Cuadrado"], ["redonda", "Redondo"], ["corazon", "Corazón"]]), num("ancho", "Ancho", 250, [120, 800]), txt("lugar", "Lugar", "Donde nos conocimos", 40), txt("abajo", "Abajo", "20 de mayo 2018", 50)]),
  ],
  hacer: (c) => {
    const W = c.n("ancho"), m = W * 0.08, L = W - 2 * m, pie = W * 0.27, H = L + m + pie, cy = pie + L / 2, F = c.figura, f = c.s("forma"), z = c.n("zoom") / 100
    const vent: P[][] = f === "redonda" ? [circulo(0, cy, L / 2, 140)] : f === "corazon" ? moverC(figura("corazon", 0, 0, L, L), 0, cy) : [rect(-L / 2, cy - L / 2, L / 2, cy + L / 2)]
    let calles: P[][]
    if (F) { const k = Math.max(L / F.ancho, L / F.alto) * z; calles = (F.lineas.length ? F.lineas : F.silueta).map((p) => p.map(([x, y]) => [(x - F.ancho / 2) * k, cy + (y - F.alto / 2) * k] as P)) }
    else {
      const g = L * 0.011 * z, R = L * 0.8, l: P[][] = [], a: P[][] = [], gira = (p: P[]) => girar(p, 0.21).map(([x, y]) => [x * z, cy + y * z] as P)
      for (let i = -9; i <= 9; i++) { if (i % 4 !== 1) l.push(gira([[i * L * 0.085, -R], [i * L * 0.085, i % 3 ? R : L * 0.12]])); if (i % 5 !== 2) l.push(gira([[-R, i * L * 0.075], [i % 2 ? R : L * 0.3, i * L * 0.075]])) }
      a.push([[-R * z, cy - L * 0.42 * z], [R * z, cy + L * 0.3 * z]], bez([-R * z, cy + L * 0.34 * z], [-L * 0.1 * z, cy + L * 0.1 * z], [L * 0.05 * z, cy - L * 0.3 * z], [L * 0.2 * z, cy - R * z], 30))
      const cuadra = circulo(-L * 0.19 * z, cy + L * 0.2 * z, L * 0.07 * z, 40)
      calles = unirC([...restarC(engrosar(l, g), [cuadra]), ...engrosar(a, g * 2.6), ...restarC([circulo(-L * 0.19 * z, cy + L * 0.2 * z, L * 0.075 * z, 40)], [circulo(-L * 0.19 * z, cy + L * 0.2 * z, L * 0.075 * z - g, 40)])])
      c.avisa("Es un mapa de ejemplo: sube la imagen de tu zona.")
    }
    // sólo lo que cae dentro de la ventana, y el corazón con aire a su alrededor
    const pin = c.b("pin") ? figura("corazon", 0, cy, L * 0.1, L * 0.1) : [], limpio = restarC(restarC(calles, restarC([rect(-30 * W, -30 * W, 30 * W, 30 * W)], desplazarC(vent, -0.2))), desplazarC(pin, L * 0.015)).filter((p) => area(p) < 0 || area(p) > 0.6), marco = c.m.calado ? [] : restarC(desplazarC(vent, 0.8), vent)
    const tx = [c.t(c.s("lugar"), { x0: -L * 0.46, x1: L * 0.46, y0: pie * 0.5, y1: pie * 0.8 }), c.t(c.s("abajo"), { x0: -L * 0.34, x1: L * 0.34, y0: pie * 0.24, y1: pie * 0.38 }, 2)], sil = placa("recta", W, H), p = conPie(c, sil, -W * 0.46, W * 0.46, { fondo: Math.min(120, H * 0.3) })
    return { piezas: [{ ...c.marca("Cuadro", p.sil, [...tx, pin], [...limpio, ...marco]), en: [p.lugar], tono: "papel" }, p.base], avisos: ["Se para en su base; para colgarlo no cortes la base y pégale una armella atrás."], datos: [["Cuadro", `${r1(W)} × ${r1(H)} mm`]] }
  },
}

// ───────────────────────── Porta llaves y perchero ─────────────────────────
const perchero: Diseno2D = {
  icono: "M3 6h18v5H3zM7 11v5a2 2 0 0 0 3 0M15 11v5a2 2 0 0 0 3 0",
  letras: DOS_LETRAS, inicioMaquina: { proceso: "co2", grueso: "6" }, grueso: [5, 19],
  secciones: [
    sec("Pieza", [op("modelo", [["llaves", "Porta llaves"], ["perchero", "Perchero"]], { columnas: 2, pone: { llaves: { ancho: "260", ganchos: "5" }, perchero: { ancho: "600", ganchos: "4" } } }), num("ancho", "Ancho", 260, [120, 1500]), num("ganchos", "Ganchos", 5, [1, 12], { sufijo: "" })]),
    sec("Texto", [txt("texto", "Texto", "Llaves / de la casa", 50), op("figura", [["ninguna", "Sin figura"], ...opcionesFigura(["casa", "corazon", "agave", "gato", "perro", "hoja", "estrella", "sol"])], { ini: "casa" })]),
  ],
  hacer: (c) => {
    const W = c.n("ancho"), n = Math.round(c.n("ganchos")), e = c.e, per = c.s("modelo") === "perchero", sale = per ? 70 : 32, a = Math.max(8, 1.6 * e, 4 * c.m.minimo, per ? 16 : 8), alto = Math.max(3.6 * a, per ? 70 : 34), H = alto + 2 * a + Math.max(W * 0.17, 45), paso = W / n
    if (paso < e + 4 * c.m.minimo + 14) noSale("Los ganchos quedan muy juntos: pon menos o hazlo más ancho.")
    const conF = c.s("figura") !== "ninguna", d = c.d(5), zG = a, sil = placa("redondeada", W, H), y0 = zG + alto + a * 0.7, zt = { x0: conF ? -W * 0.18 : -W * 0.36, x1: W * 0.36, y0, y1: H - a * 0.9 }
    // el gancho: lomo pegado a la tabla, dos espigas y un brazo con la punta para arriba
    const t = alto * 0.26, esp: Tramo[] = [[alto * 0.1, alto * 0.1 + t], [alto * 0.9 - t, alto * 0.9]]
    const gancho = aliviar(c, unirC([...redondear(unirFiguras([rect(0, 0, a, alto), [[0, 0], [sale - a, 0], [sale, a * 0.8], [sale, a * 2.3], [sale - a, a * 2.3], [sale - a, a * 1.25], [a, a * 1.25]]]), Math.min(2.5, a * 0.2)), ...esp.map(([p, q]) => rect(-e, p, 2, q))]))
    const xs = Array.from({ length: n }, (_, i) => -W / 2 + (i + 0.5) * paso), ran = xs.flatMap((x) => esp.map(([p, q]) => c.hueco(x - e / 2, zG + p, x + e / 2, zG + q))), hoyos = [-1, 1].map((s) => circulo(s * (W / 2 - Math.max(d, a)), H - Math.max(d, a) * 1.1, d / 2, 32))
    return {
      piezas: [{ ...c.marca("Tabla", restarC(sil, [...ran, ...hoyos]), [c.t(c.s("texto"), zt), conF ? firme(c, figura(c.s("figura") as Figura, -W * 0.29, (zt.y0 + zt.y1) / 2, W * 0.16, (zt.y1 - zt.y0) * 0.95)) : []]), en: [deFrente(0, 0, 0)] }, { nombre: "Gancho", corte: gancho.map((p) => p.map(([x, y]) => [-x, y] as P).reverse()), en: xs.map((x) => deLado(x - e / 2, -e, zG)), tono: "acento" }],
      avisos: ["Pega los ganchos por atrás y fija la tabla con dos taquetes.", ...(per ? ["Para ropa pesada usa triplay de 12 mm o más."] : [])], datos: [["Tabla", `${r1(W)} × ${r1(H)} mm`]],
    }
  },
}

// ───────────────────────── Biombo ─────────────────────────
const biombo: Diseno2D = {
  icono: "M4 4l5 2v15l-5-2zM9 6l6-2v15l-6 2zM15 4l5 2v15l-5-2z",
  letras: [], inicioMaquina: { proceso: "router", grueso: "12" }, grueso: [3, 19],
  secciones: [
    sec("Biombo", [num("hojas", "Hojas", 3, [2, 8], { sufijo: "" }), num("ancho", "Ancho de cada hoja", 450, [200, 1200]), num("alto", "Alto", 1700, [500, 2440]), num("marco", "Marco", 50, [25, 150])]),
    sec("Dibujo", camposPatron(110, 14, [40, 400])),
    sec("Bisagras", [num("bisagra", "Barreno para la bisagra", 4, [3, 8]), num("cuantas", "Bisagras por unión", 3, [2, 5], { sufijo: "" })]),
  ],
  hacer: (c) => {
    const W = c.n("ancho"), H = c.n("alto"), M = c.n("marco"), n = Math.round(c.n("hojas")), k = Math.round(c.n("cuantas")), d = c.d(c.n("bisagra")), pata = 60, e = c.e
    if (W < 2 * M + 60) noSale("El marco no deja espacio para el dibujo.")
    const sil = restarC([rect(0, 0, W, H)], [redondear([rect(M * 1.3, -9, W - M * 1.3, pata)], 8)].flat()), hueco = huecosDe(c, M, pata + M * 1.4, W - M, H - M)
    const hoyos = [0, 1].flatMap((s) => Array.from({ length: k }, (_, i) => H * 0.1 + (i * H * 0.8) / (k - 1)).flatMap((y) => [-1, 1].map((q) => circulo(s ? W - Math.min(14, M / 2) : Math.min(14, M / 2), y + q * 15, d / 2, 32))))
    const A = 0.42, L: Lugar[] = []
    let x = 0, y = 0
    for (let i = 0; i < n; i++) { const s = i % 2 ? -1 : 1, u: [number, number, number] = [Math.cos(A), s * Math.sin(A), 0]; L.push({ o: [x, y, 0], u, v: [0, 0, 1] }); x += u[0] * W; y += u[1] * W; x += 2 * e * Math.sin(A) * (s > 0 ? 1 : 0) + 1 }
    return { piezas: [{ nombre: "Hoja", corte: restarC(sil, [...hueco, ...hoyos]), copias: n, en: L }], avisos: ["Une las hojas con bisagras de doble acción o de libro, una para cada lado.", H > 1220 ? "Con hojas de más de 1220 mm necesitas una cama de 1220 × 2440." : "Ábrelo en zigzag para que no se caiga."], datos: [["Abierto", `${r1(n * W)} × ${r1(H)} mm`]] }
  },
}

// ───────────────────────── Celosía, cenefa y escalera ─────────────────────────
const cenefa: Diseno2D = {
  icono: "M3 6h18v12H3zM7 9l2 3-2 3-2-3zM12 9l2 3-2 3-2-3zM17 9l2 3-2 3-2-3z",
  letras: [], inicioMaquina: { proceso: "router", grueso: "12" }, plana: true, grueso: [0.7, 19],
  secciones: [
    sec("Pieza", [op("modelo", [["plafon", "Panel recto o plafón"], ["cenefa", "Cenefa o moldura"], ["escalera", "Panel para barandal inclinado"]], { columnas: 1, pone: { plafon: { ancho: "600", alto: "600" }, cenefa: { ancho: "1200", alto: "180" }, escalera: { ancho: "1000", alto: "800" } } }), num("ancho", "Ancho", 600, [150, 2440]), num("alto", "Alto", 600, [80, 1220]), num("angulo", "Inclinación de la escalera", 35, [15, 45], { sufijo: "°", si: (v) => v.modelo === "escalera" }), num("marco", "Marco", 30, [15, 150]), num("piezas", "Piezas iguales", 1, [1, 100], { sufijo: "" })]),
    sec("Dibujo", camposPatron(70, 10, [20, 300])),
    sec("Fijación", [num("barreno", "Barreno en las esquinas", 6, [0, 12])], "Pon 0 si va pegado o en riel."),
  ],
  hacer: (c) => {
    const W = c.n("ancho"), H = c.n("alto"), M = c.n("marco"), mod = c.s("modelo"), t = mod === "escalera" ? Math.tan((c.n("angulo") * Math.PI) / 180) : 0, sube = W * t, d = c.n("barreno") > 0 ? c.d(c.n("barreno")) : 0
    if (Math.min(W, H) < 2 * M + 30) noSale("El marco no deja espacio para el dibujo.")
    if (d && M < d + 3 * c.m.minimo) noSale("El marco es muy angosto para ese barreno.")
    const sil: P[] = [[0, 0], [W, sube], [W, sube + H], [0, H]], dentroS: P[] = [[M, M + M * t], [W - M, sube + M - M * t], [W - M, sube + H - M - M * t], [M, H - M + M * t]]
    let huecos: P[][]
    if (t) { const r = Math.max(c.m.minimo * 0.6, c.m.fresa / 2); huecos = desplazarC(desplazarC(restarC(huecosDe(c, M, M, W - M, sube + H - M), restarC([rect(-W, -W, 2 * W, 4 * (W + H))], [dentroS])), -r), r).filter((p) => area(p) > (3 * c.m.minimo) ** 2) } else huecos = huecosDe(c, M, M, W - M, H - M)
    // la orilla de la cenefa va en ondas
    const onda = mod === "cenefa" ? (() => { const k = Math.max(2, Math.round(W / (M * 3))), w = W / k; return Array.from({ length: k }, (_, i) => elipse((i + 0.5) * w, 0, w * 0.36, M * 0.42)) })() : []
    const hoyos = d ? [[0, 1], [W, -1]].flatMap(([x, s]) => [0, 1].map((q) => { const X = x + s * (M / 2); return circulo(X, X * t + (q ? H - M / 2 : mod === "cenefa" ? M * 0.7 : M / 2), d / 2, 32) })) : []
    return { piezas: [{ nombre: "Panel", corte: restarC(unirFiguras([sil, ...onda]), [...huecos, ...hoyos]), copias: Math.round(c.n("piezas")) }], avisos: mod === "escalera" ? ["Mide la inclinación de tu escalera antes de cortar. En un barandal los huecos deben ser de menos de 100 mm para que no pase un niño, y el panel va fijo a postes: por sí solo no detiene a una persona."] : mod === "plafon" ? ["Arriba de la cabeza, fíjalo con tornillo y taquete a la estructura, no sólo con pegamento."] : [], datos: [["Panel", `${r1(W)} × ${r1(H + sube)} mm`]] }
  },
}

// ───────────────────────── Farol ─────────────────────────
const farol: Diseno2D = {
  icono: "M7 8h10v12H7zM6 5h12v3H6zM12 2v3M12 11c2 2 1 5 0 5s-2-3 0-5z",
  letras: [], inicioMaquina: { proceso: "co2", grueso: "3" }, grueso: [2.5, 9],
  secciones: [
    sec("Farol", [num("lado", "Ancho por dentro", 100, [60, 300]), num("alto", "Alto", 180, [80, 500]), sw("tapa", "Con tapa y argolla de listón", true)]),
    sec("Dibujo", [op("dibujo", [["patron", "Patrón"], ["figura", "Figura al centro"]], { columnas: 2 }), ...camposPatron(26, 4, [12, 120]), op("figura", opcionesFigura(["estrella", "luna", "sol", "corazon", "mariposa", "colibri", "cactus", "calavera", "flor", "arbol"]), { si: (v) => v.dibujo === "figura" })]),
  ],
  hacer: (c) => {
    const X = c.n("lado"), Z = c.n("alto"), e = c.e, k = cajon(c, X, X, Z), M = Math.max(X * 0.12, 3 * c.m.minimo, 10), a = k.a
    const cala = (cx: number, z0: number, w: number, alto: number): P[][] => { if (c.s("dibujo") === "patron") return huecosDe(c, cx - w / 2, z0, cx + w / 2, z0 + alto); return entera(c, figura(c.s("figura") as Figura, cx, z0 + alto / 2, w, alto * 0.8)).slice(0, 1) }
    const fr = restarC(k.frente.corte, cala(X / 2, M, X - 2 * M, Z - 2 * M)), lado = restarC(k.costados.corte, cala(a + e + X / 2, k.z0 + M, X - 2 * M, Z - 2 * M)), zT = k.z0 + Z, piezas: Pieza2D[] = [k.fondo, { ...k.frente, corte: fr }, { ...k.espalda, corte: fr }, { ...k.costados, corte: lado }]
    if (c.b("tapa")) {
      const v = Math.max(10, X * 0.08), r = X * 0.28, d = c.d(5), tapa = restarC(redondear([rect(-e - v, -e - a - v, X + e + v, X + e + a + v)], 6), [circulo(X / 2, X / 2, r, 80), ...[-1, 1].map((s) => circulo(X / 2 + s * (r + Math.max(2.5 * c.m.minimo, 6) + d / 2), X / 2, d / 2, 32))]), j = c.h + 0.6, g = Math.max(8, 4 * c.m.minimo)
      if (r + 2.5 * c.m.minimo + d + g + 6 > X / 2 + e + a + v) noSale("El farol es muy chico para tu máquina: hazlo más grande.")
      piezas.push({ nombre: "Tapa", corte: tapa, en: [acostada(0, 0, zT)], tono: "acento" })
      if (X / 2 - j - g > r + 2 * Math.max(2.5 * c.m.minimo, 6) + d) piezas.push({ nombre: "Guía de la tapa", corte: restarC([rect(j, j, X - j, X - j)], [rect(j + g, j + g, X - j - g, X - j - g)]), en: [acostada(0, 0, zT - e)], tono: "fondo" })
    }
    return { piezas, avisos: ["Es para vela de led. Con una vela de verdad la madera se puede prender."], datos: [["Por fuera", `${r1(X + 2 * e)} × ${r1(X + 2 * e + 2 * a)} × ${r1(zT)} mm`]] }
  },
}

// ───────────────────────── Vitral ─────────────────────────
const vitral: Diseno2D = {
  icono: "M6 21V9a6 6 0 0 1 12 0v12zM12 3v7M6 12l6-2 6 2M12 10a4 4 0 1 0 0 8 4 4 0 0 0 0-8z",
  letras: [], inicioMaquina: { proceso: "co2", grueso: "3" }, grueso: [2, 9],
  secciones: [
    sec("Vitral", [op("figura", opcionesFigura(["colibri", "mariposa", "flor", "pajaro", "pez", "sol", "luna", "corazon", "cruz", "caballo", "gallo", "arbol"])), opForma(["arco", "redonda", "recta"]), num("ancho", "Ancho", 300, [150, 900]), num("plomo", "Ancho del emplomado", 6, [3, 20]), num("rayos", "Rayos del fondo", 9, [4, 18], { sufijo: "" })], "El emplomado va en negro y cada vidrio se corta aparte en acrílico de color."),
    sec("Base", [sw("pie", "De pie con base", true)]),
  ],
  hacer: (c) => {
    const W = c.n("ancho"), forma = c.s("forma") as Forma, H = forma === "redonda" ? W : W * 1.4, g = Math.max(c.n("plomo"), 2 * c.m.minimo), M = Math.max(g * 1.6, 2 * c.e + 5), sil = placa(forma, W, H), cy = forma === "arco" ? H * 0.52 : H / 2, n = Math.round(c.n("rayos")), R = 2 * (W + H)
    const vent = desplazarC(sil, -M), bruta = figura(c.s("figura") as Figura, 0, cy, W * 0.56, H * 0.5), fig = entera(c, bruta).slice(0, 1), anillo = desplazarC(fig, g)
    const rayo = engrosar(Array.from({ length: n }, (_, i) => { const t = 0.35 + (i * 2 * Math.PI) / n; return [[0, cy] as P, [R * Math.cos(t), cy + R * Math.sin(t)] as P] }), g), aro = (() => { const r = Math.min(W, H) * 0.41; return restarC([circulo(0, cy, r + g / 2, 160)], [circulo(0, cy, r - g / 2, 160)]) })()
    const r = Math.max(c.m.minimo, c.m.fresa / 2 + 0.05, 0.8), vidrio = desplazarC(desplazarC(restarC(vent, [...unirFiguras([...anillo]), ...rayo, ...aro]), -r), r).filter((p) => area(p) > (3 * g) ** 2 * 0.5)
    const huecos = [...vidrio, ...fig]
    let marco = restarC(sil, huecos)
    if (exteriores(marco).length !== 1) noSale("El emplomado se corta: usa menos rayos o hazlo más grande.")
    const TONOS = ["acento", "papel", "metal", "tela", "frente"] as const, j = Math.max(0.3, c.h + 0.1), vid = (y: Lugar): Pieza2D[] => huecos.map((p, i): Pieza2D => ({ nombre: i === huecos.length - 1 ? "Vidrio de la figura" : `Vidrio ${i + 1}`, corte: desplazarC([p], -j).slice(0, 1), en: [y], tono: i === huecos.length - 1 ? "acento" : TONOS[1 + (i % 4)] })).filter((p) => p.corte.length)
    if (!c.b("pie")) { return { piezas: [{ nombre: "Emplomado", corte: marco, en: [deFrente(0, 0, 0)], tono: "oscuro" }, ...vid(deFrente(0, 0, 0))], avisos: ["Pega todo sobre un acrílico transparente o un vidrio; los colores van en acrílico translúcido."], datos: [["Vitral", `${r1(W)} × ${r1(H)} mm`], ["Vidrios", String(huecos.length)]] } }
    const b = forma === "redonda" ? W * 0.3 : W * 0.46
    if (forma === "redonda") marco = unirC([...marco, ...restarC([rect(-b, 0, b, H * 0.12)], [circulo(0, H / 2, W / 2 - 0.5, 160)])])
    const p = conPie(c, marco, -b, b, { fondo: Math.min(140, H * 0.35) })
    return { piezas: [{ nombre: "Emplomado", corte: p.sil, en: [p.lugar], tono: "oscuro" }, ...vid(p.lugar), p.base], avisos: ["Pega los vidrios en su hueco con resina o silicón transparente; van en acrílico translúcido de color."], datos: [["Vitral", `${r1(W)} × ${r1(H)} mm`], ["Vidrios", String(huecos.length)]] }
  },
}

// ───────────────────────── Salvamanteles ─────────────────────────
const salvamanteles: Diseno2D = {
  icono: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 6a3 3 0 0 1 0 6 3 3 0 0 1 0-6zM12 12a3 3 0 0 1 0 6 3 3 0 0 1 0-6z",
  letras: MOLDE("lobster", "Letra"), inicioMaquina: { proceso: "co2", grueso: "6" }, plana: true, grueso: [3, 19],
  secciones: [
    sec("Dibujo", [op("dibujo", [["roseta", "Roseta"], ["patron", "Patrón"], ["nombre", "Con nombre"]]), num("petalos", "Pétalos", 8, [5, 16], { sufijo: "", si: (v) => v.dibujo === "roseta" }), opPatron("panal"), txt("nombre", "Nombre", "Familia / Rivera", 30, (v) => v.dibujo === "nombre")]),
    sec("Pieza", [opForma(["redonda", "redondeada", "hexagonal"]), num("ancho", "Ancho", 180, [90, 400]), num("piezas", "Piezas", 4, [1, 50], { sufijo: "" })]),
  ],
  hacer: (c) => {
    const W = c.n("ancho"), forma = c.s("forma") as Forma, min = c.m.minimo, H = forma === "hexagonal" ? W * 0.88 : W, sil = moverC(placa(forma, W, H), 0, -H / 2), R = Math.min(W, H) / 2, dib = c.s("dibujo"), n = Math.round(c.n("petalos")), a = Math.max(R * 0.055, 1.3 * min), r = Math.max(min * 0.6, c.m.fresa / 2 + 0.05), limpia = (p: P[][]) => desplazarC(desplazarC(p, -r), r).filter((q) => area(q) > (2 * min) ** 2)
    let huecos: P[][] = []
    if (dib === "roseta") {
      const Ro = R * 0.88, petalo = (r0: number, r1: number, w: number, giro: number): P[] => { const L = r1 - r0, m = (r0 + r1) / 2; return girar([...bez([m - L / 2, 0], [m - L * 0.2, w], [m + L * 0.25, w], [m + L / 2, 0], 14), ...bez([m + L / 2, 0], [m + L * 0.25, -w], [m - L * 0.2, -w], [m - L / 2, 0], 14)], giro) }
      const paso = (2 * Math.PI) / n
      for (let i = 0; i < n; i++) { huecos.push(petalo(R * 0.2, R * 0.58, R * 0.44 * Math.sin(paso / 2) , i * paso)); huecos.push(petalo(R * 0.46, Ro, R * 0.78 * Math.sin(paso / 2), (i + 0.5) * paso)) }
      // que entre pétalos siempre quede material
      const libres: P[][] = []
      for (const p of huecos) libres.push(...restarC([p], desplazarC(libres, a)))
      huecos = limpia([...libres, circulo(0, 0, R * 0.2 - a, 40)])
    } else {
      const zona = desplazarC(sil, -Math.max(R * 0.1, 2 * min)), celda = Math.max(R * 0.26, 3 * a + c.m.fresa + 3)
      huecos = limpia(restarC(huecosDe(c, -W / 2, -H / 2, W / 2, H / 2, { celda, puente: a }), restarC([rect(-W, -W, W, W)], zona)))
      if (dib === "nombre") huecos = despejar(c, huecos, placaCentro(W * 0.8, H * 0.5))
    }
    const tx = dib === "nombre" ? c.t(c.s("nombre"), { x0: -W * 0.27, x1: W * 0.27, y0: -H * 0.14, y1: H * 0.14 }) : []
    return { piezas: [{ ...c.marca("Salvamanteles", restarC(sil, huecos), [tx]), copias: Math.round(c.n("piezas")) }], avisos: ["Para ollas calientes usa madera maciza, triplay o MDF grueso; el acrílico se marca y se deforma con el calor."], datos: [["Pieza", `${r1(W)} × ${r1(H)} mm`]] }
  },
}
const placaCentro = (W: number, H: number): P[][] => moverC(placa("ovalada", W, H), 0, -H / 2)

// ───────────────────────── Especiero y porta botellas ─────────────────────────
const especiero: Diseno2D = {
  icono: "M4 3h16v18H4zM4 9h16M4 15h16M7 5v4M11 5v4M15 5v4M7 11v4M11 11v4",
  letras: MOLDE("lobster", "Letra"), inicioMaquina: { proceso: "router", grueso: "9" }, grueso: [5, 19],
  secciones: [
    sec("Mueble", [op("modelo", [["especiero", "Especiero"], ["botellas", "Porta botellas"]], { columnas: 2, pone: { especiero: { columnas: "6", niveles: "3" }, botellas: { columnas: "3", niveles: "2" } } }), num("columnas", "Frascos o botellas por nivel", 6, [2, 12], { sufijo: "" }), num("niveles", "Niveles", 3, [1, 6], { sufijo: "" })]),
    sec("Frasco", [num("frasco", "Diámetro del frasco", 48, [25, 120]), num("altoFrasco", "Alto del frasco", 100, [50, 300])], undefined, (v) => v.modelo === "especiero"),
    sec("Botella", [num("botella", "Diámetro de la botella", 76, [60, 120]), num("cuello", "Diámetro del cuello", 32, [25, 60]), num("largo", "Entre soportes", 170, [100, 260])], "De vino: 76 mm de diámetro y 32 de cuello, más o menos.", (v) => v.modelo === "botellas"),
    sec("Texto", [txt("texto", "Nombre", "Especias", 30, (v) => v.modelo === "especiero")]),
  ],
  hacer: (c) => {
    const e = c.e, nc = Math.round(c.n("columnas")), nv = Math.round(c.n("niveles")), min = c.m.minimo
    if (c.s("modelo") === "botellas") {
      const D = c.n("botella") + 6, d = c.n("cuello") + 6, g = Math.max(14, 3 * min), px = D + g, pz = D + g, X = nc * px + g, Z = nv * pz + g, L = c.n("largo"), a = Math.max(e, 8), tZ = espigas(Z, e), prof = L + 2 * e + 2 * a, pat = 20
      const cen = (r: number) => Array.from({ length: nc * nv }, (_, i) => circulo(g + D / 2 + (i % nc) * px, g + D / 2 + Math.floor(i / nc) * pz, r, 90)), panel = tabla(c, X, Z, { izq: tZ, der: tZ })
      // la de atrás sostiene el cuello: su agujero baja para que la botella quede acostada
      const atras = restarC(panel, cen(d / 2).map((p) => p.map(([x, y]) => [x, y - (D - 6) * 0.12] as P)))
      const costado = restarC(redondear([rect(0, 0, prof, Z + pat + a)], 6), [...ranurasY(c, tZ, a, pat), ...ranurasY(c, tZ, a + e + L, pat)]), y1 = e + L
      const amarre = tabla(c, X, 40 + e, { izq: [[8, 32 + e]], der: [[8, 32 + e]] }), conA = restarC(costado, [c.hueco(prof / 2 - e / 2, pat + 8, prof / 2 + e / 2, pat + 32 + e)])
      return {
        piezas: [{ nombre: "Frente", corte: restarC(panel, cen(D / 2)), en: [deFrente(0, e, pat)], tono: "frente" }, { nombre: "Atrás", corte: atras, en: [deFrente(0, y1 + e, pat)], tono: "fondo" }, { nombre: "Costado", corte: conA, en: [deLado(-e, -a, 0), deLado(X, -a, 0)] }, { nombre: "Amarre", corte: amarre, en: [deFrente(0, prof / 2 - a + e / 2, pat)] }],
        avisos: ["La botella entra por el frente y su cuello descansa en la tabla de atrás. Con más de dos niveles, fíjalo a la pared."], datos: [["Por fuera", `${r1(X + 2 * e)} × ${r1(prof)} × ${r1(Z + pat + a)} mm`], ["Botellas", String(nc * nv)]],
      }
    }
    const D = c.n("frasco") + 4, A = c.n("altoFrasco"), X = nc * D + 6, Y = D + 6, hueco = A + 28, fr = Math.min(A * 0.35, 40), a = Math.max(6, e), Z = nv * (hueco + e) + a, tY = espigas(Y, e), tF = espigas(fr, e), cab = c.s("texto") ? Math.max(34, 8 * min) : 0, prof = Y + 2 * a + e, tC = espigas(cab || 20, e), z = (i: number) => a + i * (hueco + e)
    const alto = Z + cab, costado = restarC(redondear([[[0, 0], [prof, 0], [prof, alto], [prof * 0.45, alto], [0, alto - prof * 0.6]]], 5), Array.from({ length: nv }, (_, i) => i).flatMap((i) => [...ranurasX(c, tY, a + e, z(i)), ...ranurasY(c, tF, a, z(i) + e + 6)]).concat(cab ? ranurasY(c, tC, prof - a - e, alto - cab - 4) : []))
    const y0 = -a - e
    return {
      piezas: [{ nombre: "Entrepaño", corte: tabla(c, X, Y, { izq: tY, der: tY }), en: Array.from({ length: nv }, (_, i) => acostada(0, 0, z(i))), tono: "fondo" }, { nombre: "Barra del frente", corte: tabla(c, X, fr, { izq: tF, der: tF }), en: Array.from({ length: nv }, (_, i) => deFrente(0, 0, z(i) + e + 6)), tono: "frente" }, ...(cab ? [{ ...c.marca("Cabecera", tabla(c, X, cab, { izq: tC, der: tC }), [c.t(c.s("texto"), { x0: X * 0.15, x1: X * 0.85, y0: cab * 0.15, y1: cab * 0.85 })]), en: [deFrente(0, y0 + prof - a, alto - cab - 4)], tono: "acento" as const }] : []), { nombre: "Costado", corte: costado, en: [deLado(-e, y0, 0), deLado(X, y0, 0)] }],
      ajenas: [{ corte: [circulo(0, 0, (D - 4) / 2, 40)], grueso: A, en: Array.from({ length: nc * nv }, (_, i) => acostada(3 + (i % nc + 0.5) * D, Y / 2, z(Math.floor(i / nc)) + e)), tono: "papel" }],
      avisos: ["Fíjalo a la pared por la cabecera; lleno pesa bastante."], datos: [["Por fuera", `${r1(X + 2 * e)} × ${r1(prof)} × ${r1(alto)} mm`], ["Frascos", String(nc * nv)]],
    }
  },
}

// ───────────────────────── Casillero de fotos ─────────────────────────
const fotos: Diseno2D = {
  icono: "M3 4h18v16H3zM6 7h5v4H6zM13 7h5v4h-5zM6 13h5v4H6zM13 13h5v4h-5z",
  letras: DOS_LETRAS, inicioMaquina: { proceso: "co2", grueso: "3" }, grueso: [2, 9],
  secciones: [
    sec("Fotos", [op("foto", [["100x150", "10 × 15 cm parada"], ["150x100", "10 × 15 cm acostada"], ["100x100", "10 × 10 cm"], ["54x86", "Mini instantánea"], ["130x180", "13 × 18 cm"]], { columnas: 2 }), num("columnas", "Columnas", 3, [1, 6], { sufijo: "" }), num("filas", "Renglones", 2, [1, 5], { sufijo: "" }), op("ventana", [["recta", "Rectas"], ["redondeada", "Redondeadas"], ["ovalada", "Ovaladas"]])]),
    sec("Texto", [txt("titulo", "Título", "Nuestra historia", 40), lis("pies", "Debajo de cada foto", ["2018", "2019", "2020", "2022", "2024", "2026"], 400), num("marco", "Espacio entre fotos", 25, [14, 80])]),
  ],
  hacer: (c) => {
    const [fw, fh] = c.s("foto").split("x").map(Number), nc = Math.round(c.n("columnas")), nf = Math.round(c.n("filas")), pies = c.l("pies", nc * nf), min = c.m.minimo, g = Math.max(c.n("marco"), 12 + 3 * min), hp = pies.length ? 14 : 0, tit = c.s("titulo"), hT = tit ? Math.max(34, (nc * (fw + g)) * 0.11) : 0, W = nc * (fw + g) + g, H = nf * (fh + g + hp) + g + hT, d = c.d(4), e = c.e, X = (i: number) => g + (i % nc) * (fw + g), Yf = (i: number) => H - hT - g - fh - Math.floor(i / nc) * (fh + g + hp), sil = redondear([rect(0, 0, W, H)], 8), v = 6, is = Array.from({ length: nc * nf }, (_, i) => i)
    const vent = is.flatMap((i) => moverC(placa(c.s("ventana") as Forma, fw - 2 * v, fh - 2 * v), X(i) + fw / 2, Yf(i) + v)), hoyos = [[0, 0], [1, 0], [0, 1], [1, 1]].map(([a, b]) => circulo(a ? W - g * 0.4 : g * 0.4, b ? H - g * 0.4 : g * 0.4, d / 2, 32))
    // cada foto entra por atrás en su nicho; la tapa de atrás la detiene
    const nichos = is.map((i) => rect(X(i) - 1, Yf(i) - 1, X(i) + fw + 1, Yf(i) + fh + 1)), tx = c.parejos(pies, pies.map((_, i) => ({ x0: X(i) + 6, x1: X(i) + fw - 6, y0: Yf(i) - hp + 1, y1: Yf(i) + v - 9 })), 2)
    return {
      piezas: [{ ...c.marca("Frente", restarC(sil, [...vent, ...hoyos]), [tit ? c.t(tit, { x0: W * 0.12, x1: W * 0.88, y0: H - hT - g * 0.35, y1: H - g * 0.45 }) : [], ...tx]), en: [deFrente(0, 0, 0)], tono: "papel" }, { nombre: "Nichos", corte: restarC(sil, [...nichos, ...hoyos]), en: [deFrente(0, e, 0)], tono: "fondo" }, { nombre: "Tapa de atrás", corte: restarC(sil, hoyos), en: [deFrente(0, 2 * e, 0)] }],
      avisos: ["Pega los nichos al frente y cierra la tapa de atrás con 4 tornillos, así puedes cambiar las fotos."], datos: [["Cuadro", `${r1(W)} × ${r1(H)} mm`], ["Fotos", String(nc * nf)]],
    }
  },
}

// ───────────────────────── Contorno de una foto ─────────────────────────
const contorno: Diseno2D = {
  icono: "M4 18c2-6 3-10 8-10s3 5 6 5 2-6 2-8",
  letras: [], inicioMaquina: { proceso: "co2", grueso: "3" }, grueso: [1.2, 12],
  secciones: [
    sec("Dibujo", [img("foto", "Sube un dibujo o foto (fondo liso)"), op("figura", opcionesFigura(["colibri", "gato", "caballo", "venado", "mariposa", "gallo", "perro", "toro", "pajaro", "pez"])), sw("lineas", "También las líneas de adentro", true)], "Queda el puro contorno, como hecho de alambre. Funciona mejor con dibujos sencillos."),
    sec("Pieza", [num("alto", "Alto", 250, [80, 1200]), num("grueso", "Ancho de la línea", 6, [2, 40]), op("pone", [["pared", "Para la pared"], ["pie", "De pie con base"]], { columnas: 2 })]),
  ],
  hacer: (c) => {
    const H = c.n("alto"), g = Math.max(c.n("grueso"), 1.6 * c.m.minimo), min = c.m.minimo, q = fotoEn(c, c.s("figura") as Figura, 0, 0, H * 2.2, H), lleno = entera(c, q.sil)
    if (!lleno.length) noSale("El dibujo quedó muy chico: hazlo más grande.")
    const aro = restarC(lleno, desplazarC(lleno, -g)), dentro = c.b("lineas") ? desplazarC(q.lineas, Math.max(0, min * 0.3)).filter((p) => Math.abs(area(p)) > min * min * 2) : [], pie = c.s("pone") === "pie", k = caja(lleno)
    // las líneas que no tocan la orilla no se pueden quedar en el aire
    let todo = unirC([...aro, ...restarC(dentro, restarC([rect(k.x0 - 9, k.y0 - 9, k.x1 + 9, k.y1 + 9)], lleno))])
    const sueltas = exteriores(todo).length - 1
    todo = entera(c, todo)
    if (sueltas > 0) c.avisa("Algunas líneas de adentro no tocan el contorno y se quitaron: se caerían al cortar.")
    if (!pie) return { piezas: [{ nombre: "Contorno", corte: todo, en: [deFrente(0, 0, 0)], tono: "oscuro" }], avisos: ["Pégalo con cinta de montaje, o con dos clavitos en las curvas."], datos: [["Contorno", `${r1(k.x1 - k.x0)} × ${r1(k.y1 - k.y0)} mm`]] }
    const w = Math.max((k.x1 - k.x0) * 0.6, 50, 14 * min), cx = (k.x0 + k.x1) / 2, piso = Math.max(g, 3 * min)
    let sil = entera(c, unirC([...todo, rect(cx - w / 2, 0, cx + w / 2, piso)]))
    if (Math.abs(caja(sil).x1 - caja(sil).x0) < (k.x1 - k.x0) * 0.8) noSale("El contorno no alcanza a tocar la base.")
    const p = conPie(c, sil, cx - w / 2, cx + w / 2, { fondo: Math.max(50, H * 0.36) })
    sil = p.sil.filter((z) => area(z) > 0 || desplazarC([[...z].reverse()], -Math.max(0.6, c.m.fresa / 2 + 0.05)).length)
    return { piezas: [{ nombre: "Contorno", corte: sil, en: [p.lugar], tono: "oscuro" }, p.base], datos: [["Contorno", `${r1(k.x1 - k.x0)} × ${r1(k.y1 - k.y0)} mm`]] }
  },
}

export const HOGAR: Record<string, Diseno2D> = { "arbol-genealogico": genealogico, "mapa-calles": mapaCalles, "porta-llaves": perchero, biombo, "celosia-arquitectura": cenefa, farol, vitral, salvamanteles, especiero, "casillero-fotos": fotos, "contorno-foto": contorno, ...CASA_REGALOS, ...MUEBLES, ...TOCADOR }
