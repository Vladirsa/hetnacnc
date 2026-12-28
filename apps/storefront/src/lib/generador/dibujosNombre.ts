// Dibujos para poner junto al nombre en los modelos 3D (`conNombre`). Aquí sólo la lista, para
// que la página no cargue la geometría: los contornos los hace contornosTexto.ts al elegir uno.
export type DibujoNombre = "huella" | "hueso" | "pez" | "corazon" | "estrella" | "luna" | "flor"

export const DIBUJOS_NOMBRE: { id: DibujoNombre; nombre: string; simbolo: string }[] = [
  { id: "huella", nombre: "Huella", simbolo: "🐾" },
  { id: "hueso", nombre: "Hueso de perro", simbolo: "🦴" },
  { id: "pez", nombre: "Pez", simbolo: "🐟" },
  { id: "corazon", nombre: "Corazón", simbolo: "♥" },
  { id: "estrella", nombre: "Estrella", simbolo: "★" },
  { id: "luna", nombre: "Media luna", simbolo: "☾" },
  { id: "flor", nombre: "Flor", simbolo: "✿" },
]

/** Los renglones de un nombre: la diagonal los separa, menos entre números (14/02/2027, 24/7). */
export const renglonesDe = (texto: string): string[] => texto.replace(/(\d)\/(?=\d)/g, "$1\n").split("/").map((x) => x.replace(/\n/g, "/").trim()).filter(Boolean)
/** Del alto de todo el texto, cuánto mide el renglón más chico (20 el primero; 5 de aire y 12 cada uno de los demás). */
export const parteDelRenglon = (texto: string): number => { const n = renglonesDe(texto).length; return n > 1 ? 12 / (20 + 17 * (n - 1)) : 1 }

/** «Dos nombres en uno»: cada letra viaja en su celda de este lado (mm); el primer nombre en el renglón 0 y el segundo en el 1. */
export const CELDA_LETRA = 100
/** Las letras de cada nombre de «Ana / Luis», en mayúsculas y sin espacios (hasta 10 por nombre). */
export const letrasDeDosNombres = (texto: string): [string[], string[]] => {
  const [a = "", b = ""] = renglonesDe(texto).map((x) => Array.from(x.toLocaleUpperCase("es").replace(/\s+/g, "")).slice(0, 10))
  return [Array.from(a), Array.from(b)]
}
