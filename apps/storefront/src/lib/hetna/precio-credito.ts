// Precio de un crédito HETNA en pesos mexicanos, decidido por el dueño
// (dic 2026). Cambiar aquí cambia todos los textos del sitio.
export const PRECIO_CREDITO_MXN = 5

/** "$5 MXN" o, para n créditos, "$25 MXN". */
export function precioCreditosTexto(creditos = 1): string {
  return `$${(creditos * PRECIO_CREDITO_MXN).toLocaleString("es-MX")} MXN`
}

// Lo que pagas por cada paquete (créditos pagados × precio; los paquetes
// grandes regalan créditos extra). Igual que PAQUETES del API
// (packages/api/src/lib/creditos-compra.ts).
const PAGADOS: Record<string, number> = {
  "creditos-3d-prueba": 5,
  "creditos-3d-basico": 10,
  "creditos-3d-estandar": 20,
  "creditos-3d-pro": 50,
}

/** Precio de un paquete de créditos de la tienda, para que la tarjeta no
 *  diga "Próximamente". Manda metadata.precio_mxn (lo pone el panel); si no,
 *  créditos pagados × precio del crédito. null si no es un paquete. */
export function precioPaqueteCreditos(producto?: { handle?: string | null; metadata?: Record<string, unknown> | null } | null): string | null {
  const m = producto?.metadata || {}
  // Ronda 5: algunos paquetes no traen la marca en metadata y salían como
  // "Próximamente" en la búsqueda; el handle también los identifica.
  const esPaquete = m.producto_creditos_3d === true || m.producto_creditos_3d === "true" || (producto?.handle || "") in PAGADOS
  if (!esPaquete) return null
  const fijo = Number(m.precio_mxn)
  if (fijo > 0) return `$${fijo.toLocaleString("es-MX")} MXN`
  const pagados = PAGADOS[producto?.handle || ""] || Number(m.creditos_otorgados)
  return pagados > 0 ? precioCreditosTexto(pagados) : null
}

// Modelos con IA (Imagen a 3D): igual que el API
// (packages/api/src/workflows/create-escaneo/steps/create-escaneo.ts:
// previewsGratisPorMes = 1, creditosModeloIa = 2 por defecto).
export const MODELOS_IA_GRATIS_MES = 1
export const CREDITOS_MODELO_IA = 2

/** "1 modelo gratis al mes; después 2 créditos ($10 MXN) por modelo" */
export function textoCostoModeloIa(): string {
  return `${MODELOS_IA_GRATIS_MES} modelo gratis al mes; después ${CREDITOS_MODELO_IA} créditos (${precioCreditosTexto(CREDITOS_MODELO_IA)}) por modelo`
}

/** Herramientas con créditos que descargan archivos (no IA): desde 1 crédito. */
export function textoCostoDescargaDesde(): string {
  return `Ver y editar es gratis con tu cuenta; descargar cuesta desde 1 crédito (${precioCreditosTexto(1)})`
}

// Mueble desde una imagen: igual que el API (packages/api/src/api/store/muebles/cobro-ia.ts
// CREDITOS_IMAGEN_MUEBLE = 2; lib/precios-diseno.ts: 1 crédito por cada 40 piezas, máximo 8).
export const CREDITOS_IMAGEN_MUEBLE = 2
export const PIEZAS_POR_CREDITO_DESCARGA = 40
export const MAX_CREDITOS_DESCARGA_MUEBLE = 8

/** "Leer la imagen con IA: 2 créditos ($10 MXN)…; bajar archivos: 1 crédito por cada 40 piezas" */
export function textoCostoMuebleImagen(): string {
  return `Leer la imagen con IA: ${CREDITOS_IMAGEN_MUEBLE} créditos (${precioCreditosTexto(CREDITOS_IMAGEN_MUEBLE)}), se regresan si no sirve. Ver y editar en 3D es gratis con tu cuenta; bajar los archivos: 1 crédito (${precioCreditosTexto(1)}) por cada ${PIEZAS_POR_CREDITO_DESCARGA} piezas, máximo ${MAX_CREDITOS_DESCARGA_MUEBLE}`
}
