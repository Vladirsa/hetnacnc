// Títulos que caben completos en Google (27 dic 2026).
//
// El layout raíz le pega « | HETNA CNC» a cada título. Google muestra unos 60
// caracteres: en 426 páginas el título con la marca pasaba de 65 y salía cortado
// con «…», a veces a media frase («…para resina, yeso o silic…»). Google ya pone
// el nombre del sitio arriba del título, así que cuando no cabe se quita la marca
// y se deja el título de la página entero.
export const MARCA_TITULO = process.env.NEXT_PUBLIC_SITE_NAME || "HETNA CNC - Marketplace de CNC en México"
export const MAX_TITULO = 60

/** El título tal cual si cabe con la marca; si no, `{ absolute }` (sin marca). */
export function sinMarcaSiNoCabe<T>(titulo: T, marca = MARCA_TITULO): T | { absolute: string } {
  if (typeof titulo !== "string" || !titulo.trim()) return titulo
  return `${titulo} | ${marca}`.length > MAX_TITULO ? { absolute: titulo } : titulo
}
