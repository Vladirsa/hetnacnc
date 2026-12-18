// Lo mismo que packages/api/src/lib/precios-diseno.ts, para enseñar el precio
// antes de cobrar (quien cobra de verdad es el backend).
// Mueble suelto 4 créditos ($20 MXN); proyecto o cocina 10 créditos ($50 MXN).
// Con plan Taller, Pro o Industrial la descarga va incluida.
export type HerramientaDiseno = "mueble" | "cocina" | "moldura" | "tallado"
export const CREDITOS_MUEBLE = 4
export const CREDITOS_PROYECTO = 10
export const CREDITOS_BIENVENIDA = 5

// `piezas` ya no cambia el precio (se deja para no tocar a quien lo manda)
export function creditosDescarga(herramienta: HerramientaDiseno, _piezas?: number): number {
  if (herramienta === "moldura") return 1
  if (herramienta === "tallado") return 2
  return herramienta === "cocina" ? CREDITOS_PROYECTO : CREDITOS_MUEBLE
}
export const textoCreditos = (n: number) => `${n} ${n === 1 ? "crédito" : "créditos"}`

/** Texto fijo del precio de bajar un diseño de muebles (va igual en todo el sitio, para traducirlo una vez). */
export const TEXTO_PRECIO_DESCARGA_MUEBLES =
  "Diseñar, editar, cotizar y mandar a maquilar es gratis. Pagas sólo al bajar los archivos para fabricar (DXF, planos, lista de corte y etiquetas): un mueble suelto, 4 créditos ($20 MXN); un proyecto o cocina, 10 créditos ($50 MXN). Con plan Taller, Pro o Industrial va incluido. El mismo diseño no se vuelve a cobrar."
export const TEXTO_PRECIO_DESCARGA_CORTO = "un mueble suelto, $20 MXN; un proyecto o cocina, $50 MXN; incluido con plan Taller, Pro o Industrial"
