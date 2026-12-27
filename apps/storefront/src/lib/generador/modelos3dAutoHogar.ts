// Accesorios para el auto, baño y refacciones para la casa (27 dic 2026, pedido de Vlado). Mismo
// contrato que modelos3d.ts: apoyado en Z = 0 y sin soportes. Nada de piezas de seguridad del coche
// (frenos, cinturones, sillas, volante, bolsas de aire) ni de gas. Nadie ha impreso estas piezas
// todavía: las medidas de fábrica son un punto de partida. Lo nuevo de cada lista va al final.
import type { Modelo3D } from "./modelos3d"
import { RELIEVE, type S, type XY, alFrente, arco, cinta, circulo, cuadrado, deFrente, ex } from "./modelos3dApoyo"
import { deLista } from "./paramModelo"

const RAD = Math.PI / 180
/** Tornillos del nivelador: [nombre, cuerpo, entre caras de la cabeza, alto de la cabeza] en mm. */
const TORNILLOS: [string, number, number, number][] = [["M6", 6, 10, 4], ["M8", 8, 13, 5.3], ["M10", 10, 17, 6.4], ["1/4 de pulgada", 6.35, 11.1, 4.2], ["5/16 de pulgada", 7.94, 12.7, 5.4], ["3/8 de pulgada", 9.53, 14.3, 6.2]]

const MODELOS_AUTO: Modelo3D[] = [
  {
    id: "adaptador-portavasos",
    nombre: "Adaptador de portavasos con nombre",
    texto: "Para el termo o la botella que no cabe en el portavasos del coche: abajo entra en el hueco y arriba recibe tu termo.",
    categoria: "auto",
    conNombre: true,
    claves: "adaptador portavasos coche auto termo botella grande cup holder expander nombre",
    params: [
      { k: "hueco", nombre: "Diámetro de tu portavasos", def: 70, min: 55, max: 90 },
      { k: "hondo", nombre: "Hondo de tu portavasos", def: 55, min: 30, max: 80 },
      { k: "termo", nombre: "Diámetro de tu termo o botella", def: 92, min: 75, max: 115 },
      { k: "alto", nombre: "Alto del vaso", def: 70, min: 40, max: 110 },
      { k: "asa", nombre: "Ranura para el asa (0 = sin)", def: 0, min: 0, max: 40 },
    ],
    consejo: "Mide tu portavasos por dentro, arriba y abajo, y usa la medida más chica. Imprímelo parado, como sale en la vista, en PETG: el PLA se deforma con el calor dentro del coche. Pruébalo antes de manejar: que no estorbe la palanca ni el freno de mano.",
    construir: (p, k) => {
      const ra = p.hueco / 2 - 3, rb = p.hueco / 2 - 0.25, w = 2.8, R = p.termo / 2 + 0.75 + w, h1 = p.hondo, sube = Math.max(0, R - rb), zf = h1 + sube + 0.5, H = zf + p.alto
      // abajo es macizo (lo rellena la impresora); la boca se abre a 45° para no pedir soportes
      const vaso = k.revolver([[0, 0], [ra, 0], [rb, h1], [R, h1 + sube], [R, H], [R - w, H], [R - w, zf], [0, zf]], 128)
      const cuerpo = p.asa > 0 ? k.restar(vaso, k.bloque(R + 2, p.asa, H, 0, -p.asa / 2, zf + 12)) : vaso
      return k.girar(k.pegarNombre(cuerpo, k.letrasEnPared(() => R, (zf + H) / 2, 1.5 * R, p.alto * 0.5, RELIEVE)), 0, 0, 45)
    },
  },
  {
    id: "gancho-cabecera",
    nombre: "Gancho para la cabecera del asiento",
    texto: "Se prende de costado al tubo de la cabecera y cuelgas la bolsa del mandado o la mochila atrás del asiento.",
    categoria: "auto",
    claves: "gancho cabecera asiento coche auto colgar bolsa mochila mandado headrest hook",
    params: [
      { k: "tubo", nombre: "Diámetro del tubo de la cabecera", def: 12, min: 9, max: 16, paso: 0.5 },
      { k: "caida", nombre: "Largo hacia abajo", def: 50, min: 30, max: 90 },
      { k: "abertura", nombre: "Abertura del gancho", def: 24, min: 14, max: 40 },
      { k: "ancho", nombre: "Ancho", def: 12, min: 8, max: 20 },
    ],
    consejo: "Imprímelo acostado, como sale en la vista, en PETG con 4 perímetros y 40% de relleno. Nadie lo ha probado con peso: empieza con poco y no cuelgues cosas duras o pesadas, que en un frenón salen volando.",
    construir: (p, k) => {
      const d = p.tubo, t = 7, A = p.ancho, Rb = d / 2 + 3.5, Lr = 16, zc = 3.5 + d / 2, boca = 0.45 * d, zb = zc + 0.22 * d, hb = zb + 3, C = p.caida, r = p.abertura / 2 + t / 2
      // el tubo entra por arriba (de costado, ya puesto en el coche) por una boca un poco más angosta que él
      const dado = k.restar(k.bloque(2 * Rb, Lr, hb, -Rb, 0, 0), k.mover(k.girar(k.cil(d + 0.3, Lr + 2, 0, 0, -1), -90, 0, 0), 0, 0, zc), deFrente(k, [[-boca, zc], [boca, zc], [boca, zb], [boca + hb + 1 - zb, hb + 1], [-boca - hb - 1 + zb, hb + 1], [-boca, zb]], Lr + 2, -1))
      // la tira baja pegada a todo el costado del dado, a un lado del tubo, y el gancho abre hacia afuera
      const xs = Rb + t / 2 - 0.5, camino: XY[] = [[xs, Lr], [xs, -C], ...arco(xs + r, -C, r, 180, 360, 24), [xs + 2 * r, -C + 10]]
      return k.unir(dado, ex(k, cinta(camino, t), A))
    },
  },
  {
    id: "soporte-celular-rejilla",
    nombre: "Soporte de celular para la rejilla del aire",
    texto: "Dos dedos se prenden de una aleta de la rejilla y el celular descansa inclinado en su repisa, con paso para el cable.",
    categoria: "auto",
    claves: "soporte celular telefono coche auto rejilla aire ventila clip vent mount",
    params: [
      { k: "ancho", nombre: "Ancho del soporte", def: 60, min: 45, max: 85 },
      { k: "alto", nombre: "Alto del respaldo", def: 85, min: 60, max: 120 },
      { k: "grosor", nombre: "Grosor del celular (con funda)", def: 12, min: 8, max: 18 },
      { k: "aleta", nombre: "Grosor de la aleta de la rejilla", def: 2.5, min: 1.2, max: 6, paso: 0.1 },
      { k: "angulo", nombre: "Inclinación hacia atrás", def: 15, min: 0, max: 30, unidad: "°" },
    ],
    consejo: "Imprímelo de lado, como sale en la vista, en PETG. Mide la aleta de tu rejilla: si queda flojo, bájale 0.2 mm. Sostiene el celular por abajo, no lo aprieta: en baches fuertes se puede salir. Ponlo donde no tape tu vista y no lo toques mientras manejas.",
    construir: (p, k) => {
      const A = p.ancho, g = p.grosor + 1, a = p.angulo * RAD, s = Math.max(0.8, p.aleta - 0.2), lado = 2.6, vf = p.alto * 0.55
      const gira = ([u, v]: XY): XY => [u * Math.cos(a) + v * Math.sin(a), -u * Math.sin(a) + v * Math.cos(a)], caja = (u0: number, v0: number, u1: number, v1: number, girada = false): XY[] => { const q: XY[] = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]; return girada ? q.map(gira) : q }
      // la cuna (respaldo, repisa y labio) va inclinada; los dedos que agarran la aleta salen derechos
      // (el bloque que los une sigue la inclinación del respaldo: no asoma del lado del celular y tapa
      // todo el respaldo por atrás, para que la aleta entre hasta el fondo de la ranura)
      const v0 = vf - s / 2 - lado, v1 = vf + s / 2 + lado, u0 = v1 * Math.tan(a) + 3 / Math.cos(a) - 3, vb = Math.max(6, vf - 32)
      const pegado = (va: number, vz: number, hasta: number): XY[] => [[va * Math.tan(a) + 1, va], [hasta, va], [hasta, vz], [vz * Math.tan(a) + 1, vz]]
      const perfil = k.plano([caja(0, -3, 3, p.alto, true), caja(-g - 3, -3, 3, 0, true), caja(-g - 3, -3, -g, 14, true), caja(u0 + 4, vf + s / 2, u0 + 26, v1), caja(u0 + 4, v0, u0 + 26, vf - s / 2), pegado(v0, v1, u0 + 5), pegado(vb, vb + 3, u0 + 14)], A)
      // ventana en la repisa para el cable, con techo de dos aguas
      const du = g - 3, cable = k.girar(k.envolver(k.bloque(du, 5, 14, -g + 1.5, -4, A / 2 - 7), k.bloque(0.2, 5, 0.1, -g / 2 - 0.1, -4, A / 2 + 7 + du / 2)), 0, 0, -p.angulo)
      return k.restar(perfil, cable)
    },
  },
]

const MODELOS_HOGAR: Modelo3D[] = [
  {
    id: "jabonera-drenaje",
    nombre: "Jabonera con drenaje y nombre",
    texto: "El jabón descansa sobre barras y el agua escurre por un pico hacia el lavabo, así no se hace baba. Con tu nombre al frente.",
    categoria: "hogar",
    conNombre: true,
    claves: "jabonera jabon drenaje escurre baño lavabo regadera cocina nombre",
    params: [
      { k: "largo", nombre: "Largo", def: 130, min: 100, max: 180 },
      { k: "ancho", nombre: "Ancho", def: 90, min: 70, max: 130 },
      { k: "alto", nombre: "Alto", def: 28, min: 22, max: 45 },
      { k: "barras", nombre: "Barras", def: 5, min: 3, max: 8, paso: 1, unidad: "" },
    ],
    consejo: "Imprímela en PETG como sale en la vista, con 4 perímetros y sin soportes. Ponla con el pico hacia el lavabo y lávala seguido: el jabón se junta entre las barras.",
    construir: (p, k) => {
      const L = p.largo, W = p.ancho, H = p.alto, w = 2.4, f0 = 5, sube = 4, n = Math.round(p.barras), yb = W / 2 - 8, alto = f0 + sube + 4
      // el piso baja hacia el pico
      // (con las esquinas redondas por dentro, para que la pared no se adelgace en las esquinas)
      const hueco = k.cruzar(k.envolver(k.bloque(1, W - 2 * w, H, w, w, f0), k.bloque(1, W - 2 * w, H - sube, L - w - 1, w, f0 + sube)), k.bloque(L - 2 * w, W - 2 * w, H + 2, w, w, 0, 10 - w))
      const barra = (i: number) => k.bloque(L - 2 * w - 12, 3, alto - 1, w + 8, w + 6 + ((W - 2 * w - 15) * i) / (n - 1), 1)
      // el pico baja recto hasta la cama: no queda nada volando
      const pico = k.unir(k.envolver(k.bloque(0.2, 16, f0, -0.2, yb, 0), k.bloque(0.2, 16, f0 - 2, -12, yb, 0)), ...[-2, 16].map((y) => k.envolver(k.bloque(0.2, 2, f0 + 5, -0.2, yb + y, 0), k.bloque(0.2, 2, f0 + 1, -12, yb + y, 0))))
      const cuerpo = k.unir(k.restar(k.bloque(L, W, H, 0, 0, 0, 10), hueco, k.bloque(w + 2, 16, H, -1, yb, f0)), pico, ...Array.from({ length: n }, (_, i) => barra(i)))
      return alFrente(k, cuerpo, L - 34, H * 0.55, L / 2, H / 2)
    },
  },
  {
    id: "porta-cepillos",
    nombre: "Porta cepillos de dientes con nombre",
    texto: "Cada cepillo en su hueco, sin tocarse, y con una salida abajo para que escurra el agua. Con el nombre de la familia al frente.",
    categoria: "hogar",
    conNombre: true,
    claves: "porta cepillos dientes cepillo dental pasta baño familia organizador nombre",
    params: [
      { k: "cepillos", nombre: "Cepillos", def: 4, min: 2, max: 6, paso: 1, unidad: "" },
      { k: "hueco", nombre: "Diámetro de cada hueco", def: 20, min: 14, max: 32 },
      { k: "alto", nombre: "Alto", def: 95, min: 70, max: 130 },
    ],
    consejo: "Imprímelo parado, como sale en la vista, en PETG con 3 perímetros y sin soportes. Lávalo cada semana: en el fondo se junta agua y pasta.",
    construir: (p, k) => {
      const n = Math.round(p.cepillos), d = p.hueco, H = p.alto, paso = d + 3, W = n * paso + 3, F = d + 7, piso = 2.4
      const x = (i: number) => 3 + d / 2 + i * paso
      // cada hueco escurre por atrás por una ventanita con techo de dos aguas
      const sale = (i: number) => deFrente(k, [[x(i) - 2.5, piso], [x(i) + 2.5, piso], [x(i) + 2.5, piso + 4], [x(i), piso + 6.5], [x(i) - 2.5, piso + 4]], F / 2 + 1, F / 2)
      return alFrente(k, k.restar(k.bloque(W, F, H, 0, 0, 0, 4), ...Array.from({ length: n }, (_, i) => [k.cil(d, H, x(i), F / 2 + 0.5, piso), sale(i)]).flat()), W - 14, Math.min(22, H * 0.3), W / 2, H * 0.55)
    },
  },
  {
    id: "perilla-electrodomestico",
    nombre: "Perilla para electrodomésticos",
    texto: "Repón la perilla rota del ventilador, la lavadora, la licuadora o el radio. Para eje en D (con un lado plano) o eje redondo con tornillo.",
    categoria: "hogar",
    claves: "perilla boton electrodomestico lavadora ventilador licuadora radio eje en d refaccion repuesto knob",
    params: [
      deLista("eje", "Tipo de eje", ["En D, con un lado plano", "Redondo, con tornillo que lo aprieta"]),
      { k: "diametroEje", nombre: "Diámetro del eje", def: 6, min: 4, max: 10, paso: 0.1 },
      { k: "plano", nombre: "Eje en D: de lo plano a lo redondo", def: 4.5, min: 2.5, max: 9.5, paso: 0.1 },
      { k: "hondo", nombre: "Lo que entra el eje", def: 12, min: 6, max: 20 },
      { k: "diametro", nombre: "Diámetro de la perilla", def: 36, min: 20, max: 60 },
      { k: "alto", nombre: "Alto de la perilla", def: 18, min: 12, max: 35 },
      deLista("marca", "La marca que señala", ["Del lado plano del eje", "Del lado contrario"]),
      { k: "holgura", nombre: "Holgura del eje", def: 0.2, min: 0, max: 0.5, paso: 0.05 },
    ],
    consejo: "Mide el eje con vernier. Imprímela con la cara al piso, como sale en la vista, en PETG con 4 perímetros y sin soportes. La de eje redondo se aprieta con un tornillo M3 de 12 a 16 mm. No es para estufas, hornos ni llaves de gas: el plástico se ablanda con el calor.",
    construir: (p, k) => {
      const D = p.diametro, H = p.alto, d = p.diametroEje + p.holgura, hondo = Math.min(p.hondo, H - 3), z = H - hondo, lado = p.marca ? -1 : 1
      const estrias = Math.max(8, Math.round((Math.PI * D) / 7)), cuerpo = k.revolver([[0, 0], [D / 2 - 2, 0], [D / 2, 2], [D / 2, H - 1], [D / 2 - 1, H], [0, H]], 96)
      const cortes: S[] = Array.from({ length: estrias }, (_, i) => { const a = (2 * Math.PI * (i + 0.5)) / estrias; return k.cil(3.2, H + 2, (D / 2 + 0.6) * Math.cos(a), (D / 2 + 0.6) * Math.sin(a), -1, 16) })
      // la marca: una raya en la cara y una muesca en la orilla
      cortes.push(k.bloque(D / 2 - 4, 1.6, 0.61, lado > 0 ? 3 : -D / 2 + 1, -0.8, -0.01), k.cil(4.4, H + 2, lado * (D / 2 + 0.9), 0, -1, 16))
      if (p.eje === 0) {
        const plano = Math.min(p.plano, p.diametroEje - 0.3) - p.diametroEje / 2 + p.holgura / 2
        cortes.push(k.restar(k.cil(d, hondo + 1, 0, 0, z), k.bloque(d, d + 2, hondo + 3, plano, -d / 2 - 1, z - 1)))
      } else {
        cortes.push(k.cil(d, hondo + 1, 0, 0, z))
        const zt = H - Math.max(3.5, hondo / 2), afuera = D / 2 - d / 2 - 6
        // hoyos acostados con el techo en punta (de gota), para que no pidan soportes
        const gota = (dd: number, largo: number) => k.girar(k.envolver(k.cil(dd, largo, 0, 0, 0, 24), k.bloque(0.1, 0.1, largo, -(dd / 2) * Math.SQRT2, -0.05, 0)), 0, 90, 0)
        cortes.push(k.mover(gota(2.7, D / 2 + 2), 0, 0, zt))
        if (afuera > 1) cortes.push(k.mover(gota(6.2, afuera + 2), d / 2 + 6, 0, zt))
      }
      return k.restar(cuerpo, ...cortes)
    },
  },
  {
    id: "tapon-regaton",
    nombre: "Tapón o regatón para tubo",
    texto: "El tapón entra en la punta del tubo y la cierra; el regatón la cubre por fuera para que la pata no raye el piso. Redondo o cuadrado.",
    categoria: "hogar",
    flexible: true,
    claves: "tapon regaton tubo pata silla mesa andadera baston redondo cuadrado ptr refaccion repuesto",
    params: [
      deLista("tipo", "Tipo", ["Tapón: entra en el tubo", "Regatón: cubre el tubo por fuera"]),
      deLista("forma", "Forma del tubo", ["Redondo", "Cuadrado"]),
      { k: "dentro", nombre: "Medida del tubo por dentro", def: 22, min: 8, max: 58, paso: 0.1 },
      { k: "fuera", nombre: "Medida del tubo por fuera", def: 25, min: 10, max: 60, paso: 0.1 },
      { k: "hondo", nombre: "Lo que entra o cubre", def: 18, min: 8, max: 40 },
      { k: "piezas", nombre: "Piezas iguales", def: 4, min: 1, max: 12, paso: 1, unidad: "" },
    ],
    consejo: "En TPU 95A (flexible) entra a presión y no raya el piso. Si lo haces en PETG queda duro: mide con vernier y, si entra muy justo, líjalo. Imprímelo como sale en la vista, sin soportes.",
    construir: (p, k) => {
      const forma = (r: number): XY[] => (p.forma ? cuadrado(r) : circulo(r)), F = Math.max(p.fuera, p.dentro + 1.6), hondo = p.hondo
      // en el cuadrado las esquinas se abren más que los lados: el chaflán entra menos y el diente sube más despacio
      const ch = p.forma ? 0.7 : 1, sube = p.forma ? 1.05 : 0.75, base = (R: number): S => ex(k, forma(R - ch), 1, 0, R / (R - ch))
      let pieza: S
      if (p.tipo === 0) {
        const r = p.dentro / 2 - 0.5, R = F / 2
        // cabeza con chaflán y un cuerpo con dientes más anchos del lado de la cabeza: entran fácil y no se salen
        const dientes = Array.from({ length: Math.max(1, Math.floor((hondo - 3) / 4.5)) }, (_, i) => [ex(k, forma(r), sube, 4.5 + i * 4.5, (r + 0.75) / r), ex(k, forma(r + 0.75), 2.4, 4.5 + sube + i * 4.5, r / (r + 0.75))]).flat()
        const macizo = k.unir(base(R), ex(k, forma(R), 2, 1), ex(k, forma(r), hondo, 3), ...dientes)
        pieza = r > 4.5 ? k.restar(macizo, ex(k, forma(r - 2), hondo, 4.2)) : macizo
      } else {
        const r = F / 2 + 0.2, R = r + 2.4
        pieza = k.restar(k.unir(base(R), ex(k, forma(R), hondo + 3, 1)), ex(k, forma(r), hondo + 1, 4))
      }
      const n = Math.round(p.piezas), b = pieza.boundingBox(), paso = b.max[0] - b.min[0] + 4, cols = Math.ceil(Math.sqrt(n))
      return n < 2 ? pieza : k.unir(...Array.from({ length: n }, (_, i) => k.mover(pieza, (i % cols) * paso, -Math.floor(i / cols) * paso, 0)))
    },
  },
  {
    id: "nivelador-mueble",
    nombre: "Nivelador de mueble para tornillo",
    texto: "La cabeza de un tornillo hexagonal queda atrapada en la pata: al girarla, el tornillo sube o baja en la rosca del mueble y lo nivelas.",
    categoria: "hogar",
    claves: "nivelador pata mueble mesa lavadora refrigerador tornillo hexagonal nivelar cojo refaccion repuesto",
    params: [
      deLista("tornillo", "Tornillo", TORNILLOS.map((x) => x[0]), 1),
      { k: "base", nombre: "Diámetro de la base", def: 40, min: 25, max: 80 },
      { k: "alto", nombre: "Alto", def: 16, min: 12, max: 50 },
      { k: "piezas", nombre: "Piezas iguales", def: 4, min: 1, max: 8, paso: 1, unidad: "" },
    ],
    consejo: "Se imprime de cabeza, como sale en la vista, en PETG con 4 perímetros y 40% de relleno, sin soportes. Mete el tornillo por el lado ancho y pégale un fieltro encima. Nadie lo ha probado con peso: no lo uses en muebles muy pesados sin revisarlo.",
    construir: (p, k) => {
      const [, cuerpo, caras, cabeza] = TORNILLOS[p.tornillo], R = p.base / 2, H = p.alto, hk = cabeza + 1.5, rt = Math.min(R, Math.max(cuerpo / 2 + 5, R - Math.max(0, H - hk - 3)))
      // lo que toca el mueble va en la cama; la base se abre a 45° hacia arriba
      const pata = k.restar(k.revolver([[0, 0], [rt, 0], [R, R - rt], [R, H], [0, H]], 96), k.barreno(cuerpo + 0.5, H), k.cil((caras + 0.3) / Math.cos(Math.PI / 6), hk + 1, 0, 0, H - hk, 6))
      const n = Math.round(p.piezas), cols = Math.ceil(Math.sqrt(n))
      return n < 2 ? pata : k.unir(...Array.from({ length: n }, (_, i) => k.mover(pata, (i % cols) * (2 * R + 4), -Math.floor(i / cols) * (2 * R + 4), 0)))
    },
  },
]

export const MODELOS_AUTO_HOGAR: Modelo3D[] = [...MODELOS_AUTO, ...MODELOS_HOGAR]
