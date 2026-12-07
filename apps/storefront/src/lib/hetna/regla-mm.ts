// Cuadrícula con regla en milímetros para las vistas 2D y 3D de los estudios: elige un paso "redondo"
// (1, 2, 5, 10, 20, 50…) para que quepan unas `lineas` divisiones en `largo` mm, y cada cuántas
// divisiones va un número (para que no se encimen).
const PASOS = [1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000, 2000]

export function pasoRegla(largo: number, lineas = 14): number {
  const ideal = Math.max(largo, 1) / lineas
  return PASOS.find((p) => p >= ideal) ?? PASOS[PASOS.length - 1]
}

// marcas de 0 a `largo` (incluye 0; el último si cae justo), cada `paso`
export function marcas(largo: number, paso: number): number[] {
  const n = Math.floor(largo / paso + 1e-9)
  return Array.from({ length: n + 1 }, (_, i) => Math.round(i * paso * 1000) / 1000)
}

// cada cuántas marcas se escribe el número: 1 si caben, si no 2, 5…
export function cadaNumero(cuantas: number, maxNumeros = 12): number {
  for (const c of [1, 2, 5, 10]) if (cuantas / c <= maxNumeros) return c
  return 20
}
