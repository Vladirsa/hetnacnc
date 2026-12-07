// Barra de avance de la compra (diseño del checkout, 7 dic 2026): Dirección →
// Envío → Pago, con color según cómo va el carrito. Verde = listo, naranja =
// lo que sigue, gris = todavía no. La página es una sola (estilo AliExpress), así
// que esto no navega: sólo dice en qué va el cliente y lo lleva a cada bloque.
import { TS } from "@/i18n/TS"

type Estado = "listo" | "actual" | "pendiente"

export function PasosCompra({ direccion, envio, pago, soloDigital = false }: { direccion: boolean; envio: boolean; pago: boolean; soloDigital?: boolean }) {
  const pasos: { id: string; texto: string; hecho: boolean; ancla: string }[] = soloDigital
    ? [
        { id: "datos", texto: "Tus datos", hecho: direccion, ancla: "#checkout-steps" },
        { id: "pago", texto: "Pago", hecho: pago, ancla: "#pagar" },
      ]
    : [
        { id: "direccion", texto: "Dirección", hecho: direccion, ancla: "#checkout-steps" },
        { id: "envio", texto: "Envío", hecho: envio, ancla: "#envio" },
        { id: "pago", texto: "Pago", hecho: pago, ancla: "#pagar" },
      ]
  const primeroPendiente = pasos.findIndex((p) => !p.hecho)
  const estado = (i: number): Estado => (pasos[i].hecho ? "listo" : i === primeroPendiente ? "actual" : "pendiente")

  return (
    <nav aria-label="Avance de tu compra" className="mb-5 rounded-[16px] border border-[#E7E4DC] bg-white px-4 py-3 shadow-[0_1px_0_rgba(20,32,51,0.04)]">
      <ol className="m-0 flex list-none items-center gap-1.5 p-0 sm:gap-2">
        {pasos.map((p, i) => {
          const e = estado(i)
          return (
            <li key={p.id} className={`flex items-center gap-1.5 sm:gap-2 ${i < pasos.length - 1 ? "flex-1" : ""}`}>
              <a href={p.ancla} className="flex shrink-0 items-center gap-1.5 sm:gap-2" aria-current={e === "actual" ? "step" : undefined}>
                <span
                  className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[13px] font-bold ${
                    e === "listo" ? "bg-[#1E7A52] text-white" : e === "actual" ? "bg-[#C2560A] text-white ring-4 ring-[#C2560A]/15" : "bg-[#EFECE4] text-[#8A877E]"
                  }`}
                  aria-hidden="true"
                >
                  {e === "listo" ? "✓" : i + 1}
                </span>
                <span className={`whitespace-nowrap text-[13px] font-semibold sm:text-[13.5px] ${e === "pendiente" ? "text-[#8A877E]" : "text-[#142033]"}`}>
                  <TS>{p.texto}</TS>
                </span>
              </a>
              {i < pasos.length - 1 && (
                <span className={`h-[3px] min-w-[10px] flex-1 rounded-full ${p.hecho ? "bg-[#1E7A52]" : "bg-[#EFECE4]"}`} aria-hidden="true" />
              )}
            </li>
          )
        })}
      </ol>
    </nav>
  )
}

/** Franja de confianza bajo el botón de pagar: sólo lo que la tienda de verdad hace. */
export function ConfianzaCompra() {
  const items = [
    { icono: "🔒", texto: "Pago protegido", sub: "En la pasarela segura de pago" },
    { icono: "📦", texto: "Seguimiento", sub: "De tu pedido hasta que llega" },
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
