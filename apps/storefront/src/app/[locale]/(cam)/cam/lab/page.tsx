import { metaEnIdioma } from "@/i18n/servidor"
import { TS } from "@/i18n/TS"
import type { Metadata } from "next"

import { MarcoLaboratorio } from "@/components/hetna/cam/lab/MarcoLaboratorio"
import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"
import { listarServiciosCam } from "@/lib/data/cam"
import { obtenerTipoCambio } from "@/lib/moneda/tipo-cambio"
import { esLocaleUsd, soloUsd } from "@/lib/moneda/formato"

const metadataEs: Metadata = {
  alternates: { canonical: "https://hetnacnc.com/mx/cam/lab" },
  title: "CAM Studio 3D: 3, 4 y 5 ejes",
  description:
    "Sube tu STL, OBJ o STEP, configura tu máquina y genera trayectorias de 3, 4 y 5 ejes con anticolisión, simulación y G-code para Mach3, LinuxCNC, GRBL, Fanuc y más.",
}

// Con el código de moneda ("MXN 450", "USD 100"): con "$" solo no se sabía si eran pesos o dólares (ronda 3)
const pesos = (n: number, moneda: string) =>
  new Intl.NumberFormat("es-MX", { style: "currency", currency: moneda.toUpperCase(), currencyDisplay: "code", maximumFractionDigits: 0 }).format(n)

// Sin guardia de sesión: el laboratorio se prueba gratis. La cuenta se pide
// hasta pagar, igual que cualquier otra compra. El laboratorio llena la
// pantalla; los precios se abren en un panel flotante (sin JavaScript).
export default async function CamStudio3D({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params
  const servicios = await listarServiciosCam(locale)
  const tc = esLocaleUsd(locale) ? await obtenerTipoCambio() : null
  const desde = (n: number, moneda: string) => {
    const u = moneda.toUpperCase() === "MXN" ? soloUsd(n, locale, tc) : null
    return u ? `${u} USD (≈ ${pesos(n, moneda)})` : pesos(n, moneda)
  }

  return (
    <div className="relative">
      <MarcoLaboratorio
        locale={locale}
        publishableKey={process.env.NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY || ""}
        pantallaCompleta
      />
      {/* Ronda 21 (irene, sam): abajo tapaba «Copiar» del G-code y las coordenadas X; va arriba a la derecha */}
      <details className="group absolute top-16 right-3 z-20 sm:top-auto sm:left-auto sm:bottom-4 sm:right-4 max-w-[min(420px,calc(100vw-2rem))] text-white">
        <summary className="sm:ml-auto flex w-fit cursor-pointer list-none items-center gap-2 rounded-full bg-[#C2560A] px-3 py-2 text-[13px] sm:px-4 font-bold shadow-lg hover:bg-[#A84A08] [&::-webkit-details-marker]:hidden">
          {/* Ronda 17 (sam): en el celular el botón tapaba el valor Z y el aviso de descarga; ahí sólo va «$» */}
          <span className="group-open:hidden sm:hidden" aria-hidden="true">$</span>
          <span className="sr-only group-open:hidden sm:not-sr-only"><TS>Precios del servicio</TS></span>
          <span className="hidden group-open:inline"><TS>Cerrar precios</TS></span>
        </summary>
        <div className="mb-2 max-h-[60vh] overflow-y-auto rounded-[14px] border border-[#2B3648] bg-[#111722] p-4 shadow-2xl">
          <p className="m-0 text-[13px] leading-relaxed text-[#C9D2E0]">
            <TS>Prueba gratis. Cuando la trayectoria te convenza, pide el programa listo para tu controlador. El nivel
            (Básica, Media o Alta) se asigna solo, según el tiempo de mecanizado. Se entrega en tu cuenta.</TS>
          </p>
          {servicios.length > 0 ? (
            <ul className="mt-3 flex flex-col gap-2 p-0">
              {servicios.map((s) => (
                <li key={s.handle} className="list-none rounded-[10px] bg-[#1C2431] p-3">
                  <div className="flex items-baseline justify-between gap-3">
                    <b className="text-[14px]"><TS>{s.titulo}</TS></b>
                    <span className="shrink-0 text-[14px] font-bold text-[#F28A3C]">
                      <TS>{s.desde !== null ? `Desde ${desde(s.desde, s.moneda)}` : "Cotización"}</TS>
                    </span>
                  </div>
                  {s.subtitulo && <p className="m-0 text-[12px] text-[#8A97AB]"><TS>{s.subtitulo}</TS></p>}
                </li>
              ))}
            </ul>
          ) : null}
          <p className="mb-0 mt-3 rounded-[8px] border border-[#6a3a14] bg-[#2a1a0c] px-3 py-2 text-[12px] leading-relaxed text-[#F6C79B]">
            <TS>La simulación es de referencia: prueba todo programa en vacío y con avance reducido antes de cortar.</TS>
          </p>
          <p className="mb-0 mt-3 text-[12.5px] text-[#8A97AB]">
            <TS>¿Ya pagaste?</TS><TS>{" "}</TS>
            <LocalizedClientLink href="/user/cam" className="font-semibold text-[#F28A3C] underline">
              <TS>Mira tus trabajos CAM</TS>
            </LocalizedClientLink>
          </p>
        </div>
      </details>
    </div>
  )
}

// Título y descripción en el idioma de la página (src/i18n/servidor.ts)
export async function generateMetadata() {
  return metaEnIdioma(metadataEs)
}
