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
