// Qué se le pide al precio en vivo (/store/precio-instantaneo) por el trabajo de
// un generador. Funciones puras: las usa components/hetna/generador/PrecioTrabajo.
import type { EntradaPrecioEnVivo } from "@/components/hetna/cotizar/usePrecioEnVivo"

import { materialLaserPrecio } from "./aCotizador"
import type { ResultadoAnidado } from "./anidado"
import { largoCorte } from "./geo2d"
import { medidasDe, volumenDe } from "./medidasPieza"

/** El contorno de la hoja de material no es parte del trabajo. */
const sinHoja = (t: { capa: string }) => !/^hoja$/i.test(t.capa)
const cm = (mm: number) => Math.max(0.1, Math.round(mm) / 10)

// El estimador (lib/estimador-referencia) toma el volumen sólido e imprime sólo
// el relleno más las paredes: con «Pieza funcional» (20 %), el 45 % del sólido.
const PARTE_IMPRESA = 0.45
const DENSIDAD_PLA = 1.24

/**
 * Impresión 3D en PLA de una malla (triángulos en mm). `gramosReales`: peso ya
 * conocido (modo espiral: una sola pared), para que no se cobre como pieza con relleno.
 */
export function entradaImpresion(tris: number[], gramosReales?: number): EntradaPrecioEnVivo | null {
  if (!tris.length) return null
  const [x, y, z] = medidasDe(tris)
  const volumen = gramosReales && gramosReales > 0 ? gramosReales / DENSIDAD_PLA / PARTE_IMPRESA : volumenDe(tris) / 1000
  if (!(x > 0 && y > 0 && z > 0 && volumen > 0)) return null
  return { servicio: "impresion_3d", material: "PLA", calidad: "Pieza funcional", ancho: cm(y), largo: cm(x), alto: cm(z), volumen_cm3: Math.round(volumen * 100) / 100, cantidad: 1 }
}

/** Corte láser de las hojas acomodadas de cada material: una entrada por material, con el área que de verdad se usa. */
export function entradasPorMaterial(grupos: { material: string; resultado: ResultadoAnidado }[]): EntradaPrecioEnVivo[] {
  return grupos.flatMap(({ material, resultado }) => {
    const hojas = resultado.hojas.filter((h) => h.trazos.some(sinHoja))
    if (!hojas.length) return []
    let ancho = 0
    let largo = 0
    let corte = 0
    for (const h of hojas) {
      const trazos = h.trazos.filter(sinHoja)
      let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity
      for (const t of trazos) {
        for (const [x, y] of t.pts) {
          if (x < x0) x0 = x
          if (x > x1) x1 = x
          if (y < y0) y0 = y
          if (y > y1) y1 = y
        }
      }
      if (x1 > x0 && y1 > y0) {
        ancho += y1 - y0
        largo += x1 - x0
      }
      corte += largoCorte(trazos.filter((t) => /^corte$/i.test(t.capa)))
    }
    const mm = Number(/(\d+(?:\.\d+)?)\s*mm/i.exec(material)?.[1]) || 3
    return [{
      servicio: "laser_co2" as const,
      material: /acr[ií]lico/i.test(material) ? "Acrílico, cuero, tela u otro" : materialLaserPrecio(mm),
      ancho: cm(ancho / hojas.length),
      largo: cm(largo / hojas.length),
      corte_mm: Math.round(corte / hojas.length) || undefined,
      cantidad: hojas.length,
    }]
  })
}
