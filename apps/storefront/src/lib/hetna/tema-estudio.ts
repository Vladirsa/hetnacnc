// Fondo blanco o negro de los estudios de pantalla completa (3D Studio, 2D Studio y CAM Studio).
// El oscuro es el de siempre; el claro lo elige cada quien con el botón de la barra y se guarda en
// este navegador. Se marca con data-tema="claro" en la envoltura .zona-estudio de cada layout
// (lo pone un guion antes de pintar, así no parpadea) y los colores los cambia
// app/[locale]/tema-claro-estudio.css. Las vistas 3D y los lienzos, que no son clases, leen el tema
// con temaClaro() / useTemaClaro() y se repintan con el aviso "hetna-tema".
import { useSyncExternalStore } from "react"

import { CLAVE_TEMA } from "./tema-estudio-guion"

const AVISO = "hetna-tema"

export function temaClaro(): boolean {
  if (typeof document === "undefined") return false
  return document.querySelector(".zona-estudio")?.getAttribute("data-tema") === "claro"
}

// Pone o quita data-tema="claro" en la envoltura de los estudios y avisa a quien lo siga
function aplicar(claro: boolean) {
  document.querySelectorAll(".zona-estudio").forEach((z) => (claro ? z.setAttribute("data-tema", "claro") : z.removeAttribute("data-tema")))
  window.dispatchEvent(new Event(AVISO))
}

// Las vistas 3D y los lienzos se repintan con esto al cambiar el tema
export function alCambiarTema(cb: () => void): () => void {
  window.addEventListener(AVISO, cb)
  return () => window.removeEventListener(AVISO, cb)
}

export function fijarTemaClaro(claro: boolean) {
  aplicar(claro)
  try {
    // ("oscuro" y no borrar: el laboratorio CAM, en su marco, todavía lee su clave vieja si ésta falta)
    localStorage.setItem(CLAVE_TEMA, claro ? "claro" : "oscuro")
  } catch {
    // (modo privado: sólo dura esta visita)
  }
}

// El laboratorio CAM (otro documento, en un marco) también cambia el tema con su propio botón:
// llega como aviso "storage" y se aplica aquí. Lo escucha el botón de la barra.
export function escucharOtrasVentanas(): () => void {
  const alCambiar = (e: StorageEvent) => {
    if (e.key === CLAVE_TEMA) aplicar(e.newValue === "claro")
  }
  window.addEventListener("storage", alCambiar)
  return () => window.removeEventListener("storage", alCambiar)
}

// Al entrar a un estudio navegando dentro del sitio (sin recargar) el guion del layout no corre:
// el botón de la barra aplica aquí el tema guardado al montarse
export function aplicarTemaGuardado() {
  let claro = false
  try {
    // quien eligió claro en el laboratorio CAM antes de este botón (su clave vieja) arranca en claro
    if (localStorage.getItem(CLAVE_TEMA) === null && localStorage.getItem("hetna-cam-tema") === "light") localStorage.setItem(CLAVE_TEMA, "claro")
    claro = localStorage.getItem(CLAVE_TEMA) === "claro"
  } catch {
    return
  }
  if (claro !== temaClaro()) aplicar(claro)
}

export function useTemaClaro(): boolean {
  return useSyncExternalStore(alCambiarTema, temaClaro, () => false)
}

// Fondo de las vistas 3D y lienzos: el gris azulado de siempre o un blanco hueso (no blanco puro,
// para que las piezas blancas y el MDF claro se distingan)
export const FONDO_VISTA = { oscuro: 0x10151d, claro: 0xf4f2ec } as const
export function fondoVista(claro: boolean, oscuro: number = FONDO_VISTA.oscuro): number {
  return claro ? FONDO_VISTA.claro : oscuro
}

// Colores de trazos en las hojas 2D: los pasteles que se leen sobre negro (verde menta, amarillo
// claro, blanco) se oscurecen sobre blanco, conservando su tono. El fondo de la hoja (que algunos
// lienzos usan para "borrar" lo ya cortado) pasa al fondo claro. Lo que no es #RRGGBB queda igual.
const FONDO_HOJA_OSCURO = "#0B0F15"
export const FONDO_HOJA_CLARO = "#F4F2EC"
export function tintaEnClaro(color: string): string {
  if (!/^#[0-9A-Fa-f]{6}$/.test(color)) return color
  if (color.toUpperCase() === FONDO_HOJA_OSCURO) return FONDO_HOJA_CLARO
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16) / 255)
  const M = Math.max(r, g, b), m = Math.min(r, g, b), l = (M + m) / 2
  if (l <= 0.55) return color
  const d = M - m
  const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1))
  const h = d === 0 ? 0 : M === r ? ((g - b) / d + 6) % 6 : M === g ? (b - r) / d + 2 : (r - g) / d + 4
  // mismo tono, luminosidad 38 % (sobre #F4F2EC queda con buen contraste)
  const L = 0.38, C = (1 - Math.abs(2 * L - 1)) * Math.min(1, s), X = C * (1 - Math.abs((h % 2) - 1)), o = L - C / 2
  const [rr, gg, bb] = h < 1 ? [C, X, 0] : h < 2 ? [X, C, 0] : h < 3 ? [0, C, X] : h < 4 ? [0, X, C] : h < 5 ? [X, 0, C] : [C, 0, X]
  return "#" + [rr, gg, bb].map((v) => Math.round((v + o) * 255).toString(16).padStart(2, "0")).join("").toUpperCase()
}
const tintaIgual = (c: string) => c
// (función estable en cada tema, para poder ponerla en las dependencias de un useMemo)
export function useTinta(): (color: string) => string {
  return useTemaClaro() ? tintaEnClaro : tintaIgual
}
