"use client"
// Ronda 19: barra de avance en el cliente para enterarse del pago al momento.
import { T } from "@/components/hetna/i18n/Idioma"
import { useEffect, useState } from "react"

type Estado = "listo" | "actual" | "pendiente"

export function PasosCompraCliente({ direccion: dirServidor, envio, pago: pagoServidor, soloDigital = false }: { direccion: boolean; envio: boolean; pago: boolean; soloDigital?: boolean }) {
  // Ronda 19 (Ana): con el envío ya elegido, «3 Pago» no quedaba como paso
  // actual porque la dirección del servidor llegaba atrasada. Un paso posterior
  // listo implica los anteriores. «Pago» es el último: queda como paso actual
  // (nunca con ✓) hasta que el cliente paga en la pasarela.
  const [pagoCliente, setPagoCliente] = useState(false)
  useEffect(() => {
    const oir = (e: Event) => setPagoCliente(!!(e as CustomEvent).detail)
    window.addEventListener("hetna:pago-listo", oir)
    return () => window.removeEventListener("hetna:pago-listo", oir)
  }, [])
  const pago = pagoServidor || pagoCliente
  const direccion = dirServidor || envio || pago
  const pasos: { id: string; texto: string; hecho: boolean; ancla: string }[] = soloDigital
    ? [
        { id: "datos", texto: "Tus datos", hecho: direccion, ancla: "#checkout-steps" },
        { id: "pago", texto: "Pago", hecho: false, ancla: "#pago" },
      ]
    : [
        { id: "direccion", texto: "Dirección", hecho: direccion, ancla: "#checkout-steps" },
        { id: "envio", texto: "Envío", hecho: envio, ancla: "#envio" },
        { id: "pago", texto: "Pago", hecho: false, ancla: "#pago" },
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
                    e === "listo" ? "bg-[#1E7A52] text-white" : e === "actual" ? "bg-[#C2560A] text-white ring-4 ring-[#C2560A]/15" : "bg-[#FFFFFF] text-[#8A877E]"
                  }`}
                  aria-hidden="true"
                >
                  {e === "listo" ? "✓" : i + 1}
                </span>
                <span className={`whitespace-nowrap text-[13px] font-semibold sm:text-[13.5px] ${e === "pendiente" ? "text-[#8A877E]" : "text-[#142033]"}`}>
                  <T>{p.texto}</T>
                </span>
              </a>
              {i < pasos.length - 1 && (
                <span className={`h-[3px] min-w-[10px] flex-1 rounded-full ${p.hecho ? "bg-[#1E7A52]" : "bg-[#FFFFFF]"}`} aria-hidden="true" />
              )}
            </li>
          )
        })}
      </ol>
    </nav>
  )
}

