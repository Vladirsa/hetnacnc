import { metaEnIdioma } from "@/i18n/servidor"
import { TS } from "@/i18n/TS"
import type { Metadata } from "next"

import { MisContratos } from "@/components/hetna/cuenta/MisContratos"
import { FormFiscal } from "@/components/hetna/cuenta/Facturacion"
import { TuNegocio } from "@/components/hetna/cuenta/TuNegocio"
import { WhatsappCuenta } from "@/components/hetna/cuenta/WhatsappCuenta"
import { LoginForm } from "@/components/molecules/LoginForm/LoginForm"
import { ProfileDetails } from "@/components/molecules/ProfileDetails/ProfileDetails"
import { UserNavigation } from "@/components/molecules/UserNavigation/UserNavigation"
import { ProfilePassword } from "@/components/molecules/ProfileDetails/ProfilePassword"
import { leerFiscal } from "@/lib/cuenta/facturas"
import { retrieveCustomer } from "@/lib/data/customer"

const metadataEs: Metadata = {
  title: "Datos y contraseña",
  robots: { index: false, follow: false },
}

export default async function DatosCuenta() {
  const user = await retrieveCustomer()

  if (!user) return <LoginForm />
  const fiscal = await leerFiscal()

  return (
    <main className="container pb-16" data-testid="profile-settings-page">
      <div className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-4 md:gap-8">
        <UserNavigation />
        <div className="flex min-w-0 flex-col gap-6 md:col-span-3" data-testid="profile-settings-container">
          <div>
            <h1 className="m-0 text-[26px] font-extrabold text-[#142033]"><TS>Datos y contraseña</TS></h1>
            <p className="m-0 mt-1 text-[14.5px] text-[#6B6A63]"><TS>Tus datos de contacto, tu contraseña y los datos para que los talleres te facturen.</TS></p>
          </div>
          <ProfileDetails user={user} />
          <WhatsappCuenta telefono={user.phone} />
          <TuNegocio inicial={String((user.metadata as Record<string, unknown> | null)?.giro || "")} />
          <ProfilePassword user={user} />
          <section id="fiscal" className="scroll-mt-28 rounded-[16px] bg-white/80 shadow-[0_8px_24px_-12px_rgba(20,32,51,0.18)] ring-1 ring-[#142033]/5 backdrop-blur-md p-5 sm:p-6">
            <h2 className="m-0 text-[19px] font-bold text-[#142033]"><TS>Datos fiscales</TS></h2>
            <p className="m-0 mb-4 mt-1 text-[14px] text-[#6B6A63]">
              <TS>Guárdalos una vez y pide factura (CFDI) desde cada pedido. Cada taller emite la factura de lo que te vendió.</TS>
            </p>
            {fiscal ? (
              <FormFiscal inicial={fiscal.fiscal} regimenes={fiscal.regimenes} usos={fiscal.usos} />
            ) : (
              <p className="m-0 text-[14px] text-[#B3261E]"><TS>No pudimos cargar tus datos fiscales. Recarga la página.</TS></p>
            )}
          </section>
          <MisContratos />
        </div>
      </div>
    </main>
  )
}

// Título y descripción en el idioma de la página (src/i18n/servidor.ts)
export async function generateMetadata() {
  return metaEnIdioma(metadataEs)
}
