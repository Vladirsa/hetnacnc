import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"
import { T } from "@/components/hetna/i18n/Idioma"

/** Va pegado al botón de enviar: el API guarda la aceptación con el folio de la solicitud. */
export const AceptaTerminos = ({ className = "text-xs" }: { className?: string }) => (
  <p className={`text-[#6B675C] ${className}`}>
    <T>Al enviar aceptas los</T>{" "}
    <LocalizedClientLink href="/terminos-y-condiciones" target="_blank" className="underline"><T>Términos y condiciones</T></LocalizedClientLink>{" "}
    <T>y el</T>{" "}
    <LocalizedClientLink href="/aviso-de-privacidad" target="_blank" className="underline"><T>Aviso de privacidad</T></LocalizedClientLink>.
  </p>
)
