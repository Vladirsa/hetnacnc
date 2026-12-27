// Regalos con nombre para imprimir (27 dic 2026, pedido de Vlado): base de exhibición, luz de
// noche, anillo, dije y «dos nombres en uno». Mismo contrato que modelos3d.ts: apoyado en Z = 0.
// Nadie ha impreso estas piezas todavía: las medidas de fábrica son un punto de partida.
// Lo nuevo de cada lista va al final: la liga compartida guarda la posición.
import { CELDA_LETRA } from "./dibujosNombre"
import type { Modelo3D, ParamModelo } from "./modelos3d"
import { RELIEVE, type S, type XY, circulo, deCostado, deFrente, ex, lote, ojo } from "./modelos3dApoyo"
import { deLista } from "./paramModelo"
import type { P } from "./vectores"

const RAD = Math.PI / 180
const piezas = (def: number, max = 12): ParamModelo => ({ k: "piezas", nombre: "Piezas iguales", def, min: 1, max, paso: 1, unidad: "" })
/** Corazón de ancho W, centrado en x; de alto mide 0.83 W (el pico de abajo queda en −0.45 W). */
const corazon = (W: number): XY[] => Array.from({ length: 72 }, (_, i): XY => { const t = (2 * Math.PI * i) / 72, s = W / 32; return [16 * Math.sin(t) ** 3 * s, (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t) + 2.55) * s] })
const FORMAS_DIJE = ["Redondo", "Corazón", "Hexágono"]

export const MODELOS_DETALLES: Modelo3D[] = [
  {
    id: "base-exhibicion",
    nombre: "Base de exhibición con placa de nombre",
    texto: "Para lucir una figura, un auto a escala o un trofeo, con su nombre en la placa inclinada del frente.",
    categoria: "detalles",
    conNombre: true,
    largoNombre: 30,
    claves: "base exhibicion pedestal peana figura auto a escala coleccion trofeo placa nombre display",
    params: [
      { k: "ancho", nombre: "Ancho", def: 140, min: 60, max: 250 },
      { k: "fondo", nombre: "Fondo donde va la pieza", def: 80, min: 40, max: 200 },
      { k: "alto", nombre: "Alto", def: 18, min: 12, max: 40 },
      { k: "orilla", nombre: "Orilla para que no se resbale (0 = sin)", def: 1.5, min: 0, max: 4, paso: 0.5 },
    ],
    consejo: "Imprímela como sale en la vista, con 3 perímetros y 15% de relleno, sin soportes. Para que el nombre resalte, píntalo con un marcador de aceite o cambia de color de filamento en las últimas capas.",
    construir: (p, k) => {
      const W = p.ancho, H = p.alto, a = 55 * RAD, yb = (H - 2) / Math.tan(a), D = p.fondo + yb, L = (H - 2) / Math.sin(a)
      const macizo = deCostado(k, [[0, 0], [D, 0], [D, H], [yb, H], [0, 2]], W, 0)
      const cuerpo = p.orilla > 0 ? k.restar(macizo, k.bloque(W - 8, p.fondo - 8, p.orilla + 1, 4, yb + 4, H - p.orilla, 3)) : macizo
      const t = k.letras(W - 16, L - 5, RELIEVE + 0.4)
      return k.pegarNombre(cuerpo, t && k.mover(k.girar(k.mover(t, 0, L / 2, -0.4), 55, 0, 0), W / 2, 0, 2))
    },
  },
  {
    id: "luz-noche-nombre",
    nombre: "Luz de noche con nombre",
    texto: "Una pantalla que se pone sobre una vela LED de pilas: la pared delgada se ilumina y el nombre se ve oscuro contra la luz.",
    categoria: "detalles",
    conNombre: true,
    claves: "luz de noche lampara vela led pilas pantalla nombre cuarto niños bebe regalo",
    params: [
      { k: "diametro", nombre: "Diámetro", def: 70, min: 50, max: 120 },
      { k: "alto", nombre: "Alto de la pared", def: 80, min: 50, max: 150 },
      { k: "pared", nombre: "Pared", def: 1, min: 0.8, max: 1.6, paso: 0.1 },
    ],
    consejo: "Imprímela parada, como sale en la vista, en PLA blanco o natural y sin soportes: con la pared de 1 mm pasa la luz. Úsala sólo con vela LED de pilas o tira LED de 5 V: nunca con vela de fuego ni con foco conectado a la corriente.",
    construir: (p, k) => {
      const R = p.diametro / 2, H = p.alto, w = p.pared, rv = 5
      // techo a 45° con un respiradero; abajo, un paso para el cable o para alcanzar el botón de la vela
      const pantalla = k.revolver([[R - w, 0], [R, 0], [R, H], [rv, H + R - rv], [rv, H + R - rv - w * Math.SQRT2], [R - w, H - w * 0.414]], 128)
      const paso = deFrente(k, [[-4, -1], [4, -1], [4, 5], [0, 9], [-4, 5]], w + 4, R - w - 2)
      return k.girar(k.pegarNombre(k.restar(pantalla, paso), k.letrasEnPared(() => R, H * 0.5, 1.7 * R, Math.min(H * 0.4, 0.9 * R), RELIEVE)), 0, 0, 45)
    },
  },
  {
    id: "anillo-nombre",
    nombre: "Anillo con nombre o inicial",
    texto: "Una banda lisa con el nombre o la inicial en relieve alrededor. Mide por dentro un anillo que te quede y pon ese diámetro.",
    categoria: "detalles",
    conNombre: true,
    claves: "anillo sortija banda nombre inicial talla joyeria regalo pareja",
    params: [
      { k: "interior", nombre: "Diámetro por dentro", def: 17.5, min: 14, max: 23, paso: 0.1 },
      { k: "banda", nombre: "Ancho de la banda", def: 8, min: 4, max: 12, paso: 0.5 },
      { k: "grosor", nombre: "Grosor", def: 1.8, min: 1.4, max: 3, paso: 0.1 },
      piezas(1, 6),
    ],
    consejo: "Imprímelo parado, como sale en la vista, con capas de 0.12 a 0.16 mm y sin soportes. La talla cambia un poco con cada impresora: prueba uno antes de hacer varios y líjalo por dentro. Es una pieza chica: no es para menores de 3 años.",
    construir: (p, k) => {
      const ri = p.interior / 2, ro = ri + p.grosor, B = p.banda, c = 0.4
      const banda = k.revolver([[ri + c, 0], [ro - c, 0], [ro, c], [ro, B - c], [ro - c, B], [ri + c, B], [ri, B - c], [ri, c]], 96)
      return lote(k, k.pegarNombre(banda, k.letrasEnPared(() => ro, B / 2, 1.1 * Math.PI * ro, B - 2, 0.6)), Math.round(p.piezas))
    },
  },
  {
    id: "dije-inicial",
    nombre: "Dije con inicial",
    texto: "Para collar, pulsera o llavero: redondo, de corazón o de hexágono, con una o dos letras en relieve y su ojo para la cadena.",
    categoria: "detalles",
    conNombre: true,
    largoNombre: 3,
    claves: "dije colgante inicial letra collar pulsera charm corazon regalo joyeria",
    params: [deLista("forma", "Forma", FORMAS_DIJE), { k: "tamano", nombre: "Tamaño", def: 24, min: 16, max: 45 }, { k: "grosor", nombre: "Grosor", def: 2.4, min: 1.6, max: 4, paso: 0.2 }, piezas(1)],
    consejo: "Imprímelo acostado, con capas de 0.12 a 0.16 mm y sin soportes. Para que la letra resalte cambia de color de filamento en las últimas capas. Es una pieza chica: no es para menores de 3 años.",
    construir: (p, k) => {
      const W = p.tamano, T = p.grosor, forma = p.forma === 1 ? corazon(W) : circulo(W / 2, p.forma === 2 ? 6 : 72), arriba = p.forma === 1 ? (7.55 * W) / 32 : p.forma === 2 ? W * 0.433 : W / 2
      const adentro = forma.map(([x, y]): XY => [x * (1 - 3.2 / W), y * (1 - 3.2 / W)]), o = ojo(k, 0, arriba + 2.4, 0, arriba - 1.5, T, 2.6)
      const cuerpo = k.restar(k.unir(ex(k, forma, T), o.mas, k.restar(ex(k, forma, 0.8, T - 0.01), ex(k, adentro, 1, T - 0.1))), o.hoyo)
      // en el corazón la letra va más chica: arriba le estorba el ojo y abajo se cierra la punta; en el hexágono, un poco
      const t = p.forma === 1 ? k.letras(W * 0.32, W * 0.26, 0.81) : k.letras(W * (p.forma === 2 ? 0.44 : 0.5), W * (p.forma === 2 ? 0.44 : 0.5), 0.81)
      return lote(k, k.pegarNombre(cuerpo, t && k.mover(t, 0, p.forma === 1 ? W / 32 : 0, T - 0.01)), Math.round(p.piezas))
    },
  },
  {
    id: "dos-nombres",
    nombre: "Dos nombres en uno",
    texto: "Escribe dos nombres con una diagonal en medio, «Ana / Luis»: visto desde la izquierda se lee uno y desde la derecha el otro. Si uno es más corto, se completa con corazones.",
    categoria: "detalles",
    conNombre: true,
    porLetra: true,
    largoNombre: 23,
    claves: "dos nombres en uno ilusion doble nombre pareja novios aniversario san valentin letras regalo",
    params: [
      { k: "alto", nombre: "Alto de las letras", def: 30, min: 20, max: 50 },
      { k: "base", nombre: "Grosor de la base", def: 3, min: 2, max: 6, paso: 0.5 },
    ],
    consejo: "Va en mayúsculas y sin acentos ni la tilde de la ñ, porque quedarían en el aire. Muchas letras dejan partes volando: imprímelo con soportes que toquen sólo la cama y revisa la vista antes; si una letra sale incompleta o muy delgada del pie, cambia de tipografía o de alto. Nadie lo ha impreso todavía.",
    construir: (p, k) => {
      const H = p.alto, f = H / 20, t = p.base, aire = Math.max(2, H * 0.1), mg = 3, HUNDE = 0.6
      const celdas = new Map<string, P[][]>()
      for (const q of k.contornos()) {
        const xs = q.map((v) => v[0]), ys = q.map((v) => v[1]), clave = `${(Math.min(...ys) + Math.max(...ys)) / 2 > CELDA_LETRA / 2 ? 1 : 0}:${Math.floor((Math.min(...xs) + Math.max(...xs)) / 2 / CELDA_LETRA)}`
        celdas.set(clave, [...(celdas.get(clave) ?? []), q])
      }
      if (!celdas.size) return k.bloque(80, 24, t, 0, 0, 0, 4)
      // cada letra a su alto, con el pie en 0; las muy angostas (la I) se ensanchan para que no salga un palito
      const letra = (fila: number, i: number) => {
        const c = celdas.get(`${fila}:${i}`)
        if (!c) return null
        const xs = c.flat().map((v) => v[0]), x0 = Math.min(...xs), sx = f * Math.max(1, (0.3 * H) / ((Math.max(...xs) - x0) * f))
        return { ancho: (Math.max(...xs) - x0) * sx, partes: c.map((q) => q.map(([x, y]): P => [(x - x0) * sx, (y - fila * CELDA_LETRA) * f])) }
      }
      // al nombre más corto se le completa con corazones (de pie plano, para que agarren a la base)
      const relleno = (): { ancho: number; partes: P[][] } => {
        const c = corazon(32), ys = c.map((v) => v[1]), y0 = Math.min(...ys), alto = Math.max(...ys) - y0
        return { ancho: 0.8 * H, partes: [c.map(([x, y]): P => [((x + 16) / 32) * 0.8 * H, Math.max(0, ((y - y0) / alto - 0.1) / 0.9) * H])] }
      }
      const n = Math.max(...[...celdas.keys()].map((c) => Number(c.split(":")[1]))) + 1, losas: S[] = [], letras: S[] = []
      let x = 0, y = 0
      for (let i = 0; i < n; i++) {
        const a = letra(0, i), b = letra(1, i)
        if (!a && !b) continue
        const A = a ?? relleno(), B = b ?? relleno(), wa = A.ancho, wb = B.ancho
        // la A se lee de frente (mirando hacia +Y) y la B de costado (mirando hacia -X)
        const sa = k.mover(k.girar(k.plano(A.partes, wb, 0, true), 90, 0, 0), x, y + wb, -HUNDE)
        const sb = k.mover(k.girar(k.girar(k.plano(B.partes, wa, 0, true), 90, 0, 0), 0, 0, 90), x, y, -HUNDE)
        // sólo se queda lo que llega a la base: un acento o un pedazo suelto se caerían
        const firme = (s: S): S[] => k.cuerpos(k.cruzar(s, k.bloque(wa + 2, wb + 2, 3 * H, x - 1, y - 1, -t + 0.01))).filter((c) => c.boundingBox().min[2] < -0.3 && c.volume() > 0.5)
        // si el cruce no llega a la base (las dos letras no coinciden abajo), se queda una sola: primero la de verdad
        let par = firme(k.cruzar(sa, sb))
        for (const sola of a ? [sa, sb] : [sb, sa]) if (!par.length) par = firme(sola)
        letras.push(...par)
        losas.push(k.bloque(wa + 2 * mg, wb + 2 * mg, t, x - mg, y - mg, -t, 2.5))
        x += wa + aire
        y += wb + aire
      }
      const base = losas.length > 1 ? k.envolver(...losas) : losas[0]
      // girado para que la fila corra a lo ancho: un nombre se lee a 45° por la izquierda y el otro por la derecha
      return k.girar(k.pegarNombre(base, letras.length ? k.unir(...letras) : null), 0, 0, -45)
    },
  },
]
