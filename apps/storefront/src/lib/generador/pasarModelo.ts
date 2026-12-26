// Pasa un modelo de una herramienta del 3D Studio a otra sin bajarlo y volverlo a subir ("Convertir en
// bloques"). Vive en memoria: dura mientras no se recargue la página, y se toma una sola vez.
let pendiente: { para: string; archivo: File } | null = null

export function pasarModelo(para: string, archivo: File) {
  pendiente = { para, archivo }
}
export function tomarModelo(para: string): File | null {
  if (pendiente?.para !== para) return null
  const { archivo } = pendiente
  pendiente = null
  return archivo
}
