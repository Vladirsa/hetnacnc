// Medalleros, cajas y trofeos para imprimir (26 dic 2026, pedido de Vlado). Mismo contrato que modelos3d.ts:
// todo sale apoyado en Z = 0 y sin soportes; los que llevan `conNombre` reciben el nombre en contornos.
import type { Kit, Modelo3D } from "./modelos3d"

type S = any // un sólido de manifold
type XY = [number, number]

const suave = (t: number) => (1 - Math.cos(Math.PI * Math.min(1, Math.max(0, t)))) / 2
const RELIEVE = 1
/** Trazo grueso por una lista de puntos, de z0 a z0 + h. */
const trazo = (k: Kit, q: XY[], d: number, h: number, z0 = 0): S => k.unir(...q.slice(1).map((b, i) => k.envolver(k.cil(d, h, q[i][0], q[i][1], z0), k.cil(d, h, b[0], b[1], z0))))
const arco = (cx: number, cy: number, r: number, de: number, a: number, n = 14): XY[] => Array.from({ length: n + 1 }, (_, i): XY => { const t = ((de + ((a - de) * i) / n) * Math.PI) / 180; return [cx + r * Math.cos(t), cy + r * Math.sin(t)] })
/** El 1, el 2 y el 3 en una caja de 1 de alto. */
const NUMEROS: Record<number, XY[][]> = {
  1: [[[0.14, 0.78], [0.4, 1], [0.4, 0]], [[0.1, 0], [0.7, 0]]],
  2: [[...arco(0.36, 0.69, 0.31, 165, -38), [0.02, 0], [0.7, 0]]],
  3: [arco(0.34, 0.76, 0.24, 150, -90), arco(0.34, 0.26, 0.26, 90, -150)],
}
/** Pedestal acostado (la cara del nombre queda hacia arriba al imprimir), de y = -alto a y = 0. */
const pedestal = (k: Kit, W: number, alto: number, fondo: number): S => k.unir(k.bloque(W, alto * 0.55, fondo, -W / 2, -alto, 0, 2), k.bloque(W * 0.86, alto, fondo * 0.86, -W * 0.43, -alto, 0, 2))
const conPlaca = (k: Kit, pieza: S, W: number, alto: number, fondo: number): S => {
  const t = k.letras(W * 0.86, alto * 0.55 * 0.72, RELIEVE)
  return k.pegarNombre(pieza, t && k.mover(t, 0, -alto + alto * 0.275, fondo))
}

export const MODELOS_PREMIOS: Modelo3D[] = [
  {
    id: "medallero-ganchos",
    nombre: "Medallero de pared con nombre",
    texto: "Placa con el nombre en relieve y ganchos con tope para que no se resbale el listón. Se atornilla a la pared. Cabe un gancho por cada 24 mm de ancho.",
    categoria: "eventos",
    conNombre: true,
    claves: "medallero medallas colgar pared ganchos nombre corredor futbol natacion gimnasia medal hanger",
    params: [
      { k: "ancho", nombre: "Ancho", def: 220, min: 100, max: 400 },
      { k: "alto", nombre: "Alto", def: 70, min: 50, max: 140 },
      { k: "ganchos", nombre: "Ganchos", def: 5, min: 2, max: 12, paso: 1, unidad: "" },
      { k: "largo", nombre: "Largo del gancho", def: 30, min: 18, max: 60 },
      { k: "grosor", nombre: "Grosor de la placa", def: 5, min: 4, max: 10, paso: 0.5 },
    ],
    consejo: "Imprímelo en PETG, acostado como sale, con 5 perímetros y 40% de relleno: los ganchos cargan todo el peso. Fíjalo con taquetes.",
    construir: (p, k) => {
      const W = p.ancho, H = p.alto, g = p.grosor, n = Math.min(Math.round(p.ganchos), Math.floor((W - 6) / 24)), y = 14, paso = W / n
      // el tope abre a 45°: sale sin soportes
      const gancho = (x: number) => k.unir(k.cono(15, 9, 4, x, y, g - 0.5), k.cil(9, p.largo - 5, x, y, g - 0.5), k.cono(9, 15, 3, x, y, g + p.largo - 5.5), k.cil(15, 2.5, x, y, g + p.largo - 2.5))
      const placa = k.restar(k.bloque(W, H, g, 0, 0, 0, 6), ...[9, W - 9].map((x) => k.avellanado(4.5, 9, g, x, H - 12)))
      const t = k.letras(W - 42, H - 38, RELIEVE)
      return k.pegarNombre(k.unir(placa, ...Array.from({ length: n }, (_, i) => gancho(paso * (i + 0.5)))), t && k.mover(t, W / 2, 26 + (H - 32) / 2, g))
    },
  },
  {
    id: "caja-medalla",
    nombre: "Caja redonda para medalla con nombre",
    texto: "Cajita a la medida de una medalla con su listón doblado. La tapa entra a presión y lleva el nombre en relieve.",
    categoria: "eventos",
    conNombre: true,
    claves: "caja estuche medalla guardar regalo tapa redonda nombre moneda",
    params: [
      { k: "diametro", nombre: "Diámetro de la medalla", def: 65, min: 30, max: 130 },
      { k: "grosor", nombre: "Grosor de la medalla", def: 4, min: 2, max: 12, paso: 0.5 },
      { k: "liston", nombre: "Alto libre para el listón", def: 12, min: 3, max: 40 },
      { k: "pared", nombre: "Pared", def: 2.4, min: 1.6, max: 5, paso: 0.2 },
      { k: "holgura", nombre: "Holgura de la tapa", def: 0.2, min: 0.05, max: 0.6, paso: 0.05 },
    ],
    construir: (p, k) => {
      const D = p.diametro + 1, w = p.pared, F = D + 2 * w, b = w - 0.8, tapon = 4, h = p.holgura, H = 2 + p.grosor + p.liston + tapon + b
      const vaso = k.restar(k.cil(F, H, 0, 0, 0, 96), k.cil(D, H, 0, 0, 2, 96), k.cono(D, D + 2 * b + 0.02, b + 0.01, 0, 0, H - b), k.bloque(16, F, 1.4, -8, -1.5 * F + 2, H - 1.4))
      // tapón, chaflán de 45° y disco: la cara del nombre queda arriba y no pide soportes
      const tapa = k.unir(k.cil(D - 2 * h, tapon + 0.01, 0, 0, 0, 96), k.cono(D - 2 * h, D - 2 * h + 2 * b, b, 0, 0, tapon), k.cil(F, 2, 0, 0, tapon + b - 0.01, 96))
      const t = k.letras(F * 0.8, F * 0.42, RELIEVE)
      return k.unir(vaso, k.mover(k.pegarNombre(tapa, t && k.mover(t, 0, 0, tapon + b + 1.99)), F + 8, 0, 0))
    },
  },
  {
    id: "soporte-medallas",
    nombre: "Soporte de mesa para medallas",
    texto: "Base inclinada donde se paran una o varias medallas, con el nombre al frente. Para el escritorio o la vitrina.",
    categoria: "eventos",
    conNombre: true,
    claves: "soporte exhibidor medalla mesa escritorio vitrina base stand moneda",
    params: [
      { k: "diametro", nombre: "Diámetro de la medalla", def: 65, min: 30, max: 120 },
      { k: "grosor", nombre: "Grosor de la medalla", def: 4, min: 2, max: 12, paso: 0.5 },
      { k: "medallas", nombre: "Medallas", def: 1, min: 1, max: 3, paso: 1, unidad: "" },
      { k: "alto", nombre: "Alto de la base", def: 20, min: 14, max: 45 },
      { k: "letrero", nombre: "Espacio para el nombre", def: 18, min: 8, max: 35 },
    ],
    construir: (p, k) => {
      const d = p.diametro, g = p.grosor + 0.6, n = Math.round(p.medallas), paso = d + 8, L = n * paso + 4, H = p.alto, hondo = Math.min(H - 4, d * 0.3), a = 12, F = p.letrero + 16 + g + Math.max(16, d * 0.35)
      const y = p.letrero + 10
      const ranura = (x: number) => k.mover(k.girar(k.cil(d + 0.6, g, 0, d / 2, -g, 96), 90 - a, 0, 0), x, y, H - hondo)
      const t = k.letras(L - 12, p.letrero, RELIEVE)
      return k.pegarNombre(k.restar(k.bloque(L, F, H, 0, 0, 0, 5), ...Array.from({ length: n }, (_, i) => ranura(2 + paso * (i + 0.5)))), t && k.mover(t, L / 2, 4 + p.letrero / 2, H))
    },
  },
  {
    id: "medalla-giratoria",
    nombre: "Medalla que gira con nombre",
    texto: "Un aro con un disco adentro que da vueltas. Sale armada de la impresora, en una sola impresión y sin pegar nada.",
    categoria: "eventos",
    conNombre: true,
    claves: "medalla giratoria spinner gira interactiva carrera torneo premio nombre liston",
    params: [
      { k: "diametro", nombre: "Diámetro", def: 70, min: 45, max: 130 },
      { k: "grosor", nombre: "Grosor", def: 6, min: 5, max: 9, paso: 0.5 },
      { k: "aro", nombre: "Ancho del aro", def: 7, min: 6, max: 15 },
      { k: "juego", nombre: "Espacio entre el aro y el disco", def: 0.4, min: 0.3, max: 0.8, paso: 0.05 },
      { k: "liston", nombre: "Ancho del listón", def: 25, min: 10, max: 50 },
    ],
    consejo: "Imprímela acostada, en PLA, con capas de 0.2 mm y sin soportes. Si al sacarla no gira, dale un giro firme con los dedos; si se pegó, sube el espacio 0.1 mm.",
    construir: (p, k) => {
      const T = p.grosor, R = p.diametro / 2, ancho = Math.min(p.aro, R * 0.42), g = Math.max(p.juego, (1.2 * T * T) / (8 * (R - ancho))), r = R - ancho - g, c = Math.min(T / 2 - 1 - 0.42 * p.juego, r * 0.2)
      // dos puntas cónicas de 45° entran en su hueco del aro: giran y no se salen
      const punta = (s: number, base: number, hasta: number, largo: number) => k.mover(k.girar(k.cono(2 * base, 0.02, largo), s > 0 ? -90 : 90, 0, 0), 0, s * (hasta - largo), T / 2)
      const j = p.juego * Math.SQRT2, disco = k.unir(k.cil(2 * r, T, 0, 0, 0, 128), ...[1, -1].map((s) => punta(s, c + g + 0.8, r + g + c, c + g + 0.8)))
      const L = Math.min(p.liston, p.diametro * 0.75) + 1, ojal = k.restar(k.bloque(L + 8, 13, T, -L / 2 - 4, R - 4, 0, 3), k.bloque(L, 4, T + 2, -L / 2, R + 1.5, -1, 1))
      const hueco = c + g + 0.8 + j - g, aro = k.restar(k.unir(k.cil(p.diametro, T, 0, 0, 0, 128), ojal), k.cil(2 * (r + g), T + 2, 0, 0, -1, 128), ...[1, -1].map((s) => punta(s, hueco, r + g + c + j, hueco)))
      const t = k.letras(1.5 * r, 0.75 * r, RELIEVE)
      return k.unir(aro, k.pegarNombre(k.restar(disco, k.restar(k.bloque(4 * R, 4 * R, 40, -2 * R, -2 * R, -20), k.bloque(4 * R, 4 * R, T, -2 * R, -2 * R, 0))), t && k.mover(t, 0, 0, T)))
    },
  },
  {
    id: "trofeo-copa",
    nombre: "Copa con nombre en la base",
    texto: "La copa clásica, hueca, con las asas que quieras y el nombre en la base. Sale en una pieza y sin soportes.",
    categoria: "eventos",
    conNombre: true,
    claves: "trofeo copa campeon premio torneo futbol primer lugar asas nombre",
    params: [
      { k: "alto", nombre: "Alto", def: 170, min: 80, max: 300 },
      { k: "ancho", nombre: "Ancho de la copa", def: 90, min: 40, max: 200 },
      { k: "asas", nombre: "Asas", def: 2, min: 0, max: 4, paso: 1, unidad: "" },
      { k: "pared", nombre: "Pared de la copa", def: 2.4, min: 1.6, max: 6, paso: 0.2 },
    ],
    construir: (p, k) => {
      const H = p.alto, w = p.pared, cuello = Math.max(5, H * 0.04), R = Math.min(p.ancho / 2, cuello + 0.33 * H), rb = Math.max(R * 0.78, H * 0.14, 18), hb = H * 0.17, z1 = H * 0.36, z2 = H * 0.82
      const fuera = (z: number) => cuello + (R - cuello) * suave((z - z1) / (z2 - z1)), niveles = Array.from({ length: 25 }, (_, i) => z1 + ((H - z1) * i) / 24)
      const pie = Array.from({ length: 10 }, (_, i): XY => { const t = i / 9; return [cuello + (rb * 0.8 - cuello) * (1 - t) ** 2, hb + (z1 - hb) * t] })
      const cuerpo = k.revolver([[0, 0], [rb, 0], [rb, hb * 0.86], [rb * 0.86, hb], ...pie, ...niveles.slice(1).map((z): XY => [fuera(z), z]), [0, H]], 96)
      const zf = z1 + (z2 - z1) * 0.3, gruesa = w * 1.4, vacio = k.revolver([[0, zf], ...niveles.filter((z) => z > zf && fuera(z) - gruesa > 0.5).map((z): XY => [fuera(z) - (z < z2 ? gruesa : w), z]), [R - w, H + 1], [0, H + 1]], 96)
      const d = Math.max(4.5, H * 0.032), e = Math.min(R * 0.42, H * 0.12), za = z1 + (z2 - z1) * 0.52, xa = fuera(za) - 1, arriba = Math.min(H - d, z2 + e * 0.4), zc = za + R + e - xa, zb = Math.max(arriba - e, zc)
      // sube a 45°, da la vuelta redonda y regresa a 45°: sale sin soportes
      const ini: XY = [xa + (R + e - xa) * 0.4, za + (zc - za) * 0.4], fin: XY = [R + e * 0.35, zb + e * 0.65], codo: XY[] = Array.from({ length: 11 }, (_, i): XY => { const t = i / 10, u = 1 - t, m = (k: 0 | 1) => u ** 3 * ini[k] + 3 * u * u * t * [R + e, zc][k] + 3 * u * t * t * [R + e, zb][k] + t ** 3 * fin[k]; return [m(0), m(1)] })
      const q: XY[] = [[xa, za], ...codo, [R - w / 2, zb + e]]
      const vara = ([x, z]: XY) => k.mover(k.girar(k.cil(d, d * 1.3, 0, 0, -d * 0.65, 24), 90, 0, 0), x, 0, z)
      const asa = k.unir(...q.slice(1).map((b, i) => k.envolver(vara(q[i]), vara(b)))), n = Math.round(p.asas)
      const copa = k.restar(k.unir(cuerpo, ...Array.from({ length: n }, (_, i) => k.girar(asa, 0, 0, (360 * i) / n))), vacio, k.bloque(9 * R, 9 * R, H, -4.5 * R, -4.5 * R, H))
      // girada para que el nombre quede de frente en la vista
      return k.girar(k.pegarNombre(copa, k.letrasEnPared(() => rb, hb * 0.44, 1.7 * rb, hb * 0.62, RELIEVE)), 0, 0, 45)
    },
  },
  {
    id: "trofeo-espiral",
    nombre: "Copa en espiral con nombre",
    texto: "Una copa moderna que se tuerce mientras sube. Cambia los picos y el giro; si el giro pide soportes, se queda en lo más que se puede imprimir.",
    categoria: "eventos",
    conNombre: true,
    claves: "trofeo espiral moderno torcido copa premio reconocimiento empresa florero",
    params: [
      { k: "alto", nombre: "Alto", def: 180, min: 90, max: 300 },
      { k: "ancho", nombre: "Ancho de la copa", def: 80, min: 40, max: 180 },
      { k: "picos", nombre: "Picos", def: 6, min: 3, max: 12, paso: 1, unidad: "" },
      { k: "giro", nombre: "Giro", def: 150, min: 0, max: 360, unidad: "°" },
      { k: "pared", nombre: "Pared de la copa", def: 3, min: 2, max: 6, paso: 0.2 },
    ],
    construir: (p, k) => {
      const H = p.alto, n = Math.round(p.picos), hb = Math.max(14, H * 0.14), h = H - hb, R = Math.min(p.ancho / 2, h * 0.42), rb = Math.max(R * 0.8, H * 0.15, 18), onda = Math.min(0.13, 1 / n)
      const radio = (t: number) => R * (t < 0.3 ? 0.52 - 0.2 * suave(t / 0.3) : 0.32 + 0.68 * suave((t - 0.3) / 0.7)) / (1 + onda), giro = Math.min((p.giro * Math.PI) / 180, (1.1 * h) / R)
      const perfil = Array.from({ length: n * 16 }, (_, i): XY => { const a = (2 * Math.PI * i) / (n * 16), r = 1 + onda * Math.cos(n * a); return [r * Math.cos(a), r * Math.sin(a)] })
      const cuerpo = k.deformar(k.extruir(perfil, h + 1, 0, 1, hb - 1, 60), (v) => { const t = Math.max(0, (v[2] - hb) / h), r = radio(t), a = giro * t, x = v[0], y = v[1]; v[0] = r * (x * Math.cos(a) - y * Math.sin(a)); v[1] = r * (x * Math.sin(a) + y * Math.cos(a)) })
      const dentro = (t: number) => radio(t) * (1 - onda) - p.pared * 1.25, ts = Array.from({ length: 24 }, (_, i) => 0.45 + (0.55 * i) / 23).filter((t) => dentro(t) > 1), piso = hb + h * ts[0]
      const vacio = k.revolver([[0, piso], ...ts.map((t): XY => [dentro(t), hb + h * t]), [dentro(1), H + 1], [0, H + 1]], 96)
      const base = k.revolver([[0, 0], [rb, 0], [rb, hb * 0.84], [rb - hb * 0.16, hb], [0, hb]], 96)
      // girada para que el nombre quede de frente en la vista
      return k.girar(k.pegarNombre(k.unir(base, k.restar(cuerpo, vacio)), k.letrasEnPared(() => rb, hb * 0.43, 1.7 * rb, hb * 0.6, RELIEVE)), 0, 0, 45)
    },
  },
  {
    id: "trofeo-lugar",
    nombre: "Trofeo de primer, segundo o tercer lugar",
    texto: "El número grande sobre su base con el nombre. Imprime los tres para el podio completo.",
    categoria: "eventos",
    conNombre: true,
    claves: "trofeo numero uno dos tres primer segundo tercer lugar podio premio torneo",
    params: [
      { k: "lugar", nombre: "Lugar", def: 1, min: 1, max: 3, paso: 1, unidad: "" },
      { k: "alto", nombre: "Alto del número", def: 110, min: 50, max: 220 },
      { k: "grosor", nombre: "Grosor del número", def: 20, min: 8, max: 45 },
      { k: "base", nombre: "Alto de la base", def: 28, min: 18, max: 60 },
    ],
    consejo: "Se imprime acostado, como sale en la vista, sin soportes. En PLA dorado, plateado o cobre se ve de premiación.",
    construir: (p, k) => {
      const A = p.alto, d = A * 0.2, s = A - d, W = A * 0.95 + 14, fondo = Math.max(p.grosor + 14, A * 0.34), y = d / 2 - 1.5
      const num = k.unir(...NUMEROS[Math.round(p.lugar)].map((q) => trazo(k, q.map(([a, b]): XY => [(a - (Math.round(p.lugar) === 3 ? 0.34 : 0.37)) * s, y + b * s]), d, p.grosor)))
      return conPlaca(k, k.unir(num, pedestal(k, W, p.base, fondo)), W, p.base, fondo)
    },
  },
  {
    id: "trofeo-estrella",
    nombre: "Trofeo de estrella con nombre",
    texto: "Estrella con facetas sobre su base, con el nombre al frente. Para premiar en la escuela o en la empresa.",
    categoria: "eventos",
    conNombre: true,
    claves: "trofeo estrella reconocimiento empleado del mes escuela premio facetas",
    params: [
      { k: "ancho", nombre: "Ancho de la estrella", def: 110, min: 50, max: 220 },
      { k: "grosor", nombre: "Relieve de la estrella", def: 16, min: 6, max: 40 },
      { k: "picos", nombre: "Picos", def: 5, min: 5, max: 9, paso: 1, unidad: "" },
      { k: "base", nombre: "Alto de la base", def: 28, min: 18, max: 60 },
    ],
    consejo: "Se imprime acostado, como sale en la vista, sin soportes. En PLA dorado, plateado o cobre se ve de premiación.",
    construir: (p, k) => {
      const R = p.ancho / 2, n = Math.round(p.picos), placa = 5, W = p.ancho * 0.9, fondo = Math.max(24, p.ancho * 0.36), cy = R * 0.98
      const pts = Array.from({ length: 2 * n }, (_, i): XY => { const a = Math.PI / 2 + (i * Math.PI) / n, r = i % 2 ? R * (n === 5 ? 0.45 : 0.6) : R; return [r * Math.cos(a), r * Math.sin(a)] })
      const estrella = k.mover(k.unir(k.extruir(pts, placa), k.extruir(pts, p.grosor, 0, 0.03, placa - 0.01)), 0, cy, 0)
      const cuello = k.extruir([[-W * 0.3, -2], [W * 0.3, -2], [W * 0.14, cy * 0.75], [-W * 0.14, cy * 0.75]], placa + 3)
      return conPlaca(k, k.unir(estrella, cuello, pedestal(k, W, p.base, fondo)), W, p.base, fondo)
    },
  },
]
