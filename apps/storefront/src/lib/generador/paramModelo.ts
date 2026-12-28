// Aparte de modelos3d.ts para que las familias (que él importa) lo puedan usar al cargarse.
import type { ParamModelo } from "./modelos3d"

/** Una medida que se elige de una lista en vez de escribirse. */
export const deLista = (k: string, nombre: string, opciones: string[], def = 0): ParamModelo => ({ k, nombre, opciones, def, min: 0, max: opciones.length - 1, paso: 1, unidad: "" })
