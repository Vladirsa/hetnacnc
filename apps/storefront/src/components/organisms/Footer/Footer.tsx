import { TS } from "@/i18n/TS"
import { idiomaServidor } from "@/i18n/servidor"
import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"
import { BotonPreferenciasCookies } from "@/components/hetna/AvisoCookies"
import { SocialIcon } from "@/components/hetna/SocialIcon"
import footerLinks from "@/data/footerLinks"
import { EMPRESA, lineaLegal, schemaEmpresa } from "@/lib/hetna/empresa"

const Columna = ({
  titulo,
  links,
}: {
  titulo: string
  links: { label: string; path: string }[]
}) => (
  <div className="flex flex-col">
    <span className="text-white font-semibold text-[13.5px]"><TS>{titulo}</TS></span>
    {links.map(({ label, path }) =>
      path.startsWith("/") && !path.startsWith("/seller") ? (
        <LocalizedClientLink
          key={label}
          href={path}
          // Sin precarga: el pie trae ~25 ligas y Next.js las precargaba todas al
          // verse, gastando datos del celular en cada página (se cargan al tocar)
          prefetch={false}
          className="inline-flex min-h-[44px] items-center text-[14px] text-[#9FACC2] hover:text-white sm:min-h-[32px]"
        >
          <TS>{label}</TS>
        </LocalizedClientLink>
      ) : (
        <a
          key={label}
          href={path}
          className="inline-flex min-h-[44px] items-center text-[14px] text-[#9FACC2] hover:text-white sm:min-h-[32px]"
        >
          <TS>{label}</TS>
        </a>
      )
    )}
  </div>
)

export async function Footer() {
  // Ronda 16 (Sam): en inglés (/us) no listamos ciudades de México
  const ingles = (await idiomaServidor()) === "en"
  const vendedores = [
    { label: "Vender en HETNA CNC", path: "/talleres/unete" },
    { label: "Panel de vendedor", path: "/seller" },
    // Cotizador y escaneo 3D. Van en esta columna porque quien los busca es
    // un taller, no alguien que viene a comprar.
    { label: "Licitaciones: trabajos buscando taller", path: "/trabajos" },
    { label: "Cotizador para tu taller", path: "/servicios/cotizador-cnc" },
    { label: "Planos de muebles para taller", path: "/planos" },
    { label: "Talleres fundadores", path: "/talleres/fundadores" },
    { label: "Artesanos y oficios", path: "/artesanos" },
    { label: "HETNA en Latinoamérica, EUA y España", path: "/latinoamerica" },
    { label: "Anúnciate en HETNA", path: "/anunciate" },
    { label: "Términos para vendedores", path: "/terminos-vendedores" },
    { label: "Eliminar mi cuenta", path: "/eliminar-cuenta" },
  ]

  // Guías CNC (lib/seo/guias.ts): enlaces internos a las páginas por búsqueda
  const guias = [
    { label: "Guías CNC", path: "/cnc" },
    { label: "Taller de router CNC", path: "/cnc/taller-router-cnc-mexico" },
    { label: "Corte láser de MDF", path: "/cnc/corte-laser-mdf" },
    { label: "Maquinados industriales", path: "/cnc/maquinados-industriales" },
    { label: "Maquinado de aluminio", path: "/cnc/maquinado-cnc-aluminio" },
    { label: "Programación CAM 5 ejes", path: "/cnc/programacion-cam-5-ejes" },
    { label: "Archivos DXF para router", path: "/cnc/archivos-dxf-router-cnc" },
    { label: "Calculadora de avance y RPM", path: "/calculadora-cnc" },
  ]

  // Páginas de servicio por ciudad (plan SEO del 27 nov 2026, riesgo 2): las 5
  // ciudades de la meta, empezando por Tlaxcala y Puebla. Una liga desde el pie
  // de todas las páginas le dice a Google que son importantes.
  const ciudades = [
    { label: "Corte láser en Tlaxcala", path: "/cnc/corte-laser-mdf/tlaxcala" },
    { label: "Router CNC en Tlaxcala", path: "/cnc/taller-router-cnc-mexico/tlaxcala" },
    { label: "Router CNC en Puebla", path: "/cnc/taller-router-cnc-mexico/puebla" },
    { label: "Corte láser en Puebla", path: "/cnc/corte-laser-mdf/puebla" },
    { label: "Router CNC en CDMX", path: "/cnc/taller-router-cnc-mexico/cdmx" },
    { label: "Router CNC en Monterrey", path: "/cnc/taller-router-cnc-mexico/monterrey" },
    { label: "Corte plasma en Monterrey", path: "/cnc/corte-plasma/monterrey" },
    { label: "Router CNC en Guadalajara", path: "/cnc/taller-router-cnc-mexico/guadalajara" },
    { label: "Corte láser en Guadalajara", path: "/cnc/corte-laser-mdf/guadalajara" },
    // 17 dic 2026: las páginas por estado (Jalisco salía 124 veces en Google sin
    // clics) no tenían liga desde todo el sitio
    { label: "Talleres CNC en Guadalajara", path: "/talleres/en/jalisco" },
    { label: "Talleres CNC en Monterrey", path: "/talleres/en/nuevo-leon" },
    { label: "Talleres CNC en CDMX", path: "/talleres/en/ciudad-de-mexico" },
    { label: "Talleres CNC en Edomex", path: "/talleres/en/estado-de-mexico" },
    { label: "Talleres CNC en León", path: "/talleres/en/guanajuato" },
    { label: "Talleres CNC en Querétaro", path: "/talleres/en/queretaro" },
    { label: "Talleres CNC en Tijuana", path: "/talleres/en/baja-california" },
  ]

  return (
    <footer
      className="bg-[#0F1826] text-[#C9D2E0] px-4 lg:px-16 pt-12 pb-7 w-full"
      data-testid="footer"
    >
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-8 pb-8 border-b border-[#23324A]">
        <Columna
          titulo="Atención al cliente"
          links={footerLinks.customerServices}
        />
        <Columna titulo="Nosotros" links={footerLinks.about} />
        <Columna titulo="Vendedores" links={vendedores} />
        <Columna titulo="Guías CNC" links={guias} />
        <div className="flex flex-col gap-2.5">
          <span className="text-white font-semibold text-[13.5px]">
            <TS>Síguenos</TS>
          </span>
          {footerLinks.connect.map(({ label, path }) => (
            <a
              key={label}
              href={path}
              target="_blank"
              rel="noopener noreferrer"
              className="text-[13px] text-[#9FACC2] hover:text-white flex items-center gap-2"
            >
              <SocialIcon label={label} size={14} />
              <TS>{label}</TS>
            </a>
          ))}
        </div>
      </div>
      {!ingles && (
      <nav aria-label="Talleres CNC por ciudad" className="pt-5 text-[14px]">
        <span className="text-white font-semibold text-[13.5px]"><TS>Talleres CNC por ciudad</TS></span>
        {/* Ronda 17: era texto corrido con ligas de 20 px; ahora lista tocable */}
        <ul className="mt-1 grid grid-cols-2 gap-x-4 sm:flex sm:flex-wrap">
          {ciudades.map(({ label, path }) => (
            <li key={path}>
              <LocalizedClientLink href={path} className="inline-flex min-h-[44px] items-center text-[#9FACC2] hover:text-white sm:min-h-[32px]">
                <TS>{label}</TS>
              </LocalizedClientLink>
            </li>
          ))}
        </ul>
      </nav>
      )}
      {/* Contacto visible en todas las páginas: Google Merchant Center lo pide
          para confiar en la tienda (aviso "Información engañosa"). Datos en empresa.ts */}
      <address
        className="not-italic pt-5 flex flex-wrap items-center gap-x-5 gap-y-1.5 text-[13px] text-[#9FACC2]"
        data-testid="footer-contacto"
      >
        <span className="text-white font-semibold text-[13.5px]"><TS>Atención a clientes</TS></span>
        {EMPRESA.correo ? (
          <a href={`mailto:${EMPRESA.correo}`} className="inline-flex min-h-[44px] items-center hover:text-white">
            <TS>{EMPRESA.correo}</TS>
          </a>
        ) : null}
        <a
          href={`https://wa.me/${EMPRESA.whatsapp}?text=${encodeURIComponent("Hola HETNA CNC, tengo una pregunta:")}`}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-[44px] items-center hover:text-white"
        >
          <TS>WhatsApp</TS> <TS>{EMPRESA.whatsappVisible}</TS>
        </a>
        <span><TS>{EMPRESA.horario}</TS></span>
      </address>
      <div
        className="pt-5 flex flex-col sm:flex-row gap-4 justify-between items-start sm:items-center"
        data-testid="footer-copyright"
      >
        <span className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px] text-[#9FACC2]">
          <span><TS>© 2026 HETNA CNC. Hecho en México.</TS></span>
          <LocalizedClientLink href="/aviso-de-privacidad" prefetch={false} className="hover:text-white">
            <TS>Privacidad</TS>
          </LocalizedClientLink>
          <BotonPreferenciasCookies className="hover:text-white" />
        </span>
        {/* Ronda 17: las redes ya están en la columna «Síguenos»; no se repiten aquí */}
      </div>
      {/* Datos del responsable en todas las páginas (mismos que en Google: nombre,
          dirección y teléfono). Se arman en empresa.ts; el RFC sale cuando se llene. */}
      <p className="pt-3 text-[14px] leading-relaxed text-[#B8C2D3]" data-testid="footer-legal"> {/* Ronda 18 (marisol): letra chica y gris */}
        {lineaLegal()}
      </p>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(schemaEmpresa()).replace(/</g, "\\u003c") }}
      />
    </footer>
  )
}
