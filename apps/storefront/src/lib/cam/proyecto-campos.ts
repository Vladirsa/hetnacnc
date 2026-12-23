// Datos del PROYECTO COMPARTIDO del CAM y su validación (sin pantalla, para poder probarla).
// Todo se guarda en milímetros; las pulgadas son sólo una forma de mostrarlo.
export type TipoTrabajo = "un_lado" | "doble_cara" | "giratorio"
export type UnidadesProyecto = "mm" | "in"

/** Punto de la pieza que será el (0,0): fila (a = abajo, c = centro, s = arriba) + columna (i = izquierda, c = centro, d = derecha). */
export type OrigenXY = "ai" | "ac" | "ad" | "ci" | "cc" | "cd" | "si" | "sc" | "sd"
export type CeroZ = "superficie" | "cama"

export type ProyectoCam = {
  espesor?: number
  material?: string
  /** Ancho (X) del material, en mm */
  ancho?: number
  /** Alto (Y) del material, en mm */
  alto?: number
  unidades?: UnidadesProyecto
  tipoTrabajo?: TipoTrabajo
  /** Dónde queda el (0,0) en X/Y respecto a la pieza. Por omisión, esquina de abajo a la izquierda. */
  origenXY?: OrigenXY
  /** Sobre qué se mide el origen X/Y: la pieza dibujada (por omisión) o el tablero completo. */
  origenSobre?: "pieza" | "tablero"
  /** Con el origen sobre el tablero: distancia de su esquina de abajo a la izquierda a la de la pieza, en mm */
  piezaX?: number
  piezaY?: number
  /** Dónde está el Z0: en la cara de arriba del material (por omisión) o en la cama de la máquina. */
  ceroZ?: CeroZ
  /** Doble cara: cómo se voltea el tablero entre la cara A y la B. Por omisión, como página de libro. */
  volteo?: "horizontal" | "vertical"
  /** Doble cara: dónde está el Z0 al maquinar la cara B. Por omisión, igual que en la cara A. */
  ceroZB?: CeroZ
  /** Giratorio (4.º eje): largo útil del cilindro entre mandril y contrapunto, en mm */
  largoCilindro?: number
  /** Giratorio: diámetro terminado del cilindro, en mm */
  diametro?: number
  /** Giratorio: a lo largo de qué eje de la mesa va montado el rotativo. Por omisión, Y. */
  ejeGiro?: "X" | "Y"
  /** Giratorio: forma del material antes de tornear. Por omisión, redondo (del diámetro capturado). */
  tocho?: "redondo" | "cuadrado" | "rectangular"
  /** Giratorio: lado del tocho cuadrado, o ancho del rectangular, en mm */
  tochoLado?: number
  /** Giratorio: alto del tocho rectangular, en mm */
  tochoLado2?: number
  /** Giratorio: en qué extremo del eje queda el mandril. inicio = lado negativo (izquierda en X, frente en Y); fin = lado positivo. */
  mandril?: "inicio" | "fin"
  /** Giratorio: dónde queda el cero a lo largo del eje */
  ceroLargo?: "mandril" | "medio" | "contrapunto"
  /** Giratorio: cero Z en el eje de giro (por omisión, lo seguro) o en la superficie del cilindro */
  ceroZGiro?: "eje" | "superficie"
}

export const TIPOS_TRABAJO: readonly TipoTrabajo[] = ["un_lado", "doble_cara", "giratorio"]
export const NOMBRE_TIPO_TRABAJO: Record<TipoTrabajo, string> = {
  un_lado: "Un solo lado",
  doble_cara: "Doble cara",
  giratorio: "Giratorio",
}
export const ORIGENES_XY: readonly OrigenXY[] = ["si", "sc", "sd", "ci", "cc", "cd", "ai", "ac", "ad"] // en el orden en que se dibujan (arriba→abajo)
export const NOMBRE_ORIGEN_XY: Record<OrigenXY, string> = {
  si: "esquina de arriba a la izquierda",
  sc: "centro de arriba",
  sd: "esquina de arriba a la derecha",
  ci: "centro del lado izquierdo",
  cc: "centro de la pieza",
  cd: "centro del lado derecho",
  ai: "esquina de abajo a la izquierda",
  ac: "centro de abajo",
  ad: "esquina de abajo a la derecha",
}

/** Fracción del ancho y del alto de la pieza donde queda el (0,0): [0|0.5|1, 0|0.5|1]. */
export function fraccionOrigen(o: OrigenXY | undefined): [number, number] {
  const id = o ?? "ai"
  const fx = id[1] === "i" ? 0 : id[1] === "c" ? 0.5 : 1
  const fy = id[0] === "a" ? 0 : id[0] === "c" ? 0.5 : 1
  return [fx, fy]
}

export const MEDIDA_MAX_MM = 20_000 // un tablero grande de taller cabe de sobra; arriba de esto es un dedazo

const redondear = (v: number) => Math.round(v * 100) / 100

/** Valida un dato del proyecto. Regresa el valor listo para guardar, o undefined si no sirve. */
export function normalizarCampo<K extends keyof ProyectoCam>(campo: K, valor: unknown): ProyectoCam[K] | undefined {
  let r: unknown
  switch (campo) {
    case "espesor": {
      const n = Number(valor)
      if (Number.isFinite(n) && n > 0 && n <= 200) r = redondear(n)
      break
    }
    case "ancho":
    case "alto": {
      const n = Number(valor)
      if (Number.isFinite(n) && n > 0 && n <= MEDIDA_MAX_MM) r = redondear(n)
      break
    }
    case "material":
      if (typeof valor === "string" && valor.length > 0 && valor.length < 30) r = valor
      break
    case "unidades":
      if (valor === "mm" || valor === "in") r = valor
      break
    case "origenSobre":
      if (valor === "pieza" || valor === "tablero") r = valor
      break
    case "piezaX":
    case "piezaY": {
      const n = Number(valor)
      if (valor !== "" && valor !== null && Number.isFinite(n) && n >= 0 && n <= MEDIDA_MAX_MM) r = redondear(n)
      break
    }
    case "origenXY":
      if (typeof valor === "string" && (ORIGENES_XY as readonly string[]).includes(valor)) r = valor
      break
    case "ceroZ":
    case "ceroZB":
      if (valor === "superficie" || valor === "cama") r = valor
      break
    case "largoCilindro":
    case "diametro": {
      const n = Number(valor)
      if (Number.isFinite(n) && n > 0 && n <= (campo === "diametro" ? 2000 : MEDIDA_MAX_MM)) r = redondear(n)
      break
    }
    case "tochoLado":
    case "tochoLado2": {
      const n = Number(valor)
      if (Number.isFinite(n) && n > 0 && n <= 2000) r = redondear(n)
      break
    }
    case "tocho":
      if (valor === "redondo" || valor === "cuadrado" || valor === "rectangular") r = valor
      break
    case "mandril":
      if (valor === "inicio" || valor === "fin") r = valor
      break
    case "ceroLargo":
      if (valor === "mandril" || valor === "medio" || valor === "contrapunto") r = valor
      break
    case "ceroZGiro":
      if (valor === "eje" || valor === "superficie") r = valor
      break
    case "ejeGiro":
      if (valor === "X" || valor === "Y") r = valor
      break
    case "volteo":
      if (valor === "horizontal" || valor === "vertical") r = valor
      break
    case "tipoTrabajo":
      if (typeof valor === "string" && (TIPOS_TRABAJO as readonly string[]).includes(valor)) r = valor
      break
  }
  return r as ProyectoCam[K] | undefined
}

export const CAMPOS_PROYECTO: readonly (keyof ProyectoCam)[] = ["espesor", "material", "ancho", "alto", "unidades", "tipoTrabajo", "origenXY", "origenSobre", "piezaX", "piezaY", "ceroZ", "volteo", "ceroZB", "largoCilindro", "diametro", "ejeGiro", "tocho", "tochoLado", "tochoLado2", "mandril", "ceroLargo", "ceroZGiro"]

/** Texto corto con las medidas del material, p. ej. "1220 × 2440 × 18 mm" (siempre en mm). */
export function resumenMedidas(p: ProyectoCam): string {
  const f = (v?: number) => (v === undefined ? "—" : String(v))
  return `${f(p.ancho)} × ${f(p.alto)} × ${f(p.espesor)} mm`
}

/**
 * Giratorio: el cilindro «desenrollado» es un rectángulo de (π × diámetro) por (largo). Es el lienzo donde
 * se dibuja lo que va a envolver la pieza. Con el rotativo a lo largo de Y, el largo va en Y y la vuelta
 * completa en X; con el rotativo a lo largo de X, al revés. Regresa null si faltan el largo o el diámetro.
 */
export function lienzoDesplegado(p: ProyectoCam): { ancho: number; alto: number; perimetro: number } | null {
  const L = Number(p.largoCilindro), D = Number(p.diametro)
  if (!(L > 0 && D > 0)) return null
  const perimetro = redondear(Math.PI * D)
  return (p.ejeGiro ?? "Y") === "Y" ? { ancho: perimetro, alto: redondear(L), perimetro } : { ancho: redondear(L), alto: perimetro, perimetro }
}

/**
 * Giratorio: hacia dónde se mueve la parte de ARRIBA de la pieza cuando el eje A gira en positivo, según
 * la regla de la mano derecha sobre el eje de la mesa al que va paralelo el rotativo (es el sentido que
 * usa el Laboratorio de 3 y 4 ejes y su prueba de giro). Con el rotativo a lo largo de X: hacia Y negativo.
 * A lo largo de Y: hacia X positivo. No depende de qué lado esté el mandril.
 *
 * `vista` describe el dibujo de frente al eje, mirando DESDE EL CONTRAPUNTO HACIA EL MANDRIL: qué queda a la
 * izquierda y a la derecha, y hacia qué lado se va la parte de arriba. Ahí sí cuenta el lado del mandril,
 * porque cambia desde dónde se mira.
 */
export function sentidoDeGiro(eje: "X" | "Y", mandril: "inicio" | "fin"): { cruzado: "X" | "Y"; arribaHacia: string; vista: { izquierda: string; derecha: string; arribaVaA: "izquierda" | "derecha" } } {
  const cruzado = eje === "X" ? "Y" : "X"
  const signoArriba = eje === "X" ? -1 : 1 // (eje) × (arriba) = Y− con el eje en X, X+ con el eje en Y
  // mirando hacia el extremo positivo del eje: con el eje en X, Y+ queda a la izquierda; con el eje en Y, X+ a la derecha
  const masALaDerecha = (eje === "Y") === (mandril === "fin")
  const derecha = `${cruzado}${masALaDerecha ? "+" : "−"}`
  const izquierda = `${cruzado}${masALaDerecha ? "−" : "+"}`
  const arribaVaA = (signoArriba > 0) === masALaDerecha ? "derecha" : "izquierda"
  return { cruzado, arribaHacia: `${cruzado}${signoArriba > 0 ? "+" : "−"}`, vista: { izquierda, derecha, arribaVaA } }
}

/** Giratorio: radio que barre el tocho al girar (la esquina, si es cuadrado o rectangular). Null si faltan medidas. */
export function radioDeGiro(p: ProyectoCam): number | null {
  const forma = p.tocho ?? "redondo"
  if (forma === "redondo") return Number(p.diametro) > 0 ? redondear(Number(p.diametro) / 2) : null
  const a = Number(p.tochoLado), b = forma === "cuadrado" ? a : Number(p.tochoLado2)
  return a > 0 && b > 0 ? redondear(Math.hypot(a, b) / 2) : null
}
