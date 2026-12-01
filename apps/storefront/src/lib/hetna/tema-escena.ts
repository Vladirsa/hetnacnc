// Fondo blanco o negro en las vistas 3D de los estudios (three.js no lee CSS). pintarEscena pone el
// fondo según el tema (lib/hetna/tema-estudio) y aclara las rejillas, que en negro son líneas gris
// azulado casi invisibles y sobre blanco saldrían como rayas negras. alCambiarTema avisa cuando el
// cliente cambia el botón ☀️/🌙, para repintar.
import * as THREE from "three"

import { fondoVista, temaClaro } from "./tema-estudio"

const AVISO = "hetna-tema"

export function alCambiarTema(cb: () => void): () => void {
  window.addEventListener(AVISO, cb)
  return () => window.removeEventListener(AVISO, cb)
}

// Color de una línea de rejilla en el fondo claro: lo que contrastaba más en negro, contrasta más
// en blanco (en tono gris cálido, como el resto del tema claro)
function lineaClara(c: THREE.Color): [number, number, number] {
  const l = 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b
  const v = Math.max(0.45, Math.min(0.9, 0.93 - Math.max(0, l - 0.02) * 1.6))
  return [v, v * 0.98, v * 0.93]
}

export function pintarEscena(escena: THREE.Scene, fondoOscuro?: number) {
  const claro = temaClaro()
  // (el fondo oscuro de cada visor se guarda la primera vez, para volver a él)
  if (escena.userData.fondoOscuro === undefined) {
    escena.userData.fondoOscuro = fondoOscuro ?? (escena.background instanceof THREE.Color ? escena.background.getHex() : undefined)
  }
  if (escena.userData.fondoOscuro !== undefined) escena.background = new THREE.Color(fondoVista(claro, escena.userData.fondoOscuro))
  escena.traverse((o) => {
    if (!(o instanceof THREE.GridHelper) || o.userData.temaClaro === claro) return
    const attr = o.geometry.getAttribute("color") as THREE.BufferAttribute | undefined
    if (!attr) return
    if (!o.userData.coloresOscuros) o.userData.coloresOscuros = Float32Array.from(attr.array as Float32Array)
    const orig = o.userData.coloresOscuros as Float32Array
    const c = new THREE.Color()
    for (let i = 0; i < attr.count; i++) {
      if (!claro) attr.setXYZ(i, orig[i * 3], orig[i * 3 + 1], orig[i * 3 + 2])
      else attr.setXYZ(i, ...lineaClara(c.setRGB(orig[i * 3], orig[i * 3 + 1], orig[i * 3 + 2])))
    }
    attr.needsUpdate = true
    o.userData.temaClaro = claro
  })
}
