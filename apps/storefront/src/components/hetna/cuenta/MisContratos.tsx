import { TS } from "@/i18n/TS"
import { idiomaServidor } from "@/i18n/servidor"
import { llamarContrato } from "@/lib/hetna/legal/aceptar"

type Contrato = { folio: string; version: string; aceptado: string; origen: string; referencia: string | null }
const ORIGEN: Record<string, string> = { registro: "Al crear tu cuenta", compra: "Al pagar", solicitud: "Al enviar tu solicitud" }

/** Constancias de los Términos y condiciones que aceptó el cliente. */
export async function MisContratos() {
  const r = await llamarContrato("").catch(() => null)
  const contratos: Contrato[] = r?.ok ? (await r.json().catch(() => ({}))).contratos || [] : []
  if (!contratos.length) return null
  const fecha = new Intl.DateTimeFormat((await idiomaServidor()) === "en" ? "en-US" : "es-MX", { dateStyle: "long", timeStyle: "short", timeZone: "America/Mexico_City" })
  return (
    <section id="contratos" className="scroll-mt-28 rounded-[16px] bg-white/80 p-5 shadow-[0_8px_24px_-12px_rgba(20,32,51,0.18)] ring-1 ring-[#142033]/5 backdrop-blur-md sm:p-6">
      <h2 className="m-0 text-[19px] font-bold text-[#142033]"><TS>Contratos que aceptaste</TS></h2>
      <p className="m-0 mb-3 mt-1 text-[14px] text-[#6B6A63]">
        <TS>Tu constancia en PDF, con el texto completo de los Términos y condiciones como estaban ese día.</TS>
      </p>
      <ul className="m-0 max-h-[340px] list-none divide-y divide-[#E7E4DC] overflow-y-auto p-0">
        {contratos.map((c) => (
          <li key={c.folio} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-3 text-[14px]">
            <span className="min-w-0">
              <span className="font-semibold text-[#142033]">{c.folio}</span>
              <span className="text-[#6B6A63]"> · <TS>versión</TS> {c.version} · {fecha.format(new Date(c.aceptado))}</span>
              <span className="block text-[#6B6A63]"><TS>{ORIGEN[c.origen] || "En la plataforma"}</TS>{c.referencia && !c.referencia.startsWith("cart_") ? ` · ${c.referencia.replace(/ \(cart_.*\)$/, "")}` : ""}</span>
            </span>
            <a href={`/api/contrato/constancia?folio=${c.folio}`} className="inline-flex min-h-[44px] items-center font-semibold text-[#B34D07] hover:underline"><TS>Descargar PDF</TS></a>
          </li>
        ))}
      </ul>
    </section>
  )
}
