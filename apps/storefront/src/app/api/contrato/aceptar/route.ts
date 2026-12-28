// Al tocar «Pagar»: guarda que el comprador aceptó los Términos y condiciones
// (components/sections/CartReview/PaymentButton.tsx). El carrito sale de la cookie.
import { aceptarContratoCliente } from "@/lib/hetna/legal/aceptar"

export async function POST(req: Request) {
  // Sólo desde la propia tienda: es prueba de que la persona tocó el botón
  const sitio = req.headers.get("sec-fetch-site")
  if (sitio && sitio !== "same-origin") return new Response(null, { status: 403 })
  return Response.json({ ok: await aceptarContratoCliente({ origen: "compra" }) })
}
