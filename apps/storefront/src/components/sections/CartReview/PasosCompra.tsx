// Barra de avance de la compra (diseño del checkout, 7 dic 2026): Dirección →
// Envío → Pago, con color según cómo va el carrito. Verde = listo, naranja =
// lo que sigue, gris = todavía no. La página es una sola (estilo AliExpress), así
// que esto no navega: sólo dice en qué va el cliente y lo lleva a cada bloque.
import { TS } from "@/i18n/TS"
import { PasosCompraCliente } from "./PasosCompraCliente"


export function PasosCompra(props: { direccion: boolean; envio: boolean; pago: boolean; soloDigital?: boolean }) {
  return <PasosCompraCliente {...props} />
}

/** Franja de confianza bajo el botón de pagar: sólo lo que la tienda de verdad hace. */
export function ConfianzaCompra({ soloDigital = false }: { soloDigital?: boolean }) {
  const items = [
    { icono: "🔒", texto: "Pago protegido", sub: "En la pasarela segura de pago" },
    soloDigital
      ? { icono: "⬇️", texto: "Entrega en línea", sub: "Sin envío ni dirección" }
      : { icono: "📦", texto: "Seguimiento", sub: "De tu pedido hasta que llega" },
    { icono: "💬", texto: "Ayuda por WhatsApp", sub: "Lunes a viernes, 9 a 18 h" },
  ]
  return (
    <ul className="m-0 grid list-none grid-cols-3 gap-2 p-0">
      {items.map((x) => (
        <li key={x.texto} className="rounded-[12px] border border-[#E7E4DC] bg-white px-2 py-2.5 text-center">
          <span className="block text-[18px]" aria-hidden="true">{x.icono}</span>
          <span className="block text-[12px] font-bold leading-tight text-[#142033]"><TS>{x.texto}</TS></span>
          <span className="mt-0.5 block text-[11px] leading-tight text-[#6B6A63]"><TS>{x.sub}</TS></span>
        </li>
      ))}
    </ul>
  )
}
