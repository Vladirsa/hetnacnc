// Juguetes y juegos de mesa, segunda tanda (27 dic 2026, pedido de Vlado): serpiente articulada,
// caja para mazo con contador, bases y losetas para miniaturas y silbato. Mismo contrato que
// modelos3d.ts: todo sale apoyado en Z = 0 y sin soportes. Lo que se mueve se imprime ya armado:
// cada parte es un cuerpo aparte, separado de su vecino por la holgura. Nadie ha impreso estas
// piezas todavía: las medidas de fábrica son un punto de partida.
import type { Kit, Modelo3D } from "./modelos3d"
import { RAD, RELIEVE, type S, type XY, circulo, corrediza, cuadrado, ex, lote, ojo, palitos, piezas } from "./modelos3dApoyo"
import { deLista } from "./paramModelo"

/**
 * Eje con cinturón: un cilindro de radio `r` y alto `T` con un bordo a 45° a media altura. Con
 * `g` da su hueco, con esa holgura: el eje gira adentro y el cinturón no lo deja salir.
 */
const cinturon = (k: Kit, r: number, T: number, h: number, g = 0): S => {
  const e = g * (Math.SQRT2 - 1)
  return g
    ? k.revolver([[0, -1], [r + g, -1], [r + g, T / 2 - h - e], [r + h + g * Math.SQRT2, T / 2], [r + g, T / 2 + h + e], [r + g, T + 1], [0, T + 1]], 72)
    : k.revolver([[0, 0], [r, 0], [r, T / 2 - h], [r + h, T / 2], [r, T / 2 + h], [r, T], [0, T]], 72)
}

/** Las medidas de la serpiente y dónde queda cada eslabón en la cama (las usa también su prueba). */
export function medidasSerpiente(p: Record<string, number>) {
  const n = Math.round(p.eslabones), W = p.ancho, g = p.holgura, T = Math.min(10, Math.max(6, W / 2)), h = 1.2
  const r1 = 0.17 * W, a = Math.max(1.1, 0.075 * W), sep = Math.max(0.8, 2 * g), cav = r1 + h + g * Math.SQRT2, paso = W / 2 + sep + cav + 2
  // la boca del eslabón es más angosta que el eje (no se zafa) y deja que el cuello gire a los lados
  const boca = Math.min(55, Math.asin(Math.min((r1 - 0.15) / (r1 + g), (r1 + h - 0.3) / cav)) / RAD - 1), tope = boca - Math.asin(a / (r1 + g)) / RAD
  // sale enroscada para caber en la cama, sin acercar el cuello a la boca más que la holgura
  const giro = Math.max(0, Math.min(15, boca - Math.asin((a + g) / (r1 + g)) / RAD - 1, 270 / (n - 1)))
  const origen: XY[] = [[0, 0]], rumbo: number[] = [0]
  for (let i = 1; i < n; i++) {
    const [x, y] = origen[i - 1], t = rumbo[i - 1] * RAD
    origen.push([x + paso * Math.cos(t), y + paso * Math.sin(t)])
    rumbo.push(rumbo[i - 1] + giro)
  }
  return { n, W, g, T, h, r1, a, sep, cav, paso, boca, tope, giro, origen, rumbo, xf: paso - W / 2 }
}

export const MODELOS_JUGUETES: Modelo3D[] = [
  {
    id: "serpiente-articulada",
    nombre: "Serpiente articulada con nombre",
    texto: "Sale de la impresora ya armada: cada eslabón gira en el siguiente y la serpiente se menea en tu mano. Lleva el nombre en la cabeza.",
    categoria: "detalles",
    conNombre: true,
    largoNombre: 10,
    claves: "serpiente vibora articulada flexible flexi print in place impresa armada eslabones juguete antiestres nombre regalo",
    params: [
      { k: "eslabones", nombre: "Eslabones", def: 10, min: 4, max: 20, paso: 1, unidad: "" },
      { k: "ancho", nombre: "Ancho del cuerpo", def: 16, min: 12, max: 22 },
      { k: "holgura", nombre: "Holgura entre eslabones", def: 0.4, min: 0.3, max: 0.6, paso: 0.05 },
    ],
    consejo: "Imprímela como sale en la vista, en PLA con capas de 0.2 mm, sin soportes y sin balsa: la primera capa no debe quedar aplastada. Al sacarla, dobla cada eslabón con cuidado para soltarlo; si salen pegados, sube la holgura 0.1 mm e imprímela otra vez. Trae piezas chicas que se pueden zafar: no es para menores de 3 años.",
    construir: (p, k) => {
      const { n, W, g, T, h, r1, a, sep, paso, boca, origen, rumbo, xf } = medidasSerpiente(p)
      // cada disco con la orilla de arriba matada
      const disco = (d: number, x: number, y: number): S[] => [k.cil(d, T - 1, x, y, 0, 48), k.cil(d - 2, T, x, y, 0, 48)]
      const frente = [1, -1].flatMap((s) => disco(5, xf - 2.5, s * (W / 2 - 2.5)))
      const cuna = ex(k, [[0, 0], [-2 * W * Math.cos(boca * RAD), 2 * W * Math.sin(boca * RAD)], [-3 * W, 0], [-2 * W * Math.cos(boca * RAD), -2 * W * Math.sin(boca * RAD)]], T + 2, -1)
      const eslabon = (i: number): S => {
        const cola = i === 0, cabeza = i === n - 1
        let s: S = cabeza ? k.envolver(...disco(W, 0, 0), ...disco(1.32 * W, W, 0), ...disco(0.84 * W, 2.3 * W, 0)) : k.restar(k.envolver(...(cola ? disco(0.3 * W, xf - 1.9 * W, 0) : disco(W, 0, 0)), ...frente), k.cil(W + 2 * sep, T + 2, paso, 0, -1, 96))
        // atrás, el hueco donde gira el eje del eslabón anterior; adelante, su propio eje con cuello
        if (!cola) s = k.restar(s, cinturon(k, r1, T, h, g), cuna)
        if (!cabeza) s = k.unir(s, k.bloque(W / 2 + sep + 1, 2 * a, T, xf - sep - 1, -a, 0), k.mover(cinturon(k, r1, T, h), paso, 0, 0))
        if (cabeza) {
          const ojos = k.unir(...[1, -1].map((q) => k.cil(0.2 * W, 1.4, 2.05 * W, q * 0.25 * W, T - 0.2, 24))), x0 = r1 + h + 2.5, x1 = 1.9 * W, t = k.letras(x1 - x0, 0.78 * W, RELIEVE)
          s = k.pegarNombre(k.unir(s, ojos), t && k.mover(t, (x0 + x1) / 2, 0, T))
        }
        return k.mover(k.girar(s, 0, 0, rumbo[i]), origen[i][0], origen[i][1], 0)
      }
      // girada para que la cabeza (y el nombre) queden derechos en la vista
      return k.girar(k.unir(...Array.from({ length: n }, (_, i) => eslabon(i))), 0, 0, -rumbo[n - 1])
    },
  },
  {
    id: "caja-mazo-contador",
    nombre: "Caja para mazo con contador de puntos",
    texto: "Guarda tu mazo con todo y fundas. La tapa corre en su riel y trae dos ruedas del 0 al 9 para llevar la cuenta de los puntos, de 0 a 99, y tu nombre.",
    categoria: "juegos",
    conNombre: true,
    claves: "caja mazo cartas deck box baraja naipes coleccionables contador puntos vida life counter tapa corrediza nombre",
    params: [
      { k: "ancho", nombre: "Ancho de la carta", def: 67, min: 56, max: 95, paso: 0.5 },
      { k: "largo", nombre: "Largo de la carta", def: 92, min: 80, max: 130, paso: 0.5 },
      { k: "cartas", nombre: "Cartas", def: 60, min: 20, max: 110, paso: 1, unidad: "" },
      { k: "grosor10", nombre: "Grosor de 10 cartas juntas", def: 6, min: 3, max: 9, paso: 0.5 },
    ],
    consejo: "Mide tus cartas con todo y fundas, y aprieta 10 juntas para medir su grosor. Imprime la caja y la tapa como salen en la vista, con capas de 0.2 mm y sin soportes: las ruedas salen ya puestas en la tapa. Dales un giro firme para soltarlas. Si la tapa entra muy justa, lija sus orillas.",
    construir: (p, k) => {
      const W = p.ancho + 1.5, L = p.largo + 1.5, alto = (p.cartas * p.grosor10) / 10 + 2, w = 4.4, T = 4, piso = 2, zc = piso + alto, Wo = W + 2 * w, g = 0.35, hb = 1
      const c = corrediza(k, { W, L, zc, w, T })
      // muesca al frente para sacar las cartas con el dedo
      const dedo = k.mover(k.girar(k.cil(2 * Math.min(11, alto * 0.6), w + 2, 0, 0, -1), -90, 0, 0), Wo / 2, 0, zc)
      const caja = k.unir(k.restar(k.bloque(Wo, L + 2 * w, zc + T, 0, 0, 0, 3), k.bloque(W, L, alto + 1, w, w, piso), c.canal, dedo), c.topes)
      // dos ruedas del 0 al 9 que giran dentro de la tapa; una flecha dice cuál número cuenta
      const R = Math.min(15, (W - 0.6 - 9 - 4 * (hb + 0.5)) / 4), hd = Math.min(6, 0.42 * R), rd = R - 0.8 - hd / 2, yd = w + L - 7.3 - R - hb - 0.5
      const rueda = (x: number): { rueda: S; hueco: S; flecha: S } => ({
        rueda: k.unir(k.mover(cinturon(k, R, T, hb), x, yd, 0), k.cil(1.6 * (rd - hd / 2 - 1), 3, x, yd, T - 0.1, 8), ...Array.from({ length: 10 }, (_, i) => { const t = (90 + 36 * i) * RAD; return k.mover(k.girar(palitos(k, i, hd, 0.8, T - 0.1), 0, 0, 36 * i), x + rd * Math.cos(t), yd + rd * Math.sin(t), 0) })),
        hueco: k.mover(cinturon(k, R, T, hb, g), x, yd, 0),
        flecha: ex(k, [[x - 2, yd + R + hb + 4.3], [x, yd + R + hb + 1.3], [x + 2, yd + R + hb + 4.3]], 0.8, T - 0.1),
      })
      const ruedas = [-1, 1].map((s) => rueda(Wo / 2 + s * (R + hb + 2))), y1 = yd - R - hb - 4
      const agarre = [4, 6.5, 9].map((y) => k.bloque(24, 1.2, 0.9, Wo / 2 - 12, y, T - 0.1)), t = k.letras(W - 12, y1 - 13, RELIEVE + 0.1)
      const tapa = k.pegarNombre(k.unir(k.restar(c.tapa, ...ruedas.map((r) => r.hueco)), ...ruedas.map((r) => r.flecha), ...agarre), t && k.mover(t, Wo / 2, (13 + y1) / 2, T - 0.1))
      return k.unir(caja, k.mover(k.unir(tapa, ...ruedas.map((r) => r.rueda)), Wo + 6, 0, 0))
    },
  },
  {
    id: "bases-miniaturas",
    nombre: "Bases para miniaturas",
    texto: "Bases redondas, hexagonales o cuadradas para tus miniaturas, varias a la vez. Lisas para pegar la figura, o con ranura para las que traen pestaña, y con hueco para imán si lo quieres.",
    categoria: "juegos",
    claves: "bases miniaturas figuras wargame rol peanas base redonda hexagonal cuadrada ranura iman lote",
    params: [
      deLista("forma", "Forma", ["Redonda", "Hexagonal", "Cuadrada"]),
      { k: "diametro", nombre: "Diámetro (o medida entre caras)", def: 25, min: 20, max: 80 },
      { k: "alto", nombre: "Alto", def: 3.2, min: 2.4, max: 6, paso: 0.2 },
      deLista("tapa", "Arriba", ["Lisa", "Con ranura para la pestaña"]),
      { k: "ranura", nombre: "Ancho de la ranura", def: 2, min: 1, max: 4, paso: 0.1 },
      { k: "iman", nombre: "Hueco para imán abajo (0 = sin)", def: 0, min: 0, max: 10, paso: 0.5 },
      piezas(6, 20),
    ],
    consejo: "Imprímelas como salen en la vista, con capas de 0.16 a 0.2 mm y sin soportes; el hueco del imán sale de puente. Mide tu imán y la pestaña de tu figura antes, e imprime una sola para probar. Son piezas chicas: no son para menores de 3 años.",
    construir: (p, k) => {
      const R = p.diametro / 2, H = p.alto, mata = 0.4 * H, forma: XY[] = p.forma === 0 ? circulo(R, 72) : p.forma === 1 ? circulo(R / Math.cos(Math.PI / 6), 6) : cuadrado(R, 1.5)
      const cortes: S[] = [], libre = p.tapa ? R - mata - p.ranura / 2 - 2.4 : 2 * (R - mata) - 3, iman = Math.min(p.iman, libre)
      if (p.tapa) cortes.push(k.bloque(2 * (R - mata) - 5, p.ranura, H + 2, -(R - mata) + 2.5, -p.ranura / 2, -1, p.ranura * 0.45))
      // el imán va al centro; si hay ranura, a un lado de ella
      if (iman >= 2) cortes.push(k.cil(iman + 0.2, Math.min(2.2, H - 1) + 1, 0, p.tapa ? p.ranura / 2 + 1.2 + iman / 2 : 0, -1))
      return lote(k, k.restar(ex(k, forma, H, 0, (R - mata) / R), ...cortes), Math.round(p.piezas))
    },
  },
  {
    id: "losetas-hexagonales",
    nombre: "Losetas hexagonales que embonan",
    texto: "Losetas de terreno para armar tu mapa: tres lados traen pestaña y tres traen su hueco, así cada una se traba con las de junto y el tablero no se desbarata.",
    categoria: "juegos",
    claves: "losetas hexagonales hexagonos terreno mapa tablero modular wargame rol embonan rompecabezas tiles hex",
    params: [
      { k: "caras", nombre: "Medida entre caras", def: 50, min: 30, max: 100 },
      { k: "alto", nombre: "Alto", def: 4, min: 2.4, max: 10, paso: 0.2 },
      { k: "holgura", nombre: "Holgura entre losetas", def: 0.2, min: 0.1, max: 0.4, paso: 0.05 },
      deLista("orilla", "Arriba", ["Lisa", "Con la orilla marcada"]),
      piezas(4, 12),
    ],
    consejo: "Imprímelas como salen en la vista, sin soportes. Se arman dejándolas caer desde arriba, todas viendo hacia el mismo lado. Imprime dos primero y pruébalas: si entran muy justas, sube la holgura 0.05 mm.",
    construir: (p, k) => {
      const F = p.caras, H = p.alto, g = p.holgura, a = F / 2, wb = 0.1 * F, wt = 0.15 * F, D = 0.11 * F, m = (wt - wb) / D, s = Math.sqrt(1 + m * m)
      // cola de milano: más ancha en la punta que en el cuello, para que la vecina no se salga de lado
      const cola: XY[] = [[a - g / 2 - 0.4, -(wb - 0.4 * m)], [a + D, -wt], [a + D, wt], [a - g / 2 - 0.4, wb - 0.4 * m]]
      const nido: XY[] = [[a + 0.5, -(wb + g * s - 0.5 * m)], [a - D - g, -(wt + g * s + g * m)], [a - D - g, wt + g * s + g * m], [a + 0.5, wb + g * s - 0.5 * m]]
      const lado = (q: XY[], i: number, alto = H, z0 = 0) => k.girar(ex(k, q, alto, z0), 0, 0, 30 + 60 * i)
      const hex = (r: number, alto: number, z0: number) => k.cil((2 * r) / Math.cos(Math.PI / 6), alto, 0, 0, z0, 6)
      const cortes = [1, 3, 5].map((i) => lado(nido, i, H + 2, -1))
      if (p.orilla) cortes.push(k.restar(hex(a - 2.5, 1, H - 0.6), hex(a - 3.5, 2, H - 1)))
      return lote(k, k.restar(k.unir(hex(a - g / 2, H, 0), ...[0, 2, 4].map((i) => lado(cola, i))), ...cortes), Math.round(p.piezas))
    },
  },
  {
    id: "silbato-nombre",
    nombre: "Silbato con nombre",
    texto: "Silbato sin bolita, de una sola pieza, con ojo para el cordón y tu nombre en la cara. Para el entrenador, la mochila o el llavero.",
    categoria: "detalles",
    conNombre: true,
    largoNombre: 10,
    claves: "silbato pito arbitro entrenador deporte emergencia campamento cordon nombre regalo whistle",
    params: [
      { k: "camara", nombre: "Diámetro de la cámara", def: 18, min: 14, max: 24 },
      { k: "boquilla", nombre: "Largo de la boquilla", def: 26, min: 18, max: 36 },
      { k: "ancho", nombre: "Ancho del canal de aire", def: 9, min: 7, max: 12 },
    ],
    consejo: "Imprímelo acostado, como sale en la vista, en PLA o PETG con capas de 0.2 mm y sin soportes: la cámara cierra con un techo inclinado. Quita los hilos de la ventana con una navaja: el filo debe quedar limpio. Pruébalo: si no suena, limpia otra vez el filo y el canal de aire. Una cámara más grande da un tono más grave. Lávalo antes de usarlo. Es una pieza chica: no es para menores de 3 años.",
    construir: (p, k) => {
      const { rc, uw, hw, t, lv, piso, hs, techo, W, cx, cy } = medidasSilbato(p)
      const o = ojo(k, cx + rc + t + 4.6, cy, cx + rc + t + 1.5, cy, 4)
      const cuerpo = k.unir(k.envolver(k.bloque(uw, hw + 2 * t, W, 0, -t, 0), k.cil(2 * (rc + t), W, cx, cy, 0, 96)), o.mas)
      // el aire entra por el canal, cruza la ventana y lo parte el filo; abajo queda la cámara redonda
      const camara = k.unir(k.cil(2 * rc, hs + 0.01, cx, cy, piso, 96), k.cono(2 * rc, 2 * (rc - techo), techo, cx, cy, piso + hs))
      const ventana = ex(k, [[uw, 0], [uw + lv, hw / 2], [uw + lv + 6 / Math.tan(25 * RAD), hw / 2 + 6], [uw, hw / 2 + 6]], hs, piso)
      const silbato = k.restar(cuerpo, camara, k.bloque(uw + 1.6, hw, hs, -1, 0, piso), ventana, o.hoyo)
      // el nombre va en la cara de arriba, entre la boquilla y la cámara
      const x0 = 0.5 * uw, x1 = cx + 0.7 * rc, abajo = -t - (x0 / cx) * (rc - cy) + 1.2, n = k.letras(x1 - x0, -0.2 - abajo, RELIEVE)
      return k.pegarNombre(silbato, n && k.mover(n, (x0 + x1) / 2, (abajo - 0.2) / 2, W))
    },
  },
]

/** Las medidas del silbato (las usa también su prueba): el canal corre por y de 0 a `hw` y la cámara queda en (cx, cy). */
export function medidasSilbato(p: Record<string, number>) {
  const rc = p.camara / 2, uw = p.boquilla, hw = 1.5, t = 1.8, lv = Math.max(4, 0.5 * rc), piso = 1.6, hs = p.ancho, techo = rc - 4, W = piso + hs + techo + piso
  // la cámara pasa por el fin del piso del canal y por el filo, que queda a media altura del chorro
  const c = Math.hypot(lv, hw / 2), m = Math.sqrt(rc * rc - (c * c) / 4)
  return { rc, uw, hw, t, lv, piso, hs, techo, W, cx: uw + lv / 2 + ((hw / 2) * m) / c, cy: hw / 4 - (lv * m) / c }
}
