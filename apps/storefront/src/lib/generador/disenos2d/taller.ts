// Diseños 2D › Taller y plantillas. Puros (sin DOM), en mm.
import type { P } from "../geo2d"
import { area, circulo, moverC, rect, restarC, unirFiguras } from "../poligonos"
import { type Ctx, type Diseno2D, MOLDE, type Pieza2D, aliviar, espigas, noSale, num, op, r1, ranurasX, redondear, sec, sw, tabla, txt } from "./kit"
import { type Lugar, acostada, deFrente, deLado } from "./solido"

/** Las medidas de una lista escrita a mano: «3, 4.5, 1/4"» → mm. */
export function medidas(texto: string, max: number): { mm: number; texto: string }[] {
  return texto.split(/[,;\n]+/).map((x) => x.trim()).filter(Boolean).map((x) => {
    const q = x.match(/^(?:(\d+)\s+)?(\d+)\/(\d+)\s*(?:"|in)?$/), pulg = /"|in$/.test(x)
    const n = q ? Number(q[1] || 0) + Number(q[2]) / Number(q[3]) : parseFloat(x.replace(",", "."))
    return { mm: q || pulg ? n * 25.4 : n, texto: x }
  }).filter((x) => x.mm > 0 && Number.isFinite(x.mm)).slice(0, max)
}

// ───────────────────────── Plantilla para redondear esquinas ─────────────────────────
const esquinas: Diseno2D = {
  icono: "M4 4h10a6 6 0 0 1 6 6v10H4z",
  letras: MOLDE(), inicioMaquina: { proceso: "co2", grueso: "6" }, plana: true, grueso: [3, 19],
  secciones: [sec("Radios", [txt("radios", "Radios en mm, separados con coma", "10, 15, 20, 25, 30, 40, 50, 75", 80), num("lado", "Lado de cada plantilla", 200, [170, 400])], "Cada plantilla trae cuatro radios. Se usan con router y broca con balero.")],
  hacer: (c) => {
    const L = c.n("lado"), rs = medidas(c.s("radios"), 16)
    if (!rs.length) noSale("Escribe al menos un radio.")
    if (rs.some((r) => r.mm < 2)) noSale("El radio más chico es de 2 mm.")
    if (rs.some((r) => r.mm > L * 0.45)) noSale(`El radio más grande para esa plantilla es de ${Math.floor(L * 0.45)} mm: hazla más grande.`)
    const placas = Math.ceil(rs.length / 4), piezas: Pieza2D[] = []
    for (let i = 0; i < placas; i++) {
      const q = rs.slice(i * 4, i * 4 + 4), S: [number, number][] = [[-1, 1], [1, 1], [1, -1], [-1, -1]]
      // en cada esquina se cambia la punta por su cuarto de círculo
      const quitar = q.flatMap((r, k) => { const [a, b] = S[k], x = a * (L / 2 - r.mm), y = b * (L / 2 - r.mm), esq = rect(Math.min(x, a * (L / 2 + 1)), Math.min(y, b * (L / 2 + 1)), Math.max(x, a * (L / 2 + 1)), Math.max(y, b * (L / 2 + 1))); return restarC([esq], [circulo(x, y, r.mm, 240)]) })
      const w = L * 0.17, z = q.map((r, k) => { const [a, b] = S[k], x = a * (L / 2 - Math.max(w * 0.95, r.mm * 0.29 + w * 0.8)), y = b * (L / 2 - Math.max(w * 0.8, r.mm * 0.29 + w * 0.6)); return { x0: x - w * 0.7, x1: x + w * 0.7, y0: y - w * 0.36, y1: y + w * 0.36 } })
      const sil = restarC([rect(-L / 2, -L / 2, L / 2, L / 2)], [...quitar, circulo(0, 0, Math.max(6, L * 0.07), 60)])
      piezas.push(c.marca(`Plantilla ${i + 1}`, sil, c.parejos(q.map((r) => `R${r.texto}`), z)))
    }
    return { piezas, avisos: ["Pégala a ras de las dos orillas con cinta de doble cara. El balero corre sobre la plantilla: deja sus cantos lisos."], datos: [["Radios", rs.map((r) => r.texto).join(", ")]] }
  },
}

// ───────────────────────── Plantilla para jaladeras y bisagras ─────────────────────────
const barrenado: Diseno2D = {
  icono: "M4 6h16v12H4zM8 12v.01M16 12v.01M12 6v12",
  letras: MOLDE(), inicioMaquina: { proceso: "co2", grueso: "6" }, grueso: [3, 12],
  secciones: [
    sec("¿Para qué es?", [op("que", [["jaladera", "Jaladeras"], ["bisagra", "Bisagra de cazoleta"]], { columnas: 2 })]),
    sec("Jaladera", [txt("centros", "Distancias entre centros, con coma", "96, 128, 160, 192", 60), num("orilla", "De la orilla al barreno", 40, [15, 200]), num("d", "Diámetro del barreno", 5, [2, 12])], undefined, (v) => v.que === "jaladera"),
    sec("Bisagra", [num("taza", "Diámetro de la cazoleta", 35, [26, 40]), num("k", "De la orilla a la cazoleta", 5, [3, 8]), op("tor", [["48/6", "48 / 6"], ["45/9.5", "45 / 9.5"], ["52/5.5", "52 / 5.5"]], { etiqueta: "Tornillos (viene en la bisagra)" }), num("arriba", "De arriba de la puerta al centro", 100, [60, 200])], undefined, (v) => v.que === "bisagra"),
  ],
  hacer: (c) => {
    const e = c.e, que = c.s("que"), W0 = 22
    let W: number, H: number, hoyos: P[][] = [], textos: P[][][] = [], lineas: P[][] = []
    if (que === "jaladera") {
      const ds = medidas(c.s("centros"), 8).sort((a, b) => a.mm - b.mm), d = c.d(c.n("d")), y = c.n("orilla")
      if (!ds.length) noSale("Escribe al menos una distancia.")
      if (ds.some((x) => x.mm > 1100)) noSale("La distancia más grande es de 1100 mm.")
      if (ds.some((x, i) => i && (x.mm - ds[i - 1].mm) / 2 < d + 2 * c.m.minimo) || ds[0].mm / 2 < d + c.m.minimo) noSale("Hay distancias tan parecidas que sus barrenos se enciman: déjalas en otra plantilla.")
      W = ds[ds.length - 1].mm + 50; H = y + 32
      hoyos = ds.flatMap((x) => [-1, 1].map((s) => circulo((s * x.mm) / 2, y, d / 2, 40)))
      const w = Math.min(...ds.map((x, i) => (i ? (x.mm - ds[i - 1].mm) / 2 : x.mm)), 26) * 0.9
      textos = c.parejos(ds.map((x) => x.texto), ds.map((x) => ({ x0: x.mm / 2 - w / 2, x1: x.mm / 2 + w / 2, y0: y + d / 2 + 5, y1: y + d / 2 + 12 }))).map((q) => c.opcional("Los números", q))
      lineas = [[[0, 2], [0, H - 2]], [[-W / 2 + 4, y], [-ds[ds.length - 1].mm / 2 - d, y]]]
    } else {
      const D = c.n("taza"), y = c.n("k") + D / 2, [a, b] = c.s("tor").split("/").map(Number), d = c.d(2.5), A = c.n("arriba")
      W = 2 * A; H = y + D / 2 + 30
      // queda igual volteada: sirve para la bisagra de arriba y la de abajo
      hoyos = [circulo(0, y, D / 2, 120), circulo(-a / 2, y + b, d / 2, 24), circulo(a / 2, y + b, d / 2, 24)]
      if (restarC(moverC(hoyos.slice(1), 0, 0), [circulo(0, y, D / 2 + c.m.minimo * 0.8, 120)]).filter((p) => area(p) > 0).length < 2 || a / 2 - d / 2 < D / 2 * 0.9) c.avisa("Los tornillos quedan muy cerca de la cazoleta: marca su centro con punzón.")
      textos = [c.opcional("El texto", c.t(`${D} mm`, { x0: -A + 10, x1: -a / 2 - 8, y0: y - 5, y1: y + 5 }))]
      lineas = [[[0, y + D / 2 + 4], [0, H - 3]]]
    }
    const placa = c.marca("Plantilla", restarC(redondear([rect(-W / 2, 0, W / 2, H)], 3), hoyos), textos)
    return {
      piezas: [{ ...placa, lineas: c.m.calado ? [] : lineas, en: [acostada(0, 0, 0)], tono: "frente" }, { nombre: "Tope", corte: [rect(-W / 2, 0, W / 2, W0)], en: [deFrente(0, 0, -W0 + e)], tono: "fondo" }],
      avisos: ["Pega el tope al canto de la plantilla, como en la vista: se recarga en la orilla de la puerta y no se corre.", ...(que === "bisagra" ? ["La cazoleta se hace a 12.5 o 13 mm de hondo: ponle tope a la broca para no pasar la puerta."] : [])],
      datos: [["Plantilla", `${r1(W)} × ${r1(H)} mm`]],
    }
  },
}

// ───────────────────────── Galgas ─────────────────────────
const galgas: Diseno2D = {
  icono: "M4 4h16v6a10 10 0 0 1-10 10H4z",
  letras: MOLDE(), inicioMaquina: { proceso: "co2", grueso: "3" }, plana: true, grueso: [0.7, 6],
  secciones: [
    sec("Galgas", [op("que", [["radios", "De radios"], ["angulos", "De ángulos"]], { columnas: 2 }), txt("radios", "Radios en mm, con coma", "3, 5, 6, 8, 10, 12, 15, 20", 80, (v) => v.que === "radios"), txt("angulos", "Ángulos en grados, con coma", "30, 45, 60, 75, 90, 120, 135, 150", 80, (v) => v.que === "angulos"), num("largo", "Largo de cada una", 80, [50, 200])], "Con un tornillo o un aro quedan como llavero."),
  ],
  hacer: (c) => {
    const radios = c.s("que") === "radios", xs = medidas(c.s(radios ? "radios" : "angulos"), 20), L = c.n("largo"), d = c.d(5)
    if (!xs.length) noSale(radios ? "Escribe al menos un radio." : "Escribe al menos un ángulo.")
    const piezas = xs.map((x): Pieza2D => {
      if (radios) {
        const r = x.mm, W = Math.max(26, r * 1.5, d + 6 * c.m.minimo + 6)
        if (r < Math.max(1, c.m.fresa / 2) || r > L * 0.5) noSale(`Los radios van de ${r1(Math.max(1, c.m.fresa / 2))} a ${Math.floor(L * 0.5)} mm con ese largo.`)
        // una punta mide por afuera (esquina redondeada) y el costado por adentro (muesca)
        const base = [rect(0, 0, L, W)], esquina = restarC([rect(L - r, W - r, L + 1, W + 1)], [circulo(L - r, W - r, r, 200)]), lado = Math.min(r, W * 0.55), dy = Math.sqrt(Math.max(0, r * r - lado * lado))
        const muesca = [circulo(L * 0.62, -dy, r, 200)]
        const sil = restarC(base, [...esquina, ...muesca, circulo(d / 2 + 2 * c.m.minimo + 2, W / 2, d / 2, 32)]), arr = r - dy
        return c.marca(`R${x.texto}`, sil, [c.opcional("El número", c.t(`R${x.texto}`, { x0: d + 4 * c.m.minimo + 5, x1: L * 0.62 - Math.min(r, L * 0.2) * 0.4, y0: Math.max(W * 0.3, arr + 2), y1: W * 0.88 }))])
      }
      const a = x.mm
      if (a < 15 || a > 165) noSale("Los ángulos van de 15 a 165 grados.")
      const R = L * 0.55, t = (a * Math.PI) / 180, W = L
      // la muesca abre a la derecha con el ángulo pedido
      const cuña: P[] = [[L * 0.45, W / 2], [L * 0.45 + 3 * R * Math.cos(-t / 2), W / 2 + 3 * R * Math.sin(-t / 2)], ...(a > 90 ? [[L * 4, -L * 4] as P, [L * 4, L * 5] as P] : []), [L * 0.45 + 3 * R * Math.cos(t / 2), W / 2 + 3 * R * Math.sin(t / 2)]]
      const alivio = Math.max(c.m.fresa / 2, 0.8), sil = restarC(redondear([rect(0, 0, L, W)], 4), [cuña, circulo(L * 0.45, W / 2, alivio, 24), circulo(d / 2 + 2 * c.m.minimo + 2, W - d / 2 - 2 * c.m.minimo - 2, d / 2, 32)])
      return c.marca(`${x.texto}°`, sil.filter((p) => area(p) < 0 || area(p) === Math.max(...sil.map(area))), [c.opcional("El número", c.t(`${x.texto}°`, { x0: L * 0.06, x1: L * 0.37, y0: W * 0.38, y1: W * 0.62 }))])
    })
    return { piezas, avisos: ["Sirven para comparar a contraluz. El corte de láser o fresa se come una o dos décimas: para medir fino usa una galga comercial."], datos: [["Galgas", String(xs.length)]] }
  },
}

// ───────────────────────── Panel perforado ─────────────────────────
const panelH: Diseno2D = {
  icono: "M4 4h16v16H4zM8 7v3M12 7v3M16 7v3M8 14v3M12 14v3M16 14v3",
  letras: MOLDE(), inicioMaquina: { proceso: "co2", grueso: "6" }, grueso: [2.5, 12],
  secciones: [
    sec("Tablero", [num("ancho", "Ancho", 600, [200, 1220]), num("alto", "Alto", 500, [200, 2440]), num("paso", "Separación de las ranuras", 60, [40, 150])]),
    sec("Accesorios", [num("ganchos", "Ganchos cortos", 6, [0, 60], { sufijo: "" }), num("largos", "Ganchos largos", 2, [0, 40], { sufijo: "" }), num("porta", "Porta desarmadores", 1, [0, 6], { sufijo: "" })], "Entran, bajan 8 mm y quedan trabados; se cambian de lugar sin herramienta."),
  ],
  hacer: (c) => {
    const W = c.n("ancho"), H = c.n("alto"), e = c.e, h = c.h, S = 24, baja = 8, paso = Math.max(c.n("paso"), S + 3 * c.m.minimo + 4), pasoX = Math.max(c.n("paso"), e + 4 * c.m.minimo), min = c.m.minimo
    const nx = Math.floor((W - 40) / pasoX), ny = Math.floor((H - 50) / paso), x0 = (W - (nx - 1) * pasoX) / 2, z0 = (H - (ny - 1) * paso - S) / 2
    if (nx < 2 || ny < 2) noSale("Caben muy pocas ranuras: acércalas o haz el tablero más grande.")
    if (nx * ny > 900) noSale("Son demasiadas ranuras: sepáralas más.")
    const X = (i: number) => x0 + i * pasoX, Z = (j: number) => z0 + j * paso, ranuras = Array.from({ length: nx * ny }, (_, k) => c.hueco(X(k % nx) - e / 2, Z(Math.floor(k / nx)), X(k % nx) + e / 2, Z(Math.floor(k / nx)) + S))
    const d = c.d(6), esq = [[14, 14], [W - 14, 14], [14, H - 14], [W - 14, H - 14]].map(([a, b]) => circulo(a, b, d / 2, 32))
    // la uña: pasa por la ranura, baja y queda atrás del tablero. x hacia atrás, y = 0 en la orilla de abajo de la ranura
    const alto = S - 2 * h - 1, cuello = alto - baja, una = (y: number): P[][] => [rect(-6, y, e + 2 * h + 0.6, y + cuello), rect(e + 2 * h + 0.6, y - baja, e + 2 * h + 0.6 + Math.max(7, 1.5 * min), y + cuello)]
    const gancho = (sale: number): P[][] => { const g = Math.max(12, 3 * min); return aliviar(c, unirFiguras([rect(-g, -baja, 0, paso + cuello), rect(-sale, -baja, 0, -baja + g), rect(-sale, -baja, -sale + g * 0.8, -baja + g + 14), ...una(0), ...una(paso)])) }
    const usados = new Set<number>(), n1 = Math.round(c.n("ganchos")), n2 = Math.round(c.n("largos")), n3 = Math.round(c.n("porta"))
    // en la vista: cada accesorio en su columna, de arriba hacia abajo, ocupando dos renglones
    const lugares = (n: number, ancho: number): [number, number][] => {
      const r: [number, number][] = []
      for (let j = Math.floor(ny / 2) - 1; j >= 0; j--) for (let i = 0; i + ancho <= nx && r.length < n; i++) { const k = Array.from({ length: ancho }, (_, q) => j * nx + i + q); if (k.some((q) => usados.has(q))) continue; k.forEach((q) => usados.add(q)); r.push([i, ny % 2 ? 2 * j + 1 : 2 * j]) }
      return r
    }
    const pone = (i: number, j: number): Lugar => deLado(X(i) - e / 2, -e, Z(j))
    const piezas: Pieza2D[] = [{ nombre: "Tablero", corte: restarC(redondear([rect(0, 0, W, H)], 8), [...ranuras, ...esq]), en: [deFrente(0, 0, 0)], tono: "frente" }]
    if (n3) {
      // repisa con barrenos que entra en dos ménsulas
      const cols = Math.min(nx, Math.max(2, Math.round(180 / pasoX) + 1)), L = (cols - 1) * pasoX, F = 60, t = espigas(F - 10, e), men = Math.max(12, 3 * min)
      const mensula = restarC(gancho2(c, F, men, paso, cuello, baja, una), t.map(([a, b]) => c.hueco(-F + 5 + a, men * 0.6 - baja + 2, -F + 5 + b, men * 0.6 - baja + 2 + e)))
      const n = Math.max(2, Math.floor((L - 20) / 26)), hoyos = Array.from({ length: n }, (_, i) => circulo(((i + 0.5) * (L - e)) / n, F / 2 - 5, Math.min(8, c.d(16) / 2), 40)), lug = lugares(n3, cols)
      if (lug.length < n3) c.avisa("En el tablero no caben todos los accesorios a la vez; de todos modos salen en el corte.")
      piezas.push({ nombre: "Ménsula", corte: mensula, copias: 2 * n3, en: lug.flatMap(([i, j]) => [pone(i, j), pone(i + cols - 1, j)]) })
      piezas.push({ nombre: "Repisa con barrenos", corte: restarC(tabla(c, L - e, F - 10, { izq: t, der: t }), hoyos), copias: n3, en: lug.map(([i, j]) => acostada(X(i) + e / 2, -e - F + 5, Z(j) + men * 0.6 - baja + 2)), tono: "fondo" })
    }
    for (const [nombre, n, sale] of [["Gancho corto", n1, 45], ["Gancho largo", n2, 90]] as const) if (n) {
      const lug = lugares(n, 1)
      if (lug.length < n) c.avisa("En el tablero no caben todos los accesorios a la vez; de todos modos salen en el corte.")
      piezas.push({ nombre, corte: gancho(sale), copias: n, en: lug.map(([i, j]) => pone(i, j)), tono: "acento" })
    }
    return { piezas, avisos: ["Sepáralo de la pared unos 20 mm con tuercas o tacones: atrás de la ranura va la uña."], datos: [["Ranuras", String(nx * ny)]] }
  },
}
function gancho2(c: Ctx, F: number, g: number, paso: number, cuello: number, baja: number, una: (y: number) => P[][]): P[][] {
  const alto = g * 0.6 + 2 + c.e + 2 * c.m.minimo + 3
  return aliviar(c, unirFiguras([[[-F, -baja], [0, -baja], [0, paso + cuello], [-g, paso + cuello], [-F, alto - baja]], ...una(0), ...una(paso)]))
}

// ───────────────────────── Mesa de sacrificio ─────────────────────────
const mesaS: Diseno2D = {
  icono: "M3 5h18v14H3zM7 9v.01M12 9v.01M17 9v.01M7 15v.01M12 15v.01M17 15v.01",
  letras: MOLDE(), inicioMaquina: { proceso: "router", grueso: "18" }, plana: true, grueso: [6, 40],
  secciones: [
    sec("Cama de tu router", [num("ancho", "Ancho", 1220, [100, 2500]), num("largo", "Largo", 1220, [100, 3700]), op("tramos", [["1", "1 pieza"], ["2", "2 piezas"], ["4", "4 piezas"]])]),
    sec("Barrenos", [num("paso", "Separación", 100, [30, 500]), num("orilla", "De la orilla al primero", 60, [10, 400]), op("tuerca", [["6.5", "Tornillo 1/4 o M6"], ["8", "Inserto M6"], ["10", "Tuerca T M8"], ["12", "Para perno de 12"]], { columnas: 2 }), num("caja", "Diámetro de la caja (0 = sin caja)", 0, [0, 40])]),
    sec("Guías", [sw("regla", "Letras y números en cada hilera", true)]),
  ],
  hacer: (c) => {
    const W = c.n("ancho"), L = c.n("largo"), k = Number(c.s("tramos")), cols = k === 4 ? 2 : 1, filas = k === 1 ? 1 : 2, d = c.d(c.n("tuerca")), o = c.n("orilla"), paso = c.n("paso"), C = c.n("caja")
    if (C && C <= d) noSale("La caja debe ser más ancha que el barreno.")
    if (paso < Math.max(d, C) + 2 * c.m.minimo) noSale("Los barrenos se enciman: sepáralos más.")
    if (o < Math.max(d, C) / 2 + c.m.minimo) noSale("El primer barreno queda muy pegado a la orilla.")
    // con la cama en dos, un barreno en medio caería en la unión: se pone uno menos y quedan a los lados
    const eje = (T: number, unida: boolean) => { const cabe = Math.floor((T - 2 * o) / paso) + 1, n = unida && cabe % 2 ? cabe - 1 : cabe; if (n < 1) noSale("No cabe ningún barreno: acércalos a la orilla."); if (unida && paso / 2 < Math.max(d, C) / 2 + c.m.minimo) noSale("Un barreno cae en la unión de las piezas: cambia la separación."); const s = (T - (n - 1) * paso) / 2; return Array.from({ length: n }, (_, i) => s + i * paso) }
    const xs = eje(W, cols > 1), ys = eje(L, filas > 1), n = xs.length * ys.length
    if (n > 2500) noSale("Son más de 2500 barrenos: sepáralos más.")
    const w = W / cols, l = L / filas, letra = (i: number) => (i < 26 ? "" : String.fromCharCode(64 + Math.floor(i / 26))) + String.fromCharCode(65 + (i % 26)), alto = Math.min(18, o * 0.4, paso * 0.4), piezas: Pieza2D[] = []
    for (let i = 0; i < cols; i++) for (let j = 0; j < filas; j++) {
      const X = i * w, Y = j * l, aqui = xs.flatMap((x) => ys.map((y) => [x, y])).filter(([x, y]) => x > X && x < X + w && y > Y && y < Y + l)
      const zona = (x: number, y: number) => ({ x0: x - paso * 0.3, x1: x + paso * 0.3, y0: y - alto / 2, y1: y + alto / 2 }), marcas = c.b("regla") && alto > 6
      const tx = marcas ? [...(j === 0 ? xs.map((x, q) => [letra(q), x, ys[0] - o * 0.65] as const) : []), ...(i === 0 ? ys.map((y, q) => [String(q + 1), xs[0] - o * 0.65, y] as const) : [])].filter(([, x, y]) => x > X && x < X + w && y > Y && y < Y + l) : []
      piezas.push(c.marca(`Cama ${piezas.length + 1}`, restarC([rect(X, Y, X + w, Y + l)], aqui.map(([x, y]) => circulo(x, y, d / 2, 32))), c.parejos(tx.map((t) => t[0]), tx.map((t) => zona(t[1], t[2]))), C ? aqui.flatMap(([x, y]) => restarC([circulo(x, y, C / 2, 40)], [circulo(x, y, d / 2, 32)])) : []))
    }
    return { piezas, avisos: ["MDF de 18 mm: atorníllalo a tu mesa y pásale una planeada con la fresa grande para que quede a nivel.", ...(C ? ["La caja sale en la capa de grabado: hazla a la mitad del grueso, por abajo si usas tuerca T."] : [])], datos: [["Barrenos", String(n)]] }
  },
}

// ───────────────────────── Topes, cuñas y prensas ─────────────────────────
const prensas: Diseno2D = {
  icono: "M4 18h16M4 18l16-6v6M8 6a4 4 0 1 0 6 3l6-4",
  letras: MOLDE(), inicioMaquina: { proceso: "router", grueso: "18" }, plana: true, grueso: [4, 30],
  secciones: [
    sec("¿Cuántos de cada uno?", [num("levas", "Prensas de leva", 4, [0, 40], { sufijo: "" }), num("cunas", "Pares de cuñas", 4, [0, 40], { sufijo: "" }), num("topes", "Topes rectos", 2, [0, 40], { sufijo: "" }), num("escalon", "Prensas de puente", 2, [0, 40], { sufijo: "" })]),
    sec("Tornillo", [num("d", "Barreno del tornillo", 8.5, [4, 20])]),
  ],
  hacer: (c) => {
    const d = c.d(c.n("d")), w = Math.max(38, 3.2 * d), piezas: Pieza2D[] = [], pon = (nombre: string, corte: P[][], n: number) => { if (n >= 1) piezas.push({ nombre, corte: aliviar(c, corte), copias: Math.round(n) }) }
    // leva: círculo con el barreno corrido `ex`; al girar el mango media vuelta empuja el doble
    const R = w * 0.75, ex = Math.max(3.5, R * 0.14)
    pon("Leva", restarC(redondear(unirFiguras([circulo(0, 0, R, 160), [[-R * 0.35, 0], [R * 0.35, 0], [R * 0.28, R * 3], [-R * 0.28, R * 3]], circulo(0, R * 3, R * 0.28, 48)]), 2), [circulo(ex, 0, d / 2, 48)]), c.n("levas"))
    // cuñas: 1 de 8, se aprietan una contra otra
    const L = 150, a = 14, b = a + L / 8, r = 3
    pon("Cuña", redondear([[[0, 0], [L, 0], [L, b], [0, a]]], r), 2 * c.n("cunas"))
    pon("Tope", restarC(redondear([rect(0, 0, 160, w)], 4), [unirFiguras([circulo(30, w / 2, d / 2, 40), circulo(60, w / 2, d / 2, 40), rect(30, w / 2 - d / 2, 60, w / 2 + d / 2)])[0], unirFiguras([circulo(100, w / 2, d / 2, 40), circulo(130, w / 2, d / 2, 40), rect(100, w / 2 - d / 2, 130, w / 2 + d / 2)])[0]]), c.n("topes"))
    // puente: ranura larga para el tornillo y punta que pisa la pieza
    const ran = unirFiguras([circulo(45, w / 2, d / 2, 40), circulo(105, w / 2, d / 2, 40), rect(45, w / 2 - d / 2, 105, w / 2 + d / 2)])
    pon("Prensa de puente", restarC(redondear([[[0, 0], [130, 0], [165, w * 0.3], [165, w * 0.7], [130, w], [0, w]]], 3), ran), c.n("escalon")); pon("Calza", redondear([rect(0, 0, 40, w)], 3), 2 * c.n("escalon"))
    if (!piezas.length) noSale("Pide al menos una pieza.")
    return { piezas, avisos: ["Que ninguna quede en el camino de la fresa: dibuja sus lugares antes de cortar.", `La leva aprieta ${r1(2 * ex)} mm en media vuelta: fija su tornillo sin apretarla contra la mesa para que gire.`] }
  },
}

// ───────────────────────── Porta brocas y fresas ─────────────────────────
const JUEGOS: Record<string, string> = {
  mm: "1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5, 5.5, 6, 6.5, 7, 7.5, 8, 8.5, 9, 9.5, 10, 11, 12, 13", pulg: "1/16, 5/64, 3/32, 7/64, 1/8, 9/64, 5/32, 11/64, 3/16, 13/64, 7/32, 15/64, 1/4, 5/16, 3/8, 7/16, 1/2",
  fresas: "1/8, 1/8, 1/8, 1/8, 1/8, 1/8, 6, 6, 6, 6, 1/4, 1/4, 1/4, 1/4, 8, 8, 1/2, 1/2", puntas: "1/4, 1/4, 1/4, 1/4, 1/4, 1/4, 1/4, 1/4, 1/4, 1/4, 1/4, 1/4, 1/4, 1/4, 1/4, 1/4",
}
const brocas: Diseno2D = {
  icono: "M4 14h16v6H4zM7 14V6M12 14V4M17 14V8",
  letras: MOLDE(), inicioMaquina: { proceso: "co2", grueso: "3" }, grueso: [2.5, 9],
  secciones: [
    sec("¿Qué guardas?", [op("juego", [["mm", "Brocas en mm"], ["pulg", "Brocas en pulgadas"], ["fresas", "Fresas de router"], ["puntas", "Puntas de 1/4"]], { columnas: 2, pone: Object.fromEntries(Object.entries(JUEGOS).map(([k, v]) => [k, { lista: v }])) }), txt("lista", "Medidas, separadas con coma", JUEGOS.mm, 300), num("juego2", "Holgura del barreno", 0.5, [0.1, 2])], "Con / son pulgadas (1/4); sin / son milímetros."),
    sec("Tamaño", [num("ancho", "Ancho", 200, [100, 600]), num("alto", "Alto", 60, [35, 150]), txt("texto", "Texto al frente", "BROCAS", 24)]),
  ],
  hacer: (c) => {
    const ds = medidas(c.s("lista"), 80), W = c.n("ancho"), Z = c.n("alto"), e = c.e, min = c.m.minimo
    if (!ds.length) noSale("Escribe al menos una medida.")
    if (ds.some((x) => x.mm > 40)) noSale("La medida más grande es de 40 mm.")
    const D = ds.map((x) => c.d(x.mm + c.n("juego2"))), letra = 6
    // renglones: cada uno se llena hasta el ancho
    const filas: number[][] = [[]], w = (i: number) => Math.max(D[i] + Math.max(5, 2 * min), 12)
    let x = 0
    D.forEach((_, i) => { if (x + w(i) > W - 12 && filas[filas.length - 1].length) { filas.push([]); x = 0 } filas[filas.length - 1].push(i); x += w(i) })
    if (ds.some((_, i) => w(i) > W - 12)) noSale("Haz el porta brocas más ancho.")
    const altos = filas.map((f) => Math.max(...f.map((i) => D[i])) + letra + 9), Y = altos.reduce((a, b) => a + b, 0) + 8, hoyos: P[][] = [], zonas: { x0: number; x1: number; y0: number; y1: number }[] = [], tx: string[] = []
    let y = Y - 4
    filas.forEach((f, k) => { const libre = W - 12 - f.reduce((s, i) => s + w(i), 0), extra = libre / f.length; let q = 6; for (const i of f) { const a = w(i) + extra, cx = q + a / 2; hoyos.push(circulo(cx, y - altos[k] + 3 + (altos[k] - letra - 6) / 2, D[i] / 2, 48)); zonas.push({ x0: cx - w(i) * 0.46, x1: cx + w(i) * 0.46, y0: y - letra, y1: y }); tx.push(ds[i].texto.replace(/["/]/g, (s) => (s === "/" ? "⁄" : ""))); q += a } y -= altos[k] })
    const textos = c.parejos(tx.map((t) => t.replace("⁄", "-")), zonas).map((q) => c.opcional("Las medidas", q))
    const zM = Z * 0.45, tY = espigas(Y, e), a = Math.max(4, e)
    // costados con tres pisos: el de arriba y el de en medio llevan los barrenos; el de abajo detiene la punta
    const alto = Z + a, prof = Y + 2 * a, niveles = [a, a + zM, alto - e - Math.max(3, min)]
    const costado = restarC(redondear([rect(0, 0, prof, alto)], 4), niveles.flatMap((z) => ranurasX(c, tY, a, z)))
    const arriba = c.marca("Tabla de arriba", restarC(tabla(c, W, Y, { izq: tY, der: tY }), hoyos), textos)
    const frenteAlto = niveles[2] - niveles[1] - e - 1
    return {
      piezas: [
        { ...arriba, en: [acostada(0, 0, niveles[2])], tono: "frente" }, { nombre: "Tabla de en medio", corte: restarC(tabla(c, W, Y, { izq: tY, der: tY }), hoyos), en: [acostada(0, 0, niveles[1])] },
        { nombre: "Piso", corte: tabla(c, W, Y, { izq: tY, der: tY }), en: [acostada(0, 0, niveles[0])], tono: "fondo" }, { nombre: "Costado", corte: costado, en: [deLado(-e, -a, 0), deLado(W, -a, 0)] },
        ...(c.s("texto") && frenteAlto > 14 ? [{ ...c.marca("Letrero", [rect(0, 0, W, frenteAlto)], [c.t(c.s("texto"), { x0: W * 0.1, x1: W * 0.9, y0: frenteAlto * 0.2, y1: frenteAlto * 0.8 })]), en: [deFrente(0, e, niveles[1] + e + 0.5)], tono: "acento" as const }] : []),
      ],
      avisos: ["El letrero va pegado entre las dos tablas, al frente."].slice(c.s("texto") ? 0 : 1), datos: [["Huecos", String(ds.length)], ["Tamaño", `${r1(W + 2 * e)} × ${r1(prof)} × ${r1(alto)} mm`]],
    }
  },
}

export const TALLER: Record<string, Diseno2D> = { "plantilla-esquinas": esquinas, "plantilla-barrenos": barrenado, galgas, "panel-herramienta": panelH, "mesa-sacrificio": mesaS, "prensas-cnc": prensas, "porta-brocas": brocas }
