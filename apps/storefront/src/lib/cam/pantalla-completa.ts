// Pantalla completa del CAM: esconde las barras del sitio (pestañas, secciones y «Mi proyecto») para que
// el lienzo ocupe toda la pantalla, como F11 en un programa de escritorio. Es un interruptor pequeño que
// comparten la barra, el Diseñador y el Laboratorio; no se guarda: al recargar vuelve la pantalla normal.
type Oyente = () => void

let activa = false
const oyentes = new Set<Oyente>()

export const estaCompleta = () => activa

export function suscribirCompleta(f: Oyente) {
  oyentes.add(f)
  return () => {
    oyentes.delete(f)
  }
}

export function ponerCompleta(valor: boolean) {
  if (valor === activa) return
  activa = valor
  proyectoALaVista = false // cada entrada empieza con todas las barras escondidas
  oyentes.forEach((f) => f())
}

// Dentro de la pantalla completa, la franja «Mi proyecto» (material, espesor, medidas) se puede asomar
// un momento para cambiar un dato sin salir. Fuera de la pantalla completa no significa nada.
let proyectoALaVista = false

export const proyectoVisible = () => activa && proyectoALaVista

export function asomarProyecto(valor: boolean) {
  const nuevo = activa && valor
  if (nuevo === proyectoALaVista) return
  proyectoALaVista = nuevo
  oyentes.forEach((f) => f())
}

/** Ctrl+Mayús+F (o ⌘+Mayús+F): el atajo para entrar y salir, que no usa ni el navegador ni el Diseñador. */
export function esAtajoCompleta(e: { key: string; ctrlKey?: boolean; metaKey?: boolean; shiftKey?: boolean; altKey?: boolean }) {
  return !!(e.ctrlKey || e.metaKey) && !!e.shiftKey && !e.altKey && e.key.toLowerCase() === "f"
}
