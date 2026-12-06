import { authenticate, MiddlewareRoute } from "@medusajs/framework/http"

import { leerMultipart } from "../../cam-multipart"
import { exigirCorreoVerificado } from "../../../lib/verificar-correo"

// Crear un escaneo gasta créditos (también los de bienvenida): sólo con el correo confirmado,
// así una cuenta falsa no se lleva el regalo. Ver la lista sigue abierta.
const verificado = exigirCorreoVerificado()
const verificadoAlCrear = (req: any, res: any, next: any) => (req.method === "POST" ? verificado(req, res, next) : next())

// El callback que reporta el resultado NO está aquí: vive en /escaneos/callback,
// fuera de /store, porque lo llama n8n y no un cliente con sesión. Se protege
// con un secreto compartido, no con authenticate.
export const storeEscaneosMiddlewares: MiddlewareRoute[] = [
  {
    method: ["GET", "POST"],
    matcher: "/store/escaneos",
    middlewares: [authenticate("customer", ["session", "bearer"]), verificadoAlCrear],
  },
  {
    method: ["POST"],
    matcher: "/store/escaneos/subida",
    // Una foto por petición (las de celular pesan 3 a 8 MB)
    middlewares: [authenticate("customer", ["session", "bearer"]), verificadoAlCrear, leerMultipart({ campos: { foto: 1 }, maxMb: 12 })],
  },
  {
    method: ["GET"],
    matcher: "/store/escaneos/:id",
    middlewares: [authenticate("customer", ["session", "bearer"])],
  },
]
