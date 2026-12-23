// ¿Hay una persona? Los contadores del sitio (herramientas, cotizador) sólo
// cuentan después del primer gesto de verdad: mover el ratón, tocar, girar la
// rueda o teclear. Un robot que carga la página y ejecuta su JavaScript no hace
// ninguno; el desplazamiento no se usa porque también lo dispara el código.
const GESTOS = ["pointermove", "pointerdown", "touchstart", "wheel", "keydown"] as const

/** Llama a `fn` una sola vez, con el primer gesto. Devuelve cómo dejar de esperar. */
export function alPrimerGesto(fn: () => void): () => void {
  const quitar = () => GESTOS.forEach((g) => window.removeEventListener(g, alGesto, true))
  const alGesto = (e: Event) => {
    if (!e.isTrusted) return // lo disparó el código, no una persona
    quitar()
    fn()
  }
  GESTOS.forEach((g) => window.addEventListener(g, alGesto, { passive: true, capture: true }))
  return quitar
}
