import { metaEnIdioma } from "@/i18n/servidor"
import { TS } from "@/i18n/TS"
import type { Metadata } from "next"

import { BotonPublicar, Buscador, Pestanas } from "@/components/hetna/foro/ForoMarco"
import { ChipsSecciones, ColDerecha, ColIzquierda, Composer, Publicacion } from "@/components/hetna/foro/Feed"
import { BloqueBlog } from "@/components/hetna/foro/Blog"
import { ForoCerrado, Paginacion } from "@/components/hetna/foro/Piezas"
import { listarBlog } from "@/lib/foro/blog"
import {
  type Orden,
  POR_PAGINA,
  actividad,
  destacados,
  listaTemas,
  rankingSemanal,
  secciones,
  sesionForo,
} from "@/lib/foro/consultas"
import { SITIO } from "@/lib/foro/tipos"

type Props = {
  params: Promise<{ locale: string }>
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

const uno = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) || ""
const ORDENES: Orden[] = ["recientes", "populares", "sin-respuesta", "nuevos"]

async function generateMetadataEs({ searchParams }: Props): Promise<Metadata> {
  const q = await searchParams
  const buscar = uno(q.q)
  const indexar = !buscar && !uno(q.orden) && !uno(q.pagina)
  return {
    title: { absolute: buscar ? `${buscar} | Foro CNC México` : "Foro CNC México: router, láser, plasma y torno CNC" },
    description:
      "Comunidad CNC de México: resuelve dudas de router, láser, plasma, torno e impresión 3D, comparte tus trabajos y encuentra talleres cerca de ti.",
    alternates: { canonical: `${SITIO}/mx/foro-cnc` },
    robots: indexar ? undefined : { index: false, follow: true },
  }
}

export default async function ForoInicio({ params, searchParams }: Props) {
  const { locale } = await params
  const q = await searchParams
  const buscar = uno(q.q).slice(0, 120)
  const seccionBusqueda = uno(q.seccion)
  const orden = (ORDENES.includes(uno(q.orden) as Orden) ? uno(q.orden) : "recientes") as Orden
  const pagina = Math.max(1, parseInt(uno(q.pagina)) || 1)

  const portada = !buscar && pagina === 1
  const [lista, secs, sesion, top, semana, blog, act, sinResponder] = await Promise.all([
    listaTemas({ orden, pagina, buscar, seccion: seccionBusqueda || undefined }),
    secciones(),
    sesionForo(),
    destacados(),
    rankingSemanal(),
    portada ? listarBlog({ limit: 3 }) : Promise.resolve({ articulos: [], total: 0 }),
    portada ? actividad() : Promise.resolve(null),
    portada && orden !== "sin-respuesta" ? listaTemas({ orden: "sin-respuesta", limite: 1 }) : Promise.resolve(null),
  ])
  if (!lista || !secs) return <ForoCerrado />

  // Números de actividad: sólo los que ya no están en cero (un "0 resueltos"
  // dice "aquí no pasa nada" en vez de "aquí se resuelven cosas").
  const numeros: [number, string][] = act
    ? ([
        [act.temas, act.temas === 1 ? "tema" : "temas"],
        [act.respuestas, act.respuestas === 1 ? "respuesta" : "respuestas"],
        [act.resueltos, act.resueltos === 1 ? "problema resuelto" : "problemas resueltos"],
        [act.talleres, act.talleres === 1 ? "taller en el foro" : "talleres en el foro"],
      ] as [number, string][]).filter(([n]) => n > 0)
    : []

  const base = buscar ? `/foro-cnc?q=${encodeURIComponent(buscar)}${seccionBusqueda ? `&seccion=${seccionBusqueda}` : ""}` : "/foro-cnc"
  const baseOrden = orden === "recientes" ? base : `${base}${base.includes("?") ? "&" : "?"}orden=${orden}`

  return (
    <main className="w-full bg-[#F4F1EA]">
      <h1 className="sr-only"><TS>Foro CNC México</TS></h1>
      <div className="max-w-[1180px] mx-auto px-4 py-4 lg:py-6 grid grid-cols-1 lg:grid-cols-[230px_minmax(0,1fr)_290px] gap-4 lg:gap-5">
        <ColIzquierda secciones={secs} sesion={sesion} />

        <div className="flex flex-col gap-3 min-w-0">
          <Buscador locale={locale} valor={buscar} seccion={seccionBusqueda || undefined} />
          {/* Ronda 21 (paola): con ?seccion= se marcaba «Todo» */}
          <ChipsSecciones secciones={secs} actual={seccionBusqueda || undefined} />
          {numeros.length >= 2 && (
            <div className={`grid grid-cols-2 gap-2 ${numeros.length > 2 ? "sm:grid-cols-4" : ""}`}>
              {numeros.map(([n, t]) => (
                <div key={String(t)} className="bg-white border border-[#E7E4DC] rounded-[10px] px-3 py-2">
                  <span className="block text-[18px] font-extrabold text-[#142033]">{n}</span>
                  <span className="text-[12px] text-[#6B6A63]"><TS>{t}</TS></span>
                </div>
              ))}
            </div>
          )}
          <Composer sesion={sesion} />
          {sinResponder && sinResponder.total > 0 && (
            <a
              href="?orden=sin-respuesta"
              className="flex items-center justify-between gap-3 rounded-[12px] border border-[#F2C98F] bg-[#FFF6E8] px-4 py-3 text-[14px] text-[#5A3A12] hover:border-[#C2560A]"
            >
              <span>
                <strong>
                  {sinResponder.total} <TS>{sinResponder.total === 1 ? "pregunta espera" : "preguntas esperan"}</TS> <TS>su primera respuesta.</TS>
                </strong><TS>{" "}</TS>
                <TS>¿Sabes de esto? Responder suma puntos y lleva gente a tu perfil.</TS>
              </span>
              <span className="shrink-0 font-semibold text-[#B34D07]"><TS>Ver →</TS></span>
            </a>
          )}
          {portada && <BloqueBlog articulos={blog.articulos} />}
          {buscar ? (
            <h2 className="m-0 text-[17px] font-bold text-[#1B1B18]">
              {lista.total} <TS>{lista.total === 1 ? "resultado" : "resultados"}</TS> <TS>para “</TS><TS>{buscar}</TS>”
            </h2>
          ) : null}
          <Pestanas
            base={base}
            actual={orden}
            opciones={[
              { v: "recientes", nombre: "Recientes" },
              { v: "populares", nombre: "Populares" },
              { v: "sin-respuesta", nombre: "Sin respuesta" },
              { v: "nuevos", nombre: "Nuevos" },
            ]}
          />
          {lista.temas.length ? (
            <div className="flex flex-col gap-3">
              {lista.temas.map((t) => (
                <Publicacion key={t.id} t={t} />
              ))}
            </div>
          ) : (
            <div className="bg-white border border-dashed border-[#D9D4C8] rounded-[12px] p-8 text-center flex flex-col items-center gap-3">
              <p className="m-0 text-[15px] text-[#44433D]">
                <TS>{buscar ? "No encontramos temas con esas palabras. Pregúntalo tú y la comunidad te ayuda." : "Todavía no hay temas aquí. ¡Sé el primero en publicar!"}</TS>
              </p>
              <BotonPublicar />
              {/* Ronda 14: con 0 resultados, sugerencias para seguir buscando */}
              {buscar && (
                <div className="flex flex-wrap justify-center gap-2 pt-1">
                  <span className="w-full text-[13px] text-[#6B6A63]"><TS>Prueba con:</TS></span>
                  {["router", "láser", "G-code", "MDF", "fresas"].map((s) => (
                    <a key={s} href={`?q=${encodeURIComponent(s)}`} className="inline-flex min-h-[40px] items-center rounded-full border border-[#E7E4DC] px-3.5 text-[13.5px] text-[#142033]">{s}</a>
                  ))}
                  <a href={`/${locale}/foro-cnc`} className="inline-flex min-h-[40px] items-center px-2 text-[13.5px] font-semibold text-[#B34D07] underline"><TS>Ver todos los temas</TS></a>
                </div>
              )}
            </div>
          )}
          <Paginacion pagina={pagina} total={lista.total} porPagina={POR_PAGINA} base={baseOrden} />
        </div>

        <ColDerecha destacados={top} semana={semana} sesion={sesion} />
      </div>
    </main>
  )
}

// Título y descripción en el idioma de la página (src/i18n/servidor.ts)
export async function generateMetadata(...args: Parameters<typeof generateMetadataEs>) {
  return metaEnIdioma(await generateMetadataEs(...args))
}
