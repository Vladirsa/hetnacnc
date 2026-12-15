"use client"

import MapaTalleres from "@/components/hetna/taller/MapaTalleres"
import type { Oportunidades } from "@/lib/licitaciones-gobierno/oportunidades"

// Mapa de licitaciones de gobierno y trabajos de clientes (14 dic 2026).
// Usa el mismo mapa de /talleres, sólo con las capas de oportunidades.
export function MapaOportunidades({ oportunidades, locale = "mx", altura = 440 }: { oportunidades: Oportunidades; locale?: string; altura?: number }) {
  return <MapaTalleres talleres={[]} oportunidades={oportunidades} soloOportunidades locale={locale} altura={altura} />
}
