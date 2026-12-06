// Tope de tamaño para /vendor/uploads (revisión dic 2026).
//
// Mercur lee la subida con multer en memoria y sin límite: varias subidas grandes a la
// vez llenaban la RAM del servidor. Se revisa content-length ANTES de leer el cuerpo. El
// matcher con comodín hace que Medusa lo ponga antes que el multer de Mercur (las rutas
// con comodín van antes que las fijas). Nginx ya corta en 100 MB.
import type { MedusaNextFunction, MedusaRequest, MedusaResponse, MiddlewareRoute } from "@medusajs/framework/http"

export const MAX_MB_SUBIDA_TALLER = 30

export function excedeTope(contentLength: unknown, maxMb = MAX_MB_SUBIDA_TALLER): boolean {
  const n = Number(contentLength)
  return Number.isFinite(n) && n > maxMb * 1024 * 1024
}

const tope = (req: MedusaRequest, res: MedusaResponse, next: MedusaNextFunction) => {
  if (excedeTope(req.headers["content-length"])) {
    return res.status(413).json({ message: `El archivo es muy grande (máximo ${MAX_MB_SUBIDA_TALLER} MB).` })
  }
  next()
}

export const vendorSubidasTopeMiddlewares: MiddlewareRoute[] = [
  { method: ["POST"], matcher: "/vendor/uploads*", middlewares: [tope] },
]
