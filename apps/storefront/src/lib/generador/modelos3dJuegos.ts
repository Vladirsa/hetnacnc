// Juegos de mesa y videojuegos para imprimir (27 dic 2026, pedido de Vlado). Mismo contrato que
// modelos3d.ts: todo sale apoyado en Z = 0 y sin soportes; el nombre va en relieve (kit.letras).
// Nadie ha impreso estas piezas todavía: las medidas de fábrica son un punto de partida.
import type { Kit, Modelo3D, ParamModelo } from "./modelos3d"
import { RELIEVE, type S, type XY, alFrente, arco, atril, cinta, deCostado, deFrente, ex, lote, ojo } from "./modelos3dApoyo"

const piezas = (def: number, max = 12): ParamModelo => ({ k: "piezas", nombre: "Piezas iguales", def, min: 1, max, paso: 1, unidad: "" })
/** Cono acostado a lo largo de Y: la base en s·(hasta − largo) y la punta en s·hasta, a media altura. */
const punta = (k: Kit, s: number, base: number, hasta: number, largo: number, z: number): S => k.mover(k.girar(k.cono(2 * base, 0.02, largo), s > 0 ? -90 : 90, 0, 0), 0, s * (hasta - largo), z)

export const MODELOS_JUEGOS: Modelo3D[] = [
  {
    id: "torre-dados",
    nombre: "Torre de dados con nombre",
    texto: "Sueltas los dados por arriba, rebotan en las rampas y salen por la puerta. Una sola pieza, con tu nombre al frente.",
    categoria: "juegos",
    conNombre: true,
    claves: "torre dados dice tower rol juegos de mesa rampas tirar dados nombre regalo",
    params: [
      { k: "dado", nombre: "Tamaño del dado", def: 16, min: 12, max: 20 },
      { k: "rampas", nombre: "Rampas", def: 3, min: 2, max: 4, paso: 1, unidad: "" },
    ],
    consejo: "Imprímela parada, como sale en la vista, con 3 perímetros y sin soportes: las rampas van a 45°. Revisa que el alto quepa en tu impresora antes de mandarla.",
    construir: (p, k) => {
      const d = p.dado, n = Math.round(p.rampas), w = 2.4, a = 3 * d, b = 3.2 * d, W = a + 2 * w, D = b + 2 * w, L = 1.4 * d, paso = 2.1 * d, piso = 2, puerta = 1.7 * d
      const pico = piso + puerta + a / 2, z0 = Math.max(4.05 * d + 4.8, pico + 6), H = z0 + (n - 1) * paso + 0.8 * d, grueso = 3
      const tubo = k.restar(k.unir(k.bloque(W, D, H, 0, 0, 0, 3), k.bloque(W + 16, D + 16, piso, -8, -8, 0, 6)), k.bloque(a, b, H, w, w, piso))
      // la de más abajo sale de la pared del frente; las demás se alternan
      const rampa = (j: number): S => {
        const z = z0 + j * paso, y = (v: number) => (j % 2 ? D - v : v)
        return deCostado(k, [[y(w - 0.5), z - grueso], [y(w + L), z - L - grueso], [y(w + L), z - L], [y(w - 0.5), z]], a + 1, w - 0.5)
      }
      // la última baja suave hasta la puerta y saca el dado
      const salida = deCostado(k, [[0, 0], [D - w + 0.5, 0], [D - w + 0.5, piso + b * 0.47], [0, piso]], a + 1, w - 0.5)
      const hueco = deFrente(k, [[w, piso], [W - w, piso], [W - w, piso + puerta], [W / 2, pico], [w, piso + puerta]], w + 2, -1)
      const torre = k.unir(k.restar(tubo, hueco), salida, ...Array.from({ length: n }, (_, j) => rampa(j)))
      return alFrente(k, torre, W - 8, Math.min(H - pico - 8, W * 0.45), W / 2, (pico + H) / 2)
    },
  },
  {
    id: "bandeja-dados",
    nombre: "Bandeja para dados con nombre",
    texto: "Para tirar los dados sin que rueden por toda la mesa, con tu nombre al frente.",
    categoria: "juegos",
    conNombre: true,
    claves: "bandeja charola dados dice tray rol juegos de mesa nombre regalo",
    params: [
      { k: "ancho", nombre: "Ancho", def: 160, min: 110, max: 250 },
      { k: "fondo", nombre: "Fondo", def: 120, min: 80, max: 220 },
      { k: "alto", nombre: "Alto", def: 26, min: 18, max: 45 },
    ],
    consejo: "Imprímela como sale en la vista, con 3 perímetros y sin soportes. Si quieres que los dados suenen menos, pégale fieltro en el fondo.",
    construir: (p, k) => {
      const W = p.ancho, F = p.fondo, H = p.alto, w = 3
      return alFrente(k, k.restar(k.bloque(W, F, H, 0, 0, 0, 12), k.bloque(W - 2 * w, F - 2 * w, H, w, w, 2.4, 12 - w)), W - 40, H * 0.62, W / 2, H / 2)
    },
  },
  {
    id: "porta-barajas",
    nombre: "Porta barajas con nombre",
    texto: "Las cartas para robar y las de descarte, cada pila en su lugar. Por atrás tiene muescas para sacarlas con el dedo.",
    categoria: "juegos",
    conNombre: true,
    claves: "porta barajas cartas naipes mazo descarte pila deck holder juegos de mesa nombre",
    params: [
      { k: "ancho", nombre: "Ancho de la carta", def: 64, min: 40, max: 95, paso: 0.5 },
      { k: "largo", nombre: "Largo de la carta", def: 89, min: 60, max: 130, paso: 0.5 },
      { k: "mazo", nombre: "Alto de la pila", def: 20, min: 12, max: 60 },
      { k: "pilas", nombre: "Pilas", def: 2, min: 1, max: 4, paso: 1, unidad: "" },
    ],
    consejo: "Mide tus cartas con todo y fundas. Imprímelo como sale en la vista, con 3 perímetros y sin soportes.",
    construir: (p, k) => {
      const n = Math.round(p.pilas), cw = p.ancho + 1.5, cl = p.largo + 1.5, w = 2.4, H = p.mazo + 2, W = n * cw + (n + 1) * w, F = cl + 2 * w
      const x = (i: number) => w + i * (cw + w)
      const huecos = Array.from({ length: n }, (_, i) => [k.bloque(cw, cl, H, x(i), w, 2), k.bloque(24, w + 2, H, x(i) + cw / 2 - 12, F - w - 1, 2), k.cil(24, 4, x(i) + cw / 2, F - w, -1)]).flat()
      return alFrente(k, k.restar(k.bloque(W, F, H, 0, 0, 0, 3), ...huecos), W - 12, H * 0.62, W / 2, H / 2)
    },
  },
  {
    id: "atril-cartas",
    nombre: "Atril para tu mano de cartas",
    texto: "Detiene tus cartas paradas para que no tengas que cargarlas: para niños, manos cansadas o partidas largas.",
    categoria: "juegos",
    conNombre: true,
    claves: "atril cartas mano naipes soporte sostener cartas niños adultos mayores card holder nombre",
    params: [
      { k: "largo", nombre: "Largo", def: 220, min: 120, max: 300 },
      { k: "filas", nombre: "Filas de cartas", def: 2, min: 1, max: 3, paso: 1, unidad: "" },
      { k: "ranura", nombre: "Ancho de la ranura", def: 2.5, min: 1.5, max: 5, paso: 0.5 },
    ],
    consejo: "Imprímelo como sale en la vista, con 3 perímetros y sin soportes. Si tus cartas llevan funda, abre la ranura medio milímetro.",
    construir: (p, k) => {
      const L = p.largo, n = Math.round(p.filas), dy = 14, D = n * dy + 4, alto = (j: number) => 14 + j * 9
      const cuerpo = k.unir(...Array.from({ length: n }, (_, j) => k.bloque(L, D - j * dy, alto(j), 0, j * dy, 0)))
      // cada ranura se inclina 12° hacia atrás para que las cartas se recarguen
      const ranura = (j: number) => k.mover(k.girar(k.bloque(L + 2, p.ranura, 24, -1, 0, 0), -12, 0, 0), 0, j * dy + 5.5, alto(j) - 9)
      return alFrente(k, k.restar(cuerpo, ...Array.from({ length: n }, (_, j) => ranura(j))), L - 12, 9, L / 2, 7)
    },
  },
  {
    id: "spinner-nombre",
    nombre: "Spinner antiestrés con nombre",
    texto: "Gira entre los dedos sobre un balero 608, el de las patinetas. Lleva tu nombre en cada brazo y dos tapas para sostenerlo.",
    categoria: "juegos",
    conNombre: true,
    claves: "spinner fidget antiestres girar balero 608 juguete nombre regalo",
    params: [
      { k: "largo", nombre: "Largo de punta a punta", def: 84, min: 64, max: 120 },
      { k: "brazos", nombre: "Brazos", def: 2, min: 2, max: 3, paso: 1, unidad: "" },
      { k: "holgura", nombre: "Holgura del balero", def: 0.1, min: 0, max: 0.4, paso: 0.05 },
    ],
    consejo: "Necesitas un balero 608 (22 × 7 mm) que entra a presión; si queda flojo, baja la holgura o ponle una gota de pegamento. Imprime todo acostado, sin soportes. Trae piezas chicas: no es para menores de 3 años.",
    construir: (p, k) => {
      const n = Math.round(p.brazos), R = p.largo / 2, T = 7, rc = 15, re = 11, giro = n === 2 ? 0 : 90
      const brazo = (i: number) => k.girar(k.envolver(k.cil(24, T), k.cil(2 * re, T, R - re, 0)), 0, 0, giro + (360 * i) / n)
      const cuerpo = k.restar(k.unir(k.cil(2 * rc, T), ...Array.from({ length: n }, (_, i) => brazo(i))), k.barreno(22 + p.holgura, T))
      const t = k.letras(R - rc - 5, 13, RELIEVE)
      const letras = t && k.unir(...Array.from({ length: n }, (_, i) => k.girar(k.mover(t, (rc + R - 2) / 2, 0, T), 0, 0, giro + (360 * i) / n)))
      // las tapas entran en el hoyo de 8 mm del balero, una por cada lado
      const tapa = (y: number) => k.unir(k.cil(20, 2, R + 14, y), k.cil(11.5, 0.6, R + 14, y, 2), k.cil(7.9, 3.2, R + 14, y, 2.6))
      return k.unir(k.pegarNombre(cuerpo, letras), tapa(-11.5), tapa(11.5))
    },
  },
  {
    id: "llavero-giratorio",
    nombre: "Llavero giratorio con nombre",
    texto: "Un aro con un disco adentro que da vueltas con tu nombre. Sale armado de la impresora, sin pegar nada.",
    categoria: "juegos",
    conNombre: true,
    claves: "llavero giratorio spinner gira antiestres fidget nombre recuerdo regalo",
    params: [
      { k: "diametro", nombre: "Diámetro", def: 44, min: 36, max: 70 },
      { k: "grosor", nombre: "Grosor", def: 5, min: 5, max: 8, paso: 0.5 },
      { k: "juego", nombre: "Espacio entre el aro y el disco", def: 0.4, min: 0.3, max: 0.8, paso: 0.05 },
      piezas(1),
    ],
    consejo: "Imprímelo acostado, con capas de 0.2 mm y sin soportes. Si al sacarlo no gira, dale un giro firme con los dedos; si se pegó, sube el espacio 0.1 mm. Trae piezas chicas: no es para menores de 3 años.",
    construir: (p, k) => {
      const T = p.grosor, R = p.diametro / 2, ancho = Math.max(5.5, R * 0.27), g = Math.max(p.juego, (1.2 * T * T) / (8 * (R - ancho))), r = R - ancho - g, c = Math.min(T / 2 - 1 - 0.42 * p.juego, r * 0.2), j = p.juego * Math.SQRT2
      // dos puntas cónicas de 45° entran en su hueco del aro: el disco gira y no se sale
      const capa = k.restar(k.bloque(4 * R, 4 * R, 40, -2 * R, -2 * R, -20), k.bloque(4 * R, 4 * R, T, -2 * R, -2 * R, 0))
      const disco = k.girar(k.restar(k.unir(k.cil(2 * r, T, 0, 0, 0, 96), ...[1, -1].map((s) => punta(k, s, c + g + 0.8, r + g + c, c + g + 0.8, T / 2))), capa), 0, 0, 90)
      const hueco = c + g + 0.8 + j - g, o = ojo(k, 0, R + 3.4, 0, R - 2, T)
      const aro = k.restar(k.unir(k.cil(2 * R, T, 0, 0, 0, 96), o.mas), k.cil(2 * (r + g), T + 2, 0, 0, -1, 96), k.girar(k.unir(...[1, -1].map((s) => punta(k, s, hueco, r + g + c + j, hueco, T / 2))), 0, 0, 90), o.hoyo)
      const t = k.letras(1.5 * r, 0.75 * r, RELIEVE)
      return lote(k, k.unir(aro, k.pegarNombre(disco, t && k.mover(t, 0, 0, T))), Math.round(p.piezas))
    },
  },
  {
    id: "soporte-consola",
    nombre: "Soporte para consola portátil con nombre",
    texto: "La consola se para inclinada, con los mandos libres a los lados y paso para el cable de carga. Lleva tu nombre al frente.",
    categoria: "juegos",
    conNombre: true,
    claves: "soporte base consola portatil videojuegos gamer cargar stand dock nombre",
    params: [
      { k: "ancho", nombre: "Ancho (lo que hay entre los mandos)", def: 150, min: 90, max: 240 },
      { k: "grosor", nombre: "Grosor de la consola", def: 22, min: 12, max: 45 },
      { k: "angulo", nombre: "Inclinación", def: 68, min: 55, max: 78, unidad: "°" },
      { k: "alto", nombre: "Largo del respaldo", def: 70, min: 45, max: 120 },
      { k: "repisa", nombre: "Alto de la repisa", def: 30, min: 20, max: 50 },
      { k: "cable", nombre: "Paso del cable (0 = sin)", def: 16, min: 0, max: 24 },
    ],
    consejo: "Mide tu consola antes: cambia de un modelo a otro. Imprímelo parado, como sale en la vista, sin soportes, y ponle gomitas abajo.",
    construir: (p, k) => alFrente(k, atril(k, { W: p.ancho, hueco: p.grosor, angulo: p.angulo, largo: p.alto, repisa: p.repisa, labio: 12, cable: p.cable }), p.ancho - 12, p.repisa * 0.6, p.ancho / 2, p.repisa * 0.5),
  },
  {
    id: "repisa-juegos",
    nombre: "Repisa para cajas de videojuegos con nombre",
    texto: "Las cajas de tus juegos paradas y en orden, cada una en su ranura, con tu nombre al frente. Mide hasta 30 cm de ancho.",
    categoria: "juegos",
    conNombre: true,
    claves: "repisa organizador cajas juegos videojuegos cartuchos discos estuches gamer nombre",
    params: [
      { k: "cajas", nombre: "Cajas", def: 6, min: 2, max: 14, paso: 1, unidad: "" },
      { k: "grosor", nombre: "Grosor de cada caja", def: 15, min: 8, max: 40, paso: 0.5 },
      { k: "fondo", nombre: "Fondo", def: 100, min: 60, max: 160 },
      { k: "alto", nombre: "Alto de las divisiones", def: 35, min: 25, max: 60 },
    ],
    consejo: "Mide el lomo de tus cajas: cambia de una consola a otra. Imprímela como sale en la vista, con 3 perímetros y sin soportes.",
    construir: (p, k) => {
      const g = p.grosor + 0.8, w = 3, n = Math.max(1, Math.min(Math.round(p.cajas), Math.floor((300 - w) / (g + w)))), W = n * g + (n + 1) * w, F = p.fondo, hf = p.alto
      const cuerpo = deCostado(k, [[0, 0], [F, 0], [F, hf], [3 + hf - 14, hf], [3, 14], [0, 14]], W, 0)
      return alFrente(k, k.restar(cuerpo, ...Array.from({ length: n }, (_, i) => k.bloque(g, F - 6, hf, w + i * (g + w), 3, 3))), W - 10, 9.5, W / 2, 7)
    },
  },
  {
    id: "gancho-bajo-escritorio",
    nombre: "Gancho para control o audífonos bajo el escritorio",
    texto: "Se atornilla por debajo de la cubierta y ahí cuelgas el control, los audífonos o la mochila, sin ocupar lugar arriba.",
    categoria: "juegos",
    claves: "gancho colgar control mando audifonos headset bajo escritorio mesa gamer mochila",
    params: [
      { k: "largo", nombre: "Largo del brazo", def: 60, min: 30, max: 110 },
      { k: "caida", nombre: "Espacio para colgar", def: 40, min: 25, max: 80 },
      { k: "ancho", nombre: "Ancho", def: 24, min: 16, max: 40 },
    ],
    consejo: "Imprímelo acostado, de lado, como sale en la vista, con 4 perímetros y 30% de relleno: así las capas corren a lo largo del gancho y aguanta más. Va con dos pijas de cabeza plana de 4 mm que no atraviesen la cubierta. Nadie lo ha probado con peso: empieza con algo ligero.",
    construir: (p, k) => {
      const L = p.largo, t = 8, C = 5 + p.caida + t / 2, A = p.ancho, r1 = 10, r2 = 8
      const camino: XY[] = [[0, -2.5], ...arco(r1, -C + r1, r1, 180, 270, 10), ...arco(L - r2, -C + r2, r2, 270, 360, 10), [L, -C + r2 + 8]]
      const cuerpo = k.unir(ex(k, [[-28, -5], [L + 24, -5], [L + 24, 0], [-28, 0]], A), ex(k, cinta(camino, t), A), ex(k, [[3.9, -4.9], [16, -4.9], [3.9, -17]], A), ex(k, [[-3.9, -4.9], [-3.9, -11], [-10, -4.9]], A))
      // pija con cabeza avellanada, de abajo hacia la cubierta
      const pija = (x: number) => k.mover(k.unir(k.girar(k.cil(4.5, 7, 0, 0, -1), 90, 0, 0), k.mover(k.girar(k.cono(9.2, 4.5, 2.35), -90, 0, 0), 0, -5.01, 0)), x, 0, A / 2)
      return k.restar(cuerpo, pija(-18), pija(L + 14))
    },
  },
]
