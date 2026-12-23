// @ts-nocheck
// Marca de los videos verticales de HETNA en UN solo lugar: colores, letra, logo,
// márgenes seguros y tiempos. La usan el video del día (motor-diseno.ts) y los
// cortos desde un video (cortos-video.ts). Para cambiar el aspecto de todos los
// videos se cambia aquí.
import fs from "fs"
import path from "path"

import { carpetaFuentes } from "./render"

export const MARCA = {
  ancho: 1080,
  alto: 1920,
  fps: 30,
  // Colores en RRGGBB (sin #)
  colores: {
    acento: "FFD21F", // amarillo: palabra que se dice, barra de avance, gancho
    fondo: "0E1A2B", // azul noche: tarjeta final y rótulos
    naranja: "C2560A", // naranja HETNA (el del logo)
    blanco: "FFFFFF",
    tinta: "141414",
  },
  // Letras que SÍ vienen en packages/api/assets/fonts (nombre de familia para libass)
  fuentes: { titular: "Archivo ExtraBold", fuerte: "Archivo Black", texto: "Archivo Medium" },
  archivosFuente: ["Archivo-500.ttf", "Archivo-800.ttf", "Archivo-900.ttf"],
  // Zona libre de los botones y textos de Shorts/Reels/TikTok (px en 1080×1920)
  seguro: { arriba: 200, abajo: 420, izquierda: 60, derecha: 150 },
  tiempos: { gancho: 2.4, transicion: 0.3, cierre: 2.6, fundido_cierre: 0.4 },
  barra_alto: 12,
} as const

/** Color RRGGBB a ASS (&H00BBGGRR). */
export const colorAss = (hex: string) => `&H00${hex.slice(4, 6)}${hex.slice(2, 4)}${hex.slice(0, 2)}`.toUpperCase()

/** Carpeta de las letras de la marca (para `fontsdir` de libass). */
export const fuentesMarca = () => carpetaFuentes()

/** Las letras de la marca que faltan en el servidor (vacío = están todas). */
export function fuentesFaltantes(dir = fuentesMarca()) {
  return MARCA.archivosFuente.filter((f) => !fs.existsSync(path.join(dir, f)))
}

/** Logo de la marca (PNG con transparencia) y su tamaño; null si no está en el servidor. */
export function logoMarca() {
  const f = path.resolve(carpetaFuentes(), "..", "marca", "logo-hetna.png")
  if (!fs.existsSync(f)) return null
  const b = fs.readFileSync(f)
  const ancho = b.readUInt32BE(16), alto = b.readUInt32BE(20)
  return ancho > 0 && alto > 0 ? { archivo: f, ancho, alto } : null
}

/** Ancho útil para texto centrado dentro de los márgenes seguros. */
export const anchoSeguro = () => MARCA.ancho - 2 * Math.max(MARCA.seguro.izquierda, MARCA.seguro.derecha)
