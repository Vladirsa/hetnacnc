import { metaEnIdioma } from "@/i18n/servidor"
import type { Metadata } from "next"

import { ContratoPublico } from "@/components/hetna/ContratoPublico"
import PaginaInfo from "@/components/hetna/PaginaInfo"

// Contrato para clientes. El texto NO se edita aquí: está en
// packages/api/src/lib/contratos/contrato-cliente.ts (el mismo que va en la
// constancia de quien acepta) y se copia con scripts/sincronizar-contratos.sh.
const metadataEs: Metadata = {
  alternates: { canonical: "https://hetnacnc.com/mx/terminos-y-condiciones" },
  title: "Términos y condiciones",
  description: "Términos y condiciones de uso de HETNA CNC para clientes, vendedores y talleres.",
}

export default function Terminos() {
  return (
    <PaginaInfo etiqueta="Legal" titulo="Términos y condiciones" resumen="Las reglas para usar HETNA CNC.">
      <ContratoPublico tipo="cliente" />
    </PaginaInfo>
  )
}

// Título y descripción en el idioma de la página (src/i18n/servidor.ts)
export async function generateMetadata() {
  return metaEnIdioma(metadataEs)
}
