// Regalos para imprimir: cruces y recuerdos religiosos, llaveros y souvenirs (27 dic 2026, pedido de
// Vlado). Mismo contrato que modelos3d.ts: apoyado en Z = 0 y sin soportes; el nombre va en relieve
// y las figuras son las de los diseños 2D (kit.figura). La liga compartida guarda la posición de la
// figura o del estilo en su lista: lo nuevo va siempre al final.
import { ladoArgolla, lugarArgolla } from "./argolla"
import { ESTILOS_CRUZ, medidasCruz, partesCruz } from "./cruces"
import type { Figura } from "./disenos2d/figuras"
import type { Kit, Modelo3D, ParamModelo } from "./modelos3d"
import { deLista } from "./paramModelo"

type S = any // un sólido de manifold
type XY = [number, number]

const RELIEVE = 1
const SANTAS: [Figura, string][] = [["virgen", "Virgen"], ["jesus", "Jesús"], ["angel", "Ángel"], ["paloma", "Paloma"], ["caliz", "Cáliz"], ["iglesia", "Iglesia"], ["cruz", "Cruz"]]
const DE_LLAVERO: [Figura, string][] = [["corazon", "Corazón"], ["estrella", "Estrella"], ["gato", "Gato"], ["perro", "Perro"], ["huella", "Huella"], ["balon", "Balón de futbol"], ["basquet", "Balón de basquetbol"], ["mariposa", "Mariposa"], ["flor", "Flor"], ["cactus", "Cactus"], ["ajolote", "Ajolote"], ["calavera", "Calavera"]]
const DE_VIAJE: [Figura, string][] = [["montana", "Montaña"], ["piramide", "Pirámide"], ["iglesia", "Iglesia"], ["cactus", "Cactus"], ["agave", "Agave"], ["sombrero", "Sombrero charro"], ["ajolote", "Ajolote"], ["calavera", "Calavera"]]

const estilo = deLista("estilo", "Estilo de la cruz", ESTILOS_CRUZ.map((x) => x[1]))
const piezas = (def: number, max = 24): ParamModelo => ({ k: "piezas", nombre: "Piezas iguales", def, min: 1, max, paso: 1, unidad: "" })
const cruz = (k: Kit, p: Record<string, number>, H: number, t: number, h: number, z0 = 0): S => k.plano(partesCruz(ESTILOS_CRUZ[p.estilo][0], H, t), h, z0)
/** `n` copias acomodadas en la cama, a 4 mm una de otra; el nombre sigue pegado a cada una. */
const lote = (k: Kit, s: S, n: number): S => {
  if (n < 2) return s
  const b = s.boundingBox(), w = b.max[0] - b.min[0] + 4, h = b.max[1] - b.min[1] + 4, cols = Math.max(1, Math.min(n, Math.round(Math.sqrt((n * h) / w))))
  return k.unir(...Array.from({ length: n }, (_, i) => k.mover(s, (i % cols) * w, -Math.floor(i / cols) * h, 0)))
}
/** Ojo para la argolla con el centro en (x, y), amarrado a la pieza hasta (xa, ya). */
const ojo = (k: Kit, x: number, y: number, xa: number, ya: number, h: number, d = 4.4): { mas: S; hoyo: S } => ({ mas: k.envolver(k.cil(d + 4.4, h, x, y), k.cil(d + 1.6, h, xa, ya)), hoyo: k.barreno(d, h + 4, x, y) })
/** Figura realzada sobre su respaldo, con letrero abajo si hay nombre. Centrada en x; regresa hasta dónde llega. */
function conRespaldo(k: Kit, id: Figura, ancho: number, alto: number, borde: number, h: number, hn: number) {
  const f = k.figura(id, ancho - 2 * borde, alto - 2 * borde, h, borde), b = f.boundingBox(), y0 = b.min[1], y1 = b.max[1], W = Math.max(ancho, b.max[0] - b.min[0])
  const t = k.letras(W - 5, hn - 4, RELIEVE + 0.01), pie = t ? [k.bloque(W, hn, h, -W / 2, y0 - hn + 1.5, 0, Math.min(4, hn / 3)), k.envolver(k.bloque(W * 0.3, 1, h, -W * 0.15, y0 - 1), k.bloque(W * 0.2, 1, h, -W * 0.1, y0 + (y1 - y0) * 0.3))] : []
  // el letrero va abajo del respaldo: la figura no lo pisa
  return { fondo: k.unir(f, ...pie), figura: k.figura(id, ancho - 2 * borde, alto - 2 * borde, h + 1.2), letras: t && k.mover(t, 0, y0 - hn / 2 + 0.9, h - 0.01), y0: t ? y0 - hn + 1.5 : y0, y1, contorno: f.slice(h / 2).toPolygons() as XY[][] }
}

const MODELOS_RELIGIOSOS: Modelo3D[] = [
  {
    id: "cruz-rosario",
    nombre: "Cruz para rosario o dije",
    texto: "Cruces chicas con su ojo para la argolla, en seis estilos y en lote. El nombre va a lo largo de la cruz.",
    categoria: "religiosos",
    conNombre: true,
    claves: "cruz rosario dije colgante crucifijo recuerdo bautizo primera comunion confirmacion lote",
    params: [estilo, { k: "alto", nombre: "Alto", def: 45, min: 30, max: 120 }, { k: "barra", nombre: "Ancho de la barra", def: 10, min: 6, max: 30, paso: 0.5 }, { k: "grosor", nombre: "Grosor", def: 3, min: 2, max: 8, paso: 0.2 }, piezas(6)],
    consejo: "Imprímelas acostadas, con 4 perímetros y altura de capa de 0.12 mm para que se lea el nombre. En PLA seda dorado o en resina se ven de joyería.",
    construir: (p, k) => {
      const H = p.alto, t = Math.min(p.barra, H * 0.24), h = p.grosor, a = ojo(k, 0, H + 2.4, 0, H - t * 0.6, h, 3.2), L = k.letras(H - t * 1.5, t * 0.62, RELIEVE + 0.01)
      return lote(k, k.pegarNombre(k.restar(k.unir(cruz(k, p, H, t, h), a.mas), a.hoyo), L && k.mover(k.girar(L, 0, 0, 90), 0, H / 2 - t * 0.1, h - 0.01)), Math.round(p.piezas))
    },
  },
  {
    id: "denario-bolsillo",
    nombre: "Denario de bolsillo con nombre",
    texto: "Una moneda con diez cuentas alrededor para rezar una decena sin rosario, con la cruz al centro y el nombre abajo.",
    categoria: "religiosos",
    conNombre: true,
    claves: "denario decenario rosario bolsillo moneda oracion cuentas cruz recuerdo padrinos",
    params: [estilo, { k: "diametro", nombre: "Diámetro", def: 46, min: 36, max: 90 }, { k: "grosor", nombre: "Grosor", def: 3, min: 2, max: 6, paso: 0.2 }, piezas(1, 20)],
    consejo: "Imprímelo acostado, sin soportes, con altura de capa de 0.12 mm: las cuentas quedan suaves al tacto.",
    construir: (p, k) => {
      const R = p.diametro / 2, h = p.grosor, rc = R * 0.15, Rc = R - rc * 0.55, H = R * 1.05
      // cada cuenta es media bola achatada sobre un disco: se siente con el dedo y no cuelga
      const perfil: XY[] = [[0, 0], [rc, 0], [rc, h], ...Array.from({ length: 8 }, (_, i): XY => { const t = ((i + 1) * Math.PI) / 16; return [rc * Math.cos(t), h + rc * 0.6 * Math.sin(t)] })]
      const cuentas = Array.from({ length: 10 }, (_, i) => { const t = Math.PI / 2 + ((i + 0.5) * Math.PI) / 5; return k.mover(k.revolver(perfil, 32), Rc * Math.cos(t), Rc * Math.sin(t), 0) })
      const L = k.letras(R * 0.88, R * 0.24, RELIEVE + 0.01), y = L ? -R * 0.3 : -H / 2
      return lote(k, k.pegarNombre(k.unir(k.cil(2 * (R - rc * 0.6), h, 0, 0, 0, 128), ...cuentas, k.mover(cruz(k, p, L ? H * 0.88 : H, H * 0.17, 1.2), 0, y, h - 0.01)), L && k.mover(L, 0, -R * 0.46, h - 0.01)), Math.round(p.piezas))
    },
  },
  {
    id: "cruz-mesa",
    nombre: "Cruz de mesa con nombre",
    texto: "Una cruz que se para sobre su base con el nombre al frente. Para bautizo, primera comunión o el altar de la casa.",
    categoria: "religiosos",
    conNombre: true,
    largoNombre: 30,
    claves: "cruz mesa altar pie base bautizo comunion confirmacion recuerdo centro de mesa nombre",
    params: [estilo, { k: "alto", nombre: "Alto de la cruz", def: 150, min: 80, max: 240 }, { k: "barra", nombre: "Ancho de la barra", def: 26, min: 14, max: 50 }, { k: "grosor", nombre: "Grosor de la cruz", def: 8, min: 5, max: 16 }, { k: "base", nombre: "Ancho de la base", def: 110, min: 70, max: 200 }, { k: "holgura", nombre: "Holgura de la unión", def: 0.2, min: 0.05, max: 0.5, paso: 0.05 }],
    consejo: "La cruz se imprime acostada y la base parada, sin soportes. Si la cruz entra floja en la base, pégala con una gota de cianoacrilato.",
    construir: (p, k) => {
      const H = p.alto, t = Math.min(p.barra, H * 0.22), g = p.grosor, h = p.holgura, B = Math.max(p.base, t + 30), D = Math.max(40, H * 0.3), hb = 26, hondo = 18, esp = Math.min(t * 0.9, 34)
      // la base se estira de lado: su perfil es (fondo, alto)
      const parada = k.restar(k.girar(k.extruir([[0, 0], [D, 0], [D, hb], [hb * 0.5, hb]], B), 90, 0, 90), k.bloque(esp + 2 * h, g + 2 * h, hondo + 1, B / 2 - esp / 2 - h, D * 0.6 - g / 2 - h, hb - hondo))
      const cara = Math.hypot(hb, hb * 0.5), a = (Math.atan2(hb, hb * 0.5) * 180) / Math.PI, L = k.letras(B - 14, cara - 7, RELIEVE + 0.4)
      const w = medidasCruz(H).W
      // la espiga sale del pie de la cruz, aunque éste termine en punta o en trébol
      const pie = k.envolver(k.bloque(esp, 1, g, -esp / 2, -1), k.bloque(esp * 0.8, 1, g, -esp * 0.4, t * 0.5))
      return k.unir(k.pegarNombre(parada, L && k.mover(k.girar(k.mover(L, 0, cara / 2, -0.4), a, 0, 0), B / 2, 0, 0)), k.mover(k.unir(cruz(k, p, H, t, g), pie, k.bloque(esp, hondo - 0.5, g, -esp / 2, -hondo + 0.5)), B + 8 + w / 2, hondo, 0))
    },
  },
  {
    id: "caja-rosario",
    nombre: "Caja para rosario con cruz y nombre",
    texto: "Cajita redonda con tapa a presión para guardar el rosario, con la cruz y el nombre en relieve.",
    categoria: "religiosos",
    conNombre: true,
    claves: "caja rosario estuche joyero tapa cruz recuerdo bautizo comunion padrinos nombre",
    params: [estilo, { k: "diametro", nombre: "Diámetro por dentro", def: 65, min: 40, max: 130 }, { k: "alto", nombre: "Alto por dentro", def: 26, min: 14, max: 70 }, { k: "pared", nombre: "Pared", def: 2, min: 1.6, max: 4, paso: 0.2 }, { k: "holgura", nombre: "Holgura de la tapa", def: 0.2, min: 0.05, max: 0.5, paso: 0.05 }],
    consejo: "La caja y la tapa se imprimen como salen en la vista, sin soportes. Si la tapa entra muy apretada, sube la holgura una décima.",
    construir: (p, k) => {
      const r = p.diametro / 2, w = p.pared, R = r + w, H = p.alto + 2.4, a = w - 0.8, j = p.holgura, ceja = Math.min(5, p.alto * 0.3), e = 2.4
      // la boca abre a 45° y la tapa cierra con el mismo cono: así la tapa se imprime parada, con su relieve arriba y sin soportes
      const caja = k.revolver([[0, 0], [R - 0.8, 0], [R, 0.8], [R, H], [r + a, H], [r, H - a], [r, 2.4], [0, 2.4]], 128)
      const z = ceja + (R - r + j), tapa = k.revolver([[0, 0], [r - j, 0], [r - j, ceja], [R, z], [R, z + e - 0.8], [R - 0.8, z + e], [0, z + e]], 128)
      const L = k.letras(R * 1.2, R * 0.3, RELIEVE + 0.01), alto = R * (L ? 1.05 : 1.4), y = L ? -R * 0.2 : -alto / 2
      return k.unir(caja, k.mover(k.pegarNombre(k.unir(tapa, k.mover(cruz(k, p, alto, alto * 0.17, 1.41), 0, y, z + e - 0.01)), L && k.mover(L, 0, -R * 0.48, z + e - 0.01)), 2 * R + 6, 0, 0))
    },
  },
  {
    id: "medalla-religiosa",
    nombre: "Medalla religiosa con figura y nombre",
    texto: "Virgen, Jesús, ángel, paloma o cáliz en relieve dentro de su óvalo, con el nombre abajo y su ojo para colgar. Sale en lote.",
    categoria: "religiosos",
    conNombre: true,
    conFiguras: true,
    claves: "medalla religiosa virgen jesus angel paloma caliz santo recuerdo bautizo comunion dije lote",
    params: [deLista("figura", "Figura", SANTAS.map((x) => x[1])), { k: "ancho", nombre: "Ancho", def: 42, min: 28, max: 120 }, { k: "grosor", nombre: "Grosor", def: 2.4, min: 1.6, max: 6, paso: 0.2 }, piezas(4)],
    consejo: "Imprímelas acostadas, con altura de capa de 0.12 mm. Cambia de color en la última parte para que resalte la figura.",
    construir: (p, k) => {
      const W = p.ancho, H = W * 1.3, h = p.grosor, m = W * 0.07, ov = (d: number): XY[] => Array.from({ length: 96 }, (_, i): XY => [(W / 2 - d) * Math.cos((i * Math.PI) / 48), (H / 2 - d) * Math.sin((i * Math.PI) / 48)])
      const a = ojo(k, 0, H / 2 + 1.6, 0, H / 2 - 3, h, 3.6), L = k.letras(W * 0.62, H * 0.12, RELIEVE + 0.01), alto = H * (L ? 0.56 : 0.68)
      const aro = k.restar(k.extruir(ov(0), h + 1), k.extruir(ov(m * 0.6), 3, 0, 1, h))
      return lote(k, k.pegarNombre(k.unir(k.restar(k.unir(aro, a.mas), a.hoyo), k.mover(k.figura(SANTAS[p.figura][0], W * 0.62, alto, 1.21), 0, L ? H * 0.08 : 0, h - 0.01)), L && k.mover(L, 0, -H * 0.31, h - 0.01)), Math.round(p.piezas))
    },
  },
]

const MODELOS_LLAVEROS: Modelo3D[] = [
  {
    id: "llavero-nombre",
    nombre: "Llavero con tu nombre",
    texto: "El llavero toma la forma de lo que escribas, con las letras en relieve. Agrégale un dibujo y elige el borde.",
    categoria: "llaveros",
    conNombre: true,
    claves: "llavero nombre personalizado letras regalo mochila escuela identificador lote",
    params: [{ k: "largo", nombre: "Largo del nombre", def: 62, min: 30, max: 160 }, { k: "alto", nombre: "Alto máximo de la letra", def: 18, min: 8, max: 50 }, { k: "borde", nombre: "Borde alrededor", def: 2.6, min: 1.6, max: 6, paso: 0.2 }, { k: "grosor", nombre: "Grosor", def: 2.6, min: 1.6, max: 6, paso: 0.2 }, { k: "relieve", nombre: "Relieve de la letra", def: 1.2, min: 0.6, max: 3, paso: 0.2 }, piezas(1)],
    consejo: "Imprímelo acostado, con 3 perímetros. Cambia de color cuando empiecen las letras para que resalten; en PETG aguanta más los golpes de las llaves.",
    construir: (p, k) => {
      const h = p.grosor, fondo = k.letrasConBorde(p.largo, p.alto, p.borde, h) ?? k.bloque(p.largo, p.alto, h, -p.largo / 2, -p.alto / 2, 0, Math.min(6, p.alto * 0.3)), { y, libre, pie } = ladoArgolla(fondo.slice(h / 2).toPolygons(), 4.4)
      const a = ojo(k, libre - 2.4, y, pie + 4, y, h), L = k.letras(p.largo, p.alto, p.relieve + 0.01)
      return lote(k, k.pegarNombre(k.restar(k.unir(fondo, a.mas), a.hoyo), L && k.mover(L, 0, 0, h - 0.01)), Math.round(p.piezas))
    },
  },
  {
    id: "llavero-figura",
    nombre: "Llavero con figura y nombre",
    texto: "Doce figuras en relieve con su respaldo del mismo contorno y el nombre abajo. Para regalar, vender o dar de recuerdo.",
    categoria: "llaveros",
    conNombre: true,
    conFiguras: true,
    claves: "llavero figura gato perro corazon balon futbol basquet mariposa ajolote calavera recuerdo fiesta lote",
    params: [deLista("figura", "Figura", DE_LLAVERO.map((x) => x[1])), { k: "ancho", nombre: "Ancho", def: 45, min: 28, max: 100 }, { k: "letrero", nombre: "Alto del letrero", def: 13, min: 8, max: 30 }, { k: "grosor", nombre: "Grosor", def: 2.6, min: 1.6, max: 6, paso: 0.2 }, piezas(1)],
    consejo: "Imprímelo acostado, con 3 perímetros. Cambia de color al empezar la figura para que resalte; en PETG aguanta más los golpes.",
    construir: (p, k) => {
      const h = p.grosor, r = conRespaldo(k, DE_LLAVERO[p.figura][0], p.ancho, p.ancho, 2.2, h, p.letrero), { x, libre, pie } = lugarArgolla(r.contorno, 4.4), a = ojo(k, x, libre + 2.4, x, pie - 4, h)
      return lote(k, k.pegarNombre(k.unir(k.restar(k.unir(r.fondo, a.mas), a.hoyo), r.figura), r.letras), Math.round(p.piezas))
    },
  },
  {
    id: "llavero-moneda",
    nombre: "Llavero con moneda para el carrito",
    texto: "Una ficha del tamaño de tu moneda para soltar el carrito del súper, con tu nombre o un dibujo y colgada de tus llaves.",
    categoria: "llaveros",
    conNombre: true,
    claves: "llavero moneda ficha carrito supermercado super token nombre publicidad",
    params: [{ k: "diametro", nombre: "Diámetro de la moneda", def: 28, min: 20, max: 32, paso: 0.1 }, { k: "grosor", nombre: "Grosor de la moneda", def: 2.2, min: 1.4, max: 3.2, paso: 0.1 }, { k: "mango", nombre: "Largo del mango", def: 24, min: 18, max: 45 }, piezas(1)],
    consejo: "Mide la moneda que usa tu súper: la de 10 pesos mide 28 mm y la de 5 pesos, 25.5 mm. Imprímelo en PETG acostado; prueba uno antes de hacer el lote.",
    construir: (p, k) => {
      const R = p.diametro / 2, h = p.grosor, m = p.mango, a = ojo(k, 0, R + m, 0, R + 2, h)
      // el nombre va en el mango: sobre la moneda, el relieve se atoraría en la ranura del carrito
      const L = k.letras(m - 7, 6.4, 0.81), cuerpo = k.restar(k.unir(k.cil(2 * R, h, 0, 0, 0, 96), k.bloque(9.6, m, h, -4.8, R - 2, 0, 1.5), a.mas), a.hoyo, k.restar(k.cil(2 * R - 5, 0.6, 0, 0, h - 0.5, 96), k.cil(2 * R - 7, 2, 0, 0, h - 1, 96)))
      return lote(k, k.pegarNombre(cuerpo, L && k.mover(k.girar(L, 0, 0, 90), 0, R + m / 2 - 1.2, h - 0.01)), Math.round(p.piezas))
    },
  },
  {
    id: "llavero-pareja",
    nombre: "Llavero de pareja en dos mitades",
    texto: "Un corazón que se parte en dos piezas que embonan. Lo que escribas cruza las dos mitades y se lee completo al juntarlas.",
    categoria: "llaveros",
    conNombre: true,
    claves: "llavero pareja corazon dos mitades amigos novios san valentin aniversario regalo rompecabezas",
    params: [{ k: "ancho", nombre: "Ancho del corazón", def: 62, min: 45, max: 120 }, { k: "grosor", nombre: "Grosor", def: 3.2, min: 2, max: 8, paso: 0.2 }, { k: "holgura", nombre: "Holgura de la unión", def: 0.2, min: 0.05, max: 0.5, paso: 0.05 }],
    consejo: "Las dos mitades se imprimen acostadas y separadas. Si no embonan, sube la holgura una décima. En PETG aguanta más los golpes de las llaves.",
    construir: (p, k) => {
      const W = p.ancho, h = p.grosor, r = W * 0.1, cz = -W * 0.06, corazon: XY[] = Array.from({ length: 120 }, (_, i): XY => { const t = (i * Math.PI) / 60; return [(W / 32) * 16 * Math.sin(t) ** 3, (W / 32) * (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t))] }).reverse()
      // el texto no pasa de donde el corazón se hunde al centro (0.156 W)
      const L = k.letras(W * 0.72, W * 0.17, RELIEVE + 0.01), ojos = [-1, 1].map((s) => ojo(k, s * W * 0.3, W * 0.41, s * W * 0.27, W * 0.26, h))
      const entero = k.restar(k.unir(k.extruir(corazon, h), ...ojos.map((o) => o.mas)), ...ojos.map((o) => o.hoyo))
      // la perilla de una mitad entra en la otra; las dos se cortan con la misma línea y su holgura
      const izquierda = (d: number) => k.unir(k.bloque(W, 2 * W, h + 9, -W + d, -W, -4), k.cil(2 * (r + d), h + 9, r * 1.35, cz, -4, 48), k.bloque(r * 1.35, r * 1.1 + 2 * d, h + 9, -0.1, cz - r * 0.55 - d, -4))
      const todo = k.bloque(3 * W, 3 * W, h + 8, -1.5 * W, -1.5 * W, -3.5), sinIzquierda = k.restar(todo, izquierda(0)), conHolgura = izquierda(p.holgura)
      const corta = (x: S) => [k.restar(x, sinIzquierda), k.mover(k.restar(x, conHolgura), W * 0.34, 0, 0)]
      const [a, b] = corta(entero)
      if (!L) return k.unir(a, b)
      const letras = k.mover(L, 0, W * 0.055, h - 0.01), [la, lb] = corta(letras)
      return k.pegarNombre(k.unir(a, b), k.unir(la, lb))
    },
  },
  {
    id: "iman-recuerdo",
    nombre: "Imán de recuerdo con figura y ciudad",
    texto: "Un souvenir para el refrigerador: montaña, pirámide, sombrero, agave y más, con el nombre de tu ciudad o tu negocio.",
    categoria: "llaveros",
    conNombre: true,
    conFiguras: true,
    claves: "iman refrigerador souvenir recuerdo ciudad pueblo magico turista viaje negocio lote",
    params: [deLista("figura", "Figura", DE_VIAJE.map((x) => x[1])), { k: "ancho", nombre: "Ancho", def: 65, min: 45, max: 130 }, { k: "letrero", nombre: "Alto del letrero", def: 16, min: 9, max: 35 }, { k: "iman", nombre: "Diámetro del imán", def: 10, min: 5, max: 20, paso: 0.1 }, { k: "hondo", nombre: "Grosor del imán", def: 2, min: 1, max: 5, paso: 0.1 }, piezas(1)],
    consejo: "Imprímelo acostado, sin soportes. El imán se pega atrás con cianoacrilato: que no quede salido. Mantén los imanes sueltos lejos de niños y mascotas; tragarlos es muy peligroso.",
    construir: (p, k) => {
      const h = p.hondo + 1.6, r = conRespaldo(k, DE_VIAJE[p.figura][0], p.ancho, p.ancho, 2.6, h, p.letrero), d = p.iman + 0.3
      // el hueco del imán va donde la figura siempre tiene cuerpo
      return lote(k, k.pegarNombre(k.unir(k.restar(k.unir(r.fondo, k.cil(d + 4, h, 0, 0)), k.cil(d, p.hondo + 0.2, 0, 0, 0)), r.figura), r.letras), Math.round(p.piezas))
    },
  },
]
export const MODELOS_REGALOS: Modelo3D[] = [...MODELOS_RELIGIOSOS, ...MODELOS_LLAVEROS]
