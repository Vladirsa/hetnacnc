// Instalar HETNA como app (PWA): el navegador avisa UNA sola vez por carga de página que se puede instalar
// (evento "beforeinstallprompt"). Aquí se guarda ese aviso para que cualquier botón pueda usarlo después.
// Lógica pura donde se puede, para probarla.

export type SistemaInstalacion = "ios" | "otro"

/** iPhone y iPad no dan botón de instalar: hay que usar Compartir → Agregar a pantalla de inicio. */
export function sistemaDe(userAgent: string): SistemaInstalacion {
  return /iphone|ipad|ipod/i.test(userAgent) ? "ios" : "otro"
}

export const AYUDA_IOS = 'Toca Compartir y luego "Agregar a pantalla de inicio".'
export const AYUDA_ESCRITORIO = "Si no ves el botón de instalar, usa el ícono de instalar que aparece en la barra de direcciones de Chrome o Edge."

export type EventoInstalar = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> }

type Guardado = { evento: EventoInstalar | null }
const clave = "__hetnaInstalar"
const guardado = (): Guardado | null => {
  if (typeof window === "undefined") return null
  const w = window as unknown as Record<string, Guardado | undefined>
  return (w[clave] ??= { evento: null })
}

export const EVENTO_LISTO = "hetna-instalar-listo"

/** Se llama una vez, al cargar la página, para no perder el aviso del navegador. */
export function guardarAvisoInstalacion(e: Event) {
  const g = guardado()
  if (!g) return
  e.preventDefault()
  g.evento = e as EventoInstalar
  window.dispatchEvent(new Event(EVENTO_LISTO))
}

export const hayAvisoInstalacion = () => !!guardado()?.evento

/** Abre el cuadro de instalación del navegador. Devuelve true si la persona aceptó. */
export async function instalarAhora(): Promise<boolean> {
  const g = guardado()
  const e = g?.evento
  if (!g || !e) return false
  g.evento = null
  await e.prompt()
  const r = await e.userChoice
  window.dispatchEvent(new Event(EVENTO_LISTO))
  return r.outcome === "accepted"
}

export function yaEstaInstalada(): boolean {
  if (typeof window === "undefined") return false
  return window.matchMedia("(display-mode: standalone)").matches || (navigator as unknown as { standalone?: boolean }).standalone === true
}
