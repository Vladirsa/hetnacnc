// Muestras de "Imagen a 3D": modelos que HETNA hizo con sus propias cuentas
// (nunca de un cliente), de GET /store/hetna-muestras-3d. Las usa la página de
// venta (vitrina, antes y después, visor 3D) y /api/muestras-3d/<id>/modelo.
const MEDUSA_BACKEND_URL = process.env.MEDUSA_BACKEND_URL || "http://localhost:9000"

export type Muestra = {
  id: string
  titulo: string
  foto: string
  modelo: string
  /** URL firmada del GLB; el navegador no la usa directo (CORS): pasa por /api/muestras-3d */
  glb?: string | null
  /** "Geometry" = modelo blanco (sin color) */
  tipo?: string
}

export async function muestras(): Promise<Muestra[]> {
  try {
    const r = await fetch(`${MEDUSA_BACKEND_URL}/store/hetna-muestras-3d`, {
      headers: { "x-publishable-api-key": process.env.NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY as string },
      next: { revalidate: 900 },
    })
    if (!r.ok) return []
    return ((await r.json()) as { muestras?: Muestra[] }).muestras || []
  } catch {
    return []
  }
}
