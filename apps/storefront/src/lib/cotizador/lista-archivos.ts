// Archivos que el cliente adjunta en el cotizador de /cotizar: hasta 5 (diseños
// y fotos). El navegador no deja guardar archivos al recargar la página; por eso
// se guardan sus nombres y se le pide volver a adjuntarlos. Antes se perdían sin
// aviso y la solicitud salía sin el DXF (dic 2026).
import { EXTENSIONES_ARCHIVO, MAX_ARCHIVOS, MAX_MB_ARCHIVO } from "@/lib/fabricacion/opciones"
import type { GeoCad } from "@/lib/cotizador/archivo-cad"

export type Adjunto = { id: string; file: File; geo?: GeoCad | null; subido?: { clave: string; nombre: string; tamano: number } }

const EXT_IMAGEN = [".png", ".jpg", ".jpeg", ".webp", ".heic"]
const extension = (n: string) => (n.includes(".") ? `.${n.split(".").pop()!.toLowerCase()}` : "")
/** Los que se pueden medir en el navegador */
export const esCad = (n: string) => /\.(dxf|svg|stl|obj|step|stp)$/i.test(n)
export const esImagen = (f: { name: string; type?: string }) => EXT_IMAGEN.includes(extension(f.name)) || (!extension(f.name) && /^image\//.test(f.type || ""))

/** Agrega los elegidos a los que ya había (nunca reemplaza) y dice cuáles no entraron y por qué. */
export function agregarArchivos(antes: Adjunto[], elegidos: File[], nuevoId: () => string): { lista: Adjunto[]; nuevos: Adjunto[]; aviso: string } {
  const nuevos: Adjunto[] = []
  const avisos: string[] = []
  for (const file of elegidos) {
    const igual = (a: Adjunto) => a.file.name === file.name && a.file.size === file.size && a.file.lastModified === file.lastModified
    if (antes.some(igual) || nuevos.some(igual)) continue
    if (!EXTENSIONES_ARCHIVO.includes(extension(file.name)) && !esImagen(file)) avisos.push(`«${file.name}» no se agregó: ese tipo de archivo no se acepta.`)
    else if (!file.size) avisos.push(`«${file.name}» no se agregó: está vacío.`)
    else if (file.size > MAX_MB_ARCHIVO * 1024 * 1024) avisos.push(`«${file.name}» no se agregó: pesa más de ${MAX_MB_ARCHIVO} MB.`)
    else if (antes.length + nuevos.length >= MAX_ARCHIVOS) avisos.push(`«${file.name}» no se agregó: el máximo es ${MAX_ARCHIVOS} archivos. Si tienes más, júntalos en un ZIP.`)
    else nuevos.push({ id: nuevoId(), file })
  }
  return { lista: [...antes, ...nuevos], nuevos, aviso: avisos.join(" ") }
}

/** El diseño del que se toman las medidas: el primero que se pudo leer. */
export const principalDe = (xs: Adjunto[]) => xs.find((a) => a.geo) || null

/** Nombres guardados antes de recargar que todavía no se vuelven a adjuntar. */
export const faltanPorAdjuntar = (guardados: unknown, lista: Adjunto[]): string[] =>
  Array.isArray(guardados) ? [...new Set(guardados.filter((n): n is string => typeof n === "string" && !!n))].filter((n) => !lista.some((a) => a.file.name === n)).slice(0, MAX_ARCHIVOS) : []
