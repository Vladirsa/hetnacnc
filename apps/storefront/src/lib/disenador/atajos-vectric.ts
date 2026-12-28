// Atajos de teclado iguales a los de Vectric (Aspire / VCarve) que no chocan con las letras de herramienta
// del Diseñador ni con teclas que el navegador se reserva (Ctrl+N, Ctrl+9, Ctrl+F…).
// Las letras sueltas de Vectric (G agrupar, U desagrupar, R girar, T escalar, J unir) NO están aquí:
// en el Diseñador esas letras ya eligen herramientas de dibujo.
export type AccionVectric = "ver2d" | "ver3d" | "imanes" | "ajustarMaterial" | "centrar" | "alinear" | "guardar" | "abrir" | "soloLienzo"

type Tecla = { key: string; ctrlKey?: boolean; metaKey?: boolean; shiftKey?: boolean; altKey?: boolean }

const DE_FUNCION: Record<string, AccionVectric> = {
  F2: "ver2d", // Vectric: abre la vista 2D
  F3: "ver3d", // Vectric: abre la vista 3D
  F4: "imanes", // Vectric: opciones de ajuste (snap)
  F6: "ajustarMaterial", // Vectric: encuadra el material
  F9: "centrar", // Vectric: centra lo seleccionado en el material
  F10: "alinear", // Vectric: herramientas de alineación
}

export function atajoVectric(e: Tecla): AccionVectric | null {
  if (e.altKey) return null
  const ctrl = !!(e.ctrlKey || e.metaKey)
  if (!ctrl && !e.shiftKey) return DE_FUNCION[e.key] ?? null
  if (!ctrl) return null
  const k = e.key.toLowerCase()
  if (e.shiftKey) return k === "l" ? "soloLienzo" : null
  if (k === "s") return "guardar"
  if (k === "o" || k === "i") return "abrir" // en Vectric Ctrl+O abre y Ctrl+I importa; aquí es el mismo panel
  return null
}

/** Para la ayuda y los menús: tecla → lo que hace. */
export const ATAJOS_VECTRIC: readonly (readonly [string, string])[] = [
  ["F2", "Vista 2D"],
  ["F3", "Vista 3D"],
  ["F4", "Imanes (a qué se pega el cursor)"],
  ["F6", "Encuadrar el material"],
  ["F9", "Centrar lo seleccionado en la hoja"],
  ["F10", "Herramientas de alinear"],
  ["Ctrl+S", "Guardar en este navegador"],
  ["Ctrl+O", "Abrir o importar"],
]

// ---------------------------------------------------------------------------------------------
// GIRAR CON EL TECLADO. Con algo elegido, 0 gira 15° a la derecha (como las manecillas) y 9 gira 15° a la
// izquierda; varias pulsaciones se suman (6 veces = 90°). Devuelve los grados en el sentido del dibujo
// (positivo = contra las manecillas), o null si la tecla no es de giro. Con Ctrl, Alt o Mayús no aplica.
export const PASO_GIRO_TECLA = 15

export function giroDeTecla(e: Tecla): number | null {
  if (e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return null
  if (e.key === "0") return -PASO_GIRO_TECLA
  if (e.key === "9") return PASO_GIRO_TECLA
  return null
}

// ---------------------------------------------------------------------------------------------
// LETRAS ESTILO VECTRIC (interruptor, apagado de fábrica). Con el interruptor encendido, estas letras
// hacen lo mismo que en Aspire / VCarve en vez de elegir la herramienta de dibujo del Diseñador.
export type LetraVectric = "nodos" | "unir" | "agrupar" | "desagrupar" | "girar" | "escalar"

const LETRAS: Record<string, LetraVectric> = { n: "nodos", j: "unir", g: "agrupar", u: "desagrupar", r: "girar", t: "escalar" }

export function letraVectric(e: Tecla, activo: boolean): LetraVectric | null {
  if (!activo || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return null
  return LETRAS[e.key.toLowerCase()] ?? null
}

/** ¿Esta letra de herramienta del Diseñador queda ocupada por una letra de Vectric? */
export const letraCedida = (tecla: string, activo: boolean) => activo && tecla.toLowerCase() in LETRAS && tecla.toLowerCase() !== "n"

/** Para la ayuda: letra → lo que hace con el interruptor encendido. */
export const LETRAS_VECTRIC: readonly (readonly [string, string])[] = [
  ["N", "Editar nodos"],
  ["J", "Unir vectores abiertos"],
  ["G", "Agrupar"],
  ["U", "Desagrupar"],
  ["R", "Girar (abre Transformar)"],
  ["T", "Escalar (abre Transformar)"],
]
