// Piezas para dron (25 dic 2026, pedido de Vlado): chasis, protecciones, monturas y
// organizadores para armar o reparar drones civiles. Mismo contrato que modelos3d.ts.
// Las medidas de fábrica son las usuales en drones FPV (torres de 30.5, 25.5, 20 y 16 mm;
// cámaras de 14 y 19 mm; motores con barrenos en cruz de 9, 12 y 16 mm); todas se cambian,
// porque cada marca varía: hay que medir la pieza propia antes de imprimir.
import type { Kit, Modelo3D } from "./modelos3d"

type S = any // un sólido de manifold

/** Cuatro centros en cuadro de `lado` (torre de tarjetas), centrado en (x, y). */
const cuadro = (lado: number, x = 0, y = 0) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [x + (a * lado) / 2, y + (b * lado) / 2])
/** Cuatro centros en cruz: `d` es la distancia entre dos barrenos opuestos (así se miden los motores). */
const cruz = (d: number, x = 0, y = 0, giro = 0) => [0, 1, 2, 3].map((i) => [x + (d / 2) * Math.cos(giro + (i * Math.PI) / 2), y + (d / 2) * Math.sin(giro + (i * Math.PI) / 2)])
const barrenos = (k: Kit, d: number, h: number, centros: number[][]): S[] => centros.map(([x, y]) => k.barreno(d, h, x, y))
/** Bloque centrado en (x, y). */
const placa = (k: Kit, x: number, y: number, z: number, cx = 0, cy = 0, z0 = 0, r = 0) => k.bloque(x, y, z, cx - x / 2, cy - y / 2, z0, r)

export const MODELOS_DRON: Modelo3D[] = [
  {
    id: "chasis-dron",
    nombre: "Chasis de dron en X",
    texto: "Marco de una pieza con cuatro brazos, barrenos para motores y torre de tarjetas, y ranuras para la cinta de la batería. Para prototipos y para aprender: el plástico vibra más y aguanta menos que la fibra de carbono.",
    categoria: "dron",
    claves: "frame marco drone fpv cuadricoptero brazos motor quadcopter whoop",
    params: [
      { k: "diagonal", nombre: "Distancia entre motores (en diagonal)", def: 130, min: 80, max: 300 },
      { k: "brazo", nombre: "Ancho del brazo", def: 13, min: 8, max: 25 },
      { k: "grosor", nombre: "Grosor", def: 5, min: 3, max: 8 },
      { k: "motor", nombre: "Barrenos del motor (entre opuestos)", def: 12, min: 8, max: 19, paso: 0.1 },
      { k: "tornMotor", nombre: "Barreno del motor", def: 2.3, min: 1.6, max: 3.6, paso: 0.1 },
      { k: "torre", nombre: "Torre de tarjetas (30.5, 25.5, 20 o 16)", def: 20, min: 16, max: 30.5, paso: 0.1 },
      { k: "tornTorre", nombre: "Barreno de la torre", def: 2.3, min: 1.8, max: 3.6, paso: 0.1 },
      { k: "cinta", nombre: "Ancho de la cinta de batería", def: 15, min: 10, max: 25 },
    ],
    construir: (p, k) => {
      const e = p.grosor, a = p.diagonal / 2 / Math.SQRT2, pad = Math.max(p.motor + p.tornMotor + 6, p.brazo)
      const c = Math.max(p.torre + p.tornTorre + 8, p.cinta + 10)
      // placa del centro, alargada para que las ranuras de la cinta queden fuera de la torre
      const largo = Math.max(c, p.torre + p.tornTorre + 24)
      const esquinas = cuadro(2 * a)
      const cuerpo = k.unir(
        placa(k, c, largo, e, 0, 0, 0, 3),
        ...esquinas.map(([x, y]) => k.unir(k.envolver(k.cil(p.brazo, e, x, y), k.cil(p.brazo, e, 0, 0)), k.cil(pad, e, x, y)))
      )
      const y = largo / 2 - 5
      return k.restar(
        cuerpo,
        ...esquinas.flatMap(([mx, my]) => [...barrenos(k, p.tornMotor, e, cruz(p.motor, mx, my)), k.barreno(Math.max(2, Math.min(6, p.motor - p.tornMotor - 3)), e, mx, my)]),
        ...barrenos(k, p.tornTorre, e, cuadro(p.torre)),
        k.barreno(Math.max(4, p.torre - p.tornTorre - 8), e),
        placa(k, p.cinta + 1, 3.2, e + 2, 0, y, -1),
        placa(k, p.cinta + 1, 3.2, e + 2, 0, -y, -1)
      )
    },
  },
  {
    id: "guarda-helice",
    nombre: "Guarda-hélice para dron",
    texto: "Aro que protege la hélice y se atornilla debajo del motor. Medio aro por fuera del dron, o completo. Agrega el grueso de la placa al largo de tus tornillos.",
    categoria: "dron",
    claves: "prop guard protector helice propela aro drone fpv ducto proteccion",
    params: [
      { k: "helice", nombre: "Diámetro de la hélice", def: 76, min: 30, max: 200 },
      { k: "holgura", nombre: "Espacio entre hélice y aro", def: 4, min: 2, max: 15 },
      { k: "arco", nombre: "Cuánto rodea (360 = completo)", def: 200, min: 90, max: 360, paso: 10, unidad: "°" },
      { k: "alto", nombre: "Alto del aro", def: 10, min: 4, max: 30 },
      { k: "pared", nombre: "Grueso del aro", def: 2, min: 1.2, max: 5, paso: 0.1 },
      { k: "motor", nombre: "Barrenos del motor (entre opuestos)", def: 12, min: 8, max: 19, paso: 0.1 },
      { k: "tornillo", nombre: "Barreno del motor", def: 2.3, min: 1.6, max: 3.6, paso: 0.1 },
      { k: "placa", nombre: "Grueso de la placa", def: 2.4, min: 1.6, max: 5, paso: 0.1 },
    ],
    construir: (p, k) => {
      const ri = p.helice / 2 + p.holgura, re = ri + p.pared, pad = p.motor + p.tornillo + 6
      let aro: S
      const completo = p.arco >= 359
      if (completo) aro = k.restar(k.cil(2 * re, p.alto), k.barreno(2 * ri, p.alto))
      else {
        const n = Math.max(24, Math.round(p.arco / 3)), a = (i: number) => ((-p.arco / 2 + (p.arco * i) / n) * Math.PI) / 180
        const afuera = Array.from({ length: n + 1 }, (_, i) => [re * Math.cos(a(i)), re * Math.sin(a(i))] as [number, number])
        const adentro = Array.from({ length: n + 1 }, (_, i) => [ri * Math.cos(a(n - i)), ri * Math.sin(a(n - i))] as [number, number])
        aro = k.extruir([...afuera, ...adentro], p.alto)
      }
      // rayos: uno cada 60–70°, siempre en las puntas del arco
      const nr = completo ? 5 : Math.max(2, Math.round(p.arco / 65)) + 1
      const ancho = Math.max(4, Math.min(8, p.helice * 0.06))
      const margen = completo ? 0 : (Math.asin(Math.min(0.9, ancho / 2 / ri)) * 180) / Math.PI
      const rayos = Array.from({ length: nr }, (_, i) => {
        const g = completo ? (i * 360) / nr : -p.arco / 2 + margen + ((p.arco - 2 * margen) * i) / (nr - 1)
        return k.girar(k.bloque(ri + p.pared / 2, ancho, p.placa, 0, -ancho / 2, 0), 0, 0, g)
      })
      return k.restar(k.unir(aro, k.cil(pad, p.placa), ...rayos), ...barrenos(k, p.tornillo, p.placa, cruz(p.motor)), k.barreno(Math.max(2, Math.min(7, p.motor - p.tornillo - 2)), p.placa))
    },
  },
  {
    id: "protector-motor-dron",
    nombre: "Protector de punta de brazo",
    texto: "Tope flexible que abraza la punta del brazo y se sujeta con los mismos tornillos del motor. Recibe el golpe en lugar del motor. Usa tornillos más largos por el grueso de la base.",
    categoria: "dron",
    flexible: true,
    claves: "arm guard bumper motor protector tpu tope brazo drone fpv",
    params: [
      { k: "punta", nombre: "Diámetro de la punta del brazo", def: 20, min: 10, max: 40, paso: 0.1 },
      { k: "grueso", nombre: "Grueso del brazo", def: 5, min: 2, max: 10, paso: 0.1 },
      { k: "brazo", nombre: "Ancho del brazo", def: 12, min: 5, max: 30, paso: 0.1 },
      { k: "motor", nombre: "Barrenos del motor (entre opuestos)", def: 12, min: 8, max: 19, paso: 0.1 },
      { k: "tornillo", nombre: "Barreno del motor", def: 2.3, min: 1.6, max: 3.6, paso: 0.1 },
      { k: "pared", nombre: "Grueso del tope", def: 2.5, min: 1.2, max: 6, paso: 0.1 },
      { k: "base", nombre: "Grueso de la base", def: 1.6, min: 1, max: 4, paso: 0.1 },
    ],
    construir: (p, k) => {
      // el patrón de barrenos manda: la punta no puede ser menor
      const d = Math.max(p.punta, p.motor + p.tornillo + 3) + 0.4, D = d + 2 * p.pared, h = p.base + p.grueso
      const brazo = Math.min(p.brazo, d - 1) + 0.4
      return k.restar(
        k.cil(D, h),
        k.cil(d, h, 0, 0, p.base),
        k.bloque(D, brazo, h, 0, -brazo / 2, p.base),
        ...barrenos(k, p.tornillo, p.base, cruz(p.motor, 0, 0, Math.PI / 4)),
        k.barreno(Math.max(2, Math.min(7, p.motor - p.tornillo - 2)), p.base)
      )
    },
  },
  {
    id: "tren-aterrizaje-dron",
    nombre: "Pata de aterrizaje para brazo",
    texto: "Pata que abraza el brazo del dron por debajo y se amarra con un cincho. Imprime cuatro. Levanta la batería o la cámara del piso.",
    categoria: "dron",
    flexible: true,
    claves: "landing gear skid pata tren aterrizaje brazo cincho drone fpv",
    params: [
      { k: "ancho", nombre: "Ancho del brazo", def: 12, min: 5, max: 30, paso: 0.1 },
      { k: "grueso", nombre: "Grueso del brazo", def: 5, min: 2, max: 20, paso: 0.1 },
      { k: "alto", nombre: "Alto de la pata", def: 25, min: 10, max: 80 },
      { k: "pie", nombre: "Diámetro del pie", def: 12, min: 8, max: 30 },
      { k: "largo", nombre: "Largo que abraza", def: 16, min: 10, max: 40 },
      { k: "cincho", nombre: "Ancho del cincho", def: 3.6, min: 2.5, max: 8, paso: 0.1 },
      { k: "pared", nombre: "Pared", def: 2, min: 1.2, max: 5, paso: 0.1 },
    ],
    construir: (p, k) => {
      const a = p.ancho + 0.3, W = a + 2 * p.pared, cuna = 5 // piso de la cuna, con el paso del cincho
      const largo = Math.max(p.largo, p.cincho + 5)
      const z = p.alto
      return k.restar(
        k.unir(
          k.envolver(k.cil(p.pie, 2), placa(k, largo, W, 0.5, 0, 0, z - 0.5, 1)),
          placa(k, largo, W, cuna + p.grueso, 0, 0, z, 1)
        ),
        placa(k, largo + 2, a, p.grueso + 1, 0, 0, z + cuna),
        placa(k, p.cincho + 0.6, W + 2, 2, 0, 0, z + 1.5)
      )
    },
  },
  {
    id: "cuna-camara-dron",
    nombre: "Montura inclinada para cámara de acción",
    texto: "Cuna con el ángulo que quieras para llevar tu cámara de acción arriba del dron. La cámara se amarra con cinta. Se imprime de lado, sin soportes. Mide tu cámara.",
    categoria: "dron",
    flexible: true,
    claves: "action cam mount camara deportiva inclinacion tilt drone fpv montura cuna",
    params: [
      { k: "ancho", nombre: "Ancho de la cámara", def: 71, min: 25, max: 100, paso: 0.1 },
      { k: "fondo", nombre: "Grueso de la cámara", def: 34, min: 12, max: 60, paso: 0.1 },
      { k: "angulo", nombre: "Inclinación", def: 25, min: 0, max: 50, unidad: "°" },
      { k: "ceja", nombre: "Alto de los topes", def: 8, min: 3, max: 20 },
      { k: "cinta", nombre: "Ancho de la cinta", def: 20, min: 8, max: 30 },
      { k: "barrenos", nombre: "Barrenos de fijación (entre centros, a lo ancho)", def: 30.5, min: 10, max: 80, paso: 0.1 },
      { k: "tornillo", nombre: "Barreno de fijación", def: 3.3, min: 2, max: 5, paso: 0.1 },
      { k: "pared", nombre: "Pared", def: 3, min: 2, max: 6, paso: 0.1 },
    ],
    construir: (p, k) => {
      // el perfil va en XY (x = adelante–atrás, y = alto) y se extruye a lo ancho: así se imprime de lado
      const w = p.pared, L = p.fondo + 0.4 + 2 * w, A = p.ancho, g = (p.angulo * Math.PI) / 180
      const oreja = p.tornillo + 7
      const co = Math.cos(g), si = Math.sin(g)
      // la oreja de abajo sale más allá del tope inclinado (si no, tapa el tornillo) y la
      // cuna sube lo que haga falta para que la cinta salga por encima de esa oreja
      const vuelo = (w + p.ceja) * si, afuera = vuelo + oreja
      const y0 = w + 3.7 + (afuera * si) / co
      const enU = (u: number, v: number): [number, number] => [u * co - v * si, y0 + u * si + v * co]
      const tira = (u0: number, v0: number, u1: number, v1: number, h = A, z0 = 0) => k.extruir([enU(u0, v0), enU(u1, v0), enU(u1, v1), enU(u0, v1)], h, 0, 1, z0)
      const xBajo = enU(0, 0)[0], xAlto = enU(L, 0)[0]
      const cuerpo = k.unir(
        k.extruir([[xBajo, 0], [xAlto, 0], enU(L, w), enU(0, w)], A), // cuña
        tira(0, 0, L, w),
        tira(0, 0, w, w + p.ceja),
        tira(L - w, 0, L, w + p.ceja),
        k.bloque(xAlto - xBajo + afuera + oreja, w, A, xBajo - afuera, 0, 0)
      )
      // barrenos en las orejas (a lo largo de Y) y paso de la cinta bajo el piso
      const sep = Math.min(p.barrenos, A - p.tornillo - 4)
      const hoyos = [xBajo - afuera + oreja / 2, xAlto + oreja / 2].flatMap((x) => [-1, 1].map((s) => k.mover(k.girar(k.cil(p.tornillo, w + 2), -90, 0, 0), x, -1, A / 2 + (s * sep) / 2)))
      const cinta = Math.min(p.cinta, A - 8) + 1
      return k.restar(cuerpo, ...hoyos, tira(-afuera / co, -3.2, 2 * L, -0.2, cinta, A / 2 - cinta / 2))
    },
  },
  {
    id: "soporte-antena-dron",
    nombre: "Soporte de antena SMA para dron",
    texto: "Se ensarta en los dos postes traseros del chasis y sostiene el conector SMA de la antena de video con el ángulo que elijas. Al montarlo se voltea: la cara que tocó la cama va hacia arriba.",
    categoria: "dron",
    flexible: true,
    claves: "antenna mount sma vtx antena video poste standoff drone fpv",
    params: [
      { k: "postes", nombre: "Separación entre postes", def: 25, min: 12, max: 60, paso: 0.1 },
      { k: "poste", nombre: "Diámetro del poste", def: 5, min: 3, max: 10, paso: 0.1 },
      { k: "alto", nombre: "Alto que abraza", def: 8, min: 5, max: 12 },
      { k: "sma", nombre: "Barreno del conector", def: 6.5, min: 3, max: 13, paso: 0.1 },
      { k: "angulo", nombre: "Inclinación de la antena", def: 45, min: 0, max: 60, unidad: "°" },
      { k: "pared", nombre: "Pared", def: 2.4, min: 1.6, max: 5, paso: 0.1 },
    ],
    construir: (p, k) => {
      const D = p.poste + 2 * p.pared, s = p.postes / 2, e = 3
      const tapa = p.sma + 9 // deja lugar para la tuerca
      // la placa del conector sale hacia atrás (−Y) y sube con el ángulo; su barreno va perpendicular a ella
      const largo = tapa + D / 2 + 2
      const pl = (q: S) => k.girar(q, -p.angulo, 0, 0)
      const placaSma = pl(k.bloque(tapa, largo, e, -tapa / 2, -largo, 0, 2))
      const hueco = pl(k.cil(p.sma, e + 2, 0, -largo + tapa / 2, -1))
      return k.restar(
        k.unir(k.envolver(k.cil(D, p.alto, -s, 0), k.cil(D, p.alto, s, 0)), placaSma),
        k.barreno(p.poste, p.alto, -s, 0),
        k.barreno(p.poste, p.alto, s, 0),
        hueco
      )
    },
  },
  {
    id: "adaptador-torre-dron",
    nombre: "Adaptador de torre de tarjetas",
    texto: "Placa para montar una controladora de 20 × 20 o 16 × 16 mm en un chasis con barrenos de 30.5 o 25.5 mm.",
    categoria: "dron",
    claves: "stack adapter 30.5 25.5 20x20 16x16 flight controller esc controladora drone fpv",
    params: [
      { k: "grande", nombre: "Barrenos del chasis", def: 30.5, min: 25, max: 45, paso: 0.1 },
      { k: "chico", nombre: "Barrenos de la tarjeta", def: 20, min: 14, max: 20, paso: 0.1 },
      { k: "tornGrande", nombre: "Barreno del chasis", def: 3.2, min: 2, max: 3.4, paso: 0.1 },
      { k: "tornChico", nombre: "Barreno de la tarjeta", def: 2.2, min: 1.6, max: 3.2, paso: 0.1 },
      { k: "grosor", nombre: "Grosor", def: 3, min: 1.6, max: 8, paso: 0.1 },
    ],
    construir: (p, k) =>
      k.restar(
        placa(k, p.grande + 8, p.grande + 8, p.grosor, 0, 0, 0, 4),
        ...barrenos(k, p.tornGrande, p.grosor, cuadro(p.grande)),
        ...barrenos(k, p.tornChico, p.grosor, cuadro(p.chico)),
        k.barreno(Math.max(4, p.chico - p.tornChico - 3), p.grosor)
      ),
  },
  {
    id: "adaptador-camara-fpv",
    nombre: "Adaptador de cámara FPV nano a micro",
    texto: "Marco para poner una cámara de 14 mm en un chasis hecho para cámaras de 19 mm, con barrenos M2 a los lados.",
    categoria: "dron",
    flexible: true,
    claves: "camera adapter 14mm 19mm nano micro fpv drone camara",
    params: [
      { k: "camara", nombre: "Ancho de la cámara", def: 14, min: 8, max: 30, paso: 0.1 },
      { k: "altoCam", nombre: "Alto de la cámara", def: 14, min: 8, max: 30, paso: 0.1 },
      { k: "chasis", nombre: "Ancho en el chasis", def: 19, min: 12, max: 40, paso: 0.1 },
      { k: "fondo", nombre: "Fondo", def: 8, min: 5, max: 20 },
      { k: "tornillo", nombre: "Barreno", def: 2.2, min: 1.6, max: 3.4, paso: 0.1 },
    ],
    construir: (p, k) => {
      const X = Math.max(p.chasis, p.camara + 2.6), Y = p.altoCam + 3.4
      return k.restar(
        placa(k, X, Y, p.fondo, 0, 0, 0, 1),
        placa(k, p.camara + 0.2, p.altoCam + 0.2, p.fondo + 2, 0, 0, -1),
        k.mover(k.girar(k.cil(p.tornillo, X + 2), 0, 90, 0), -X / 2 - 1, 0, p.fondo / 2)
      )
    },
  },
  {
    id: "placa-bateria-dron",
    nombre: "Base antiderrapante para batería",
    texto: "Tapete flexible con costillas para que la batería no se deslice, con ranuras para la cinta y barrenos para fijarlo al chasis.",
    categoria: "dron",
    flexible: true,
    claves: "battery pad lipo bateria antiderrapante grip cinta strap drone fpv",
    params: [
      { k: "largo", nombre: "Largo", def: 75, min: 40, max: 180 },
      { k: "ancho", nombre: "Ancho", def: 38, min: 20, max: 80 },
      { k: "grosor", nombre: "Grosor", def: 2, min: 1.2, max: 5, paso: 0.1 },
      { k: "costilla", nombre: "Alto de las costillas", def: 0.8, min: 0.4, max: 2, paso: 0.1 },
      { k: "cinta", nombre: "Ancho de la cinta", def: 20, min: 8, max: 30 },
      { k: "barrenos", nombre: "Barrenos en cuadro (0 = sin)", def: 0, min: 0, max: 31, paso: 0.1 },
      { k: "tornillo", nombre: "Barreno", def: 3.2, min: 2, max: 4, paso: 0.1 },
    ],
    construir: (p, k) => {
      const paso = 4, n = Math.floor((p.largo - 6) / paso)
      const costillas = Array.from({ length: n }, (_, i) => placa(k, 1.6, p.ancho - 14, p.costilla + 0.5, (i - (n - 1) / 2) * paso, 0, p.grosor - 0.5))
      const cinta = Math.min(p.cinta, p.largo - 14) + 1, total = p.grosor + p.costilla
      const lado = p.barrenos < 10 ? 0 : Math.min(p.barrenos, p.ancho - p.tornillo - 4)
      return k.restar(
        k.unir(placa(k, p.largo, p.ancho, p.grosor, 0, 0, 0, 3), ...costillas),
        ...[-1, 1].map((s) => placa(k, cinta, 2.6, total + 2, 0, s * (p.ancho / 2 - 4), -1)),
        ...(lado ? barrenos(k, p.tornillo, total, cuadro(lado)) : [])
      )
    },
  },
  {
    id: "mastil-gps-dron",
    nombre: "Mástil para GPS de dron",
    texto: "Levanta el módulo GPS para alejarlo del ruido de los motores: base atornillable, columna y charola con orilla. El GPS va con cinta de doble cara.",
    categoria: "dron",
    claves: "gps mast compass mastil brujula modulo drone fpv",
    params: [
      { k: "gps", nombre: "Lado del GPS", def: 22, min: 10, max: 50, paso: 0.1 },
      { k: "alto", nombre: "Alto total", def: 45, min: 20, max: 120 },
      { k: "columna", nombre: "Diámetro de la columna", def: 9, min: 6, max: 20 },
      { k: "barrenos", nombre: "Barrenos de la base en cuadro", def: 25.5, min: 16, max: 45, paso: 0.1 },
      { k: "tornillo", nombre: "Barreno de la base", def: 3.2, min: 2, max: 4, paso: 0.1 },
      { k: "orilla", nombre: "Alto de la orilla", def: 3, min: 1, max: 8, paso: 0.5 },
    ],
    construir: (p, k) => {
      const g = p.gps + 0.4, C = g + 3, e = 3, lado = p.barrenos + p.tornillo + 5
      // la charola crece a 45° desde la columna: sin soportes
      const vuelo = Math.max(0, (C * Math.SQRT2 - p.columna) / 2)
      const zc = Math.max(e + 2, p.alto - p.orilla - 1.6 - vuelo), zp = zc + vuelo
      const col = Math.min(p.columna, p.barrenos - p.tornillo - 3)
      return k.restar(
        k.unir(
          placa(k, lado, lado, e, 0, 0, 0, 3),
          k.cono(col + 6, col, 3, 0, 0, e - 0.01),
          k.cil(col, zc - 1, 0, 0, 1),
          k.envolver(k.cil(col, 0.6, 0, 0, zc - 0.6), placa(k, C, C, 1.6, 0, 0, zp, 1)),
          placa(k, C, C, 1.6 + p.orilla, 0, 0, zp, 1)
        ),
        placa(k, g, g, p.orilla + 1, 0, 0, zp + 1.6),
        placa(k, 7, C, p.orilla + 1, 0, -C / 2, zp + 1.6), // salida del cable
        ...barrenos(k, p.tornillo, e, cuadro(p.barrenos))
      )
    },
  },
  {
    id: "porta-baterias-lipo",
    nombre: "Organizador de baterías LiPo",
    texto: "Charola con un lugar para cada batería, con huecos para que circule el aire. Es para tenerlas en orden: no protege contra fuego, así que cárgalas y guárdalas en su bolsa o caja especial.",
    categoria: "dron",
    claves: "lipo battery holder organizador bateria cargador drone fpv 3s 4s 6s",
    params: [
      { k: "largo", nombre: "Ancho de la batería", def: 37, min: 12, max: 80, paso: 0.5 },
      { k: "grueso", nombre: "Grueso de la batería", def: 30, min: 6, max: 70, paso: 0.5 },
      { k: "columnas", nombre: "Baterías por fila", def: 4, min: 1, max: 10, unidad: "" },
      { k: "filas", nombre: "Filas", def: 1, min: 1, max: 4, unidad: "" },
      { k: "alto", nombre: "Alto", def: 40, min: 15, max: 100 },
      { k: "pared", nombre: "Pared", def: 2, min: 1.2, max: 4, paso: 0.1 },
    ],
    construir: (p, k) => {
      const w = p.pared, dx = p.grueso + 1.5, dy = p.largo + 1.5, c = Math.round(p.columnas), f = Math.round(p.filas)
      const X = c * (dx + w) + w, Y = f * (dy + w) + w
      const quita: S[] = []
      for (let i = 0; i < c; i++) {
        for (let j = 0; j < f; j++) quita.push(k.bloque(dx, dy, p.alto, w + i * (dx + w), w + j * (dy + w), w))
        // ventana de aire de lado a lado, terminada en punta para imprimir sin soportes
        const a = Math.max(3, dx * 0.45), x = w + i * (dx + w) + dx / 2, z0 = w + 5, z1 = Math.max(z0 + 2, p.alto - 5 - a / 2)
        if (z1 + a / 2 < p.alto - 2) quita.push(k.mover(k.girar(k.extruir([[x - a / 2, z0], [x + a / 2, z0], [x + a / 2, z1], [x, z1 + a / 2], [x - a / 2, z1]], Y + 2), 90, 0, 0), 0, Y + 1, 0))
      }
      return k.restar(k.bloque(X, Y, p.alto, 0, 0, 0, 3), ...quita)
    },
  },
  {
    id: "sujetador-helices-dron",
    nombre: "Sujetador de hélices",
    texto: "Banda elástica con un aro en cada punta: se ensarta en dos motores y aprieta las hélices para que no giren en la mochila. Pon una separación un poco menor a la real para que quede tensa. Quítala antes de volar.",
    categoria: "dron",
    flexible: true,
    claves: "propeller holder strap prop stabilizer helice propela banda transporte plegable drone",
    params: [
      { k: "motor", nombre: "Diámetro del motor", def: 24, min: 8, max: 60, paso: 0.1 },
      { k: "separacion", nombre: "Separación entre motores", def: 100, min: 30, max: 240 },
      { k: "ancho", nombre: "Ancho de la banda", def: 14, min: 6, max: 40 },
      { k: "grueso", nombre: "Grueso", def: 2, min: 1.2, max: 5, paso: 0.1 },
      { k: "pared", nombre: "Ancho del aro", def: 4, min: 2, max: 10, paso: 0.5 },
    ],
    construir: (p, k) => {
      const D = p.motor + 2 * p.pared, s = Math.max(p.separacion, D + 6) / 2, e = p.grueso
      const jalon = s + D / 2 + 5 // pestaña para jalarla con el dedo
      return k.restar(
        k.unir(placa(k, 2 * s, Math.min(p.ancho, D), e), k.cil(D, e, -s, 0), k.cil(D, e, s, 0), k.envolver(k.cil(8, e, jalon, 0), k.cil(8, e, jalon - 6, 0))),
        k.barreno(p.motor, e, -s, 0),
        k.barreno(p.motor, e, s, 0)
      )
    },
  },
  {
    id: "soporte-antena-t-dron",
    nombre: "Soporte de antena T del receptor",
    texto: "Canal donde entra a presión el tubito de la antena T del receptor, con salida para el cable y pasos para amarrarlo al brazo con cinchos.",
    categoria: "dron",
    flexible: true,
    claves: "elrs expresslrs crossfire receiver antenna t mount receptor antena cincho drone fpv",
    params: [
      { k: "tubo", nombre: "Diámetro del tubo de la antena", def: 3, min: 1.5, max: 8, paso: 0.1 },
      { k: "largo", nombre: "Largo del soporte", def: 50, min: 20, max: 100 },
      { k: "cable", nombre: "Diámetro del cable", def: 1.6, min: 0.8, max: 4, paso: 0.1 },
      { k: "cincho", nombre: "Ancho del cincho", def: 3.6, min: 2.5, max: 8, paso: 0.1 },
      { k: "pared", nombre: "Pared", def: 2, min: 1.2, max: 4, paso: 0.1 },
    ],
    construir: (p, k) => {
      const d = p.tubo + 0.2, L = Math.max(p.largo, 2 * p.cincho + 12), W = Math.max(6, d + 2 * p.pared)
      // el canal se cierra arriba al 80 % del tubo: entra a presión y no se sale
      const zc = 4.6 + d / 2, H = zc + 0.3 * d, x = L / 2 - p.cincho / 2 - 2.5
      return k.restar(
        placa(k, L, W, H, 0, 0, 0, 1),
        k.mover(k.girar(k.cil(d, L + 2), 0, 90, 0), -L / 2 - 1, 0, zc),
        k.bloque(p.cable + 0.3, W / 2 + 1, H, -(p.cable + 0.3) / 2, -W / 2 - 1, zc - d / 2),
        ...[-x, x].map((c) => placa(k, p.cincho + 0.6, W + 2, 2, c, 0, 1.4))
      )
    },
  },
  {
    id: "sujetador-capacitor-dron",
    nombre: "Sujetador de capacitor",
    texto: "Abraza el capacitor de la batería y se amarra al brazo o a un poste con un cincho, para que los golpes no arranquen sus patas. No tapes la parte de arriba del capacitor.",
    categoria: "dron",
    flexible: true,
    claves: "capacitor holder condensador low esr esc cincho drone fpv",
    params: [
      { k: "capacitor", nombre: "Diámetro del capacitor", def: 10, min: 5, max: 25, paso: 0.1 },
      { k: "alto", nombre: "Alto que abraza", def: 16, min: 8, max: 50 },
      { k: "cincho", nombre: "Ancho del cincho", def: 3.6, min: 2.5, max: 8, paso: 0.1 },
      { k: "pared", nombre: "Pared", def: 1.8, min: 1.2, max: 4, paso: 0.1 },
    ],
    construir: (p, k) => {
      const d = p.capacitor + 0.2, D = d + 2 * p.pared, h = Math.max(p.alto, p.cincho + 5), x = -D / 2 - 3
      return k.restar(
        k.unir(k.cil(D, h), k.bloque(D / 2 + 3, 0.9 * D, h, x, -0.45 * D, 0)),
        k.barreno(d, h),
        k.bloque(D, 0.6 * d, h + 2, 0, -0.3 * d, -1), // abierto al frente: entra a presión
        k.bloque(1.9, D + 2, p.cincho + 0.6, x + 1.2, -D / 2 - 1, (h - p.cincho - 0.6) / 2)
      )
    },
  },
  {
    id: "tapa-conector-bateria",
    nombre: "Tapa para conector de batería",
    texto: "Capuchón para que los contactos de la batería no hagan corto en la mochila, con una oreja para amarrarlo al cable. De fábrica trae las medidas usuales de un XT60: mide el tuyo.",
    categoria: "dron",
    flexible: true,
    claves: "xt60 xt30 xt90 cap cover connector tapa capuchon lipo bateria corto drone fpv",
    params: [
      { k: "ancho", nombre: "Ancho del conector", def: 16, min: 6, max: 40, paso: 0.1 },
      { k: "alto", nombre: "Alto del conector", def: 8.1, min: 4, max: 20, paso: 0.1 },
      { k: "esquina", nombre: "Corte de las dos esquinas (0 = sin)", def: 2.5, min: 0, max: 8, paso: 0.1 },
      { k: "fondo", nombre: "Cuánto entra", def: 9, min: 4, max: 30, paso: 0.5 },
      { k: "holgura", nombre: "Holgura", def: 0.2, min: 0, max: 0.8, paso: 0.05 },
      { k: "pared", nombre: "Pared", def: 1.6, min: 1, max: 4, paso: 0.1 },
    ],
    construir: (p, k) => {
      const a = (p.ancho + p.holgura) / 2, b = (p.alto + p.holgura) / 2, w = p.pared, e = Math.max(1.6, w)
      const c = Math.min(p.esquina, a - 1, 2 * b - 1)
      const hueco: [number, number][] = c < 0.2 ? [[-a, -b], [a, -b], [a, b], [-a, b]] : [[-a, -b], [a, -b], [a, b - c], [a - c, b], [-a + c, b], [-a, b - c]]
      return k.restar(
        k.unir(placa(k, 2 * (a + w), 2 * (b + w), e + p.fondo, 0, 0, 0, Math.min(1, w)), k.envolver(k.cil(7, 2, a + w + 3.5, 0), k.cil(7, 2, a + w - 2, 0))),
        k.extruir(hueco, p.fondo + 1, 0, 1, e),
        k.barreno(3, 2, a + w + 3.5, 0)
      )
    },
  },
  {
    id: "portafiltro-dron",
    nombre: "Portafiltro para lente",
    texto: "Aro flexible con dos bocas: una entra en el lente de la cámara y en la otra va a presión un filtro redondo (ND o polarizado). Un filtro pesado puede forzar la cámara estabilizada: usa uno ligero.",
    categoria: "dron",
    flexible: true,
    claves: "nd filter holder polarizador cpl filtro lente camara ring drone fpv",
    params: [
      { k: "lente", nombre: "Diámetro del lente", def: 20, min: 8, max: 70, paso: 0.1 },
      { k: "entra", nombre: "Cuánto entra en el lente", def: 4, min: 2, max: 20, paso: 0.5 },
      { k: "filtro", nombre: "Diámetro del filtro", def: 22, min: 8, max: 80, paso: 0.1 },
      { k: "grueso", nombre: "Grueso del filtro", def: 1.5, min: 0.5, max: 6, paso: 0.1 },
      { k: "pared", nombre: "Pared", def: 1.6, min: 1, max: 4, paso: 0.1 },
    ],
    construir: (p, k) => {
      // la boca chica va abajo: así la única orilla en el aire es la ceja de 1 mm
      const [d1, h1, d2, h2] = p.lente <= p.filtro ? [p.lente, p.entra, p.filtro, p.grueso] : [p.filtro, p.grueso, p.lente, p.entra]
      const ceja = 1.2, H = h1 + ceja + h2
      return k.restar(k.cil(d2 + 2 * p.pared, H), k.cil(d1, h1 + 1, 0, 0, -1), k.barreno(d1 - 2, H), k.cil(d2, h2 + 1, 0, 0, h1 + ceja))
    },
  },
  {
    id: "tope-motor-dron",
    nombre: "Pata de tope bajo el motor",
    texto: "Pata corta que se atornilla por debajo del brazo con los mismos tornillos del motor. Amortigua el aterrizaje y protege las cabezas. Agrega el grueso de la base al largo de tus tornillos.",
    categoria: "dron",
    flexible: true,
    claves: "landing foot skid motor pata tope tornillo tpu drone fpv",
    params: [
      { k: "motor", nombre: "Barrenos del motor (entre opuestos)", def: 16, min: 8, max: 25, paso: 0.1 },
      { k: "tornillo", nombre: "Barreno del motor", def: 3.2, min: 1.6, max: 4, paso: 0.1 },
      { k: "cabeza", nombre: "Diámetro de la cabeza del tornillo", def: 5.7, min: 3, max: 8, paso: 0.1 },
      { k: "alto", nombre: "Alto", def: 15, min: 6, max: 50 },
      { k: "pie", nombre: "Diámetro del pie", def: 12, min: 4, max: 30 },
      { k: "base", nombre: "Grueso de la base", def: 2, min: 1.2, max: 5, paso: 0.1 },
    ],
    construir: (p, k) => {
      const D = p.motor + p.tornillo + 6, cab = Math.max(p.tornillo + 0.6, Math.min(p.cabeza + 0.3, p.motor - 3)), H = Math.max(p.alto, p.base + 3)
      const c = cruz(p.motor)
      return k.restar(
        k.envolver(k.cil(D, p.base + 1), k.cil(Math.min(p.pie, D), 1, 0, 0, H - 1)),
        ...barrenos(k, p.tornillo, p.base, c),
        ...c.map(([x, y]) => k.cil(cab, H, x, y, p.base))
      )
    },
  },
  {
    id: "torre-helices-dron",
    nombre: "Torre para guardar hélices",
    texto: "Base con postes para apilar tus hélices de repuesto por su centro, sin que se doblen las puntas.",
    categoria: "dron",
    claves: "propeller storage organizador helices propelas poste taller repuesto drone fpv",
    params: [
      { k: "eje", nombre: "Centro de la hélice", def: 5, min: 3, max: 12, paso: 0.1 },
      { k: "alto", nombre: "Alto del poste", def: 60, min: 15, max: 150 },
      { k: "postes", nombre: "Postes", def: 2, min: 1, max: 6, paso: 1, unidad: "" },
      { k: "separacion", nombre: "Distancia de poste a poste", def: 60, min: 20, max: 200 },
      { k: "base", nombre: "Ancho de la base", def: 50, min: 30, max: 120 },
    ],
    construir: (p, k) => {
      const n = Math.round(p.postes), d = p.eje - 0.3, e = 4, x = (i: number) => (i - (n - 1) / 2) * p.separacion
      return k.unir(
        k.envolver(k.cil(p.base, e, x(0), 0), k.cil(p.base, e, x(n - 1), 0)),
        ...Array.from({ length: n }, (_, i) => k.unir(k.cono(d + 6, d, 3, x(i), 0, e - 0.01), k.cil(d, p.alto, x(i), 0, e - 1), k.cono(d, d - 1.5, 1.5, x(i), 0, e + p.alto - 1.01)))
      )
    },
  },
  {
    id: "gancho-pared-dron",
    nombre: "Gancho de pared para dron",
    texto: "Dos dedos con tope para colgar el dron del chasis o de los brazos. Va con dos tornillos a la pared: úsalos con taquete y prueba con peso antes de confiarle el dron.",
    categoria: "dron",
    claves: "wall mount hanger colgador soporte pared exhibidor drone",
    params: [
      { k: "claro", nombre: "Claro entre los dedos", def: 60, min: 20, max: 160 },
      { k: "largo", nombre: "Largo de los dedos", def: 80, min: 30, max: 160 },
      { k: "ancho", nombre: "Ancho del dedo", def: 14, min: 8, max: 30 },
      { k: "tope", nombre: "Alto del tope", def: 10, min: 3, max: 25 },
      { k: "tornillo", nombre: "Tornillo de pared", def: 4.5, min: 3, max: 7, paso: 0.1 },
    ],
    construir: (p, k) => {
      // la placa va en la cama y los dedos crecen hacia arriba; tope y refuerzo salen a 45° o menos
      const e = 5, g = 12, H = e + p.largo, Y = 56, y0 = -6
      const dedo = (x: number) => {
        const b = (y: number, fondo: number, z: number) => k.bloque(p.ancho, fondo, 0.5, x - p.ancho / 2, y, z)
        return k.unir(
          k.bloque(p.ancho, g, H, x - p.ancho / 2, y0, 0),
          k.envolver(b(y0, g, H - 2.5 - p.tope), b(y0, g + p.tope, H - 2.5), b(y0, g + p.tope, H - 0.5)),
          k.envolver(b(y0 - 14, g + 14, e - 0.5), b(y0, g, e + 20))
        )
      }
      const X = p.claro + 2 * p.ancho, c = (p.claro + p.ancho) / 2
      return k.restar(k.unir(placa(k, X, Y, e, 0, 0, 0, 3), dedo(-c), dedo(c)), ...[-1, 1].map((s) => k.avellanado(p.tornillo, p.tornillo * 2, e, 0, s * (Y / 2 - 11))))
    },
  },
  {
    id: "base-tubo-pista-dron",
    nombre: "Base de tubo para pista de dron",
    texto: "Pie para parar un tubo de PVC y armar puertas o banderines de práctica. Con agujeros para estacas en el pasto o para echarle peso encima.",
    categoria: "dron",
    claves: "race gate base tubo pvc puerta bandera banderin carrera pista drone fpv",
    params: [
      { k: "tubo", nombre: "Diámetro del tubo", def: 21.3, min: 10, max: 62, paso: 0.1 },
      { k: "alto", nombre: "Cuánto entra", def: 45, min: 15, max: 100 },
      { k: "base", nombre: "Diámetro de la base", def: 130, min: 70, max: 220 },
      { k: "estaca", nombre: "Agujeros para estacas", def: 7, min: 3, max: 14, paso: 0.5 },
      { k: "pared", nombre: "Pared", def: 3, min: 2, max: 6, paso: 0.1 },
    ],
    construir: (p, k) => {
      const d = p.tubo + 0.5, D = d + 2 * p.pared, B = Math.max(p.base, D + 2 * p.estaca + 22), e = 4, H = e + p.alto
      const nervios = [0, 90, 180, 270].map((g) => k.girar(k.envolver(k.bloque(B / 2 - 5, 4, 0.5, 0, -2, e - 0.5), k.bloque(D / 2, 4, 0.5, 0, -2, e + p.alto * 0.75)), 0, 0, g))
      return k.restar(
        k.unir(k.cil(B, e), k.cil(D, H), ...nervios),
        k.cil(d, H, 0, 0, e),
        ...barrenos(k, p.estaca, e, cruz(B - p.estaca - 10, 0, 0, Math.PI / 4))
      )
    },
  },
]
