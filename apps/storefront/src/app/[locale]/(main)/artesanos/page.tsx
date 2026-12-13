// /mx/artesanos — Artesanos y oficios en HETNA (pedido de Vlado, 2 dic 2026).
// Dos caras de la misma persona:
//   1. Vende: artesanías al menudeo y trabajos de su oficio (carpintería,
//      herrería, talla, albañilería, torno…). Recibe solicitudes de su oficio.
//   2. Compra: necesita cortes CNC y diseños para su oficio pero no tiene la
//      máquina; aquí la consigue con los talleres de la red.
// Sin cifras ni testimonios inventados: el directorio sale de los perfiles reales.
import { metaEnIdioma } from "@/i18n/servidor"
import { TS } from "@/i18n/TS"
import type { Metadata } from "next"

import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"
import { slug } from "@/lib/hetna/explorar"
import { OFICIOS, SERVICIOS_OFICIO } from "@/lib/hetna/oficios"
import { listarTalleres, ubicacion } from "@/lib/hetna/talleres"

export const revalidate = 300

const metadataEs: Metadata = {
  alternates: { canonical: "https://hetnacnc.com/mx/artesanos" },
  title: "Artesanos y oficios: carpinteros, herreros, talladores y más",
  description:
    "Compra artesanías y contrata carpintería, herrería, talla en madera, albañilería o torno con artesanos de México. Si tienes un oficio, vende aquí y consigue cortes CNC sin comprar la máquina.",
}

export async function generateMetadata(): Promise<Metadata> {
  return metaEnIdioma(metadataEs)
}

const QUE_CNC: { oficio: string; usa: string }[] = [
  { oficio: "Carpintero y ebanista", usa: "Piezas cortadas a medida, plantillas, ensambles y grabados en madera" },
  { oficio: "Herrero y forja", usa: "Placas, celosías y piezas de acero cortadas con plasma o láser" },
  { oficio: "Tallador y artesano", usa: "Desbaste en router para terminar a mano, relieves y grabados" },
  { oficio: "Albañil y cantero", usa: "Plantillas, letreros y celosías decorativas para obra" },
  { oficio: "Maquinista", usa: "Piezas que salen más rápido en CNC y diseños CAD/CAM" },
  { oficio: "Diseñador gráfico", usa: "Tus vectores se vuelven piezas: logos, letreros y patrones cortados o grabados" },
]

export default async function ArtesanosPage() {
  const talleres = await listarTalleres()
  const artesanos = talleres
    .filter((t) => t.perfil.tipo_cuenta === "artesano" || (t.perfil.oficios?.length ?? 0) > 0)
    .sort((a, b) => Number(b.verificado) - Number(a.verificado) || a.nombre.localeCompare(b.nombre, "es"))

  return (
    <main className="w-full bg-[#FFFFFF] text-[#1B1B18]">
      <section className="bg-[#3B2412] px-4 py-10 text-white lg:px-16 lg:py-14">
        <div className="mx-auto max-w-[1100px]">
          <p className="m-0 text-[13px] font-semibold uppercase tracking-[0.08em] text-[#F2C49B]"><TS>Artesanos y oficios</TS></p>
          <h1 className="font-display m-0 mt-2 text-[28px] font-bold leading-[1.1] tracking-[-0.015em] md:text-[40px]">
            <TS>Hecho a mano, con la ayuda de la máquina</TS>
          </h1>
          <p className="m-0 mt-3 max-w-[680px] text-[15.5px] leading-relaxed text-[#EADBC8] md:text-[17px]">
            <TS>Compra artesanías y contrata carpintería, herrería, talla, albañilería o torno con artesanos de México. Y si tienes un oficio, vende aquí tus piezas y servicios, y consigue cortes CNC y diseños sin comprar la máquina.</TS>
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <LocalizedClientLink href="/cotizar" className="rounded-[12px] bg-[#C2560A] px-5 py-3 text-[15px] font-bold text-white hover:bg-[#A84A08]">
              <TS>Pedir un trabajo de oficio</TS>
            </LocalizedClientLink>
            <LocalizedClientLink href="/talleres/unete" className="rounded-[12px] border border-white/60 px-5 py-3 text-[15px] font-semibold text-white hover:bg-white/10">
              <TS>Soy artesano: quiero vender</TS>
            </LocalizedClientLink>
          </div>
        </div>
      </section>

      <section className="px-4 py-8 lg:px-16">
        <div className="mx-auto max-w-[1100px]">
          <h2 className="font-display m-0 text-[22px] font-bold text-[#142033]"><TS>Busca por oficio</TS></h2>
          <ul className="m-0 mt-3 flex list-none flex-wrap gap-2 p-0">
            {/* Ronda 17: «Artesanías» llevaba a Talleres con 0 resultados. Sólo se
                enlazan los oficios que algún taller tiene; los demás se muestran sin liga. */}
            {OFICIOS.map((o) => {
              const hay = talleres.some((t) => (t.perfil.oficios || []).some((x) => slug(x) === slug(o)))
              return !hay ? (
                <li key={o}>
                  <span className="inline-flex min-h-[44px] items-center rounded-full border border-dashed border-[#E2CDB4] px-3.5 text-[13.5px] text-[#8A7A66]" title="Aún sin artesanos de este oficio">
                    <TS>{o}</TS> <TS>· pronto</TS>
                  </span>
                </li>
              ) : (
              <li key={o}>
                <LocalizedClientLink
                  href={`/categories?tipo=talleres&oficio=${slug(o)}`}
                  className="inline-flex min-h-[44px] items-center rounded-full border border-[#E2CDB4] bg-white px-3.5 text-[13.5px] font-semibold text-[#7A4A1E] hover:border-[#C2560A]"
                >
                  <TS>{o}</TS>
                </LocalizedClientLink>
              </li>
              )
            })}
          </ul>
        </div>
      </section>

      <section className="px-4 pb-8 lg:px-16">
        <div className="mx-auto max-w-[1100px]">
          <h2 className="font-display m-0 text-[22px] font-bold text-[#142033]"><TS>Artesanos en HETNA</TS></h2>
          {artesanos.length === 0 ? (
            <div className="mt-3 rounded-[16px] border border-dashed border-[#D9C3A8] bg-white p-6">
              <p className="m-0 text-[15px] text-[#4A4A44]">
                <TS>Estamos sumando a los primeros artesanos. Si tienes un oficio, registra tu perfil y sé de los primeros en aparecer aquí.</TS>
              </p>
              <LocalizedClientLink href="/talleres/unete" className="mt-3 inline-block font-semibold text-[#B34D07] hover:underline">
                <TS>Registrar mi perfil →</TS>
              </LocalizedClientLink>
              {/* Ronda 14: quien llega a comprar no se queda sin salida */}
              <p className="m-0 mt-4 text-[15px] text-[#4A4A44]"><TS>¿Buscas regalos grabados o personalizados? Mientras llegan los artesanos, ya hay piezas que puedes personalizar en la tienda.</TS></p>
              <div className="mt-2 flex flex-wrap gap-3">
                <LocalizedClientLink href="/categories?query=personalizado&tipo=productos" className="inline-flex min-h-[44px] items-center rounded-[10px] bg-[#C2560A] px-4 font-bold text-white"><TS>Ver productos personalizables</TS></LocalizedClientLink>
                <LocalizedClientLink href="/cotizar?servicio=Corte%20l%C3%A1ser" className="inline-flex min-h-[44px] items-center rounded-[10px] border border-[#142033] px-4 font-semibold text-[#142033]"><TS>Cotizar un grabado a la medida</TS></LocalizedClientLink>
              </div>
            </div>
          ) : (
            <ul className="m-0 mt-3 grid list-none grid-cols-1 gap-3 p-0 sm:grid-cols-2 lg:grid-cols-3">
              {artesanos.map((t) => (
                <li key={t.id}>
                  <LocalizedClientLink href={`/talleres/${t.handle}`} className="block h-full rounded-[16px] border border-[#E7E4DC] bg-white p-4 hover:border-[#C2560A]">
                    <span className="block text-[16px] font-bold text-[#142033]"><TS>{t.nombre}</TS></span>
                    {ubicacion(t.perfil) && <span className="block text-[13px] text-[#6B6A63]"><TS>{ubicacion(t.perfil)}</TS></span>}
                    <span className="mt-2 flex flex-wrap gap-1">
                      {(t.perfil.oficios || []).slice(0, 4).map((o) => (
                        <span key={o} className="rounded-full bg-[#FBF5EC] px-2.5 py-0.5 text-[12px] font-semibold text-[#7A4A1E] ring-1 ring-[#E2CDB4]"><TS>{o}</TS></span>
                      ))}
                    </span>
                  </LocalizedClientLink>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      <section className="px-4 pb-8 lg:px-16">
        <div className="mx-auto max-w-[1100px] rounded-[20px] border border-[#E7E4DC] bg-white p-6 md:p-8">
          <h2 className="font-display m-0 text-[22px] font-bold text-[#142033]"><TS>Tu oficio, con CNC y sin comprar la máquina</TS></h2>
          <p className="m-0 mt-1 text-[14.5px] text-[#6B6A63]"><TS>Los talleres de la red te cortan, graban o maquinan lo que necesitas; tú terminas la pieza a mano.</TS></p>
          <ul className="m-0 mt-4 grid list-none grid-cols-1 gap-3 p-0 md:grid-cols-2">
            {QUE_CNC.map((q) => (
              <li key={q.oficio} className="rounded-[12px] bg-[#FFFFFF] p-4">
                <span className="block text-[15px] font-bold text-[#142033]"><TS>{q.oficio}</TS></span>
                <span className="block text-[13.5px] text-[#4A4A44]"><TS>{q.usa}</TS></span>
              </li>
            ))}
          </ul>
          <div className="mt-5 flex flex-wrap gap-3">
            <LocalizedClientLink href="/cotizar" className="rounded-[12px] bg-[#142033] px-5 py-3 text-[14.5px] font-bold text-white">
              <TS>Cotizar un corte CNC</TS>
            </LocalizedClientLink>
            <LocalizedClientLink href="/categories?tipo=disenos" className="rounded-[12px] border border-[#142033] px-5 py-3 text-[14.5px] font-semibold text-[#142033]">
              <TS>Ver diseños DXF y STL</TS>
            </LocalizedClientLink>
          </div>
        </div>
      </section>

      <section className="px-4 pb-14 lg:px-16">
        <div className="mx-auto max-w-[1100px]">
          <h2 className="font-display m-0 text-[22px] font-bold text-[#142033]"><TS>Si tienes un oficio, en HETNA puedes</TS></h2>
          <ul className="m-0 mt-3 grid list-none grid-cols-1 gap-3 p-0 md:grid-cols-3">
            <li className="rounded-[16px] border border-[#E7E4DC] bg-white p-5">
              <span className="block text-[15.5px] font-bold"><TS>Vender tus piezas</TS></span>
              <span className="mt-1 block text-[13.5px] text-[#4A4A44]"><TS>Publica tus artesanías y productos con precio y envío, como cualquier vendedor de la tienda.</TS></span>
            </li>
            <li className="rounded-[16px] border border-[#E7E4DC] bg-white p-5">
              <span className="block text-[15.5px] font-bold"><TS>Recibir trabajos de tu oficio</TS></span>
              <span className="mt-1 block text-[13.5px] text-[#4A4A44]">
                <TS>Los clientes piden en el cotizador:</TS> <TS>{SERVICIOS_OFICIO.slice(0, 5).join(", ")}</TS><TS>… y la solicitud te llega si lo marcaste en tu perfil.</TS>
              </span>
            </li>
            <li className="rounded-[16px] border border-[#E7E4DC] bg-white p-5">
              <span className="block text-[15.5px] font-bold"><TS>Fabricar con CNC</TS></span>
              <span className="mt-1 block text-[13.5px] text-[#4A4A44]"><TS>Pide cortes y grabados a los talleres de la red o compra diseños listos para tu trabajo.</TS></span>
            </li>
          </ul>
          <LocalizedClientLink href="/talleres/unete" className="mt-5 inline-block rounded-[12px] bg-[#C2560A] px-5 py-3 text-[15px] font-bold text-white hover:bg-[#A84A08]">
            <TS>Registrar mi perfil de artesano</TS>
          </LocalizedClientLink>
        </div>
      </section>
    </main>
  )
}
