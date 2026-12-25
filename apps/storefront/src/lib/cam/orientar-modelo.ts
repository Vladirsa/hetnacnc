// Importar modelo 3D: orientación inicial, giro sobre Z y tamaño, antes de abrirlo en «3 y 4 ejes».
// El laboratorio gira la pieza con una secuencia de cuartos de vuelta: "x", "y" o "z" = +90° sobre ese eje.

export type Giro = "x" | "y" | "z"
/** Qué cara del modelo queda viendo hacia ARRIBA (hacia la fresa). */
export type CaraArriba = "arriba" | "abajo" | "frente" | "atras" | "derecha" | "izquierda"
export const CARAS: { cara: CaraArriba; nombre: string }[] = [
  { cara: "arriba", nombre: "Arriba" },
  { cara: "frente", nombre: "Frente" },
  { cara: "derecha", nombre: "Derecha" },
  { cara: "atras", nombre: "Atrás" },
  { cara: "izquierda", nombre: "Izquierda" },
  { cara: "abajo", nombre: "Abajo" },
]
export const GIROS_Z = [-90, 0, 90, 180] as const

const POR_CARA: Record<CaraArriba, Giro[]> = {
  arriba: [],
  abajo: ["x", "x"],
  frente: ["x", "x", "x"], // la cara −Y sube
  atras: ["x"], // la cara +Y sube
  derecha: ["y", "y", "y"], // la cara +X sube
  izquierda: ["y"], // la cara −X sube
}

/** Secuencia de cuartos de vuelta: primero la cara que sube, después el giro sobre Z. */
export function secuenciaDeGiro(cara: CaraArriba, giroZ: number): Giro[] {
  const n = ((Math.round(giroZ / 90) % 4) + 4) % 4
  return [...POR_CARA[cara], ...Array<Giro>(n).fill("z")]
}

/** Un punto girado con la misma regla que usa el laboratorio. */
export function girar(p: [number, number, number], sec: Giro[]): [number, number, number] {
  let [x, y, z] = p
  for (const r of sec) {
    if (r === "x") [y, z] = [-z, y]
    else if (r === "y") [z, x] = [-x, z]
    else [x, y] = [-y, x]
  }
  return [x, y, z]
}

/** Medidas (X, Y, Z) de la caja del modelo después de girarlo. */
export function medidasGiradas(m: [number, number, number], sec: Giro[]): [number, number, number] {
  const g = girar(m, sec)
  return [Math.abs(g[0]), Math.abs(g[1]), Math.abs(g[2])]
}

/** Caja (ancho, fondo, alto) de un STL binario o de texto; null si no se puede leer. */
export function medidasDeSTL(buf: ArrayBuffer): [number, number, number] | null {
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity]
  const ver = (c: number, v: number) => {
    if (v < lo[c]) lo[c] = v
    if (v > hi[c]) hi[c] = v
  }
  const dv = new DataView(buf)
  const n = buf.byteLength >= 84 ? dv.getUint32(80, true) : 0
  if (n > 0 && 84 + n * 50 === buf.byteLength) {
    for (let i = 0; i < n; i++) for (let k = 0; k < 9; k++) ver(k % 3, dv.getFloat32(84 + i * 50 + 12 + k * 4, true))
  } else {
    const txt = new TextDecoder().decode(buf.byteLength > 60e6 ? buf.slice(0, 60e6) : buf)
    const re = /vertex\s+(\S+)\s+(\S+)\s+(\S+)/g
    let m: RegExpExecArray | null
    while ((m = re.exec(txt))) for (let c = 0; c < 3; c++) ver(c, Number(m[c + 1]))
  }
  const d = [0, 1, 2].map((c) => hi[c] - lo[c])
  return d.every((v) => Number.isFinite(v) && v >= 0) && d.some((v) => v > 0) ? (d as [number, number, number]) : null
}

export type MaterialModelo = { tipo: "plano"; ancho?: number; alto?: number; espesor?: number } | { tipo: "giratorio"; diametro?: number; largo?: number; /** barra cuadrada: medida del lado (en vez de diámetro) */ lado?: number }

/**
 * Escala para que el modelo (ya girado, en mm) quepa justo en el material. En giratorio el largo va sobre X
 * y se usa la diagonal Y–Z de la caja como diámetro ocupado (del lado seguro: nunca se sale de la barra).
 * null si faltan medidas del material.
 */
export function escalaParaMaterial(m: [number, number, number], mat: MaterialModelo): number | null {
  const [x, y, z] = m
  const razones: number[] = []
  const meter = (disponible: number | undefined, ocupa: number) => {
    if (disponible && disponible > 0 && ocupa > 1e-9) razones.push(disponible / ocupa)
  }
  if (mat.tipo === "plano") {
    meter(mat.ancho, x)
    meter(mat.alto, y)
    meter(mat.espesor, z)
  } else {
    meter(mat.largo, x)
    if (mat.lado) {
      // barra cuadrada: la caja del modelo va alineada con sus caras, así que basta con que quepa de alto y de ancho
      meter(mat.lado, y)
      meter(mat.lado, z)
    } else meter(mat.diametro, Math.hypot(y, z))
  }
  if (!razones.length) return null
  return Math.max(0.001, Math.min(1000, Math.min(...razones)))
}

/** Lo que no cabe, en palabras; lista vacía si cabe. */
export function loQueNoCabe(m: [number, number, number], mat: MaterialModelo): string[] {
  const out: string[] = [], tol = 0.01
  if (mat.tipo === "plano") {
    if (mat.ancho && m[0] > mat.ancho + tol) out.push("ancho")
    if (mat.alto && m[1] > mat.alto + tol) out.push("alto")
    if (mat.espesor && m[2] > mat.espesor + tol) out.push("espesor")
  } else {
    if (mat.largo && m[0] > mat.largo + tol) out.push("largo")
    if (mat.lado) {
      if (m[1] > mat.lado + tol || m[2] > mat.lado + tol) out.push("lado de la barra")
    } else if (mat.diametro && Math.hypot(m[1], m[2]) > mat.diametro + tol) out.push("diámetro")
  }
  return out
}
