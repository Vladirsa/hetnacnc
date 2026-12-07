// La cama de la máquina que eligió el cliente, la misma en todos los visores (2D y 3D): se elige
// una vez en cualquiera y los demás la usan. Se guarda en este navegador. "auto" elige la más chica
// donde cabe cada pieza; "propia" es su impresora o máquina con sus medidas (la pone, por ejemplo,
// "Partir modelo" al elegir la impresora).
import { useSyncExternalStore } from "react"

import { CAMAS, type Cama, cabe, girar } from "./mesa-3d"

const CLAVE = "hetna-cama"
const AVISO = "hetna-cama"

export type CamaElegida = { id: string; propia: Cama | null }

const INICIAL: CamaElegida = { id: "auto", propia: null }
let actual: CamaElegida | null = null

// (de 30 mm, como pide Partir modelo, a 5 m: más que la CNC más grande)
const medida = (n: unknown) => typeof n === "number" && Number.isFinite(n) && n >= 30 && n <= 5000

function leer(): CamaElegida {
  if (actual) return actual
  actual = INICIAL
  try {
    const j = JSON.parse(localStorage.getItem(CLAVE) || "null")
    if (j && typeof j.id === "string") {
      const p = j.propia
      const propia = p && medida(p.x) && medida(p.y) && medida(p.z) ? { id: "propia", nombre: "Tu máquina", x: p.x, y: p.y, z: p.z } : null
      const valido = j.id === "auto" || (j.id === "propia" && propia) || CAMAS.some((c) => c.id === j.id)
      actual = { id: valido ? j.id : "auto", propia }
    }
  } catch {
    // (modo privado o dato viejo: se queda en automática)
  }
  return actual
}

function guardar(e: CamaElegida) {
  actual = e
  try {
    localStorage.setItem(CLAVE, JSON.stringify(e))
  } catch {
    // (modo privado: sólo dura esta visita)
  }
  window.dispatchEvent(new Event(AVISO))
}

function suscribir(cb: () => void) {
  // (también si la cambian en otra pestaña)
  const otra = (e: StorageEvent) => {
    if (e.key !== CLAVE) return
    actual = null
    cb()
  }
  window.addEventListener(AVISO, cb)
  window.addEventListener("storage", otra)
  return () => {
    window.removeEventListener(AVISO, cb)
    window.removeEventListener("storage", otra)
  }
}

export function useCamaElegida(): CamaElegida {
  return useSyncExternalStore(suscribir, leer, () => INICIAL)
}

export function camaGuardada(): CamaElegida {
  return typeof window === "undefined" ? INICIAL : leer()
}

export function elegirCama(id: string) {
  guardar({ ...leer(), id })
}

// Las medidas de su impresora o máquina (y queda elegida)
export function ponerCamaPropia(x: number, y: number, z: number) {
  if (![x, y, z].every(medida)) return
  const a = leer()
  if (a.id === "propia" && a.propia && a.propia.x === x && a.propia.y === y && a.propia.z === z) return
  guardar({ id: "propia", propia: { id: "propia", nombre: "Tu máquina", x, y, z } })
}

// Las camas para el selector: la propia primero (si hay) y luego las comunes
export const camasDe = (e: CamaElegida): Cama[] => (e.propia ? [e.propia, ...CAMAS] : CAMAS)

// La cama que toca para una pieza: la elegida, o la automática (la más chica de `candidatas` donde
// cabe, como viene o girada; si no cabe en ninguna, la más grande)
export function camaPara(e: CamaElegida, medidas: { x: number; y: number; z: number }, candidatas: Cama[] = CAMAS): { cama: Cama; auto: Cama } {
  const lista = candidatas.length ? candidatas : CAMAS
  const auto = lista.find((c) => cabe(c, medidas) || cabe(c, girar(medidas))) ?? lista[lista.length - 1]
  const cama = e.id === "auto" ? auto : camasDe(e).find((c) => c.id === e.id) ?? auto
  return { cama, auto }
}

// Si un dibujo plano (2D) cabe en la cama, como viene o girado
export const cabePlano = (cama: Cama, ancho: number, alto: number) => cabe(cama, { x: ancho, y: alto, z: 0 }) || cabe(cama, girar({ x: ancho, y: alto, z: 0 }))
