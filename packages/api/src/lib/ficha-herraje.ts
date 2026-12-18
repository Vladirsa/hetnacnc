// Fase C1 (docs/estrategia-muebles-maquila.md): «ficha de diseño» de un
// herraje. El taller marca en su oferta a qué renglón de la lista de compra
// del diseñador de muebles corresponde su producto (bisagra de cazoleta,
// corredera de 450 mm…) y cuántas piezas trae. La tienda la usa antes que el
// título para «Compra los herrajes en HETNA» (apps/storefront/src/lib/
// generador/comprasTienda.ts, que tiene la misma lista de tipos).
//
// Se guarda en offer.metadata.ficha_herraje = { tipo, medida?, piezas }.

export type TipoHerraje = {
  id: string
  nombre: string
  /** qué mide «medida» (mm); sin esto el tipo no lleva medida */
  medida?: string
  /** qué cuenta «piezas» */
  unidad: "piezas" | "pares" | "metros"
}

export const TIPOS_HERRAJE: TipoHerraje[] = [
  { id: "bisagra-cazoleta", nombre: "Bisagra de cazoleta 35 mm", unidad: "piezas" },
  { id: "corredera", nombre: "Corredera telescópica", medida: "Largo de la corredera", unidad: "pares" },
  { id: "jaladera", nombre: "Jaladera o manija", unidad: "piezas" },
  { id: "pija", nombre: "Pija para madera", medida: "Largo de la pija", unidad: "piezas" },
  { id: "minifix", nombre: "Minifix 15 mm (caja y perno)", unidad: "piezas" },
  { id: "taquete", nombre: "Taquete de madera", unidad: "piezas" },
  { id: "confirmat", nombre: "Tornillo confirmat", unidad: "piezas" },
  { id: "rafix", nombre: "Conector Rafix", unidad: "piezas" },
  { id: "tornillo-madera", nombre: "Tornillo para madera", unidad: "piezas" },
  { id: "canto", nombre: "Canto de PVC (enchapado)", unidad: "metros" },
  { id: "gola", nombre: "Perfil Gola de aluminio", unidad: "metros" },
  { id: "pata-niveladora", nombre: "Pata niveladora", medida: "Alto de la pata", unidad: "piezas" },
  { id: "tubo-closet", nombre: "Tubo de closet con soportes", unidad: "piezas" },
  { id: "push", nombre: "Pulsador push para puerta", unidad: "piezas" },
  { id: "escuadra", nombre: "Escuadra de fijación", unidad: "piezas" },
  { id: "soporte-repisa", nombre: "Soporte de repisa (pin)", unidad: "piezas" },
  { id: "grapa-clavo", nombre: "Clavo o grapa para fondo", unidad: "piezas" },
]

export type FichaHerraje = { tipo: string; medida?: number; piezas: number }

/** Tope de piezas por presentación, según lo que se cuenta (evita «1 paquete de 100000» que gane todo). */
export const MAX_PIEZAS = { piezas: 10000, pares: 50, metros: 1000 } as const
export const MAX_PIEZAS_FICHA = MAX_PIEZAS.piezas

/** Limpia la ficha que manda el taller; null si no es válida. Los tipos con medida la exigen. */
export function leerFicha(crudo: unknown): FichaHerraje | null {
  if (!crudo || typeof crudo !== "object") return null
  const c = crudo as Record<string, unknown>
  const tipo = TIPOS_HERRAJE.find((t) => t.id === c.tipo)
  if (!tipo) return null
  const piezas = Math.floor(Number(c.piezas))
  if (!Number.isFinite(piezas) || piezas < 1 || piezas > MAX_PIEZAS[tipo.unidad]) return null
  const ficha: FichaHerraje = { tipo: tipo.id, piezas }
  if (tipo.medida) {
    const medida = Math.round(Number(c.medida))
    if (c.medida === undefined || c.medida === null || c.medida === "" || !Number.isFinite(medida) || medida < 1 || medida > 5000) return null
    ficha.medida = medida
  }
  return ficha
}
