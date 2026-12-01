// "Varios nombres" en las herramientas gratis (components/hetna/generador/ListaNombresZip): una
// carpeta por nombre con los archivos de su pieza. Puro: no toca la página ni arma el ZIP.
import { nombresUnicos } from "./aCotizador"

/** Nombres de una vez y largo de cada uno (más, trabaría la página: todo se arma en el navegador). */
export const MAX_NOMBRES_ZIP = 20
export const MAX_LARGO_NOMBRE = 60

export type ArchivoZip = { nombre: string; datos: string | ArrayBuffer | Uint8Array }

/** La lista que escribió el cliente: un nombre por renglón, sin renglones vacíos. */
export const nombresDeTexto = (texto: string) => texto.split(/\r?\n/).map((x) => x.trim()).filter(Boolean)

/** El problema de la lista antes de armar nada, o "". */
export function problemaDeLista(nombres: string[]): string {
  if (!nombres.length) return "Escribe al menos un nombre."
  if (nombres.length > MAX_NOMBRES_ZIP) return `Son hasta ${MAX_NOMBRES_ZIP} nombres de una vez.`
  const largo = nombres.find((n) => n.length > MAX_LARGO_NOMBRE)
  return largo ? `«${largo.slice(0, 20)}…» tiene más de ${MAX_LARGO_NOMBRE} letras.` : ""
}

/**
 * Arma los archivos de cada nombre (`generar` lanza un error con el motivo si no se puede) en
 * "carpeta/archivo". Un nombre que falla no detiene a los demás: se regresa con su motivo.
 * `respiro`: entre pieza y pieza, para que la página no se congele.
 */
export async function armarZipNombres(
  nombres: string[],
  generar: (nombre: string) => ArchivoZip[],
  respiro: () => Promise<void> = async () => {},
): Promise<{ archivos: Record<string, ArchivoZip["datos"]>; hechos: string[]; fallaron: { nombre: string; motivo: string }[] }> {
  const archivos: Record<string, ArchivoZip["datos"]> = {}
  const hechos: string[] = []
  const fallaron: { nombre: string; motivo: string }[] = []
  const carpetas = nombresUnicos(nombres, "nombre")
  for (let i = 0; i < nombres.length; i++) {
    await respiro()
    try {
      const piezas = generar(nombres[i])
      if (!piezas.length) throw new Error("No salió ninguna pieza.")
      for (const a of piezas) archivos[`${carpetas[i]}/${a.nombre}`] = a.datos
      hechos.push(nombres[i])
    } catch (e) {
      fallaron.push({ nombre: nombres[i], motivo: e instanceof Error ? e.message : "" })
    }
  }
  return { archivos, hechos, fallaron }
}
