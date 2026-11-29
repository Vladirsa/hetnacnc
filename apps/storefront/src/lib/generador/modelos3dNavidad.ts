// Modelos navideños para impresión 3D (catálogo propio de HETNA, 29 nov 2026).
// Mismo contrato que modelos3d.ts: parámetros y `construir` con el kit.
//
// Pensados para la impresora, no sólo para la vista:
//  - nada toca la cama en un solo punto: cada pieza tiene base plana;
//  - las paredes no se inclinan más de 45° (una esfera completa no se puede imprimir
//    en modo espiral: se usa un óvalo cortado arriba y abajo justo donde llega a 45°,
//    y la boca de arriba se cierra con una tapa aparte que trae la argolla);
//  - cada adorno trae argolla para colgar con hueco de 3 mm o más;
//  - las piezas que van separadas salen acomodadas en la misma cama.
import type { Kit, Modelo3D } from "./modelos3d"

type S = any // un sólido de manifold
type P2 = [number, number]
type P3 = [number, number, number]

const lim = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v))
const PARED_ESPIRAL = 0.5 // lo que mide la pared en modo espiral (boquilla de 0.4 mm)

/** Giro máximo (grados) para que la torsión no haga colgar la pared: avance de lado ≤ 0.8 mm por mm de alto. */
const giroMaximo = (alto: number, radio: number) => (0.8 * alto * 180) / (Math.PI * radio)
const conTope = (giro: number, maximo: number) => Math.sign(giro) * Math.min(Math.abs(giro), maximo)

/** Círculo con `n` ondas de profundidad `amp` (radio máximo R). */
function perfilOndas(R: number, n: number, amp: number, puntos = 240): P2[] {
  return Array.from({ length: puntos }, (_, i) => {
    const t = (i / puntos) * 2 * Math.PI
    const r = R - amp / 2 + (amp / 2) * Math.cos(n * t)
    return [r * Math.cos(t), r * Math.sin(t)]
  })
}

/** Estrella de `n` puntas (radio exterior R, interior Ri), con una punta hacia +Y. */
function perfilEstrella(n: number, R: number, Ri: number): P2[] {
  return Array.from({ length: 2 * n }, (_, i) => {
    const t = Math.PI / 2 + (i * Math.PI) / n
    const r = i % 2 ? Ri : R
    return [r * Math.cos(t), r * Math.sin(t)]
  })
}

/** Óvalo de radio R y semieje vertical Rz cortado donde su pared llega a 45°: alto medio y radio en el corte. */
function ovalo45(R: number, Rz: number) {
  const a = Rz / R
  const q = a / Math.sqrt(1 + a * a)
  return { zt: q * Rz, rt: R * Math.sqrt(1 - q * q) }
}

/** Argolla para colgar: aro vertical (en el plano XZ) con su centro en el origen. */
function argolla(k: Kit, dInterior: number, grueso: number): S {
  const rm = dInterior / 2 + grueso / 2
  const circ: P2[] = Array.from({ length: 24 }, (_, i) => {
    const t = (i / 24) * 2 * Math.PI
    return [rm + (grueso / 2) * Math.cos(t), (grueso / 2) * Math.sin(t)]
  })
  return k.girar(k.revolver(circ, 48), 90, 0, 0)
}

/**
 * Tapa con argolla para la boca de un adorno impreso en modo espiral. Se imprime con
 * el tapón abajo: tapón, transición a 45° hacia el ala y la argolla arriba.
 */
function tapaConArgolla(k: Kit, dTapon: number, dAla: number): S {
  const hTapon = 6, hAla = 3
  const subida = Math.max(0.2, (dAla - dTapon) / 2) // 45°
  const anillo = Math.max(2.4, dAla * 0.06)
  const tapon = k.cil(dTapon, hTapon + 0.01, 0, 0, 0)
  const transicion = k.cono(dTapon, dAla, subida, 0, 0, hTapon)
  const ala = k.cil(dAla, hAla, 0, 0, hTapon + subida - 0.01)
  const zArriba = hTapon + subida + hAla
  const aro = k.mover(argolla(k, 4, anillo), 0, 0, zArriba + 2 + anillo / 2 - 0.6)
  return k.unir(tapon, transicion, ala, aro)
}

/** Argolla (aro) para colgar, apoyada a la altura z (para las piezas que se cuelgan sin tapa). */
const argollaArriba = (k: Kit, z: number, d = 4, grueso = 2.6) => k.mover(argolla(k, d, grueso), 0, 0, z + d / 2 + grueso / 2 - 0.8)

export const MODELOS_NAVIDAD: Modelo3D[] = [
  // ── Esferas ────────────────────────────────────────────────────────────────
  {
    id: "esfera-espiral",
    nombre: "Esfera de costillas en espiral",
    texto: "Esfera navideña con costillas torcidas para imprimir en modo espiral (vase mode): pocos gramos y muy rápida. La tapa con argolla se imprime aparte, en modo normal, y se pega con una gota de pegamento.",
    categoria: "navidad",
    modoEspiral: true,
    claves: "esfera navidad adorno bola espiral twist costillas vase mode modo espiral arbol colgar",
    params: [
      { k: "diametro", nombre: "Diámetro", def: 70, min: 40, max: 120 },
      { k: "alto", nombre: "Alto (% del diámetro)", def: 115, min: 100, max: 160, unidad: "%" },
      { k: "costillas", nombre: "Costillas (0 = lisa)", def: 12, min: 0, max: 24, unidad: "" },
      { k: "profundidad", nombre: "Profundidad de la costilla", def: 3, min: 0, max: 8, paso: 0.5 },
      { k: "giro", nombre: "Giro (se limita para que no cuelgue)", def: 75, min: -360, max: 360, unidad: "°" },
      { k: "holgura", nombre: "Holgura de la tapa", def: 0.3, min: 0.1, max: 1, paso: 0.05 },
    ],
    construir: (p, k) => {
      const R = p.diametro / 2, Rz = (R * p.alto) / 100
      const { zt, rt } = ovalo45(R, Rz)
      const n = Math.round(p.costillas), amp = n ? Math.min(p.profundidad, R * 0.15) : 0
      const H = 2 * zt
      // sin costillas no hay nada que torcer; con costillas, el giro se limita para que no cuelgue
      const giro = n ? conTope(p.giro, giroMaximo(H, R)) : 0
      const recto = k.extruir(perfilOndas(R, n, amp), H, giro, 1, 0, Math.max(Math.ceil(H / 1.2), Math.ceil(Math.abs(giro) / 2)))
      const bola = k.deformar(recto, (v) => {
        const z = v[2] - zt
        const f = Math.sqrt(Math.max(0, 1 - (z / Rz) ** 2))
        v[0] *= f
        v[1] *= f
      })
      const fBoca = rt / R
      const dTapon = 2 * ((R - amp) * fBoca - PARED_ESPIRAL) - p.holgura
      const dAla = 2 * R * fBoca + 2
      return k.unir(bola, k.mover(tapaConArgolla(k, dTapon, dAla), R + dAla / 2 + 8, 0, 0))
    },
  },
  {
    id: "esfera-facetada",
    nombre: "Esfera facetada (low-poly)",
    texto: "Esfera de caras planas, estilo low-poly, para modo espiral. Cambia los lados y los anillos para otro facetado. La tapa con argolla se imprime aparte, en modo normal, y se pega.",
    categoria: "navidad",
    modoEspiral: true,
    claves: "esfera navidad adorno bola facetada low poly geometrica diamante vase mode modo espiral",
    params: [
      { k: "diametro", nombre: "Diámetro", def: 70, min: 40, max: 120 },
      { k: "alto", nombre: "Alto (% del diámetro)", def: 115, min: 100, max: 160, unidad: "%" },
      { k: "lados", nombre: "Lados", def: 7, min: 5, max: 14, unidad: "" },
      { k: "anillos", nombre: "Anillos", def: 4, min: 2, max: 8, unidad: "" },
      { k: "irregular", nombre: "Irregular (0 = pareja)", def: 0, min: 0, max: 12, unidad: "%" },
      { k: "holgura", nombre: "Holgura de la tapa", def: 0.3, min: 0.1, max: 1, paso: 0.05 },
    ],
    construir: (p, k) => {
      const R = p.diametro / 2, Rz = (R * p.alto) / 100
      const { zt, rt } = ovalo45(R, Rz)
      const lados = Math.round(p.lados), N = Math.round(p.anillos)
      // azar repetible: el mismo diseño siempre da la misma esfera
      let semilla = 7 + lados * 31 + N * 101
      const azar = () => ((semilla = (Math.imul(semilla, 1103515245) + 12345) >>> 0) / 4294967296)
      const puntos: P3[] = []
      for (let j = 0; j <= N + 1; j++) {
        const z = -zt + (2 * zt * j) / (N + 1)
        const extremo = j === 0 || j === N + 1
        const r = extremo ? rt : R * Math.sqrt(Math.max(0, 1 - (z / Rz) ** 2))
        for (let i = 0; i < lados; i++) {
          const t = ((i + (j % 2) / 2) * 2 * Math.PI) / lados
          const rr = extremo ? r : r * (1 - (azar() * p.irregular) / 100)
          puntos.push([rr * Math.cos(t), rr * Math.sin(t), z + zt])
        }
      }
      const bola = k.envolverPuntos(puntos)
      // la boca es un polígono: el tapón entra por su apotema
      const apotema = rt * Math.cos(Math.PI / lados)
      const dTapon = 2 * (apotema - PARED_ESPIRAL) - p.holgura
      const dAla = 2 * rt + 2
      return k.unir(bola, k.mover(tapaConArgolla(k, dTapon, dAla), R + dAla / 2 + 8, 0, 0))
    },
  },
  {
    id: "esfera-rodajas",
    nombre: "Esfera de rodajas",
    texto: "Esfera hecha de rodajas con ranuras entre ellas. Cada rodaja crece a 45°: se imprime de pie y sin soportes. Trae argolla.",
    categoria: "navidad",
    claves: "esfera navidad adorno bola rodajas slices capas escalonada ranuras sin soportes colgar",
    params: [
      { k: "diametro", nombre: "Diámetro", def: 60, min: 35, max: 110 },
      { k: "rodajas", nombre: "Rodajas", def: 10, min: 5, max: 20, unidad: "" },
      { k: "ranura", nombre: "Profundidad de la ranura", def: 3, min: 1, max: 8, paso: 0.5 },
    ],
    construir: (p, k) => {
      const R = p.diametro / 2, n = Math.round(p.rodajas)
      const rBase = Math.max(5, R * 0.4)
      const zb = -Math.sqrt(R * R - rBase * rBase), zArr = R * 0.94
      const hz = (zArr - zb) / n
      const esfera = (z: number) => Math.sqrt(Math.max(0, R * R - z * z))
      // un solo perfil girado: cada rodaja empieza angosta y crece a 45° hasta su radio
      const perfil: P2[] = [[0, 0]]
      const angostos: number[] = [] // radio más chico de cada rodaja (en su ranura)
      let antes = rBase
      for (let i = 0; i < n; i++) {
        const z0 = i * hz, z1 = z0 + hz
        // por abajo no puede crecer más de 45° respecto a la rodaja anterior
        const rOut = i === 0 ? rBase : Math.max(1.5, Math.min(esfera(zb + z0 + hz / 2), antes + 0.95 * hz))
        const rIn = Math.max(1, Math.min(rOut - Math.min(p.ranura, 0.9 * hz), i === 0 ? rOut : antes))
        perfil.push([rIn, z0], [rOut, z0 + (rOut - rIn)], [rOut, z1])
        angostos.push(rIn)
        antes = rOut
      }
      perfil.push([0, n * hz])
      // hueca por dentro (menos material): pared de 1.6 mm detrás de cada ranura, piso de 1.2 mm,
      // y hacia arriba el hueco se cierra a 45° (sin techos colgando)
      const pared = 1.6, piso = 1.2
      const c = angostos.map((r) => Math.max(0, r - pared))
      for (let i = n - 2; i >= 0; i--) c[i] = Math.min(c[i], c[i + 1] + hz)
      c[n - 1] = 0
      const hueco: P2[] = [[0, piso]]
      for (let i = 0; i < n; i++) if (c[i] > 0.5) hueco.push([c[i], Math.max(piso, i * hz)], [c[i], (i + 1) * hz - (i + 1 < n ? Math.max(0, c[i] - c[i + 1]) : c[i])])
      if (hueco.length > 2) {
        const zCierre = hueco[hueco.length - 1][1] + hueco[hueco.length - 1][0]
        hueco.push([0, Math.min(zCierre, n * hz - pared)])
      }
      const bola = hueco.length > 3 ? k.restar(k.revolver(perfil, 96), k.revolver(hueco, 96)) : k.revolver(perfil, 96)
      return k.unir(bola, argollaArriba(k, n * hz))
    },
  },
  {
    id: "esfera-regalo",
    nombre: "Esfera abrible para regalo",
    texto: "Esfera de dos mitades que se abre: cabe un billete, dulces o una tarjeta. Las mitades se unen con un anillo ajustado (si queda flojo, una vuelta de cinta al anillo). Trae argolla.",
    categoria: "navidad",
    claves: "esfera navidad abrible regalo dinero billete dulces sorpresa dos mitades contenedor colgar",
    params: [
      { k: "diametro", nombre: "Diámetro", def: 80, min: 50, max: 100 },
      { k: "pared", nombre: "Pared", def: 1.8, min: 1.5, max: 3, paso: 0.1 },
      { k: "holgura", nombre: "Holgura del anillo", def: 0.15, min: 0.1, max: 0.6, paso: 0.05 },
    ],
    construir: (p, k) => {
      const R = p.diametro / 2, w = p.pared, Ri = R - w, e = 3 // e: lo que entra el anillo en cada mitad
      const arco = (r: number, a0: number, a1: number, n: number) =>
        Array.from({ length: n + 1 }, (_, i) => {
          const a = a0 + ((a1 - a0) * i) / n
          return [r * Math.cos(a), r * Math.sin(a)] as P2
        })
      // media esfera con la boca abajo; por dentro, la bóveda sube a 45° desde la mitad hasta
      // donde la pared queda en 1.2 mm, y cierra con un techo plano (un puente): sin soportes
      const s45 = Math.sqrt(Math.max(0, (R - 1.2) ** 2 - Ri * Ri))
      const zTecho = Ri / Math.SQRT2 + s45 / Math.SQRT2
      const rTecho = Ri / Math.SQRT2 - s45 / Math.SQRT2
      const exterior: P2[] = [[0, 0], ...arco(R, 0, Math.PI / 2, 48)]
      const cuarto = arco(Ri, Math.asin(e / Ri), Math.PI / 4, 24)
      const interior: P2[] = [[0, -0.01], [Ri, -0.01], [Ri, e], ...cuarto, [rTecho, zTecho], [0, zTecho]]
      const mitad = () => k.restar(k.revolver(exterior, 96), k.revolver(interior, 96))
      const arriba = k.unir(mitad(), argollaArriba(k, R))
      const abajo = mitad()
      // anillo de unión: entra `e` mm en cada mitad
      const dAnillo = 2 * Ri - 2 * p.holgura
      const anillo = k.restar(k.cil(dAnillo, 2 * e, 0, 0, 0), k.barreno(dAnillo - 3.2, 2 * e))
      return k.unir(k.mover(arriba, -(R + 5), 0, 0), k.mover(abajo, R + 5, 0, 0), k.mover(anillo, 0, R + Ri + 10, 0))
    },
  },
  // ── Árboles ────────────────────────────────────────────────────────────────
  {
    id: "arbol-espiral",
    nombre: "Árbol de Navidad en espiral",
    texto: "Pino torcido para modo espiral. En PETG translúcido y sin capas de fondo, se pone sobre una vela LED y queda de lámpara.",
    categoria: "navidad",
    modoEspiral: true,
    claves: "arbol navidad pino espiral twist torcido vase mode modo espiral lampara vela led petg",
    params: [
      { k: "alto", nombre: "Alto", def: 150, min: 70, max: 250 },
      { k: "diametro", nombre: "Diámetro de la base", def: 90, min: 40, max: 160 },
      { k: "puntas", nombre: "Puntas", def: 6, min: 3, max: 10, unidad: "" },
      { k: "profundidad", nombre: "Profundidad de las puntas", def: 30, min: 0, max: 50, unidad: "%" },
      { k: "giro", nombre: "Giro (se limita para que no cuelgue)", def: 150, min: 0, max: 360, unidad: "°" },
    ],
    construir: (p, k) => {
      const R = p.diametro / 2, n = Math.round(p.puntas)
      // la pared no pasa de 45°: si es muy ancho y bajo, la punta queda más ancha
      const escala = Math.max(0.06, 1 - (0.9 * p.alto) / R)
      const giro = p.profundidad > 0 ? conTope(p.giro, giroMaximo(p.alto, R)) : 0
      return k.extruir(perfilOndas(R, n, (R * p.profundidad) / 100), p.alto, giro, escala, 0, Math.max(Math.ceil(p.alto / 2), Math.ceil(giro / 2)))
    },
  },
  {
    id: "arbol-estrellas",
    nombre: "Árbol de estrellas para armar",
    texto: "Niveles en forma de estrella que se ensartan en un poste sobre su base, con estrella en la punta. Gíralos para hacer la espiral.",
    categoria: "navidad",
    claves: "arbol navidad estrellas niveles apilado armar poste base kit escritorio",
    params: [
      { k: "diametro", nombre: "Diámetro del nivel de abajo", def: 110, min: 60, max: 180 },
      { k: "niveles", nombre: "Niveles", def: 6, min: 3, max: 10, unidad: "" },
      { k: "puntas", nombre: "Puntas", def: 5, min: 5, max: 8, unidad: "" },
      { k: "nivel", nombre: "Alto de cada nivel", def: 16, min: 10, max: 30 },
      { k: "poste", nombre: "Diámetro del poste", def: 8, min: 6, max: 12, paso: 0.5 },
      { k: "holgura", nombre: "Holgura", def: 0.3, min: 0.1, max: 0.6, paso: 0.05 },
    ],
    construir: (p, k) => {
      const n = Math.round(p.niveles), pts = Math.round(p.puntas), hN = p.nivel
      const hueco = p.poste + 2 * p.holgura
      // el nivel de arriba debe dejar pared alrededor del poste hasta en los valles de su estrella
      // (el valle mide 0.5 R abajo y 0.5 × 0.55 R arriba)
      const R0 = p.diametro / 2, Rn = Math.min(R0, Math.max(14, R0 * 0.28, (hueco / 2 + 2) / 0.275))
      const piezas: S[] = []
      // niveles: estrella truncada con la cara ancha abajo (pared a 45° o menos)
      const radios = Array.from({ length: n }, (_, i) => R0 + ((Rn - R0) * i) / Math.max(1, n - 1))
      let x = 0, y = 0, fila = 0
      radios.forEach((R) => {
        const esc = Math.max(0.55, 1 - hN / R)
        const nivel = k.restar(k.extruir(perfilEstrella(pts, R, R * 0.5), hN, 0, esc), k.barreno(hueco, hN))
        if (x + 2 * R > 2 * R0 + 2 * radios[1] + 10) {
          x = 0
          y += 2 * fila + 8
          fila = 0
        }
        piezas.push(k.mover(nivel, x + R, y + R, 0))
        x += 2 * R + 6
        fila = Math.max(fila, R)
      })
      const yLibre = y + 2 * fila + 10
      // base: disco con hueco ciego para el poste
      const dBase = Math.max(45, R0 * 0.8)
      const base = k.restar(k.unir(k.cil(dBase, 4), k.cono(dBase * 0.5, p.poste + 8, 6, 0, 0, 4)), k.cil(hueco, 8.01, 0, 0, 2))
      piezas.push(k.mover(base, dBase / 2, yLibre + dBase / 2, 0))
      // poste acostado (cara plana en la cama): entra 8 mm en la base y 10 en la estrella
      const largo = 8 + n * hN + 10
      const poste = k.restar(k.mover(k.girar(k.cil(p.poste, largo), 0, 90, 0), 0, 0, p.poste / 2 - 0.6), k.bloque(largo + 2, p.poste + 2, 5, -1, -p.poste / 2 - 1, -5))
      piezas.push(k.mover(poste, dBase + 10, yLibre + dBase / 2, 0))
      // estrella de la punta (acostada) con su tubo para el poste
      piezas.push(k.mover(estrellaConTubo(k, 5, Math.max(22, R0 * 0.35), 6, p.poste + 2 * p.holgura, 14), dBase + 10 + largo + 30, yLibre + dBase / 2, 0))
      return k.unir(...piezas)
    },
  },
  {
    id: "estrella-punta",
    nombre: "Estrella para la punta del árbol",
    texto: "Estrella facetada con tubo para la punta del pino. Se imprime acostada y sin soportes en la cara de atrás.",
    categoria: "navidad",
    claves: "estrella punta arbol navidad pino topper facetada tubo",
    params: [
      { k: "diametro", nombre: "Diámetro", def: 120, min: 60, max: 220 },
      { k: "puntas", nombre: "Puntas", def: 5, min: 5, max: 8, unidad: "" },
      { k: "relieve", nombre: "Relieve", def: 12, min: 4, max: 25 },
      { k: "punta", nombre: "Diámetro de la punta del pino", def: 18, min: 8, max: 35 },
      { k: "largo", nombre: "Largo del tubo", def: 40, min: 20, max: 70 },
    ],
    construir: (p, k) => estrellaConTubo(k, Math.round(p.puntas), p.diametro / 2, p.relieve, p.punta, p.largo),
  },
  // ── Villa navideña ─────────────────────────────────────────────────────────
  {
    id: "casita-vela",
    nombre: "Casita navideña para vela LED",
    texto: "Casita hueca con ventanas, puerta y chimenea para poner encima de una vela LED (sólo vela LED, nunca vela de fuego). Junta varias para armar la villa.",
    categoria: "navidad",
    claves: "casita villa navidad pueblo casa vela led tealight lampara ventanas chimenea nacimiento",
    params: [
      { k: "ancho", nombre: "Ancho", def: 75, min: 52, max: 130 },
      { k: "fondo", nombre: "Fondo", def: 60, min: 50, max: 110 },
      { k: "alto", nombre: "Alto de las paredes", def: 60, min: 40, max: 120 },
      { k: "techo", nombre: "Inclinación del techo", def: 50, min: 45, max: 60, unidad: "°" },
      { k: "ventanas", nombre: "Ventanas por lado", def: 2, min: 1, max: 3, unidad: "" },
      { k: "chimenea", nombre: "Chimenea (0 = sin)", def: 1, min: 0, max: 1, unidad: "" },
    ],
    construir: (p, k) => {
      const a = p.ancho, f = p.fondo, hp = p.alto, w = 2
      const tg = Math.tan((p.techo * Math.PI) / 180), sec = 1 / Math.cos((p.techo * Math.PI) / 180)
      const hr = (f / 2) * tg
      const prisma = (x0: number, x1: number, y0: number, y1: number, z0: number, zc: number): S =>
        k.envolverPuntos([[x0, y0, z0], [x0, y1, z0], [x0, (y0 + y1) / 2, zc], [x1, y0, z0], [x1, y1, z0], [x1, (y0 + y1) / 2, zc]])
      const piezasFuera: S[] = [k.bloque(a, f, hp), prisma(0, a, 0, f, hp - 0.01, hp + hr)]
      if (p.chimenea >= 0.5) {
        const cx = a * 0.7, cy = f * 0.25, lado = Math.max(8, Math.min(a, f) * 0.16)
        piezasFuera.push(k.bloque(lado, lado, hr * 0.8 + 6, cx - lado / 2, cy - lado / 2, hp))
      }
      // hueco: paredes de 2 mm y el techo por dentro paralelo al de afuera
      const zIn = hp + w * tg - w * sec
      const hueco = k.unir(k.bloque(a - 2 * w, f - 2 * w, hp + 1, w, w, -1), prisma(w, a - w, w, f - w, zIn - 0.01, hp + hr - w * sec))
      // ventanas de arco en los dos lados largos y puerta de arco al frente
      const arcoY = (x: number, z: number, ancho: number, alto: number) =>
        k.unir(k.bloque(ancho, f + 2, alto - ancho / 2, x - ancho / 2, -1, z), k.mover(k.girar(k.cil(ancho, f + 2), 90, 0, 0), x, f + 1, z + alto - ancho / 2))
      const nv = Math.round(p.ventanas)
      const vw = Math.min(14, (a - 2 * w) / (nv * 2.2)), vh = Math.min(hp * 0.45, vw * 1.6)
      const ventanas = Array.from({ length: nv }, (_, i) => arcoY(w + ((a - 2 * w) * (i + 0.5)) / nv, hp * 0.35, vw, vh))
      const dw = Math.min(16, f * 0.28), dh = Math.min(hp * 0.6, dw * 1.7)
      const puerta = k.unir(k.bloque(w + 2, dw, dh - dw / 2, -1, f / 2 - dw / 2, -1), k.mover(k.girar(k.cil(dw, w + 2), 0, 90, 0), -1, f / 2, dh - dw / 2 - 1))
      // ventana redonda en el frontón de atrás
      const ojo = k.mover(k.girar(k.cil(Math.min(14, hr * 0.5), w + 2), 0, 90, 0), a - w - 1, f / 2, hp + hr * 0.4)
      return k.restar(k.unir(...piezasFuera), hueco, ...ventanas, puerta, ojo)
    },
  },
]

/**
 * Estrella facetada acostada (cara plana abajo) con un tubo ciego hacia abajo para la
 * punta del pino o el poste. Una punta mira a +Y; el tubo sale hacia −Y.
 */
function estrellaConTubo(k: Kit, n: number, R: number, relieve: number, dPunta: number, largo: number): S {
  const Ri = R * 0.45, base = 1.6
  const placa = k.extruir(perfilEstrella(n, R, Ri), base)
  const puntas: S[] = []
  for (let i = 0; i < n; i++) {
    const t = Math.PI / 2 + (2 * i * Math.PI) / n
    const tip: P3 = [R * Math.cos(t), R * Math.sin(t), 0]
    const a: P3 = [Ri * Math.cos(t - Math.PI / n), Ri * Math.sin(t - Math.PI / n), 0]
    const b: P3 = [Ri * Math.cos(t + Math.PI / n), Ri * Math.sin(t + Math.PI / n), 0]
    puntas.push(k.envolverPuntos([tip, a, b, [0, 0, 0], [0, 0, base + relieve], [tip[0], tip[1], base], [a[0], a[1], base], [b[0], b[1], base]]))
  }
  const pared = 2.4, dExt = dPunta + 2 * pared
  // el tubo corre por el plano de la estrella, con su cara de abajo recortada plana
  const zc = dExt / 2 - 0.8
  const y0 = -Ri * 0.9 // empieza dentro de la estrella
  const tubo = k.mover(k.girar(k.cil(dExt, largo), 90, 0, 0), 0, y0, zc)
  const bore = k.mover(k.girar(k.cil(dPunta, largo - 3), 90, 0, 0), 0, y0 - 3.01, zc)
  const bajoCama = k.bloque(4 * R, 4 * R + 2 * largo, 20, -2 * R, -2 * R - 2 * largo, -20)
  return k.restar(k.unir(placa, ...puntas, tubo), bore, bajoCama)
}
