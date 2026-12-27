// Cosas útiles para la casa, el escritorio y el coche, segunda tanda (27 dic 2026, pedido de Vlado):
// engrane recto, maceta con autorriego, maceta de pared o colgante, asa para bolsas, base vertical
// para laptop, clip de lentes para la visera, pastillero semanal, abridor de frascos, engrosador de
// mango, etiqueta de mochila y tirador de cierre. Las ayudas no son dispositivos médicos. Mismo contrato que modelos3d.ts: apoyado en Z = 0 y
// sin soportes. Nada de piezas de seguridad. Nadie ha impreso estas piezas todavía: las medidas de
// fábrica son un punto de partida.
import { perfilEngrane } from "./engranes"
import type { Modelo3D } from "./modelos3d"
import { RAD, RELIEVE, type S, type XY, arco, cinta, corrediza, deFrente, ex, gota, lote, palitos, piezas } from "./modelos3dApoyo"
import { deLista } from "./paramModelo"

/** Las medidas de la maceta con autorriego (las usa también su prueba); la de adentro se mide desde su pata. */
export function medidasAutorriego(p: Record<string, number>) {
  const R = p.diametro / 2, H = p.alto, w = 2.4, t = 2, sube = 3, ri = R - w - 0.5, zt = H - sube, zf = 0.14 * H
  // el embudo sube a 45° de la pata a la pared; si la maceta es baja y ancha, la pata se ensancha
  const rf = Math.max(12, 0.3 * R, ri - (0.55 * H - zf)), zc = zf + ri - rf, boca = Math.max(10, Math.min(24, 0.32 * R, ri - t - rf - 0.2))
  return { R, H, w, t, sube, ri, zt, zf, rf, zc, boca, yb: ri - t - boca / 2 + 0.8, nivel: sube + zf + 0.7 * (zc - zf) }
}

/** Los pasos que dan vuelta para ir de (x0, y) a (x1, y) por un camino en U: asa, clip. */
const vuelta = (cx: number, cy: number, r: number, a0: number, a1: number): XY[] => arco(cx, cy, r, a0, a1, 12)

export const MODELOS_UTILES: Modelo3D[] = [
  {
    id: "engrane-recto",
    nombre: "Engrane recto a tu medida",
    texto: "Engrane de dientes rectos con perfil de evolvente, el que sí engrana. Pon el módulo y los dientes, y elige cómo se agarra al eje: liso, con cuñero, en D o con prisionero.",
    categoria: "hogar",
    claves: "engrane engranaje recto evolvente modulo dientes pinon refaccion repuesto juguete motor eje cunero prisionero gear",
    params: [
      { k: "modulo", nombre: "Módulo", def: 2, min: 1, max: 5, paso: 0.25 },
      { k: "dientes", nombre: "Dientes", def: 20, min: 12, max: 80, paso: 1, unidad: "" },
      { k: "grosor", nombre: "Grosor", def: 8, min: 3, max: 30 },
      { k: "barreno", nombre: "Diámetro del eje (0 = sin barreno)", def: 5, min: 0, max: 30, paso: 0.1 },
      deLista("sujecion", "Cómo se agarra al eje", ["Barreno liso", "Con cuñero", "Eje en D, con un lado plano", "Prisionero M3 en la maza"]),
      { k: "plano", nombre: "Eje en D: de lo plano a lo redondo", def: 4.5, min: 2.5, max: 29, paso: 0.1 },
      { k: "maza", nombre: "Alto de la maza (0 = sin)", def: 0, min: 0, max: 25 },
      { k: "juego", nombre: "Juego entre dientes", def: 0.15, min: 0, max: 0.4, paso: 0.05 },
    ],
    consejo: "Dos engranes del mismo módulo engranan con sus centros a módulo × (dientes de uno + dientes del otro) ÷ 2. Imprímelo acostado, como sale en la vista, en PETG o nylon con 4 perímetros y 60% de relleno, sin soportes. El prisionero es un tornillo M3 que hace su rosca en el plástico. El plástico no aguanta la carga de un engrane de metal: sirve para juguetes, mecanismos ligeros y prototipos, no para máquinas con fuerza ni piezas de seguridad.",
    construir: (p, k) => {
      const z = Math.round(p.dientes), m = p.modulo, e = perfilEngrane(z, m, 20, p.juego), H = p.grosor, d = Math.min(p.barreno, 2 * e.rf - 3 * m - 2), hoyo = d >= 1.5, tipo = hoyo ? p.sujecion : 0
      // el prisionero necesita maza: si no la pediste, sale de 9 mm
      const hm = tipo === 3 ? Math.max(p.maza, 9) : p.maza, dm = Math.min(2 * e.rf - 1, Math.max(d + (tipo === 3 ? 12 : 8), 0.9 * e.r)), T = H + hm
      const cuerpo = hm > 0 ? k.unir(ex(k, e.pts as XY[], H), k.cil(dm, T, 0, 0, 0, 96)) : ex(k, e.pts as XY[], H)
      if (!hoyo) return cuerpo
      const cortes: S[] = [k.cil(d + 0.2, T + 2, 0, 0, -1, 64)]
      // cuñero como el de la norma: ancho de un cuarto del eje y hondo de un octavo
      if (tipo === 1) cortes.push(k.bloque(Math.max(2, d / 4), d / 2 + Math.max(1, d / 8), T + 2, -Math.max(2, d / 4) / 2, 0, -1))
      if (tipo === 2) cortes[0] = k.restar(cortes[0], k.bloque(d, d + 2, T + 4, Math.min(p.plano, d - 0.3) - d / 2 + 0.1, -d / 2 - 1, -2))
      if (tipo === 3) cortes.push(k.mover(gota(k, 2.7, dm / 2 + 1), 0, 0, H + hm / 2))
      return k.restar(cuerpo, ...cortes)
    },
  },
  {
    id: "maceta-autorriego",
    nombre: "Maceta con autorriego y nombre",
    texto: "Dos piezas: la de afuera guarda el agua y la de adentro lleva la tierra, que la sube sola por su pata. Riegas por la boca de un lado y por ahí mismo ves cuánta agua queda.",
    categoria: "hogar",
    conNombre: true,
    claves: "maceta autorriego auto riego deposito agua planta suculenta hierbas macetero nombre regalo self watering",
    params: [
      { k: "diametro", nombre: "Diámetro", def: 110, min: 80, max: 160 },
      { k: "alto", nombre: "Alto", def: 95, min: 70, max: 150 },
    ],
    consejo: "Imprime las dos piezas paradas, como salen en la vista, en PETG con 4 perímetros y sin soportes. Llena de tierra también la pata: por ahí sube el agua. Echa el agua por la boca hasta que salga por el hoyo del costado: ése es el tope. Antes de ponerla sobre un mueble, llénala de agua un día para ver que no gotee.",
    construir: (p, k) => {
      const { R, H, w, t, ri, zt, zf, rf, zc, boca, yb, nivel } = medidasAutorriego(p), a = 2
      const fuera = k.restar(k.revolver([[0, 0], [R - 1.5, 0], [R, 1.5], [R, H], [R - w + 1.5, H], [R - w, H - 1.5], [R - w, w], [0, w]], 128), k.mover(gota(k, 6, w + 2), R - w - 1, 0, nivel))
      // la de adentro: pata con ranuras, embudo a 45° y pared; arriba se abre para sentarse en la orilla de la de afuera
      const q = t * (Math.SQRT2 - 1), pared = k.revolver([[0, 0], [rf, 0], [rf, zf], [ri, zc], [ri, zt - a], [ri + a, zt], [ri - t, zt], [ri - t, zc + q], [rf - t, zf + q], [rf - t, t], [0, t]], 128)
      const lleno = k.revolver([[0, 0], [rf, 0], [rf, zf], [ri, zc], [ri, zt], [0, zt]], 128)
      const ranuras = Array.from({ length: 6 }, (_, i) => k.girar(k.bloque(t + 2, 3, zf - t - 2.5, rf - t - 1, -1.5, t + 1), 0, 0, 60 * i + 30))
      // la boca para regar: un tubo pegado a la pared que baja hasta el depósito
      const dentro = k.restar(k.unir(pared, k.cruzar(k.cil(boca + 3.2, zt, 0, yb, 0), lleno)), k.cil(boca, zt + 2, 0, yb, -1), ...ranuras)
      const nombre = k.letrasEnPared(() => R, H * 0.55, 1.3 * R, Math.min(0.3 * H, 30), RELIEVE)
      return k.unir(k.pegarNombre(fuera, nombre), k.mover(dentro, 2 * R + 8, 0, 0))
    },
  },
  {
    id: "maceta-pared",
    nombre: "Maceta de pared o colgante con nombre",
    texto: "La de pared es plana por atrás y se cuelga de una pija por su ojo de cerradura; la colgante es redonda y trae tres ojos para los cordones. Las dos pueden llevar nombre.",
    categoria: "hogar",
    conNombre: true,
    claves: "maceta pared colgante colgar macetero plantas hierbas suculentas balcon cordones macrame nombre",
    params: [
      deLista("tipo", "Cómo se cuelga", ["En la pared, de una pija", "Colgante, de tres cordones"]),
      { k: "ancho", nombre: "Ancho", def: 120, min: 80, max: 180 },
      { k: "alto", nombre: "Alto", def: 90, min: 60, max: 140 },
      deLista("fondo", "Fondo", ["Cerrado", "Con hoyos de drenaje"]),
    ],
    consejo: "Imprímela parada, como sale en la vista, en PETG con 4 perímetros y sin soportes. La de pared va con una pija de cabeza de 8 mm en un taquete; la colgante, con tres cordones del mismo largo. Con tierra mojada pesa más de lo que parece y nadie la ha probado con peso: cuélgala donde no caiga sobre nadie y revísala seguido. Con hoyos de drenaje gotea: ponla afuera.",
    construir: (p, k) => {
      const R = p.ancho / 2, H = p.alto, w = 2.4, alto = Math.min(0.36 * H, 30)
      if (p.tipo === 0) {
        const B = 14, g = 3.2, luna = (r: number, b: number): XY[] => [...arco(0, 0, r, 180, 360, 48), [r, b], [-r, b]], zk = H + 8, rh = 4.75, sw = 2.3, c = rh * Math.SQRT1_2
        // la oreja sube de la pared de atrás, con su ojo de cerradura: la cabeza entra por abajo y la pija sube al cuello
        const oreja = k.envolver(k.bloque(30, g, 12, -15, B - g, H - 1), k.mover(k.girar(k.cil(30, g), -90, 0, 0), 0, B - g, H + 11))
        const ojo = deFrente(k, [...arco(0, zk, rh, 135, 405, 24), [sw, zk + 2 * c - sw], [sw, zk + 11], [0, zk + 11 + sw], [-sw, zk + 11], [-sw, zk + 2 * c - sw]], g + 2, B - g - 1)
        const hoyos = p.fondo ? [-0.5, 0, 0.5].map((x) => k.barreno(5, w, x * R, -0.4 * R)) : []
        return k.pegarNombre(k.restar(k.unir(ex(k, luna(R, B), H), oreja), ex(k, luna(R - w, B - g), H + 40, w), ojo, ...hoyos), k.letrasEnPared(() => R, H / 2, 1.3 * R, alto, RELIEVE))
      }
      const rb = 0.8 * R, radio = (z: number) => rb + ((R - rb) * z) / H, za = H - 18
      const ojo = (i: number) => k.girar(k.restar(k.envolver(k.cil(10, 4, R + 3.2, 0, H - 4), k.cil(4, 1, radio(za) - 1.5, 0, za)), k.cil(4.4, 30, R + 3.6, 0, H - 29)), 0, 0, 90 + 120 * i)
      const hoyos = p.fondo ? [k.barreno(6, w), ...[0, 1, 2].map((i) => k.girar(k.barreno(5, w, 0.5 * rb, 0), 0, 0, 120 * i))] : []
      const vaso = k.restar(k.unir(k.revolver([[0, 0], [rb, 0], [R, H], [R - w, H], [radio(w) - w, w], [0, w]], 128), ...[0, 1, 2].map(ojo)), ...hoyos)
      return k.pegarNombre(vaso, k.letrasEnPared(radio, H / 2, 1.2 * radio(H / 2), alto, RELIEVE))
    },
  },
  {
    id: "asa-bolsas",
    nombre: "Asa para cargar las bolsas del súper",
    texto: "Cuelgas las bolsas en sus dos ganchos y cargas todo de una sola asa ancha, que no te corta los dedos. Puede llevar tu nombre.",
    categoria: "hogar",
    conNombre: true,
    claves: "asa agarradera gancho cargar bolsas super mandado mercado compras dedos nombre grocery bag holder",
    params: [
      { k: "largo", nombre: "Largo", def: 110, min: 90, max: 150 },
      { k: "caida", nombre: "Alto", def: 60, min: 50, max: 85 },
      { k: "grosor", nombre: "Grosor del asa", def: 10, min: 8, max: 14 },
      { k: "ancho", nombre: "Ancho", def: 20, min: 14, max: 35 },
    ],
    consejo: "Imprímela acostada, como sale en la vista, en PETG con 4 perímetros y 40% de relleno, sin soportes: así las capas corren a lo largo del asa y aguanta más. Nadie la ha probado con peso: empieza con poco y no cargues botellas de vidrio ni cosas que se rompan si se suelta.",
    construir: (p, k) => {
      const L = p.largo, H = p.caida, t = p.grosor, A = p.ancho, r = 12, e = 0.16 * L, r2 = 7, x = L / 2 - r
      // media asa: baja por el costado, da vuelta por abajo y remata en una punta que no deja salir la bolsa
      const medio: XY[] = [[x, 0], ...vuelta(x, -r, r, 90, 0), ...vuelta(x, -H + r, r, 0, -90), ...vuelta(x - e, -H + r2, r2, 270, 180), [x - e - r2, -H + r2 + 5]]
      const asa = ex(k, cinta([...medio.map(([a, b]): XY => [-a, b]).reverse(), ...medio], t), A), n = k.letras(2 * x - 16, t - 3.5, RELIEVE)
      return k.pegarNombre(asa, n && k.mover(n, 0, 0, A))
    },
  },
  {
    id: "base-laptop-vertical",
    nombre: "Base vertical para laptop con nombre",
    texto: "Guarda la laptop cerrada y de canto, para que no ocupe el escritorio. La ranura sale del grosor de la tuya y la base es ancha para que no se ladee.",
    categoria: "escritorio",
    conNombre: true,
    claves: "base vertical laptop portatil computadora notebook soporte parada dock escritorio ahorrar espacio nombre",
    params: [
      { k: "grosor", nombre: "Grosor de tu laptop", def: 18, min: 8, max: 40, paso: 0.5 },
      { k: "largo", nombre: "Largo", def: 160, min: 100, max: 260 },
      { k: "alto", nombre: "Alto de las paredes", def: 55, min: 35, max: 90 },
      { k: "ancho", nombre: "Ancho de la base", def: 120, min: 90, max: 200 },
    ],
    consejo: "Mide tu laptop cerrada en su parte más gruesa, con todo y patitas de goma. Imprímela como sale en la vista, con 3 perímetros y 20% de relleno, sin soportes, y pega fieltro en la ranura y gomitas abajo. Antes de soltar la laptop, revisa que quede firme y que no tape sus salidas de aire.",
    construir: (p, k) => {
      const s = (p.grosor + 1) / 2, hw = p.alto, L = p.largo, zs = 6, Ht = zs + hw, pie = 5 + 0.3 * hw, Wb = Math.max(p.ancho / 2, s + pie + 16)
      const lado: XY[] = [[Wb, 0], [Wb, 4], [Wb - 2, zs], [s + pie, zs], [s + 5, Ht], [s + 1.5, Ht], [s, Ht - 1.5], [s, zs]]
      const cuerpo = deFrente(k, [...lado, ...lado.map(([a, b]): XY => [-a, b]).reverse()], L), x0 = s + pie + 2, x1 = Wb - 3, n = k.letras(L - 24, x1 - x0, RELIEVE + 0.4)
      // el nombre va acostado en el ala de la base, para leerse desde un lado
      return k.pegarNombre(cuerpo, n && k.mover(k.girar(n, 0, 0, 90), (x0 + x1) / 2, L / 2, zs - 0.4))
    },
  },
  {
    id: "clip-lentes-visera",
    nombre: "Clip para lentes en la visera",
    texto: "Se prende de la visera del coche y guarda tus lentes de una patilla, a la mano y sin que se rayen en el tablero.",
    categoria: "auto",
    claves: "clip lentes gafas anteojos visera parasol coche auto sujetador porta lentes sunglasses visor",
    params: [
      { k: "visera", nombre: "Grosor de la visera", def: 20, min: 10, max: 32 },
      { k: "fondo", nombre: "Lo que entra en la visera", def: 40, min: 25, max: 60 },
      { k: "patilla", nombre: "Grosor de la patilla de tus lentes", def: 3, min: 2, max: 6, paso: 0.5 },
      { k: "ancho", nombre: "Ancho", def: 18, min: 12, max: 30 },
    ],
    consejo: "Imprímelo de lado, como sale en la vista, en PETG con 4 perímetros y sin soportes: así dobla sin tronarse. Ponlo del lado de la visera que no tape tu vista ni el espejo, y no saques ni guardes los lentes mientras manejas. Si queda flojo, baja 1 mm el grosor de la visera.",
    construir: (p, k) => {
      const { t, G, D, sq, r2, pz, dedo } = medidasClip(p), brazo = (x: number) => G - (sq * x) / D
      // la U abraza la visera y se cierra un poco en la boca; el dedo de arriba corre parejo con el brazo y aprieta la patilla contra él
      const camino: XY[] = [[D + 4, -2], [D, 0], ...vuelta(0, G / 2, G / 2, 270, 90), ...vuelta(D, brazo(D) + r2, r2, -90, 90), [D - dedo, brazo(D - dedo) + 2 * r2 - pz], [D - dedo - 4, brazo(D - dedo - 4) + 2 * r2 - pz + 2]]
      return ex(k, cinta(camino, t), p.ancho)
    },
  },
  {
    id: "pastillero-semanal",
    nombre: "Pastillero semanal con nombre",
    texto: "Siete espacios, uno por día, y una tapa corrediza que truena en cada parada: la recorres un paso y se abre sólo el día que toca. Lleva tu nombre en la tapa.",
    categoria: "hogar",
    conNombre: true,
    claves: "pastillero semanal pastillas vitaminas medicinas organizador siete dias tapa corrediza viaje adulto mayor nombre pill box",
    params: [
      { k: "ancho", nombre: "Ancho de cada espacio", def: 24, min: 18, max: 40 },
      { k: "largo", nombre: "Largo de cada espacio", def: 20, min: 14, max: 32 },
      { k: "hondo", nombre: "Hondo", def: 16, min: 10, max: 30 },
      deLista("marcas", "Marcas en la orilla", ["Días: L M M J V S D", "Números del 1 al 7"]),
    ],
    consejo: "Imprime la caja y la tapa como salen en la vista, en PETG o PLA con capas de 0.2 mm y sin soportes. Las marcas de la orilla van en el orden en que se abren los espacios: el primero es el del fondo. No es un dispositivo médico ni sustituye lo que te indique tu médico; no cierra hermético ni es a prueba de niños: guárdalo fuera de su alcance. Lávalo antes de usarlo. Si la tapa entra muy justa, lija sus orillas.",
    construir: (p, k) => {
      const { W, cl, div, w, T, piso, L, zc, Wo, paradas } = medidasPastillero(p)
      const c = corrediza(k, { W, L, zc, w, T, muescas: paradas })
      const muros = Array.from({ length: 6 }, (_, i) => k.bloque(W + 1, div, zc - piso + 0.3, w - 0.5, w + (i + 1) * cl + i * div, piso - 0.5))
      // la primera marca es la del primer espacio que se destapa: el del fondo
      const dias = Array.from({ length: 7 }, (_, i) => k.mover(palitos(k, p.marcas === 0 ? "LMMJVSD"[i] : i + 1, 4.2, 0.7, zc + T - 0.1), w / 2 - 0.2, w + L - (i + 0.5) * cl - i * div, 0))
      const caja = k.unir(k.restar(k.bloque(Wo, L + 2 * w, zc + T, 0, 0, 0, 3), k.bloque(W, L, zc + T, w, w, piso), c.canal), ...muros, c.topes, ...dias)
      const a = Math.min(22, W - 6), agarre = [4, 6.5, 9].map((y) => k.bloque(a, 1.2, 0.9, Wo / 2 - a / 2, y, T - 0.1)), n = k.letras(L - 26, W - 9, RELIEVE)
      const tapa = k.pegarNombre(k.unir(c.tapa, ...agarre), n && k.mover(k.girar(n, 0, 0, 90), Wo / 2, 13 + (L + w - 13) / 2, T - 0.1))
      return k.unir(caja, k.mover(tapa, Wo + 6, 0, 0))
    },
  },
  {
    id: "abridor-frascos",
    nombre: "Abridor de frascos con nombre",
    texto: "Una V con dientes que agarra tapas de casi cualquier tamaño: la encajas hasta donde tope y giras con todo el mango, sin apretar con los dedos.",
    categoria: "hogar",
    conNombre: true,
    claves: "abridor frascos tapas botellas destapar ayuda artritis manos agarre palanca cocina adulto mayor nombre jar opener",
    params: [
      { k: "tapa", nombre: "Tapa más grande", def: 80, min: 60, max: 100 },
      { k: "mango", nombre: "Largo del mango", def: 80, min: 60, max: 130 },
      { k: "grosor", nombre: "Grosor", def: 6, min: 5, max: 9, paso: 0.5 },
    ],
    consejo: "Imprímelo acostado, como sale en la vista, en PETG con 5 perímetros y 50% de relleno, sin soportes; si no cabe derecho en tu cama, gíralo en diagonal o acorta el mango. Encaja la tapa en la V hasta que tope y gira despacio. Es una ayuda de cocina, no un dispositivo médico. Nadie lo ha probado con fuerza: si truena o se abre, deja de usarlo. No lo uses con frascos calientes ni con tapas de presión.",
    construir: (p, k) => {
      const { a0, a1, Lj, m, pared, t } = medidasAbridor(p), Lh = p.mango, am = 30, u: XY = [Math.cos(m), Math.sin(m)], nn: XY = [Math.sin(m), -Math.cos(m)]
      const cuerpo = k.unir(k.envolver(k.cil(a0 + 2 * pared, t, 0, 0, 0, 64), ...[1, -1].map((q) => k.cil(2 * pared, t, Lj, q * (a1 / 2 + pared * 0.75), 0, 48))), k.bloque(Lh + a0 / 2, am, t, -Lh - a0 / 2 - pared + 6, -am / 2, 0, am / 2 - 1))
      const boca = k.unir(k.cil(a0, t + 2, 0, 0, -1, 48), ex(k, [[0, -a0 / 2], [Lj + 40, -(a0 / 2 + (Lj + 40) * Math.tan(m))], [Lj + 40, a0 / 2 + (Lj + 40) * Math.tan(m)], [0, a0 / 2]], t + 2, -1))
      // dientes de sierra en los dos labios: muerden la orilla de la tapa
      const cuantos = Math.floor((Lj - 8) / 4), diente = (i: number, q: number): S => {
        const s = 6 + 4 * i, px = s * u[0], py = a0 / 2 + s * u[1], pts: XY[] = [[px - 0.5 * nn[0], py - 0.5 * nn[1]], [px + 3 * u[0] - 0.5 * nn[0], py + 3 * u[1] - 0.5 * nn[1]], [px + 0.6 * u[0] + 1.3 * nn[0], py + 0.6 * u[1] + 1.3 * nn[1]]]
        return ex(k, pts.map(([x, y]): XY => [x, q * y]), t)
      }
      const dientes = [1, -1].flatMap((q) => Array.from({ length: cuantos }, (_, i) => diente(i, q)))
      const x1 = -a0 / 2 - pared - 2, x0 = -Lh - a0 / 2 - pared + 6 + 16, n = k.letras(x1 - x0, am - 10, RELIEVE)
      return k.pegarNombre(k.restar(k.unir(k.restar(cuerpo, boca), ...dientes), k.barreno(6, t, x0 - 8, 0)), n && k.mover(n, (x0 + x1) / 2, 0, t))
    },
  },
  {
    id: "engrosador-mango",
    nombre: "Engrosador de mango",
    texto: "Un mango grueso y con estrías que se pone sobre la cuchara, el lápiz o el cepillo de dientes, para agarrarlos sin cerrar tanto la mano.",
    categoria: "hogar",
    flexible: true,
    claves: "engrosador mango agarre grueso cuchara tenedor cubiertos lapiz pluma cepillo dientes artritis manos ayuda adulto mayor grip",
    params: [
      { k: "diametro", nombre: "Diámetro por fuera", def: 28, min: 20, max: 40 },
      { k: "largo", nombre: "Largo", def: 90, min: 40, max: 130 },
      deLista("hueco", "Lo que entra", ["Redondo: lápiz o cepillo", "Plano: cubierto"]),
      { k: "anchoHueco", nombre: "Ancho (o diámetro) de lo que entra", def: 8, min: 3, max: 30, paso: 0.5 },
      { k: "altoHueco", nombre: "Grueso de lo que entra, si es plano", def: 3, min: 1.5, max: 20, paso: 0.5 },
    ],
    consejo: "Imprímelo parado, como sale en la vista, en TPU flexible con 3 perímetros y sin soportes: así aprieta lo que le metas y no se resbala. Mide el mango en su parte más ancha; si queda flojo, baja la medida 0.5 mm. Es una ayuda para agarrar, no un dispositivo médico: pregunta a tu terapeuta qué grosor te conviene. Lávalo a mano.",
    construir: (p, k) => {
      const { R, L, a, b } = medidasEngrosador(p), m = 1.5
      const cuerpo = k.revolver([[0, 0], [R - m, 0], [R, m], [R, L - m], [R - m, L], [0, L]], 96)
      const hueco = p.hueco === 0 ? k.cil(a, L + 2, 0, 0, -1, 48) : k.bloque(a, b, L + 2, -a / 2, -b / 2, -1, Math.min(a, b) * 0.45)
      // estrías a lo largo, para que no se resbale
      const estrias = Array.from({ length: 10 }, (_, i) => k.girar(k.cil(5, L + 2, R + 1.4, 0, -1, 24), 0, 0, 36 * i))
      return k.restar(cuerpo, hueco, ...estrias)
    },
  },
  {
    id: "etiqueta-mochila",
    nombre: "Etiqueta de mochila o maleta con nombre",
    texto: "Placa con el nombre en relieve, marco y ojal para la correa. Para la mochila de la escuela, la maleta, la lonchera o el estuche del instrumento.",
    categoria: "llaveros",
    conNombre: true,
    largoNombre: 24,
    claves: "etiqueta mochila maleta equipaje lonchera identificador nombre escuela viaje correa luggage tag bag tag",
    params: [
      { k: "largo", nombre: "Largo", def: 85, min: 55, max: 120 },
      { k: "ancho", nombre: "Ancho", def: 45, min: 28, max: 65 },
      { k: "grosor", nombre: "Grosor", def: 3, min: 2, max: 5, paso: 0.2 },
      { k: "ojal", nombre: "Largo del ojal para la correa", def: 16, min: 8, max: 26 },
    ],
    consejo: "Imprímela acostada, como sale en la vista, sin soportes. Para que el nombre salga de otro color, cambia el filamento cuando la impresora llegue a la capa de las letras. Pásale una correa o un cincho por el ojal. Por seguridad, hay quien pone sólo el nombre y un teléfono, sin la dirección de su casa.",
    construir: (p, k) => {
      const L = p.largo, A = p.ancho, t = p.grosor, oj = Math.min(p.ojal, A - 12), r = Math.min(8, A / 4), xo = 6
      const placa = k.restar(k.bloque(L, A, t, 0, -A / 2, 0, r), k.bloque(4.5, oj, t + 2, xo, -oj / 2, -1, 2.1))
      const marco = k.restar(k.bloque(L, A, 0.8, 0, -A / 2, t - 0.01, r), k.bloque(L - 3.2, A - 3.2, 2, 1.6, -A / 2 + 1.6, t - 0.5, Math.max(1, r - 1.6)))
      const x0 = xo + 4.5 + 4, x1 = L - 5, n = k.letras(x1 - x0, A - 10, RELIEVE)
      return k.pegarNombre(k.unir(placa, marco), n && k.mover(n, (x0 + x1) / 2, 0, t - 0.01))
    },
  },
  {
    id: "tirador-cierre",
    nombre: "Tirador de cierre con nombre",
    texto: "Jaladores para el cierre de la mochila, la chamarra o el estuche, con nombre o iniciales en relieve. Salen varios a la vez y se amarran con un cordón.",
    categoria: "llaveros",
    conNombre: true,
    largoNombre: 8,
    claves: "tirador jalador cierre cremallera zipper mochila chamarra estuche lonchera nombre iniciales lote zipper pull",
    params: [
      { k: "largo", nombre: "Largo", def: 34, min: 24, max: 50 },
      { k: "ancho", nombre: "Ancho", def: 12, min: 9, max: 20 },
      { k: "grosor", nombre: "Grosor", def: 3, min: 2.4, max: 5, paso: 0.2 },
      { k: "hoyo", nombre: "Hoyo para el cordón", def: 3.2, min: 2, max: 5, paso: 0.2 },
      piezas(4, 12),
    ],
    consejo: "Imprímelos acostados, como salen en la vista, sin soportes. Amárralos al carro del cierre con un cordón delgado o un aro partido. Son piezas chicas que se pueden zafar: no son para menores de 3 años.",
    construir: (p, k) => {
      const L = p.largo, A = p.ancho, t = p.grosor, d = Math.min(p.hoyo, A - 5), xh = A / 2
      const cuerpo = k.restar(k.bloque(L, A, t, 0, -A / 2, 0, A / 2 - 0.5), k.barreno(d, t, xh, 0))
      const x0 = xh + d / 2 + 2.5, x1 = L - 3, n = k.letras(x1 - x0, A - 4.5, 0.8)
      return lote(k, k.pegarNombre(cuerpo, n && k.mover(n, (x0 + x1) / 2, 0, t - 0.01)), Math.round(p.piezas))
    },
  },
]

/** Las medidas del pastillero (las usa también su prueba): los espacios corren en y, del frente (por donde entra la tapa) al fondo. */
export function medidasPastillero(p: Record<string, number>) {
  const W = p.ancho, cl = p.largo, div = 2.4, w = 5, T = 4, piso = 1.6, L = 7 * cl + 6 * div, zc = piso + p.hondo
  // cada parada destapa un espacio más, empezando por el del fondo; la última los deja todos abiertos
  return { W, cl, div, w, T, piso, L, zc, Wo: W + 2 * w, paradas: Array.from({ length: 8 }, (_, i) => i * (cl + div)) }
}

/** Las medidas del abridor de frascos (las usa también su prueba): la V abre de `a0` a `a1` a lo largo de `Lj`, con medio ángulo `m`. */
export function medidasAbridor(p: Record<string, number>) {
  const a0 = 24, a1 = p.tapa, m = 19 * RAD
  return { a0, a1, m, Lj: (a1 - a0) / (2 * Math.tan(m)), pared: 18, t: p.grosor }
}

/** Las medidas del engrosador (las usa también su prueba): el hueco nunca se come la pared. */
export function medidasEngrosador(p: Record<string, number>) {
  const R = p.diametro / 2, a = Math.min(p.anchoHueco, 2 * R - 7), b = Math.min(p.altoHueco, a)
  if (p.hueco === 0) return { R, L: p.largo, a, b: a }
  // el hueco plano lleva las esquinas redondas: se achica parejo hasta que su punto más lejano deje 3.5 mm de pared
  const rr = 0.45 * b, f = Math.min(1, (R - 3.5) / (Math.hypot(a / 2 - rr, b / 2 - rr) + rr))
  return { R, L: p.largo, a: a * f, b: b * f }
}

/** Las medidas del clip de la visera (las usa también su prueba): `G` y `r2` van de centro a centro de la tira. */
export function medidasClip(p: Record<string, number>) {
  const t = 2.2, G = p.visera + t
  return { t, G, D: p.fondo, sq: Math.min(2.5, 0.12 * p.visera), r2: (p.patilla + t) / 2, pz: Math.min(0.8, 0.25 * p.patilla), dedo: Math.min(26, p.fondo - 8) }
}
