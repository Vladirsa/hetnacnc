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
