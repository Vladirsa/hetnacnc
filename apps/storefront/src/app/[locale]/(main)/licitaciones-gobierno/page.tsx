import { TS } from "@/i18n/TS"
import { metaEnIdioma } from "@/i18n/servidor"
import { PestanasLicitaciones } from "@/components/hetna/licitaciones/PestanasLicitaciones"
import { licitacionesDeGobierno } from "@/lib/licitaciones-gobierno/licitaciones-gobierno"
import { EMPRESA, ligaWhatsApp } from "@/lib/hetna/empresa"
import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"

const VENDOR_URL = (process.env.NEXT_PUBLIC_VENDOR_PANEL_URL || "https://hetnacnc.com/seller").replace(/\/$/, "")

const metadataEs = {
  title: "Licitaciones de gobierno para talleres CNC",
  description:
    "Licitaciones y contratos abiertos del gobierno de México para talleres de CNC, láser, plasma y metal-mecánica. Lista gratis, actualizada todos los días.",
}

export async function generateMetadata() {
  return metaEnIdioma(metadataEs)
}

function formatoMonto(monto: string | number | null, moneda: string | null) {
  const n = monto != null ? Number(monto) : null
  if (!n || Number.isNaN(n)) return null
  try {
    return new Intl.NumberFormat("es-MX", { style: "currency", currency: moneda || "MXN", maximumFractionDigits: 0 }).format(n)
  } catch {
    return `${n.toLocaleString("es-MX")} ${moneda || ""}`
  }
}

function formatoFecha(iso: string | null) {
  if (!iso) return null
  try {
    return new Intl.DateTimeFormat("es-MX", { day: "2-digit", month: "short", year: "numeric" }).format(new Date(iso))
  } catch {
    return null
  }
}

export default async function LicitacionesGobiernoPage() {
  const licitaciones = await licitacionesDeGobierno()

  return (
    <div className="min-h-screen bg-[#FFFFFF]">
      <div className="mx-auto max-w-5xl px-6 pt-4">
        <PestanasLicitaciones actual="gobierno" />
      </div>
      <header className="bg-[#142033] text-white">
        <div className="mx-auto max-w-5xl px-6 py-14">
          <p className="text-sm font-medium uppercase tracking-wide text-[#C2560A]">
            <TS>Oportunidades de negocio</TS>
          </p>
          <h1 className="mt-2 text-3xl font-semibold sm:text-4xl">
            <TS>Licitaciones de gobierno para tu taller CNC</TS>
          </h1>
          <p className="mt-4 max-w-2xl text-[#C9CCD6]">
            <TS>
              Juntamos todos los días las licitaciones públicas del gobierno de México que le sirven a un taller de
              router CNC, láser, plasma, torno o fabricación metálica. Ver la lista es gratis para cualquiera.
            </TS>
          </p>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-6 py-10">
        {licitaciones.length === 0 ? (
          <div className="rounded-xl border border-[#E7E4DC] bg-white p-10 text-center">
            <p className="text-[#40403A]">
              <TS>Por el momento no hay licitaciones abiertas del giro CNC. Vuelve a revisar pronto — la lista se actualiza todos los días.</TS>
            </p>
            {/* Ronda 14: la lista vacía no tenía salida, y nada para quien compra */}
            <p className="mt-4 text-[#40403A]"><TS>¿Compras para una dependencia o empresa y necesitas piezas por volumen? Pide propuestas a los talleres con tu plano y factura (CFDI).</TS></p>
            <LocalizedClientLink href="/cotizar?necesidad=Producci%C3%B3n%20por%20volumen" className="mt-3 inline-flex min-h-[44px] items-center rounded-lg bg-[#C2560A] px-5 font-bold text-white"><TS>Cotizar piezas por volumen</TS></LocalizedClientLink>
            {/* Ronda 15: contacto B2B para compradores, con los datos de EMPRESA */}
            <div className="mt-6 border-t border-[#E7E4DC] pt-5 text-[14px] text-[#40403A]">
              <p className="font-semibold"><TS>Compras de empresa o gobierno: habla con nosotros</TS></p>
              <p className="contacto-toque mt-2 flex flex-wrap justify-center gap-x-4 gap-y-1">
                <a href={ligaWhatsApp("Hola, compro piezas CNC para una empresa/dependencia")} className="text-[#B34D07] underline">WhatsApp {EMPRESA.whatsappVisible}</a>
                <a href={`mailto:${EMPRESA.correo}`} className="text-[#B34D07] underline">{EMPRESA.correo}</a>
                <a href={`tel:+${EMPRESA.telefono}`} className="text-[#B34D07] underline">{EMPRESA.telefonoVisible}</a>
              </p>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {licitaciones.map((lic) => {
              const monto = formatoMonto(lic.monto, lic.moneda)
              const limite = formatoFecha(lic.fecha_limite)
              return (
                <article key={lic.id} className="rounded-xl border border-[#E7E4DC] bg-white p-6">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <h2 className="text-lg font-semibold text-[#142033]">{lic.titulo}</h2>
                    {monto && (
                      <span className="shrink-0 rounded-full bg-[#FAF2EC] px-3 py-1 text-sm font-medium text-[#C2560A]">
                        {monto}
                      </span>
                    )}
                  </div>
                  {lic.dependencia && <p className="mt-1 text-sm text-[#6B675C]">{lic.dependencia}</p>}
                  {lic.descripcion && <p className="mt-3 line-clamp-3 text-sm text-[#40403A]">{lic.descripcion}</p>}
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#E7E4DC] pt-4">
                    <span className="text-xs text-[#6B675C]">
                      {limite ? (
                        <>
                          <TS>Cierra</TS>: {limite}
                        </>
                      ) : (
                        <TS>Sin fecha límite publicada</TS>
                      )}
                    </span>
                    <div className="flex items-center gap-3">
                      {lic.url_fuente && (
                        <a
                          href={lic.url_fuente}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-sm font-medium text-[#142033] underline underline-offset-2"
                        >
                          <TS>Ver ficha oficial</TS>
                        </a>
                      )}
                      <a
                        href={`${VENDOR_URL}/licitaciones-gobierno`}
                        className="rounded-lg bg-[#C2560A] px-4 py-2 text-sm font-medium text-white"
                      >
                        <TS>Quiero participar</TS>
                      </a>
                    </div>
                  </div>
                </article>
              )
            })}
          </div>
        )}

        <div className="mt-10 rounded-xl border border-[#E7E4DC] bg-white p-6 text-sm text-[#6B675C]">
          <p>
            <TS>
              Ver esta lista es gratis para cualquiera. Para participar — que HETNA te ayude a armar tu propuesta — tu
              taller necesita el plan Taller o uno superior; entra a tu panel de taller para hacerlo.
            </TS>
          </p>
        </div>
      </main>
    </div>
  )
}
