import { authenticate, MiddlewareRoute } from "@medusajs/framework/http"

import { exigirCorreoVerificado } from "../../../lib/verificar-correo"

const soloClientes = authenticate("customer", ["session", "bearer"])
// Lo que gasta créditos (bajar el diseño, leer una imagen con IA) pide correo confirmado:
// los créditos de bienvenida no se los lleva una cuenta con correo falso.
const conCorreo = [soloClientes, exigirCorreoVerificado()]

export const storeMueblesMiddlewares: MiddlewareRoute[] = [
  {
    method: ["GET", "POST", "DELETE"],
    matcher: "/store/muebles/disenos*",
    // un diseño (tableros y opciones en JSON) pesa poco; una cocina grande, unos cientos de KB
    bodyParser: { sizeLimit: "2mb" },
    middlewares: [soloClientes],
  },
  {
    method: ["POST"],
    matcher: "/store/muebles/descarga",
    middlewares: conCorreo,
  },
  {
    method: ["POST"],
    matcher: "/store/muebles/texto",
    middlewares: [soloClientes],
  },
  {
    method: ["POST"],
    matcher: "/store/muebles/imagen",
    // la imagen viaja en base64 dentro del JSON (máx. ~5 MB de imagen)
    bodyParser: { sizeLimit: "8mb" },
    middlewares: conCorreo,
  },
  {
    method: ["POST"],
    matcher: "/store/muebles/tableros",
    // la imagen viaja en base64 dentro del JSON (máx. ~5 MB de imagen)
    bodyParser: { sizeLimit: "8mb" },
    middlewares: conCorreo,
  },
]
