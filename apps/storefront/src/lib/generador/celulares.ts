// Celulares para las fundas del 3D Studio (25 dic 2026). Todo en milímetros.
//
// Dos clases de medidas, y el cliente lo ve en pantalla:
//  · "plano": contorno, cámara, botones y puertos salen de los planos que el
//    fabricante publica para hacer accesorios (iPhone).
//  · "ficha": sólo largo, ancho y grueso son del fabricante. La cámara, los botones y el
//    radio de las esquinas NO los publica nadie: aquí van aproximados y con
//    ventanas amplias. Por eso la herramienta trae la prueba de ajuste, la
//    plantilla de papel y la foto para calcar la cámara.
//
// Coordenadas: la cámara se mide VIENDO EL CELULAR POR ATRÁS (x desde la orilla
// izquierda, y desde arriba). Los botones, desde arriba. Los puertos de abajo,
// viendo la PANTALLA, desde la orilla izquierda.

/** Rectángulo de esquinas redondas en la espalda. */
export type RectAtras = { x0: number; y0: number; x1: number; y1: number; r: number }
/** Botón: centro desde arriba y media altura. */
export type Boton = { c: number; m: number }
/** Hueco de abajo, visto desde la pantalla. `h`: alto de la ventana. */
export type Puerto = { x0: number; x1: number; h: number }

export type Celular = {
  id: string
  marca: string
  nombre: string
  /** Otras formas de buscarlo */
  claves?: string
  largo: number
  ancho: number
  grueso: number
  /** Radio de la esquina, o su perfil: distancias a la esquina, simétricas a 45° */
  esquina: number | [number, number][]
  camara: RectAtras[]
  /** Viendo la pantalla */
  izquierda: Boton[]
  derecha: Boton[]
  puertos: Puerto[]
  /** Ventana corrida (sin techo) abajo: sirve para cualquier acomodo de puertos */
  abajoAbierto?: boolean
  /** Ranuras en la orilla de arriba (micrófono, bocina, infrarrojo) */
  rejillaArriba?: boolean
  medidas: "plano" | "ficha"
}

// ── iPhone (planos para accesorios) ─────────────────────────────────────────
// Perfiles de esquina: la mitad de los puntos; `espejo` pone la otra mitad.
const espejo = (p: [number, number][]): [number, number][] => {
  const otra = p.map(([a, b]) => [b, a] as [number, number]).reverse()
  const ultimo = p[p.length - 1]
  return [...p, ...(ultimo[0] === ultimo[1] ? otra.slice(1) : otra)]
}
const E17 = espejo([[0, 19.23], [0.02, 14.53], [0.48, 9.87], [2.26, 5.56]])
const E16P = espejo([[0, 19.23], [0.04, 13.75], [0.89, 8.36], [3.74, 3.74]])
const E17P = espejo([[0, 19.43], [0.04, 13.9], [0.92, 8.46], [3.8, 3.8]])
const E15 = espejo([[0, 17.4], [0.04, 13.21], [0.59, 9.06], [2.29, 5.24]])
const E13 = espejo([[0, 15.89], [0.07, 11.43], [0.92, 7.04], [3.31, 3.31]])
const E14 = espejo([[0, 16], [0.07, 11.5], [0.9, 7.08], [3.3, 3.3]])
const E15P = espejo([[0, 17.24], [0.05, 12.36], [0.9, 7.58], [3.48, 3.48]])
const E14P = espejo([[0, 17.32], [0.08, 12.45], [1, 7.68], [3.61, 3.61]])
const E12 = espejo([[0, 14.64], [0.13, 10.59], [1.07, 6.66], [3.31, 3.31]])
const E12PM = espejo([[0, 15.96], [0.14, 11.54], [1.16, 7.26], [3.61, 3.61]])
const EAIR = espejo([[0, 19.4], [0.04, 13.85], [0.91, 8.43], [3.78, 3.78]])

const puerto = (x0: number, x1: number): Puerto => ({ x0, x1, h: 3 })
const usbC = (cx: number): Puerto => ({ x0: cx - 6.23, x1: cx + 6.23, h: 6.6 })
const lightning = (cx: number, w: number): Puerto => ({ x0: cx - w / 2, x1: cx + w / 2, h: 6.85 })
const b = (c: number, m: number): Boton => ({ c, m })
const cuadro = (a: number, z: number, r: number): RectAtras => ({ x0: a, y0: a, x1: z, y1: z, r })
/** Barra de dos cámaras con su flash aparte (16, 16 Plus y 17): un solo hueco que abarca los dos. */
const barra = (x0: number, y0: number, y1: number, flash: number): RectAtras => ({ x0, y0, x1: flash + 3.14, y1, r: 11 })

const IPHONES: Celular[] = [
  { id: "iphone-18-pro-max", marca: "iPhone", nombre: "iPhone 18 Pro Max", largo: 163.43, ancho: 77.98, grueso: 8.75, esquina: E17P, camara: [{ x0: 0, y0: 0, x1: 77.98, y1: 48, r: 12 }], izquierda: [b(34.28, 3.45), b(48.43, 5.6), b(62.63, 5.6)], derecha: [b(55.53, 8.85), b(111.82, 12.5)], puertos: [puerto(15.4, 26.67), usbC(38.99), puerto(51.3, 62.58)], medidas: "plano" },
  { id: "iphone-18-pro", marca: "iPhone", nombre: "iPhone 18 Pro", largo: 150.01, ancho: 71.85, grueso: 8.75, esquina: E17P, camara: [{ x0: 0, y0: 0, x1: 71.85, y1: 48, r: 12 }], izquierda: [b(34.28, 3.45), b(48.43, 5.6), b(62.63, 5.6)], derecha: [b(55.53, 8.85), b(98.4, 12.5)], puertos: [puerto(15.4, 24.42), usbC(35.92), puerto(47.43, 56.45)], medidas: "plano" },
  { id: "iphone-17-pro-max", marca: "iPhone", nombre: "iPhone 17 Pro Max", largo: 163.43, ancho: 77.98, grueso: 8.75, esquina: E17P, camara: [{ x0: 0, y0: 0, x1: 77.98, y1: 48, r: 12 }], izquierda: [b(34.28, 3.45), b(48.43, 5.6), b(62.63, 5.6)], derecha: [b(55.53, 8.85), b(111.82, 12.5)], puertos: [puerto(15.41, 26.67), usbC(38.99), puerto(51.3, 62.57)], medidas: "plano" },
  { id: "iphone-17-pro", marca: "iPhone", nombre: "iPhone 17 Pro", largo: 150.01, ancho: 71.85, grueso: 8.75, esquina: E17P, camara: [{ x0: 0, y0: 0, x1: 71.85, y1: 48, r: 12 }], izquierda: [b(34.28, 3.45), b(48.43, 5.6), b(62.63, 5.6)], derecha: [b(55.53, 8.85), b(98.4, 12.5)], puertos: [puerto(15.4, 24.42), usbC(35.92), puerto(47.43, 56.45)], medidas: "plano" },
  { id: "iphone-air", marca: "iPhone", nombre: "iPhone Air", largo: 156.18, ancho: 74.7, grueso: 5.64, esquina: EAIR, camara: [{ x0: 0, y0: 0, x1: 74.7, y1: 34.17, r: 12 }], izquierda: [b(34.08, 3.45), b(48.23, 5.6), b(62.43, 5.6)], derecha: [b(55.33, 8.9), b(104.77, 12.5)], puertos: [puerto(24.34, 26.33), usbC(37.35), puerto(48.38, 50.36)], medidas: "plano" },
  { id: "iphone-17", marca: "iPhone", nombre: "iPhone 17", largo: 149.61, ancho: 71.45, grueso: 7.95, esquina: E17, camara: [barra(1.18, 1.34, 43.62, 30.41)], izquierda: [b(34.08, 3.45), b(48.23, 5.6), b(62.43, 5.6)], derecha: [b(55.32, 8.85), b(98.2, 12.5)], puertos: [puerto(19.71, 24.22), usbC(35.72), puerto(47.23, 56.25)], medidas: "plano" },
  { id: "iphone-17e", marca: "iPhone", nombre: "iPhone 17e", largo: 146.71, ancho: 71.52, grueso: 7.8, esquina: E14, camara: [{ x0: 4.9, y0: 4.9, x1: 33.2, y1: 21.7, r: 8.4 }], izquierda: [b(31.28, 3.77), b(45.43, 5.92), b(59.63, 5.92)], derecha: [b(52.53, 9.17)], puertos: [puerto(18.79, 24.83), usbC(35.76), puerto(46.69, 57.24)], medidas: "plano" },
  { id: "iphone-16-pro-max", marca: "iPhone", nombre: "iPhone 16 Pro Max", largo: 163.03, ancho: 77.58, grueso: 8.25, esquina: E16P, camara: [{ x0: 1.04, y0: 1.04, x1: 45.22, y1: 46.54, r: 14 }], izquierda: [b(34.08, 3.45), b(48.23, 5.6), b(62.43, 5.6)], derecha: [b(55.33, 8.85), b(111.62, 12.5)], puertos: [puerto(20.11, 26.88), usbC(38.79), puerto(50.7, 61.97)], medidas: "plano" },
  { id: "iphone-16-pro", marca: "iPhone", nombre: "iPhone 16 Pro", largo: 149.61, ancho: 71.45, grueso: 8.25, esquina: E16P, camara: [{ x0: 1.04, y0: 1.04, x1: 45.22, y1: 46.54, r: 14 }], izquierda: [b(34.08, 3.45), b(48.23, 5.6), b(62.43, 5.6)], derecha: [b(55.33, 8.85), b(98.19, 12.5)], puertos: [puerto(19.7, 24.21), usbC(35.72), puerto(47.23, 56.25)], medidas: "plano" },
  { id: "iphone-16-plus", marca: "iPhone", nombre: "iPhone 16 Plus", largo: 160.89, ancho: 77.76, grueso: 7.81, esquina: E15, camara: [barra(1.09, 1.25, 43.72, 30.01)], izquierda: [b(34.08, 3.45), b(48.23, 5.6), b(62.43, 5.6)], derecha: [b(55.33, 8.85), b(109.48, 12.5)], puertos: [puerto(20.16, 26.92), usbC(38.88), puerto(50.83, 62.11)], medidas: "plano" },
  { id: "iphone-16", marca: "iPhone", nombre: "iPhone 16", largo: 147.64, ancho: 71.63, grueso: 7.81, esquina: E15, camara: [barra(1.09, 1.25, 43.72, 30.01)], izquierda: [b(34.08, 3.45), b(48.23, 5.6), b(62.43, 5.6)], derecha: [b(55.33, 8.85), b(96.23, 12.5)], puertos: [puerto(19.75, 24.26), usbC(35.81), puerto(47.37, 56.39)], medidas: "plano" },
  { id: "iphone-16e", marca: "iPhone", nombre: "iPhone 16e", largo: 146.71, ancho: 71.52, grueso: 7.8, esquina: E14, camara: [{ x0: 4.9, y0: 4.9, x1: 33.2, y1: 21.7, r: 8.4 }], izquierda: [b(31.28, 3.77), b(45.43, 5.92), b(59.63, 5.92)], derecha: [b(52.53, 9.17)], puertos: [puerto(18.79, 24.83), usbC(35.76), puerto(46.69, 57.24)], medidas: "plano" },
  { id: "iphone-15-pro-max", marca: "iPhone", nombre: "iPhone 15 Pro Max", largo: 159.86, ancho: 76.73, grueso: 8.25, esquina: E15P, camara: [{ x0: 1.04, y0: 1.04, x1: 45.22, y1: 46.54, r: 14 }], izquierda: [b(31.67, 3.02), b(45.22, 5.6), b(59.42, 5.6)], derecha: [b(56.17, 8.85)], puertos: [puerto(20.4, 27.17), usbC(38.37), puerto(49.56, 60.84)], medidas: "plano" },
  { id: "iphone-15-pro", marca: "iPhone", nombre: "iPhone 15 Pro", largo: 146.61, ancho: 70.6, grueso: 8.25, esquina: E15P, camara: [{ x0: 1.04, y0: 1.04, x1: 45.22, y1: 46.54, r: 14 }], izquierda: [b(31.67, 3.02), b(45.22, 5.6), b(59.42, 5.6)], derecha: [b(56.17, 8.85)], puertos: [puerto(19.59, 24.1), usbC(35.3), puerto(46.5, 55.52)], medidas: "plano" },
  { id: "iphone-15-plus", marca: "iPhone", nombre: "iPhone 15 Plus", largo: 160.89, ancho: 77.76, grueso: 7.81, esquina: E15, camara: [cuadro(1.22, 37.15, 11)], izquierda: [b(31.94, 2.96), b(45.39, 5.6), b(59.59, 5.6)], derecha: [b(52.49, 8.85)], puertos: [puerto(20.39, 27.16), usbC(38.88), puerto(50.6, 61.87)], medidas: "plano" },
  { id: "iphone-15", marca: "iPhone", nombre: "iPhone 15", largo: 147.64, ancho: 71.63, grueso: 7.81, esquina: E15, camara: [cuadro(1.22, 37.15, 11)], izquierda: [b(32.83, 2.96), b(46.27, 5.6), b(60.47, 5.6)], derecha: [b(53.37, 8.85)], puertos: [puerto(19.59, 24.1), usbC(35.81), puerto(47.53, 56.55)], medidas: "plano" },
  { id: "iphone-14-pro-max", marca: "iPhone", nombre: "iPhone 14 Pro Max", largo: 160.71, ancho: 77.58, grueso: 7.85, esquina: E14P, camara: [{ x0: 2.19, y0: 2.19, x1: 44.12, y1: 45.61, r: 10 }], izquierda: [b(31.14, 2.96), b(44.59, 5.9), b(58.79, 5.9)], derecha: [b(55.54, 9.15)], puertos: [puerto(19.91, 28.21), lightning(38.79, 13.65), puerto(49.37, 62.17)], medidas: "plano" },
  { id: "iphone-14-pro", marca: "iPhone", nombre: "iPhone 14 Pro", largo: 147.46, ancho: 71.45, grueso: 7.85, esquina: E14P, camara: [{ x0: 2.19, y0: 2.19, x1: 44.12, y1: 45.61, r: 10 }], izquierda: [b(31.14, 2.96), b(44.59, 5.9), b(58.79, 5.9)], derecha: [b(55.54, 9.15)], puertos: [puerto(19.11, 25.15), lightning(35.73, 12.59), puerto(46.31, 56.86)], medidas: "plano" },
  { id: "iphone-14-plus", marca: "iPhone", nombre: "iPhone 14 Plus", largo: 160.84, ancho: 78.07, grueso: 7.8, esquina: E14P, camara: [cuadro(1.28, 36.57, 10)], izquierda: [b(31.98, 2.96), b(45.43, 5.92), b(59.63, 5.92)], derecha: [b(52.53, 9.17)], puertos: [puerto(20.16, 28.46), lightning(39.04, 13.65), puerto(49.62, 62.42)], medidas: "plano" },
  { id: "iphone-14", marca: "iPhone", nombre: "iPhone 14", largo: 146.71, ancho: 71.52, grueso: 7.8, esquina: E14, camara: [cuadro(1.15, 35.9, 10)], izquierda: [b(31.98, 2.96), b(45.43, 5.92), b(59.63, 5.92)], derecha: [b(52.53, 9.17)], puertos: [puerto(19.14, 25.18), lightning(35.76, 12.59), puerto(46.34, 56.89)], medidas: "plano" },
  { id: "iphone-13-pro-max", marca: "iPhone", nombre: "iPhone 13 Pro Max", largo: 160.84, ancho: 78.07, grueso: 7.65, esquina: E14P, camara: [{ x0: 1.15, y0: 1.15, x1: 42.39, y1: 43.62, r: 11 }], izquierda: [b(32.22, 2.9), b(45.53, 5.8), b(59.53, 5.8)], derecha: [b(52.53, 9.05)], puertos: [puerto(20.16, 28.46), lightning(39.04, 13.65), puerto(49.62, 62.42)], medidas: "plano" },
  { id: "iphone-13-pro", marca: "iPhone", nombre: "iPhone 13 Pro", largo: 146.71, ancho: 71.52, grueso: 7.65, esquina: E13, camara: [{ x0: 1.15, y0: 1.15, x1: 42.39, y1: 43.62, r: 11 }], izquierda: [b(32.22, 2.9), b(45.53, 5.8), b(59.53, 5.8)], derecha: [b(52.53, 9.05)], puertos: [puerto(19.14, 25.18), lightning(35.76, 13.65), puerto(46.34, 56.89)], medidas: "plano" },
  { id: "iphone-13", marca: "iPhone", nombre: "iPhone 13", largo: 146.7, ancho: 71.52, grueso: 7.65, esquina: E13, camara: [cuadro(1.15, 35.12, 10)], izquierda: [b(32.22, 2.9), b(45.53, 5.82), b(59.53, 5.82)], derecha: [b(52.53, 9.07)], puertos: [puerto(19.14, 25.18), lightning(35.76, 13.65), puerto(46.34, 56.89)], medidas: "plano" },
  { id: "iphone-12-pro-max", marca: "iPhone", nombre: "iPhone 12 Pro Max", largo: 160.84, ancho: 78.07, grueso: 7.39, esquina: E12PM, camara: [{ x0: 1.7, y0: 1.7, x1: 40.18, y1: 42.63, r: 10 }], izquierda: [b(33.34, 2.85), b(46.65, 5.65), b(60.65, 5.65)], derecha: [b(53.65, 8.9)], puertos: [puerto(20.2, 28.42), lightning(39.04, 13.65), puerto(49.66, 62.38)], medidas: "plano" },
  { id: "iphone-12-pro", marca: "iPhone", nombre: "iPhone 12 Pro", largo: 146.71, ancho: 71.52, grueso: 7.39, esquina: E12, camara: [{ x0: 2.12, y0: 2.12, x1: 35.44, y1: 37.62, r: 9 }], izquierda: [b(25.99, 2.85), b(39.31, 5.65), b(53.31, 5.65)], derecha: [b(46.31, 8.9)], puertos: [puerto(19.18, 25.14), lightning(35.76, 13.65), puerto(46.38, 56.85)], medidas: "plano" },
  { id: "iphone-12", marca: "iPhone", nombre: "iPhone 12", largo: 146.71, ancho: 71.52, grueso: 7.39, esquina: E12, camara: [{ x0: 3.43, y0: 3.43, x1: 34.13, y1: 36.3, r: 9 }], izquierda: [b(25.99, 2.85), b(39.31, 5.65), b(53.31, 5.65)], derecha: [b(46.31, 8.9)], puertos: [puerto(19.18, 25.14), lightning(35.76, 13.65), puerto(46.38, 56.85)], medidas: "plano" },
]

// ── Android (largo, ancho y grueso de la ficha del fabricante) ──────────────
/** `botones`: ventana corrida del lado derecho [desde, hasta], medida desde arriba. */
const ficha = (id: string, marca: string, nombre: string, [largo, ancho, grueso]: [number, number, number], esquina: number, camara: [number, number, number, number, number], botones: [number, number] = [32, 86], claves?: string): Celular => ({
  id, marca, nombre, claves, largo, ancho, grueso, esquina,
  camara: [{ x0: camara[0], y0: camara[1], x1: camara[2], y1: camara[3], r: camara[4] }],
  izquierda: [],
  derecha: [{ c: (botones[0] + botones[1]) / 2, m: (botones[1] - botones[0]) / 2 }],
  puertos: [],
  abajoAbierto: true,
  rejillaArriba: true,
  medidas: "ficha",
})

const ANDROID: Celular[] = [
  // POCO y Redmi
  ficha("poco-f6-pro", "POCO", "POCO F6 Pro", [160.86, 74.95, 8.21], 9, [3, 3, 71.95, 46, 9], [32, 86], "xiaomi redmi k70"),
  ficha("poco-f6", "POCO", "POCO F6", [160.5, 74.4, 7.8], 9, [3, 3, 47, 50, 10], [32, 86], "xiaomi redmi turbo 3"),
  ficha("poco-f7-pro", "POCO", "POCO F7 Pro", [160.26, 74.95, 8.12], 9, [3, 3, 52, 52, 14], [32, 86], "xiaomi redmi k80"),
  ficha("poco-x7-pro", "POCO", "POCO X7 Pro", [160.75, 75.24, 8.29], 9, [3, 3, 42, 62, 12], [32, 86], "xiaomi"),
  ficha("poco-x6-pro", "POCO", "POCO X6 Pro", [160.45, 74.34, 8.25], 9, [3, 3, 71.34, 48, 9], [32, 86], "xiaomi"),
  ficha("poco-f8-pro", "POCO", "POCO F8 Pro", [157.49, 75.25, 8], 9, [3, 3, 72.25, 50, 9], [32, 86], "xiaomi"),
  ficha("poco-x7", "POCO", "POCO X7", [162.33, 74.42, 8.4], 9, [13, 4, 61, 52, 16], [32, 86], "xiaomi"),
  ficha("poco-m7-pro-5g", "POCO", "POCO M7 Pro 5G", [162.4, 75.7, 7.99], 9, [3, 3, 50, 52, 11], [32, 86], "xiaomi"),
  ficha("redmi-note-14-pro-5g", "Redmi", "Redmi Note 14 Pro 5G", [162.32, 74.42, 8.4], 9, [13, 4, 61, 52, 16], [32, 86], "xiaomi"),
  ficha("redmi-note-14-pro", "Redmi", "Redmi Note 14 Pro 4G", [162.16, 74.92, 8.24], 9, [13, 4, 62, 52, 16], [32, 86], "xiaomi"),
  ficha("redmi-note-14", "Redmi", "Redmi Note 14 4G", [163.25, 76.55, 8.16], 9, [3, 3, 50, 52, 11], [32, 86], "xiaomi"),
  ficha("redmi-note-13-pro-5g", "Redmi", "Redmi Note 13 Pro 5G", [161.15, 74.24, 7.98], 9, [3, 3, 50, 52, 11], [32, 86], "xiaomi"),
  ficha("redmi-14c", "Redmi", "Redmi 14C", [171.88, 77.8, 8.22], 9, [10, 4, 67.8, 62, 28], [34, 90], "xiaomi"),
  ficha("redmi-15c", "Redmi", "Redmi 15C", [171.56, 79.47, 7.99], 9, [3, 3, 50, 54, 11], [34, 90], "xiaomi"),
  ficha("redmi-13c", "Redmi", "Redmi 13C", [168, 78, 8.1], 9, [3, 3, 44, 62, 11], [34, 90], "xiaomi"),
  ficha("redmi-a5", "Redmi", "Redmi A5", [171.7, 77.8, 8.26], 9, [3, 3, 50, 58, 11], [34, 90], "xiaomi"),
  ficha("redmi-note-15-pro-plus-5g", "Redmi", "Redmi Note 15 Pro+ 5G", [163.34, 78.31, 8.19], 9, [8, 3, 70, 56, 12], [32, 86], "xiaomi"),
  ficha("redmi-note-15-pro-5g", "Redmi", "Redmi Note 15 Pro 5G", [163.61, 78.09, 7.96], 9, [8, 3, 70, 56, 12], [32, 86], "xiaomi"),
  ficha("redmi-note-15-5g", "Redmi", "Redmi Note 15 5G", [164, 75.42, 7.35], 9, [8, 3, 67.4, 56, 12], [32, 86], "xiaomi"),
  ficha("redmi-note-15", "Redmi", "Redmi Note 15 4G", [164.03, 75.42, 7.94], 9, [8, 3, 67.4, 56, 12], [32, 86], "xiaomi"),
  ficha("redmi-note-13", "Redmi", "Redmi Note 13 4G", [162.24, 75.55, 7.97], 9, [3, 3, 50, 52, 11], [32, 86], "xiaomi"),
  // Samsung
  ficha("galaxy-s26-ultra", "Samsung", "Galaxy S26 Ultra", [163.6, 78.1, 7.9], 7, [3, 3, 46, 70, 10], [30, 88]),
  ficha("galaxy-s26-plus", "Samsung", "Galaxy S26+", [158.4, 75.8, 7.3], 9, [3, 3, 38, 64, 11], [28, 84], "plus"),
  ficha("galaxy-s26", "Samsung", "Galaxy S26", [149.6, 71.7, 7.2], 9, [3, 3, 36, 62, 11], [28, 82]),
  ficha("galaxy-s25-ultra", "Samsung", "Galaxy S25 Ultra", [162.8, 77.6, 8.2], 5, [3, 3, 46, 70, 10], [30, 88]),
  ficha("galaxy-s25-plus", "Samsung", "Galaxy S25+", [158.4, 75.8, 7.3], 9, [3, 3, 38, 64, 11], [28, 84], "plus"),
  ficha("galaxy-s25-edge", "Samsung", "Galaxy S25 Edge", [158.2, 75.6, 5.8], 9, [3, 3, 38, 54, 11], [28, 84]),
  ficha("galaxy-s25", "Samsung", "Galaxy S25", [146.9, 70.5, 7.2], 9, [3, 3, 36, 62, 11], [28, 80]),
  ficha("galaxy-s24-ultra", "Samsung", "Galaxy S24 Ultra", [162.3, 79, 8.6], 2, [3, 3, 46, 70, 10], [30, 88]),
  ficha("galaxy-s24-plus", "Samsung", "Galaxy S24+", [158.5, 75.9, 7.7], 9, [3, 3, 38, 64, 11], [28, 84], "plus"),
  ficha("galaxy-s24-fe", "Samsung", "Galaxy S24 FE", [162, 77.3, 8], 9, [3, 3, 38, 64, 11], [30, 86]),
  ficha("galaxy-s24", "Samsung", "Galaxy S24", [147, 70.6, 7.6], 9, [3, 3, 36, 62, 11], [28, 80]),
  ficha("galaxy-s23-ultra", "Samsung", "Galaxy S23 Ultra", [163.4, 78.1, 8.9], 2, [3, 3, 46, 70, 10], [30, 88]),
  ficha("galaxy-s23-fe", "Samsung", "Galaxy S23 FE", [158, 76.5, 8.2], 9, [3, 3, 38, 64, 11], [30, 86]),
  ficha("galaxy-s23", "Samsung", "Galaxy S23", [146.3, 70.9, 7.6], 9, [3, 3, 36, 62, 11], [28, 80]),
  ficha("galaxy-a57", "Samsung", "Galaxy A57 5G", [161.5, 76.8, 6.9], 9, [3, 3, 38, 64, 11], [30, 86]),
  ficha("galaxy-a56", "Samsung", "Galaxy A56 5G", [162.2, 77.5, 7.4], 9, [3, 3, 38, 64, 11], [30, 86]),
  ficha("galaxy-a55", "Samsung", "Galaxy A55 5G", [161.1, 77.4, 8.2], 9, [3, 3, 38, 64, 11], [30, 86]),
  ficha("galaxy-a54", "Samsung", "Galaxy A54 5G", [158.2, 76.7, 8.2], 9, [3, 3, 38, 64, 11], [30, 86]),
  ficha("galaxy-a37", "Samsung", "Galaxy A37 5G", [162.9, 78.2, 7.4], 9, [3, 3, 38, 64, 11], [30, 86]),
  ficha("galaxy-a36", "Samsung", "Galaxy A36 5G", [162.9, 78.2, 7.4], 9, [3, 3, 38, 64, 11], [30, 86]),
  ficha("galaxy-a35", "Samsung", "Galaxy A35 5G", [161.7, 78, 8.2], 9, [3, 3, 38, 64, 11], [30, 86]),
  ficha("galaxy-a34", "Samsung", "Galaxy A34 5G", [161.3, 78.1, 8.2], 9, [3, 3, 38, 64, 11], [30, 86]),
  ficha("galaxy-a27", "Samsung", "Galaxy A27 5G", [162.4, 78.2, 7.8], 9, [3, 3, 38, 64, 11], [30, 86]),
  ficha("galaxy-a26", "Samsung", "Galaxy A26 5G", [164, 77.5, 7.7], 9, [3, 3, 38, 64, 11], [30, 86]),
  ficha("galaxy-a25", "Samsung", "Galaxy A25 5G", [161, 76.5, 8.3], 9, [3, 3, 38, 64, 11], [30, 86]),
  ficha("galaxy-a17", "Samsung", "Galaxy A17 5G", [164.4, 77.9, 7.5], 9, [3, 3, 38, 64, 11], [30, 86]),
  ficha("galaxy-a16", "Samsung", "Galaxy A16", [164.4, 77.9, 7.9], 9, [3, 3, 38, 64, 11], [30, 86], "4g 5g"),
  ficha("galaxy-a15", "Samsung", "Galaxy A15", [160.1, 76.8, 8.4], 9, [3, 3, 38, 64, 11], [30, 86], "4g 5g"),
  ficha("galaxy-a14-5g", "Samsung", "Galaxy A14 5G", [167.7, 78, 9.1], 9, [3, 3, 38, 64, 11], [32, 90]),
  ficha("galaxy-a07-5g", "Samsung", "Galaxy A07 5G", [167.4, 77.4, 8.2], 9, [3, 3, 38, 54, 11], [32, 90]),
  ficha("galaxy-a07s", "Samsung", "Galaxy A07s", [167.4, 77.4, 7.6], 9, [3, 3, 38, 54, 11], [32, 90]),
  ficha("galaxy-a06", "Samsung", "Galaxy A06", [167.3, 77.3, 8], 9, [3, 3, 38, 52, 11], [32, 90], "4g 5g"),
  ficha("galaxy-a05s", "Samsung", "Galaxy A05s", [168, 77.8, 8.8], 9, [3, 3, 38, 64, 11], [32, 90]),
  // Motorola
  ficha("moto-g85", "Motorola", "Moto G85", [161.9, 73.1, 7.6], 8, [3, 3, 46, 50, 11], [30, 86]),
  ficha("moto-g86", "Motorola", "Moto G86", [161.21, 74.74, 7.87], 8, [3, 3, 48, 52, 11], [30, 86]),
  ficha("moto-g84", "Motorola", "Moto G84", [160, 74.4, 7.6], 8, [3, 3, 46, 50, 11], [30, 86]),
  ficha("moto-g54", "Motorola", "Moto G54", [161.6, 73.8, 8], 8, [3, 3, 46, 50, 11], [30, 86]),
  ficha("moto-g35", "Motorola", "Moto G35 5G", [166.29, 75.98, 7.79], 8, [3, 3, 46, 50, 11], [30, 88]),
  ficha("moto-g34", "Motorola", "Moto G34", [162.7, 74.6, 8], 8, [3, 3, 46, 50, 11], [30, 86]),
  ficha("moto-g15", "Motorola", "Moto G15", [165.67, 75.98, 8.17], 8, [3, 3, 46, 50, 11], [30, 88]),
  ficha("moto-g06", "Motorola", "Moto G06", [171.35, 77.5, 8.31], 8, [3, 3, 48, 52, 11], [32, 92]),
  ficha("edge-60-fusion", "Motorola", "Edge 60 Fusion", [161, 73, 7.95], 8, [3, 3, 48, 50, 11], [30, 86]),
  ficha("edge-50-fusion", "Motorola", "Edge 50 Fusion", [161.9, 73.1, 7.9], 8, [3, 3, 48, 52, 11], [30, 86]),
  ficha("moto-g05", "Motorola", "Moto G05", [165.7, 76, 8.2], 8, [3, 3, 46, 50, 11], [30, 88]),
  // Google Pixel: la barra de cámaras cruza la espalda
  ficha("pixel-11-pro-xl", "Pixel", "Pixel 11 Pro XL", [162.7, 76.5, 8.5], 11, [3, 11, 73.5, 43, 10], [36, 92], "google"),
  ficha("pixel-11-pro", "Pixel", "Pixel 11 Pro", [152.7, 71.9, 8.4], 11, [3, 11, 68.9, 43, 10], [36, 92], "google"),
  ficha("pixel-11", "Pixel", "Pixel 11", [152.8, 72, 8.6], 11, [3, 11, 69, 43, 10], [36, 92], "google"),
  ficha("pixel-10-pro-xl", "Pixel", "Pixel 10 Pro XL", [162.8, 76.6, 8.5], 11, [3, 11, 73.6, 43, 10], [36, 92], "google"),
  ficha("pixel-10-pro", "Pixel", "Pixel 10 Pro", [152.8, 72, 8.6], 11, [3, 11, 69, 43, 10], [36, 92], "google"),
  ficha("pixel-10", "Pixel", "Pixel 10", [152.8, 72, 8.6], 11, [3, 11, 69, 43, 10], [36, 92], "google"),
  ficha("pixel-10a", "Pixel", "Pixel 10a", [153.9, 73, 9], 11, [4, 8, 54, 38, 12], [36, 92], "google"),
  ficha("pixel-9-pro-xl", "Pixel", "Pixel 9 Pro XL", [162.8, 76.6, 8.5], 11, [3, 11, 73.6, 43, 10], [36, 92], "google"),
  ficha("pixel-9", "Pixel", "Pixel 9", [152.8, 72, 8.5], 11, [3, 11, 69, 43, 10], [36, 92], "google"),
  ficha("pixel-9a", "Pixel", "Pixel 9a", [154.7, 73.3, 8.9], 11, [4, 8, 54, 38, 12], [36, 92], "google"),
  ficha("pixel-8-pro", "Pixel", "Pixel 8 Pro", [162.6, 76.5, 8.8], 11, [3, 11, 73.5, 43, 10], [36, 92], "google"),
  ficha("pixel-8", "Pixel", "Pixel 8", [150.5, 70.8, 8.9], 11, [3, 11, 67.8, 43, 10], [36, 92], "google"),
  ficha("pixel-8a", "Pixel", "Pixel 8a", [152.1, 72.7, 8.9], 11, [3, 11, 69.7, 43, 10], [36, 92], "google"),
  ficha("pixel-7-pro", "Pixel", "Pixel 7 Pro", [162.9, 76.6, 8.9], 11, [3, 11, 73.6, 43, 10], [36, 92], "google"),
  ficha("pixel-7", "Pixel", "Pixel 7", [155.6, 73.2, 8.7], 11, [3, 11, 70.2, 43, 10], [36, 92], "google"),
  ficha("pixel-7a", "Pixel", "Pixel 7a", [152, 72.9, 9], 11, [3, 11, 69.9, 43, 10], [36, 92], "google"),
  // Honor y OPPO
  ficha("honor-400", "Honor", "Honor 400", [156.5, 74.6, 7.3], 9, [3, 3, 52, 54, 11]),
  ficha("honor-400-lite", "Honor", "Honor 400 Lite", [161, 74.55, 7.29], 9, [3, 3, 50, 62, 11]),
  ficha("honor-x9d", "Honor", "Honor X9d", [161.9, 76.1, 7.8], 9, [8, 3, 68.1, 63, 28]),
  ficha("honor-x9c", "Honor", "Honor X9c", [162.8, 75.5, 7.98], 9, [8, 3, 67.5, 63, 28]),
  ficha("honor-x8c", "Honor", "Honor X8c", [161, 74.5, 7.1], 9, [3, 3, 50, 58, 11]),
  ficha("honor-x7d", "Honor", "Honor X7d", [166.9, 76.8, 8.2], 9, [3, 3, 52, 56, 11]),
  ficha("honor-x7c", "Honor", "Honor X7c 5G", [166.9, 76.8, 8.2], 9, [3, 3, 52, 56, 11]),
  ficha("honor-x6c", "Honor", "Honor X6c", [164, 75.6, 8.4], 9, [3, 3, 52, 56, 11]),
  ficha("oppo-reno13-pro", "OPPO", "OPPO Reno13 Pro", [162.73, 76.55, 7.55], 9, [3, 3, 50, 62, 11]),
  ficha("oppo-reno13", "OPPO", "OPPO Reno13 5G", [157.9, 74.73, 7.29], 9, [3, 3, 50, 62, 11]),
  ficha("oppo-a5-pro", "OPPO", "OPPO A5 Pro", [164.82, 75.53, 7.76], 9, [8, 3, 67.5, 63, 20]),
]

/** El de la lista que no está: el cliente escribe todas sus medidas. */
export const OTRO_CELULAR: Celular = { ...ficha("otro", "Otro", "Otro celular (con mis medidas)", [160, 75, 8], 9, [3, 3, 45, 55, 10]), claves: "medida" }

/** Sin plano para accesorios: medidas de la ficha, y ventana de botones en los dos lados. */
const IPHONE_11: Celular = { ...ficha("iphone-11", "iPhone", "iPhone 11", [150.9, 75.7, 8.3], 11, [3, 3, 40, 40, 9], [34, 70]), izquierda: [b(47, 24)] }

export const CELULARES: Celular[] = [...ANDROID, ...IPHONES, IPHONE_11, OTRO_CELULAR]
export const MARCAS_CELULAR = [...new Set(CELULARES.map((c) => c.marca))]
export const celularPorId = (id: string) => CELULARES.find((c) => c.id === id)

/** Curva suave (Catmull-Rom) que pasa por todos los puntos. */
function suavizar(p: [number, number][], n = 6): [number, number][] {
  const r: [number, number][] = []
  for (let i = 0; i < p.length - 1; i++) {
    const [a, b0, c, d] = [p[Math.max(0, i - 1)], p[i], p[i + 1], p[Math.min(p.length - 1, i + 2)]]
    for (let j = 0; j < n; j++) {
      const t = j / n
      const f = (k: 0 | 1) => 0.5 * (2 * b0[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b0[k] + 4 * c[k] - d[k]) * t * t + (3 * b0[k] - a[k] - 3 * c[k] + d[k]) * t ** 3)
      r.push([Math.max(0, f(0)), Math.max(0, f(1))])
    }
  }
  r.push(p[p.length - 1])
  return r
}

/** Contorno del celular viendo la pantalla: (0, 0) abajo a la izquierda, contra las manecillas. */
export function contornoCelular(c: Pick<Celular, "largo" | "ancho" | "esquina">): [number, number][] {
  const W = c.ancho, L = c.largo
  let e: [number, number][]
  if (typeof c.esquina === "number") {
    const r = Math.max(0.5, Math.min(c.esquina, W / 2 - 1))
    e = Array.from({ length: 13 }, (_, i) => {
      const a = (Math.PI / 2) * (i / 12)
      return [r - r * Math.cos(a), r - r * Math.sin(a)]
    })
  } else e = suavizar(c.esquina)
  // e va de la orilla izquierda (0, r) a la de abajo (r, 0)
  const vuelta = [...e].reverse()
  return [
    ...e,
    ...vuelta.map(([x, y]) => [W - x, y] as [number, number]),
    ...e.map(([x, y]) => [W - x, L - y] as [number, number]),
    ...vuelta.map(([x, y]) => [x, L - y] as [number, number]),
  ]
}
