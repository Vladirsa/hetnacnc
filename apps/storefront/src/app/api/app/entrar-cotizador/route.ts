import { ligaEntradaCotizador } from "@/lib/cotizador/vinculo"
import { getAuthHeaders } from "@/lib/data/cookies"

// Botón "Cotizador" de la tienda (y "Entrar con mi cuenta de hetnacnc.com" de
// la app). Una sola cuenta: entra a la app con la sesión ya iniciada (liga de
// un solo uso de Supabase), o manda a iniciar sesión o a activar el Cotizador;
// ver ligaEntradaCotizador y packages/api/src/lib/cotizador-vinculo.ts. La
// dirección va relativa para no depender del host interno detrás de nginx.
export const dynamic = "force-dynamic"

export async function GET(req: Request) {
  // Botón "Taller" de la barra del celular (?l=mx): sin sesión va a la página
  // que explica la app, no al inicio de sesión (los compradores lo tocaban por
  // curiosidad y caían en el login; prueba con 20 celulares, dic 2026).
  const l = new URL(req.url).searchParams.get("l")
  if (l && /^[a-z]{2}$/.test(l)) {
    const auth = (await getAuthHeaders().catch(() => ({}))) as { authorization?: string }
    if (!auth.authorization) {
      return new Response(null, {
        status: 302,
        headers: { Location: `/${l}/servicios/cotizador-cnc`, "Cache-Control": "no-store" },
      })
    }
  }
  const liga = await ligaEntradaCotizador().catch(() => "/cotizador/")
  return new Response(null, {
    status: 302,
    headers: { Location: liga, "Cache-Control": "no-store" },
  })
}
