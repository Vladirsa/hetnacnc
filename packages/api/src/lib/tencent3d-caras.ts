// Cuántas caras mandar a Tencent al generar un modelo con IA.
//
// Tencent cobra +10 créditos por mandar una cantidad de caras personalizada.
// Con el detalle "normal" de la herramienta no mandamos nada: Tencent usa la
// suya estándar y el modelo pasa de ~30 a ~20 créditos (unos 0.20 USD menos).
// Debe coincidir con CARAS_POR_DETALLE.normal en workflows/create-escaneo.
export const CARAS_ESTANDAR = 400000

// undefined = no mandar el campo (sin extra). Ligero y alto sí se mandan.
export function carasParaTencent(pedidas: unknown, deEntorno?: unknown): number | undefined {
  const n = Number(pedidas) || Number(deEntorno) || 0
  if (!n || n === CARAS_ESTANDAR) return undefined
  return n
}
