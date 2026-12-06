// Bloque de contenido para las búsquedas nacionales que dan dinero (plan SEO del
// 5 dic 2026): «servicio de corte láser» (posición 63-67), «taller cnc» (43.8) y
// «taller de maquinado cnc» (51.6). Las páginas tenían la calculadora o la lista,
// pero casi nada de texto que contestara lo que la gente busca.
//
// Qué hace: explica el servicio con las palabras de la búsqueda, dice qué mandar
// para cotizar, liga a las páginas por estado que sí tienen talleres (conteos
// reales de serviciosEstadoIndexables, nunca inventados) y cierra con preguntas
// frecuentes con su FAQPage para Google.
import { TS } from "@/i18n/TS"
import { JsonLd } from "@/components/hetna/JsonLd"
import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"
import { PAGINAS_SERVICIO, rutaServicioEstado, serviciosEstadoIndexables, type ClaveServicio } from "@/lib/seo/estados"

export type Pregunta = { p: string; r: string }

export async function ServicioNacional({
  clave,
  titulo,
  intro,
  preguntas,
  extra,
}: {
  clave: ClaveServicio
  titulo: string
  intro: string
  preguntas: Pregunta[]
  extra?: React.ReactNode
}) {
  const pag = PAGINAS_SERVICIO[clave]
  const estados = (await serviciosEstadoIndexables().catch(() => []))
    .filter((x) => x.clave === clave)
    .sort((a, b) => b.total - a.total)
    .slice(0, 16)
  return (
    <section className="mx-auto mt-10 w-full max-w-[1100px] text-[#2B2A26]" aria-label={titulo}>
      <JsonLd
        datos={{
          "@context": "https://schema.org",
          "@type": "FAQPage",
          mainEntity: preguntas.map((q) => ({ "@type": "Question", name: q.p, acceptedAnswer: { "@type": "Answer", text: q.r } })),
        }}
      />
      <h2 className="text-2xl font-extrabold text-[#142033]"><TS>{titulo}</TS></h2>
      <p className="mt-2 max-w-3xl leading-relaxed"><TS>{intro}</TS></p>

      <div className="mt-6 grid gap-6 md:grid-cols-2">
        <div className="rounded-2xl border border-[#E7E4DC] bg-white p-5">
          <h3 className="font-extrabold text-[#142033]"><TS>Qué hacen los talleres de</TS> <TS>{pag.nombre.toLowerCase()}</TS></h3>
          <p className="mt-2 text-sm leading-relaxed"><TS>{`Los talleres de la red hacen ${pag.queHacen}.`}</TS></p>
        </div>
        <div className="rounded-2xl border border-[#E7E4DC] bg-white p-5">
          <h3 className="font-extrabold text-[#142033]"><TS>Qué mandar para que te coticen bien</TS></h3>
          <ul className="mt-2 list-disc pl-5 text-sm leading-relaxed">
            {pag.enviar.map((e) => (
              <li key={e}><TS>{e}</TS></li>
            ))}
          </ul>
        </div>
      </div>

      {extra}

      {estados.length > 0 && (
        <div className="mt-6">
          <h3 className="font-extrabold text-[#142033]"><TS>{pag.nombre}</TS> <TS>por estado</TS></h3>
          <ul className="mt-3 flex flex-wrap gap-2">
            {estados.map((x) => (
              <li key={x.ciudad.estado}>
                <LocalizedClientLink
                  href={rutaServicioEstado(x.ciudad, clave)}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#D9D5C9] bg-white px-3.5 py-1.5 text-sm font-semibold text-[#142033] hover:border-[#C2560A]"
                >
                  <TS>{`${pag.nombre} en ${x.ciudad.nombre}`}</TS>
                  <span className="font-mono text-xs font-normal text-[#6B675C]"><TS>{x.total}</TS></span>
                </LocalizedClientLink>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="mt-8">
        <h3 className="text-xl font-extrabold text-[#142033]"><TS>Preguntas frecuentes</TS></h3>
        <div className="mt-3 grid gap-3">
          {preguntas.map((q) => (
            <details key={q.p} className="rounded-xl border border-[#E7E4DC] bg-white p-4 open:shadow-sm">
              <summary className="cursor-pointer font-bold text-[#142033]"><TS>{q.p}</TS></summary>
              <p className="mt-2 text-sm leading-relaxed"><TS>{q.r}</TS></p>
            </details>
          ))}
        </div>
      </div>
    </section>
  )
}
