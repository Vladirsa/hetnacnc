// GET /feeds/google-shopping.xml — catálogo para Google Merchant Center y YouTube
// Shopping (RSS 2.0 con el espacio g: de Google). Público, sin sesión: Merchant
// Center lo baja con su «recuperación programada».
//
// Un <item> por producto publicado con oferta con precio (productos de talleres y
// maquinaria, que también son productos de la tienda): g:id, title, description,
// link, g:image_link, g:availability, g:price («1234.00 MXN»), g:condition,
// g:brand (marca del producto o, si no tiene, el taller que lo vende) y
// g:google_product_category cuando es clara. Se excluyen los no publicados, sin
// precio, sin imagen, servicios y descargables (lib/feeds/catalogo.ts).
//
// Mismo armado que /feeds/google.xml. Caché corto (15 min) para que refleje el
// precio y la disponibilidad del día.
import { armarCatalogo, catalogoXml } from "@/lib/feeds/catalogo"

export const dynamic = "force-dynamic"

export async function GET() {
  try {
    const { items } = await armarCatalogo()
    return new Response(catalogoXml(items, "HETNA CNC — Google Shopping"), {
      headers: {
        "Content-Type": "application/xml; charset=utf-8",
        "Cache-Control": "public, max-age=0, s-maxage=900, stale-while-revalidate=3600",
        "X-Robots-Tag": "noindex",
      },
    })
  } catch (e) {
    // 503 y no un catálogo vacío: con uno vacío Google daría de baja todos los productos
    console.error("[feeds] google-shopping", e)
    return new Response("Catálogo no disponible por ahora", { status: 503, headers: { "Retry-After": "600" } })
  }
}
