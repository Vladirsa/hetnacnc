import { metaEnIdioma } from "@/i18n/servidor"
import { TS } from "@/i18n/TS"
import type { Metadata } from "next"

import { ContratoPublico, fechaContrato } from "@/components/hetna/ContratoPublico"
import PaginaInfo from "@/components/hetna/PaginaInfo"
import { TablaTarifas } from "@/components/hetna/TablaTarifas"
import { CONTRATOS } from "@/lib/hetna/legal/contratos/texto"

// Contrato para talleres y vendedores. El texto NO se edita aquí: está en
// packages/api/src/lib/contratos/contrato-taller.ts (el mismo que firma el taller
// en su panel) y se copia con scripts/sincronizar-contratos.sh. El Anexo A es la
// lista de precios vigente; otras páginas enlazan a #tarifas.
const metadataEs: Metadata = {
  alternates: { canonical: "https://hetnacnc.com/mx/terminos-vendedores" },
  title: "Términos para vendedores",
  description:
    "Términos y condiciones para vendedores y talleres de HETNA CNC: publicaciones, comisiones, pagos, impuestos, envíos, devoluciones, datos personales y baja.",
}

export default function TerminosVendedores() {
  return (
    <PaginaInfo
      etiqueta="Legal"
      titulo="Términos para vendedores"
      resumen="Las reglas para vender productos y servicios en HETNA CNC."
    >
      <ContratoPublico
        tipo="taller"
        aviso={<AvisoCambio />}
        anexos={[{ id: "tarifas", titulo: "Anexo A. Lista de precios y comisiones", contenido: <TablaTarifas /> }]}
      />
    </PaginaInfo>
  )
}

async function AvisoCambio() {
  return (
    <p className="rounded-xl border border-[#F2D3B3] bg-[#FFF6EC] p-4 text-sm">
      <strong><TS>¿Ya vendías en HETNA?</TS></strong> <TS>La versión que aceptaste sigue valiendo hasta un día antes del</TS>{" "}
      {await fechaContrato(CONTRATOS.taller.exigible!)}. <TS>Desde ese día, para publicar y cotizar necesitas aceptar ésta en tu panel, en Activa tu cuenta.</TS>
    </p>
  )
}

// Título y descripción en el idioma de la página (src/i18n/servidor.ts)
export async function generateMetadata() {
  return metaEnIdioma(metadataEs)
}
