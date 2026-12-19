// «Ficha de diseño» de un accesorio (refri, mesa, silla…): el proveedor marca en
// su producto cómo se dibuja en el diseñador de muebles (forma, medidas, color) y
// con qué marca sale. La biblioteca de accesorios del Cuarto completo la usa para
// ofrecer su producto, con filtros de marca y precio, y para comprarlo en HETNA.
// Las formas son las de apps/storefront/src/lib/generador/accesorios.ts.
//
// Se guarda en offer.metadata.ficha_accesorio = { dibujo, ancho, alto, fondo, color?, marca? }.

export const DIBUJOS_ACCESORIO = [
  { id: "refri", nombre: "Refrigerador" },
  { id: "lavadora", nombre: "Lavadora o secadora" },
  { id: "mesa", nombre: "Mesa" },
  { id: "silla", nombre: "Silla o banco" },
  { id: "sillon", nombre: "Sillón o sofá" },
  { id: "isla", nombre: "Isla o barra suelta" },
  { id: "lampara", nombre: "Lámpara de pie" },
] as const

export type FichaAccesorio = { dibujo: string; ancho: number; alto: number; fondo: number; color?: string; marca?: string }

/** Medidas en mm que acepta la ficha por eje: son las mismas del editor del diseñador, que las usa tal cual. */
export const LIMITES_ACCESORIO = { ancho: [150, 3000], alto: [200, 2600], fondo: [150, 900] } as const

const medida = (v: unknown, eje: keyof typeof LIMITES_ACCESORIO) => {
  if (typeof v !== "number" && typeof v !== "string") return null
  if (v === "") return null
  const n = Math.round(Number(v))
  const [min, max] = LIMITES_ACCESORIO[eje]
  return Number.isFinite(n) && n >= min && n <= max ? n : null
}

/** Limpia la ficha que manda el proveedor; null si no es válida. */
export function leerFichaAccesorio(crudo: unknown): FichaAccesorio | null {
  if (!crudo || typeof crudo !== "object") return null
  const c = crudo as Record<string, unknown>
  const dibujo = DIBUJOS_ACCESORIO.find((d) => d.id === c.dibujo)
  const ancho = medida(c.ancho, "ancho"), alto = medida(c.alto, "alto"), fondo = medida(c.fondo, "fondo")
  if (!dibujo || ancho === null || alto === null || fondo === null) return null
  const ficha: FichaAccesorio = { dibujo: dibujo.id, ancho, alto, fondo }
  if (typeof c.color === "string" && /^#[0-9a-fA-F]{6}$/.test(c.color)) ficha.color = c.color.toUpperCase()
  if (typeof c.marca === "string") {
    // sólo letras, números y signos comunes: la marca sale en pantalla y en el filtro
    const marca = c.marca.replace(/[^\p{L}\p{N} .&'\-]/gu, "").replace(/\s+/g, " ").trim().slice(0, 40)
    if (marca) ficha.marca = marca
  }
  return ficha
}
