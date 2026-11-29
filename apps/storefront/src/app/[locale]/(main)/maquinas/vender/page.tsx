// /mx/maquinas/vender — para distribuidores, importadores y talleres que fabrican
// máquinas: cómo publicar en el catálogo de maquinaria, qué cuesta y a dónde entrar.
import { metaEnIdioma } from "@/i18n/servidor"
import { TS } from "@/i18n/TS"
import type { Metadata } from "next"

import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"

const metadataEs: Metadata = {
  title: "Vende tus máquinas CNC en HETNA: distribuidores y fabricantes",
  description: "Publica routers, láseres, plasmas e impresoras 3D frente a talleres de todo México. Ficha técnica, comparador y pago protegido. Publicar es gratis; sólo pagas comisión cuando vendes.",
  alternates: { canonical: "https://hetnacnc.com/mx/maquinas/vender" },
}
export async function generateMetadata() {
  return metaEnIdioma(metadataEs)
}

const PASOS = [
  ["Crea tu cuenta de vendedor", "Con los datos de tu empresa (RFC, razón social, ciudad y sitio web). Si ya vendes en HETNA, usa la misma cuenta."],
  ["Sube tus máquinas", "En tu panel, en «Mis máquinas»: eliges el tipo y llenas su ficha técnica guiada, o subes muchas de golpe con la plantilla de Excel."],
  ["Si el modelo ya existe, sólo pones tu oferta", "Tu precio, entrega, garantía e instalación aparecen junto a los de otros vendedores del mismo modelo."],
  ["Revisamos y publicamos", "Revisamos campos obligatorios y fotos (mínimo 4, fondo blanco) y la publicamos en menos de 24 horas hábiles."],
  ["Vendes o te piden cotización", "El cliente compra en línea con pago protegido o te manda una solicitud de cotización que te llega por correo."],
] as const

export default function VenderMaquinas() {
  return (
    <main className="w-full bg-[#FAF9F6]">
      <div className="mx-auto w-full max-w-[980px] px-4 py-8 lg:px-6">
        <header className="rounded-3xl bg-[#142033] p-7 text-white sm:p-10">
          <p className="m-0 text-[13px] font-bold uppercase tracking-wider text-[#FF9F57]"><TS>Para distribuidores y fabricantes</TS></p>
          <h1 className="font-display mt-2 text-[30px] font-bold leading-tight sm:text-[38px]"><TS>Vende tus máquinas CNC frente a talleres de todo México</TS></h1>
          <p className="mt-3 max-w-[720px] text-[16px] text-white/85">
            <TS>Distribuidores e importadores, y también talleres que fabrican sus propios routers, plasmas o láseres. Cada máquina con su ficha técnica, filtros y comparador; las fabricadas en México llevan la etiqueta «Fabricado en México» y compiten en la misma comparación que las importadas.</TS>
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <LocalizedClientLink href="/talleres/unete?origen=maquinas" className="rounded-xl bg-[#C2560A] px-5 py-3 text-[15px] font-bold text-white hover:bg-[#A44708]"><TS>Crear mi cuenta de vendedor</TS></LocalizedClientLink>
            <a href="/seller/maquinas" className="rounded-xl border border-white/40 px-5 py-3 text-[15px] font-bold text-white hover:bg-white/10"><TS>Ya tengo cuenta: subir máquinas</TS></a>
          </div>
        </header>

        <section className="mt-8 grid gap-4 sm:grid-cols-3">
          {[
            ["Publicar es gratis", "Sin cuota mensual ni costo por máquina publicada."],
            ["1 % tus primeros meses", "Comisión de bienvenida en cada venta en línea (6 meses si eres fundador, 3 los demás). Después, 5 %."],
            ["Cotizaciones sin costo", "Las solicitudes de «Cotizar con este vendedor» te llegan por correo, directo del cliente."],
          ].map(([t, d]) => (
            <div key={t} className="rounded-2xl border border-[#E7E4DC] bg-white p-5">
              <p className="m-0 text-[16px] font-bold text-[#142033]"><TS>{t}</TS></p>
              <p className="mt-1.5 text-[14px] text-[#40403A]"><TS>{d}</TS></p>
            </div>
          ))}
        </section>

        <section className="mt-8 rounded-2xl border border-[#E7E4DC] bg-white p-6">
          <h2 className="font-display m-0 text-[22px] font-bold text-[#142033]"><TS>Cómo funciona</TS></h2>
          <ol className="mt-4 flex list-none flex-col gap-4 p-0">
            {PASOS.map(([t, d], i) => (
              <li key={t} className="flex gap-3">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#FFF4EB] font-bold text-[#B34D07]">{i + 1}</span>
                <div>
                  <p className="m-0 text-[15.5px] font-bold text-[#142033]"><TS>{t}</TS></p>
                  <p className="m-0 mt-0.5 text-[14px] text-[#40403A]"><TS>{d}</TS></p>
                </div>
              </li>
            ))}
          </ol>
        </section>

        <section className="mt-8 grid gap-4 rounded-2xl bg-[#FFF4EB] p-6 sm:grid-cols-[1fr_auto] sm:items-center">
          <div>
            <h2 className="font-display m-0 text-[20px] font-bold text-[#142033]"><TS>¿Tienes tu lista de precios en Excel?</TS></h2>
            <p className="mt-1.5 text-[14.5px] text-[#40403A]"><TS>Baja la plantilla (una hoja por tipo de máquina, con listas para elegir) y súbela desde tu panel. Si prefieres, mándanos tu catálogo a contacto@hetnacnc.com y te ayudamos a subirlo.</TS></p>
          </div>
          <a href="/api/pub/maquinas-plantilla" className="rounded-xl bg-[#142033] px-5 py-3 text-center text-[15px] font-bold text-white"><TS>Bajar la plantilla de Excel</TS></a>
        </section>
      </div>
    </main>
  )
}
