// SEO de los perfiles NO RECLAMADOS del directorio (/talleres/directorio/<slug>).
// Search Console (dic 2026): estos perfiles son lo que Google muestra para
// «corte laser», «cnc cerca de mi», «router cnc monterrey»… pero sólo tenían la
// dirección como dato estructurado. Aquí: la lista de servicios y el JSON-LD con
// lo que YA sabemos de la empresa (nombre, ciudad, estado, servicios). Nada de
// teléfonos, sitios, horarios ni calificaciones: no los verificamos.

const SITIO = "https://hetnacnc.com"

/** Parte el texto libre de servicios en una lista corta. Si no se deja partir
 *  en al menos 2 piezas útiles, regresa [] y la página muestra el párrafo. */
export function listaServicios(texto: string | undefined, max = 12): string[] {
  const limpio = (texto || "").replace(/\s+/g, " ").trim()
  if (!limpio) return []
  const piezas = limpio
    .split(/\s*(?:[,;•|·\n]|\s-\s)\s*/)
    .map((p) => p.replace(/^[-–—*\s]+|[.\s]+$/g, "").trim())
    .filter((p) => p.length >= 3 && p.length <= 80)
  const vistos = new Set<string>()
  const unicas = piezas.filter((p) => {
    const k = p.toLowerCase()
    if (vistos.has(k)) return false
    vistos.add(k)
    return true
  })
  if (unicas.length < 2) return []
  return unicas.slice(0, max).map((p) => p.charAt(0).toUpperCase() + p.slice(1))
}

type EmpresaSeo = {
  empresa: string
  ciudad?: string
  estado?: string
  servicios?: string
}

/** JSON-LD del perfil: LocalBusiness (sólo datos que ya están en la página) y
 *  migas de pan. `estado` es la página de talleres del estado, si existe. */
export function schemaPerfil(
  e: EmpresaSeo,
  canonico: string,
  estado?: { href: string; texto: string } | null
) {
  const url = `${SITIO}/mx/talleres/directorio/${canonico}`
  const descripcion = (e.servicios || "").replace(/\s+/g, " ").trim().slice(0, 300)
  const negocio: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "LocalBusiness",
    "@id": `${url}#empresa`,
    name: e.empresa,
    ...(descripcion ? { description: descripcion } : {}),
    ...(e.ciudad || e.estado
      ? {
          address: {
            "@type": "PostalAddress",
            ...(e.ciudad ? { addressLocality: e.ciudad } : {}),
            ...(e.estado ? { addressRegion: e.estado } : {}),
            addressCountry: "MX",
          },
        }
      : {}),
    ...(e.estado ? { areaServed: { "@type": "State", name: e.estado } } : {}),
  }
  const migas = [
    { name: "Talleres", item: `${SITIO}/mx/talleres` },
    estado
      ? { name: estado.texto, item: `${SITIO}/mx${estado.href}` }
      : { name: "Directorio", item: `${SITIO}/mx/talleres/directorio` },
    { name: e.empresa, item: url },
  ]
  const breadcrumb = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: migas.map((m, i) => ({ "@type": "ListItem", position: i + 1, name: m.name, item: m.item })),
  }
  return [negocio, breadcrumb]
}
