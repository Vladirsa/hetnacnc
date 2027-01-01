// Vista 3D que no tumba la página (enero 2027, Fase 9).
//
// new THREE.WebGLRenderer() truena cuando el navegador no puede abrir WebGL:
// navegadores dentro de Facebook o Instagram, celulares con poca memoria, o
// cuando ya hay demasiadas vistas 3D abiertas. Ese error se llevaba toda la
// pantalla del simulador ("Esta parte no se pudo cargar"), también el editor
// del programa, que no necesita 3D.
//
// crearRendererSeguro devuelve null en ese caso y deja en el recuadro un aviso
// en palabras, para que el resto de la pantalla siga funcionando. Desde la
// Fase 11 lo usan todas las vistas 3D del sitio (Diseñar, Muebles, Relieve,
// generadores, Estudio 3D), no sólo el simulador.
import * as THREE from "three"

export const AVISO_SIN_3D =
  "Tu navegador no pudo abrir la vista 3D. El resto de la página sigue funcionando. Para ver la pieza en 3D, abre esta página en Chrome o en una computadora."

export const AVISO_SIN_3D_SIMULADOR =
  "Tu navegador no pudo abrir la vista 3D. El simulador sigue revisando tu programa: abajo ves las alarmas, las coordenadas y el tiempo. Para ver la pieza en 3D, abre esta página en Chrome o en una computadora."

export function crearRendererSeguro(
  el: HTMLElement,
  opciones: THREE.WebGLRendererParameters = { antialias: true },
  // Para medir cuántas veces pasa (Fase 10)
  alFallar?: () => void,
  aviso: string = AVISO_SIN_3D
): THREE.WebGLRenderer | null {
  try {
    return new THREE.WebGLRenderer(opciones)
  } catch {
    alFallar?.()
    const caja = document.createElement("div")
    caja.setAttribute("role", "status")
    caja.setAttribute("data-sin-3d", "1")
    caja.style.cssText =
      "height:100%;display:grid;place-items:center;padding:16px;text-align:center;font-size:13px;line-height:1.5;color:#C9CED6;border:1px solid #2B3648;border-radius:12px"
    caja.textContent = aviso
    el.appendChild(caja)
    return null
  }
}
