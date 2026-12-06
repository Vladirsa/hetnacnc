import { metaEnIdioma } from "@/i18n/servidor"
import { TS } from "@/i18n/TS"
import type { Metadata } from "next"

import PaginaInfo from "@/components/hetna/PaginaInfo"
import RastrearPedido from "@/components/hetna/RastrearPedido"
import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"

// Rastrear un pedido sin cuenta (ronda 4 de pruebas, dic 2026): antes "Rastrear
// pedido" mandaba directo al inicio de sesión y quien compró como invitado no
// tenía cómo saber de su compra. Número de pedido + correo de la compra.

const metadataEs: Metadata = {
  alternates: { canonical: "https://hetnacnc.com/mx/rastrear" },
  title: "Rastrear mi pedido",
  description: "Consulta el estado de tu compra en HETNA CNC con tu número de pedido y tu correo, sin crear cuenta.",
}

export default function Rastrear() {
  return (
    <PaginaInfo etiqueta="Ayuda" titulo="Rastrear mi pedido" resumen="Escribe tu número de pedido y el correo con el que compraste. No necesitas cuenta.">
      <RastrearPedido />
      <h2><TS>¿Dónde está mi número de pedido?</TS></h2>
      <p>
        <TS>Viene en el correo de confirmación que te mandamos al pagar, junto al símbolo #. Si no lo encuentras, revisa tu carpeta de spam.</TS>
      </p>
      <h2><TS>¿Algo salió mal con tu pedido?</TS></h2>
      <p>
        <TS>Revisa</TS> <LocalizedClientLink href="/devoluciones"><TS>Devoluciones y reembolsos</TS></LocalizedClientLink>{" "}
        <TS>para saber qué procede y cómo reportarlo.</TS>
      </p>
    </PaginaInfo>
  )
}

export async function generateMetadata() {
  return metaEnIdioma(metadataEs)
}
