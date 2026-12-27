// Escritorio y oficina para imprimir (27 dic 2026, pedido de Vlado). Mismo contrato que modelos3d.ts:
// todo sale apoyado en Z = 0 y sin soportes; el nombre va en relieve (kit.letras) y las figuras son
// las de los diseños 2D (kit.figura).
import type { Kit, Modelo3D } from "./modelos3d"
import { deLista } from "./paramModelo"

type S = any // un sólido de manifold
type XY = [number, number]

const RELIEVE = 1
const RAD = Math.PI / 180
/** Las figuras de esta página, ya en una pieza al darles respaldo. */
const FIGURAS: [string, string][] = [["gato", "Gato"], ["perro", "Perro"], ["corazon", "Corazón"], ["estrella", "Estrella"], ["balon", "Balón de futbol"], ["huella", "Huella"], ["mariposa", "Mariposa"], ["cactus", "Cactus"], ["ajolote", "Ajolote"], ["luna", "Luna"]]
/** Perfil (y, z) estirado a lo ancho, de x0 a x0 + W. */
const deCostado = (k: Kit, perfil: XY[], W: number, x0: number): S => k.mover(k.girar(k.extruir(perfil, W), 90, 0, 90), x0, 0, 0)
/** El nombre parado en una cara que mira al frente (y = 0), centrado en (x, z). */
const alFrente = (k: Kit, pieza: S, ancho: number, alto: number, x: number, z: number): S => {
  const t = k.letras(ancho, alto, RELIEVE + 0.4)
  return k.pegarNombre(pieza, t && k.mover(k.girar(t, 90, 0, 0), x, 0.4, z))
}

/**
 * Atril de una pieza: repisa con labio, respaldo inclinado y dos costillas. El cable baja por la
 * repisa y sale por atrás en un canal con techo de dos aguas (así no pide soportes).
 */
function atril(k: Kit, o: { W: number; hueco: number; angulo: number; largo: number; repisa: number; labio: number; cable: number }): S {
  const { W, repisa: hs } = o, a = o.angulo * RAD, g = o.hueco / Math.sin(a) + 0.8, l = 4, ys = l + g, t = 5 / Math.sin(a), c = Math.cos(a), s = Math.sin(a), F = Math.max(ys + o.largo * c + t + 6, ys + 42), top: XY = [ys + o.largo * c, hs + o.largo * s]
  const lado = deCostado(k, [[0, 0], [F, 0], [F, 6], [top[0] + t, top[1]], top, [ys, hs], [l, hs], [l, hs + o.labio], [0, hs + o.labio]], W, 0), costilla = 6
  // lo que se quita de atrás, entre costillas, dejando un piso de 5 mm
  const y5 = ys + t + (5 - hs) / Math.tan(a), hueco = deCostado(k, [[Math.max(y5, l + g + 4), 5], [F + 1, 5], [F + 1, top[1] + 9], [top[0] + t + 9 * c / s, top[1] + 9], [Math.max(y5, l + g + 4) + 0.01, Math.max(5.01, hs + (Math.max(y5, l + g + 4) - ys - t) * Math.tan(a))]], W - 2 * costilla, costilla)
  if (!o.cable) return k.restar(lado, hueco)
  const q = Math.min(o.cable, W - 2 * costilla - 8), x = (W - q) / 2, techo = Math.min(hs - 4, 8 + q / 2), recto = Math.max(1, techo - q / 2)
  const canal = k.mover(k.girar(k.extruir([[x, -1], [x + q, -1], [x + q, recto], [x + q / 2, techo], [x, recto]], F - l + 1), 90, 0, 0), 0, F + 1, 0)
  return k.restar(lado, hueco, k.bloque(q, g, hs + 2, x, l, -1), k.bloque(q, l + 2, o.labio + 2, x, -1, hs), canal)
}

export const MODELOS_ESCRITORIO: Modelo3D[] = [
  {
    id: "porta-celular-nombre",
    nombre: "Porta celular con nombre",
    texto: "Soporte inclinado con el nombre o el logo de tu negocio al frente. El cable baja por la repisa y sale por atrás.",
    categoria: "escritorio",
    conNombre: true,
    claves: "porta celular soporte telefono base cargador escritorio nombre regalo oficina logo empresa tableta",
    params: [
      { k: "ancho", nombre: "Ancho", def: 80, min: 60, max: 200 },
      { k: "grosor", nombre: "Grosor del equipo (con funda)", def: 12, min: 7, max: 25 },
      { k: "angulo", nombre: "Inclinación", def: 68, min: 55, max: 78, unidad: "°" },
      { k: "alto", nombre: "Largo del respaldo", def: 85, min: 50, max: 160 },
      { k: "repisa", nombre: "Alto de la repisa", def: 28, min: 18, max: 45 },
      { k: "cable", nombre: "Paso del cable (0 = sin)", def: 14, min: 0, max: 24 },
    ],
    consejo: "Imprímelo parado, como sale en la vista, con 3 perímetros y 15% de relleno, sin soportes. Ponle gomitas abajo para que no se resbale.",
    construir: (p, k) => alFrente(k, atril(k, { W: p.ancho, hueco: p.grosor, angulo: p.angulo, largo: p.alto, repisa: p.repisa, labio: 9, cable: p.cable }), p.ancho - 10, p.repisa * 0.62, p.ancho / 2, p.repisa * 0.5),
  },
  {
    id: "porta-celular-figura",
    nombre: "Porta celular con figura y nombre",
    texto: "El respaldo es la figura que escojas: gato, corazón, balón y más. Dos piezas planas que embonan, con el nombre en la base.",
    categoria: "escritorio",
    conNombre: true,
    conFiguras: true,
    claves: "porta celular figura gato perro corazon balon soporte telefono regalo niños escritorio",
    params: [
      deLista("figura", "Figura", FIGURAS.map((x) => x[1])),
      { k: "alto", nombre: "Alto de la figura", def: 110, min: 80, max: 180 },
      { k: "grosor", nombre: "Grosor del equipo (con funda)", def: 12, min: 7, max: 20 },
      { k: "letrero", nombre: "Espacio para el nombre", def: 18, min: 10, max: 35 },
      { k: "holgura", nombre: "Holgura de la unión", def: 0.2, min: 0.05, max: 0.5, paso: 0.05 },
    ],
    consejo: "Las dos piezas se imprimen acostadas, sin soportes. Si la figura entra floja en su ranura, pégala con una gota de cianoacrilato.",
    construir: (p, k) => {
      const e = 5, a = 72 * RAD, H = 17, hondo = 13, W = 92, espiga = 46, h = p.holgura, lip = 4, g = p.grosor / Math.sin(a) + 0.8, yL = p.letrero + 6, ys = yL + lip + g, F = ys + e / Math.sin(a) + Math.max(38, p.alto * Math.cos(a) + 12), L = hondo / Math.sin(a)
      // la ranura sigue la inclinación de la figura; el labio detiene el celular
      const ranura = k.mover(k.girar(k.bloque(espiga + 2 * h, L + 30, e + 2 * h, -espiga / 2 - h, -L, -e - h), 72, 0, 0), W / 2, ys, H)
      const base = k.unir(k.restar(k.bloque(W, F, H, 0, 0, 0, 5), ranura), k.bloque(W - 12, lip, 9, 6, yL, H - 1))
      const t = k.letras(W - 12, p.letrero - 2, RELIEVE), conBase = k.pegarNombre(base, t && k.mover(t, W / 2, 3 + p.letrero / 2, H))
      const id = FIGURAS[p.figura][0], alto = p.alto - 8, fondo = k.figura(id, W * 1.15, alto, e - 1, 4), b = fondo.boundingBox(), y0 = b.min[1]
      // un taloncito une cualquier figura con su espiga; baja lo justo para que la figura inclinada no roce la base por atrás
      const baja = L - 0.4 + e / Math.tan(a) + 0.2
      const placa = k.unir(fondo, k.mover(k.figura(id, W * 1.15, alto, 1.01), 0, 0, e - 1.01), k.envolver(k.bloque(espiga, 1, e - 1, -espiga / 2, y0 - 1), k.bloque(espiga * 0.6, 1, e - 1, -espiga * 0.3, y0 + (b.max[1] - y0) * 0.35)), k.bloque(espiga, baja + 3, e - 1, -espiga / 2, y0 - baja), k.bloque(espiga, baja, e, -espiga / 2, y0 - baja))
      return k.unir(conBase, k.mover(placa, W + 10 - b.min[0], baja - y0, 0))
    },
  },
  {
    id: "lapicero-nombre",
    nombre: "Lapicero con nombre o logo",
    texto: "Vaso redondo para plumas con el nombre rodeando la pared. Por dentro lo divides hasta en cuatro.",
    categoria: "escritorio",
    conNombre: true,
    claves: "lapicero porta lapices plumas vaso escritorio nombre maestra regalo oficina logo brochas",
    params: [
      { k: "diametro", nombre: "Diámetro", def: 80, min: 50, max: 140 },
      { k: "alto", nombre: "Alto", def: 100, min: 60, max: 180 },
      { k: "divisiones", nombre: "Divisiones", def: 3, min: 1, max: 4, paso: 1, unidad: "" },
      { k: "pared", nombre: "Pared", def: 2.4, min: 1.6, max: 5, paso: 0.2 },
    ],
    construir: (p, k) => {
      const R = p.diametro / 2, H = p.alto, w = p.pared, n = Math.round(p.divisiones), c = 2
      const vaso = k.restar(k.revolver([[0, 0], [R - c, 0], [R, c], [R, H], [0, H]], 128), k.cil(2 * (R - w), H, 0, 0, 2.4, 128))
      const muro = (i: number) => k.girar(k.bloque(R - w / 2, w, H * 0.86 - 2, 0, -w / 2, 2), 0, 0, 90 + (360 * i) / n)
      // girado para que el nombre quede de frente en la vista
      return k.girar(k.pegarNombre(n > 1 ? k.unir(vaso, ...Array.from({ length: n }, (_, i) => muro(i))) : vaso, k.letrasEnPared(() => R, H * 0.52, 1.75 * R, H * 0.42, RELIEVE)), 0, 0, 45)
    },
  },
  {
    id: "organizador-escritorio",
    nombre: "Organizador de escritorio con nombre",
    texto: "Dos vasos para plumas, lugar para parar el celular y cajoncitos para clips y tarjetas, en una sola pieza con el nombre al frente.",
    categoria: "escritorio",
    conNombre: true,
    claves: "organizador escritorio plumas celular clips tarjetas todo en uno oficina nombre logo",
    params: [
      { k: "ancho", nombre: "Ancho", def: 200, min: 190, max: 300 },
      { k: "fondo", nombre: "Fondo", def: 105, min: 95, max: 180 },
      { k: "alto", nombre: "Alto de los vasos", def: 85, min: 60, max: 130 },
      { k: "grosor", nombre: "Grosor del celular (con funda)", def: 13, min: 8, max: 20 },
      { k: "charolas", nombre: "Charolas al frente", def: 2, min: 1, max: 4, paso: 1, unidad: "" },
    ],
    consejo: "Imprímelo parado, como sale en la vista, con 3 perímetros y 15% de relleno, sin soportes. Tarda varias horas: revisa que tengas filamento suficiente.",
    construir: (p, k) => {
      const W = p.ancho, F = p.fondo, w = 2.4, hf = 30, hm = 44, D = F * 0.46, V = Math.max(44, (W - 96) / 2), M = W - 2 * V, n = Math.round(p.charolas), q = (W - w) / n
      const cuerpo = k.unir(k.bloque(W, F, hf, 0, 0, 0, 5), k.bloque(W, D, p.alto, 0, F - D, 0, 5), k.bloque(M + 2, D, hm, V - 1, F - D, 0))
      const vaso = (x: number) => k.bloque(V - 2 * w, D - 2 * w, p.alto, x + w, F - D + w, 2.4, 3)
      const charola = (i: number) => k.bloque(q - w, F - D - 2 * w, hf, w + i * q, w, 2.4, 3)
      // la ranura del celular entra inclinada 15°
      const ranura = k.mover(k.girar(k.bloque(M - 2 * w, p.grosor, 120, 0, 0, 0), -15, 0, 0), V + w, F - D + 7, hm - 26)
      return alFrente(k, k.restar(cuerpo, k.bloque(M, D + 2, p.alto, V, F - D - 0.01, hm), vaso(0), vaso(W - V), ranura, ...Array.from({ length: n }, (_, i) => charola(i))), W - 24, hf * 0.62, W / 2, hf * 0.5)
    },
  },
  {
    id: "placa-escritorio",
    nombre: "Placa de escritorio con nombre y puesto",
    texto: "El letrero que va al frente del escritorio, inclinado para leerse. Escribe el nombre, una diagonal y el puesto: «Ana Rivera / Gerente».",
    categoria: "escritorio",
    conNombre: true,
    largoNombre: 44,
    claves: "placa nombre puesto escritorio letrero gerente doctor licenciado oficina recepcion name plate",
    params: [
      { k: "ancho", nombre: "Ancho", def: 210, min: 100, max: 300 },
      { k: "alto", nombre: "Alto", def: 52, min: 30, max: 100 },
      { k: "angulo", nombre: "Inclinación", def: 65, min: 55, max: 80, unidad: "°" },
    ],
    consejo: "Imprímelo parado, como sale en la vista, con 3 perímetros y 15% de relleno. Para que el nombre resalte, píntalo con un marcador de aceite.",
    construir: (p, k) => {
      const H = p.alto, a = p.angulo * RAD, y = H / Math.tan(a), D = y + 7 + H * 0.35, L = H / Math.sin(a)
      const t = k.letras(p.ancho - 16, L - 12, RELIEVE + 0.4)
      return k.pegarNombre(deCostado(k, [[0, 0], [D, 0], [y + 7, H], [y, H]], p.ancho, 0), t && k.mover(k.girar(k.mover(t, 0, L / 2, -0.4), p.angulo, 0, 0), p.ancho / 2, 0, 0))
    },
  },
  {
    id: "soporte-audifonos",
    nombre: "Soporte para audífonos con nombre",
    texto: "Columna con la cabeza curva para que no se marque la diadema, y base con el nombre. Son dos piezas que embonan.",
    categoria: "escritorio",
    conNombre: true,
    claves: "soporte audifonos headset diadema gamer escritorio base columna nombre stand",
    params: [
      { k: "alto", nombre: "Alto de la columna", def: 210, min: 150, max: 300 },
      { k: "banda", nombre: "Ancho de la diadema", def: 36, min: 22, max: 60 },
      { k: "base", nombre: "Lado de la base", def: 130, min: 110, max: 200 },
      { k: "holgura", nombre: "Holgura de la unión", def: 0.2, min: 0.05, max: 0.5, paso: 0.05 },
    ],
    consejo: "La columna se imprime acostada y la base plana, sin soportes. Con 3 perímetros y 20% de relleno aguanta audífonos de más de 400 g; pégala si queda floja.",
    construir: (p, k) => {
      const B = p.base, T = p.banda + 8, h = p.holgura, pie = 44, hc = 24, e = Math.min(T - 6, 26), cabeza = 74, R = 62
      const arco = (r: number, m: number): XY[] => { const f = Math.asin(m / 2 / r); return [...Array.from({ length: 25 }, (_, i): XY => { const t = Math.PI / 2 - f + (2 * f * i) / 24; return [r * Math.cos(t), p.alto - R + r * Math.sin(t)] }), [-m / 2, p.alto - R + r * Math.cos(f) - 12], [m / 2, p.alto - R + r * Math.cos(f) - 12]] }
      // la diadema descansa entre dos cejas; la de arriba abre a 45°
      const silla = k.unir(k.extruir(arco(R - 4, cabeza - 4), T), k.extruir(arco(R, cabeza), 2.5), k.envolver(k.extruir(arco(R - 4, cabeza - 4), 0.1, 0, 1, T - 6), k.extruir(arco(R, cabeza), 2, 0, 1, T - 2)))
      const cuello = k.extruir([[-pie / 2, 0], [pie / 2, 0], [pie / 2, hc + 4], [15, hc + 34], [15, p.alto - 40], [cabeza / 2 - 6, p.alto - 14], [-cabeza / 2 + 6, p.alto - 14], [-15, p.alto - 40], [-15, hc + 34], [-pie / 2, hc + 4]], e)
      const cy = B * 0.62, base = k.restar(k.unir(k.bloque(B, B, 7, 0, 0, 0, 14), k.envolver(k.bloque(pie + 22, e + 22, 7, B / 2 - pie / 2 - 11, cy - e / 2 - 11, 0, 6), k.bloque(pie + 10, e + 10, hc, B / 2 - pie / 2 - 5, cy - e / 2 - 5, 0, 5))), k.bloque(pie + 2 * h, e + 2 * h, hc, B / 2 - pie / 2 - h, cy - e / 2 - h, 2.4))
      const libre = cy - e / 2 - 11, t = k.letras(B - 26, libre - 12, RELIEVE)
      return k.unir(k.pegarNombre(base, t && k.mover(t, B / 2, 3 + libre / 2, 7)), k.mover(k.unir(cuello, silla), B + 10 + cabeza / 2, 0, 0))
    },
  },
  {
    id: "base-control",
    nombre: "Base para control de videojuegos con nombre",
    texto: "El control se para inclinado y a la vista, con el nombre de quien juega al frente. Los mangos quedan libres a los lados.",
    categoria: "escritorio",
    conNombre: true,
    claves: "base soporte control mando videojuegos consola gamer joystick nombre stand",
    params: [
      { k: "ancho", nombre: "Ancho (lo que hay entre los mangos)", def: 66, min: 40, max: 120 },
      { k: "grosor", nombre: "Grosor del control", def: 45, min: 25, max: 75 },
      { k: "angulo", nombre: "Inclinación", def: 65, min: 55, max: 78, unidad: "°" },
      { k: "alto", nombre: "Largo del respaldo", def: 60, min: 40, max: 110 },
      { k: "repisa", nombre: "Alto de la repisa", def: 32, min: 20, max: 60 },
    ],
    consejo: "Mide tu control antes: cambia de una marca a otra. Imprímelo parado, como sale en la vista, sin soportes, y ponle gomitas abajo.",
    construir: (p, k) => alFrente(k, atril(k, { W: p.ancho, hueco: p.grosor, angulo: p.angulo, largo: p.alto, repisa: p.repisa, labio: 14, cable: 0 }), p.ancho - 8, p.repisa * 0.6, p.ancho / 2, p.repisa * 0.5),
  },
  {
    id: "ordenador-cables",
    nombre: "Ordenador de cables con nombre",
    texto: "Los cables entran a presión y ya no se caen atrás del escritorio. Se fija con cinta de doble cara.",
    categoria: "escritorio",
    conNombre: true,
    claves: "ordenador organizador cables cargador usb escritorio clip nombre sujetador",
    params: [
      { k: "cables", nombre: "Cables", def: 5, min: 2, max: 10, paso: 1, unidad: "" },
      { k: "cable", nombre: "Diámetro del cable", def: 4.5, min: 2.5, max: 10, paso: 0.1 },
      { k: "fondo", nombre: "Fondo", def: 26, min: 15, max: 60 },
      { k: "letrero", nombre: "Alto del letrero", def: 14, min: 8, max: 30 },
    ],
    consejo: "Imprímelo en PETG, parado como sale en la vista: las bocas se abren un poco al meter el cable y el PLA se puede romper.",
    construir: (p, k) => {
      const n = Math.round(p.cables), d = p.cable + 0.4, paso = Math.max(d + 7, 13), L = n * paso + 6, h0 = p.letrero, H = h0 + 1.5 + d * 0.86
      const cuerpo = deCostado(k, [[0, 0], [p.fondo, 0], [p.fondo, H], [0, H]], L, 0)
      // agujero acostado con la boca más angosta que el cable
      const canal = (i: number) => k.mover(k.unir(k.mover(k.girar(k.cil(d, p.fondo + 2, 0, 0, 0, 40), -90, 0, 0), 0, -1, 0), k.mover(k.girar(k.extruir([[-0.38 * d, 0.3 * d], [0.38 * d, 0.3 * d], [0.62 * d, 0.9 * d], [-0.62 * d, 0.9 * d]], p.fondo + 2), 90, 0, 0), 0, p.fondo + 1, 0)), 3 + paso * (i + 0.5), 0, h0 + 1.5 + d / 2)
      return alFrente(k, k.restar(cuerpo, ...Array.from({ length: n }, (_, i) => canal(i))), L - 6, h0 * 0.72, L / 2, h0 * 0.5 + 0.4)
    },
  },
]
