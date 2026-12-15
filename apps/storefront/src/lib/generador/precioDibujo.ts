// Precio de referencia del corte de un dibujo, con las tarifas del Cotizador
// (/store/precio-instantaneo): medidas, metros de corte y perforaciones salen
// del dibujo; el material, del que se eligió en la simulación (láser CO2).
import { materialLaserPrecio } from "./aCotizador"
import { cajaDibujo, largoCorte } from "./geo2d"
import { operacionDe } from "./simulacion"
import type { Dibujo } from "./vectores"

// materiales de la Calculadora CNC que el Cotizador cobra como MDF / madera
const MADERAS = new Set(["mdf", "triplay", "madera_blanda", "madera_dura", "bambu", "corcho"])

export type PedidoPrecioDibujo = {
  servicio: "laser_co2"
  material: string
  ancho: number // cm
  largo: number // cm
  cantidad: number
  corte_mm: number
  perforaciones: number
}

/** null si el dibujo no tiene nada que cortar. `grabado`: si trae grabado o marcado (no entra en el precio). */
export function pedidoPrecioDibujo(d: Dibujo, materialId: string, espesor: number): { pedido: PedidoPrecioDibujo; grabado: boolean } | null {
  const corte = d.trazos.filter((t) => operacionDe(t) === "corte" && t.pts.length > 1)
  if (!corte.length) return null
  const b = cajaDibujo(corte)
  const ancho = Math.round(b.x1 - b.x0) / 10
  const largo = Math.round(b.y1 - b.y0) / 10
  if (!(ancho > 0 && largo > 0)) return null
  const cerrados = corte.filter((t) => t.cerrado && t.pts.length > 2).length
  return {
    pedido: {
      servicio: "laser_co2",
      material: MADERAS.has(materialId) ? materialLaserPrecio(espesor) : "Acrílico, cuero, tela u otro",
      ancho,
      largo,
      cantidad: 1,
      corte_mm: Math.round(largoCorte(corte)),
      // un perforado por contorno cerrado que no es el de afuera
      perforaciones: Math.max(0, cerrados - 1),
    },
    grabado: d.trazos.some((t) => {
      const op = operacionDe(t)
      return op === "grabado" || op === "marcado"
    }),
  }
}
