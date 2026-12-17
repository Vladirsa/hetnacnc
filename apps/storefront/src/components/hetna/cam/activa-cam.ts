"use client"

// ¿Esta herramienta es la que se está viendo? En el programa único del CAM las herramientas ya
// abiertas se quedan ocultas; las que escuchan el teclado de toda la ventana deben ignorarlo
// mientras están ocultas (si no, Ctrl+Z o Supr en el 2D le moverían el dibujo a Diseñar).
import { createContext, useContext } from "react"

export const ActivaCamCtx = createContext(true)
export const useHerramientaActiva = () => useContext(ActivaCamCtx)

export type HerramientaCam = "disenar" | "muebles" | "relieve" | "accesorios" | "subir" | "lab" | "torno" | "simulador"

/** Pedirle al programa que cambie de herramienta sin recargar la página. Devuelve false si no hay programa abierto. */
export function irAHerramientaCam(herramienta: HerramientaCam, extra?: { consulta?: string; reiniciar?: boolean }): boolean {
  if (typeof window === "undefined" || !(window as unknown as { __programaCam?: boolean }).__programaCam) return false
  window.dispatchEvent(new CustomEvent("hetna-cam:ir", { detail: { herramienta, ...extra } }))
  return true
}

export const HERRAMIENTAS_CAM: HerramientaCam[] = ["disenar", "muebles", "relieve", "accesorios", "subir", "lab", "torno", "simulador"]

/** Qué herramienta corresponde a una ruta (con o sin país): /mx/cam/subir → "subir". Otra ruta (p. ej. la constancia) → null. */
export function herramientaDeRuta(ruta: string): HerramientaCam | null {
  const m = ruta.match(/\/cam\/([a-z]+)\/?$/)
  return m && (HERRAMIENTAS_CAM as string[]).includes(m[1]) ? (m[1] as HerramientaCam) : null
}
