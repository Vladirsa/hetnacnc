import { DESCRIPCIONES_SEO_FORO, TITULOS_SEO_FORO } from "@/lib/seo/titulos-foro"
import { TalleresPorCiudad, servicioDeSeccion } from "@/components/hetna/seo/TalleresPorCiudad"
import { textoJsonLd } from "@/lib/hetna/schema"
import { metaEnIdioma } from "@/i18n/servidor"
import { TS } from "@/i18n/TS"
import type { Metadata } from "next"
import { IMAGEN_OG } from "@/lib/helpers/seo"
import { headers } from "next/headers"
import { notFound } from "next/navigation"

import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"
import { GuiaG96G97, SLUG_G96_G97 } from "@/components/hetna/foro/GuiaG96G97"
import { AvisoSeguro } from "@/components/hetna/foro/AvisoSeguro"
import { BotonesServicio } from "@/components/hetna/foro/Blog"
import { CaptarTaller } from "@/components/hetna/foro/Feed"
import { FormRespuesta, ResponderA } from "@/components/hetna/foro/FormRespuesta"
import { IconoResponder } from "@/components/hetna/foro/IconosCNC"
import { BotonMejor, BotonNoUtil, BotonVoto, Compartir, EncuestaVotar, MenuMas } from "@/components/hetna/foro/Interaccion"
import { AutorChip, Avatar, Cuerpo, ForoCerrado, Fotos, InsigniaTema, Migas, haceCuanto } from "@/components/hetna/foro/Piezas"
import { VideoLigero } from "@/components/hetna/foro/VideoLigero"
import CompartirRedes from "@/components/hetna/Compartir"
import SigueHetna from "@/components/hetna/SigueHetna"
import { contarVisita, listaTemas, misVotos, respuestas as leerRespuestas, sesionForo, tema as leerTema } from "@/lib/foro/consultas"
import { misNoUtiles } from "@/lib/foro/consultas-no-util"
import { extracto, leerVideo } from "@/lib/foro/contenido"
import { ctasPara, talleresDeSeccion } from "@/lib/foro/cta"
import { estadoRed, postulacionesDe, yaPostulado } from "@/lib/foro/red"
import { type Respuesta, SITIO, objetivoPerfil, urlPerfil, urlTema } from "@/lib/foro/tipos"
import { BotonSeguir, Postularme } from "@/components/hetna/foro/RedCliente"
import { BotonAsistir, BotonSeguirTema, PedirRespuesta } from "@/components/hetna/foro/ComunidadCliente"
import { FichaEvento } from "@/components/hetna/foro/Eventos"
import { ahoraMx, asistencia, candidatosRespuesta, sigueTema } from "@/lib/foro/comunidad"

type Props = {
  params: Promise<{ locale: string; seccion: string; slug: string }>
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

async function generateMetadataEs({ params }: Props): Promise<Metadata> {
  const { seccion, slug } = await params
  const sesion = await sesionForo()
  const t = await leerTema(seccion, slug, sesion?.perfil?.id)
  if (!t) return { title: { absolute: "Tema no encontrado | Foro CNC México" }, robots: { index: false } }
  const url = `${SITIO}/mx${urlTema(t)}`
  // Los temas de arranque empiezan con un aviso genérico ("Pregunta frecuente de
  // la comunidad… respuesta de arranque…") que Google mostraba como descripción
  // en todos (Search Console, 25 nov 2026: el de G96/G97 salió 97 veces sin un
  // clic). Se quita, y si hay mejor respuesta, su inicio va en la descripción.
  const pregunta = t.cuerpo.replace(/^Pregunta frecuente de la comunidad[^\n]*?compártela abajo\.?\s*/i, "")
  let respuesta = ""
  if (t.mejorRespuestaId) {
    const r = (await leerRespuestas(t.id).catch(() => [])).find((x) => x.id === t.mejorRespuestaId)
    if (r) respuesta = extracto(r.cuerpo, 150)
  }
  // 5 dic 2026: primero la respuesta (es lo que hace clic), luego el tema
  const descripcion =
    DESCRIPCIONES_SEO_FORO[slug] ||
    (respuesta ? extracto(`${respuesta} — ${extracto(pregunta, 50)}`, 155) : extracto(pregunta || t.cuerpo, 155))
  return {
    title: { absolute: TITULOS_SEO_FORO[slug] || `${t.titulo} | Foro CNC México` },
    description: descripcion,
    alternates: { canonical: url },
    robots: t.estado === "publicado" ? undefined : { index: false, follow: false },
    openGraph: {
      title: TITULOS_SEO_FORO[slug] || t.titulo,
      description: descripcion,
      url,
      type: "article",
      siteName: "HETNA CNC",
      locale: "es_MX",
      images: t.fotos[0] ? [{ url: `${SITIO}${t.fotos[0]}` }] : [IMAGEN_OG],
    },
  }
}

// Datos para Google: preguntas como Pregunta y respuesta; lo demás como publicación de foro
function datosEstructurados(t: NonNullable<Awaited<ReturnType<typeof leerTema>>>, rs: Respuesta[]) {
  const url = `${SITIO}/mx${urlTema(t)}`
  const persona = (a: Respuesta["autor"]) => ({ "@type": "Person", name: a.nombre, url: `${SITIO}/mx${urlPerfil(a.usuario)}` })
  const publicadas = rs.filter((r) => r.estado === "publicado")
  const respuesta = (r: Respuesta) => ({
    "@type": t.tipo === "pregunta" ? "Answer" : "Comment",
    text: r.cuerpo.slice(0, 3000),
    datePublished: r.creado,
    upvoteCount: r.votos,
    url: `${url}#r${r.id}`,
    author: persona(r.autor),
  })
  if (t.tipo === "evento" && t.evento) {
    // Event de schema.org: Google lo puede mostrar en la búsqueda de eventos
    const conZona = (f: string) => `${f}:00-06:00`
    return {
      "@context": "https://schema.org",
      "@type": "Event",
      name: t.titulo,
      description: t.cuerpo.slice(0, 3000),
      startDate: conZona(t.evento.inicio),
      ...(t.evento.fin ? { endDate: conZona(t.evento.fin) } : {}),
      eventAttendanceMode:
        t.evento.modalidad === "en_linea" ? "https://schema.org/OnlineEventAttendanceMode" : "https://schema.org/OfflineEventAttendanceMode",
      eventStatus: "https://schema.org/EventScheduled",
      location:
        t.evento.modalidad === "en_linea"
          ? { "@type": "VirtualLocation", url: t.evento.liga || url }
          : { "@type": "Place", name: t.evento.lugar, address: t.evento.lugar },
      organizer: persona(t.autor),
      url,
      ...(t.fotos[0] ? { image: `${SITIO}${t.fotos[0]}` } : {}),
    }
  }
  if (t.tipo === "pregunta" && publicadas.length) {
    const mejor = publicadas.find((r) => r.id === t.mejorRespuestaId)
    return {
      "@context": "https://schema.org",
      "@type": "QAPage",
      mainEntity: {
        "@type": "Question",
        name: t.titulo,
        text: t.cuerpo.slice(0, 3000),
        answerCount: publicadas.length,
        upvoteCount: t.votos,
        datePublished: t.creado,
        author: persona(t.autor),
        ...(mejor ? { acceptedAnswer: respuesta(mejor) } : {}),
        suggestedAnswer: publicadas.filter((r) => r !== mejor).sort((a, b) => b.votos - a.votos).slice(0, 5).map(respuesta),
      },
    }
  }
  return {
    "@context": "https://schema.org",
    "@type": "DiscussionForumPosting",
    headline: t.titulo,
    text: t.cuerpo.slice(0, 3000),
    url,
    datePublished: t.creado,
    dateModified: t.actualizado,
    author: persona(t.autor),
    ...(t.fotos[0] ? { image: `${SITIO}${t.fotos[0]}` } : {}),
    interactionStatistic: [
      { "@type": "InteractionCounter", interactionType: "https://schema.org/LikeAction", userInteractionCount: t.votos },
      { "@type": "InteractionCounter", interactionType: "https://schema.org/CommentAction", userInteractionCount: publicadas.length },
    ],
    comment: publicadas.slice(0, 10).map(respuesta),
  }
}

export default async function ForoTema({ params, searchParams }: Props) {
  const { seccion, slug } = await params
  const q = await searchParams
  const sesion = await sesionForo()
  const perfil = sesion?.perfil || null
  const t = await leerTema(seccion, slug, perfil?.id)
  if (!t) {
    if (t === null && !(await listaTemas({ limite: 1 }))) return <ForoCerrado />
    notFound()
  }

  const [rs, votos, noUtiles, relacionados] = await Promise.all([
    leerRespuestas(t.id, perfil?.id),
    perfil ? misVotos(perfil.id, t.id) : Promise.resolve({ tema: false, respuestas: [] as number[], encuesta: null }),
    perfil ? misNoUtiles(perfil.id, t.id) : Promise.resolve({ tema: false, respuestas: [] as number[] }),
    listaTemas({ seccion: t.seccion.slug, orden: "populares", limite: 6 }),
  ])
  if (t.estado === "publicado") await contarVisita(t.id, (await headers()).get("user-agent") || "")

  const esAutor = perfil?.id === t.autor.id
  const esVacante = t.tipo === "vacante"
  const autorObjetivos = t.autor.taller?.id ? [`p:${t.autor.id}`, `t:${t.autor.taller.id}`] : [`p:${t.autor.id}`]
  const pideAyuda = (t.tipo === "pregunta" || t.tipo === "busco") && !t.resuelto && t.estado === "publicado"
  const [redAutor, postulaciones, postulado, siguiendoTema, candidatos, asisten] = await Promise.all([
    estadoRed(autorObjetivos, perfil?.id),
    esVacante && esAutor ? postulacionesDe(t.id) : Promise.resolve([]),
    esVacante && perfil && !esAutor ? yaPostulado(t.id, perfil.id) : Promise.resolve(false),
    perfil ? sigueTema(t.id, perfil.id) : Promise.resolve(false),
    perfil && pideAyuda ? candidatosRespuesta(t, perfil.id) : Promise.resolve([]),
    t.tipo === "evento" ? asistencia(t.id, perfil?.id) : Promise.resolve(null),
  ])
  const eventoPasado = Boolean(t.evento && (t.evento.fin || t.evento.inicio) < ahoraMx())
  const esModerador = perfil?.rol === "moderador" || perfil?.rol === "admin"
  const esPregunta = t.tipo === "pregunta"

  // respuestas principales (la mejor primero) y sus respuestas debajo
  const porId = new Map(rs.map((r) => [r.id, r]))
  const raiz = (r: Respuesta): number => {
    let x = r
    for (let i = 0; i < 20 && x.padreId && porId.has(x.padreId); i++) x = porId.get(x.padreId)!
    return x.id
  }
  const principales = rs.filter((r) => !r.padreId || !porId.has(r.padreId))
  principales.sort((a, b) => (a.id === t.mejorRespuestaId ? -1 : b.id === t.mejorRespuestaId ? 1 : 0))
  const hijas = new Map<number, Respuesta[]>()
  for (const r of rs) if (r.padreId && porId.has(r.padreId)) hijas.set(raiz(r), [...(hijas.get(raiz(r)) || []), r])

  const nPublicadas = rs.filter((r) => r.estado === "publicado").length
  const ligasVideo = t.ligas.map((l) => ({ l, v: leerVideo(l) }))
  const aviso = Array.isArray(q.aviso) ? q.aviso[0] : q.aviso
  // De la duda al servicio: según de qué trata el tema (ver lib/foro/cta)
  const ctas = t.tipo === "ofrezco" || t.tipo === "novedad" || t.tipo === "evento" || esVacante ? [] : ctasPara(t.seccion.slug, `${t.titulo} ${t.cuerpo}`)
  const talleres = talleresDeSeccion(t.seccion.slug)

  const tarjetaRespuesta = (r: Respuesta, hija = false) => {
    const mejor = r.id === t.mejorRespuestaId
    return (
      <article
        key={r.id}
        id={`r${r.id}`}
        className={`scroll-mt-24 flex flex-col gap-3 ${hija ? "pl-4 sm:pl-6 border-l-2 border-[#EDE9E0] py-2" : `bg-white border rounded-[14px] p-4 sm:p-5 ${mejor ? "border-[#8CCBA8] shadow-[0_0_0_3px_#E6F4EC]" : "border-[#E7E4DC]"}`}`}
      >
        <div className="flex items-start justify-between gap-3">
          <AutorChip a={r.autor} cuando={r.creado} size={hija ? 28 : 34} />
          <div className="flex items-center gap-1">
            {mejor && <span className="text-[12px] font-bold text-[#16794F] whitespace-nowrap"><TS>✓ Mejor respuesta</TS></span>}
            <MenuMas tipo="respuesta" id={r.id} puedeOcultar={perfil?.id === r.autor.id || esModerador} esModerador={esModerador} estado={r.estado} />
          </div>
        </div>
        {r.estado !== "publicado" && (
          <span className="self-start text-[12px] font-bold text-[#9A4A06] bg-[#FFF3E0] px-2 py-0.5 rounded">
            <TS>{r.estado === "revision" ? "En revisión: solo tú la ves" : "Oculta"}</TS>
          </span>
        )}
        <Cuerpo texto={r.cuerpo} />
        <Fotos fotos={r.fotos} />
        <div className="flex items-center gap-2.5 flex-wrap">
          <BotonVoto respuestaId={r.id} votos={r.votos} votado={votos.respuestas.includes(r.id)} propio={perfil?.id === r.autor.id} />
          <BotonNoUtil respuestaId={r.id} marcado={noUtiles.respuestas.includes(r.id)} propio={perfil?.id === r.autor.id} />
          {esPregunta && esAutor && !hija && <BotonMejor temaId={t.id} respuestaId={r.id} esMejor={mejor} />}
          {perfil && <ResponderA temaId={t.id} padreId={r.id} />}
        </div>
        {!hija && (hijas.get(r.id) || []).length > 0 && <div className="flex flex-col gap-2">{hijas.get(r.id)!.map((h) => tarjetaRespuesta(h, true))}</div>}
      </article>
    )
  }

  return (
    <main className="w-full bg-[#FFFFFF]">
      {t.estado === "publicado" && (
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: textoJsonLd(datosEstructurados(t, rs)) }} />
      )}
      <div className="max-w-[1180px] mx-auto px-4 lg:px-16 xl:px-0 py-6 lg:py-8 flex flex-col gap-5">
        <Migas items={[{ nombre: "Foro CNC", href: "/foro-cnc" }, { nombre: t.seccion.nombre, href: `/foro-cnc/${t.seccion.slug}` }, { nombre: t.titulo }]} />

        <div className="grid grid-cols-1 lg:grid-cols-[1fr_300px] gap-6 lg:gap-8">
          <div className="flex flex-col gap-5 min-w-0">
            {aviso === "revision" && (
              <p className="m-0 bg-[#FFF6E8] border border-[#F2C98F] text-[#5A3A12] rounded-[12px] px-4 py-3 text-[14px]">
                <TS>Recibimos tu publicación. Se mostrará a todos en cuanto la revisemos (normalmente el mismo día).</TS>
              </p>
            )}
            {aviso === "contacto" && (
              <p className="m-0 bg-[#EEF4FB] border border-[#C9DBF0] text-[#1E3A5F] rounded-[12px] px-4 py-3 text-[14px]">
                <TS>Publicado. Ocultamos los teléfonos y correos: los clientes te escriben y compran dentro de HETNA, donde tu venta y su pago están protegidos.</TS>
              </p>
            )}

            <article className="bg-white border border-[#E7E4DC] rounded-[16px] p-5 sm:p-6 flex flex-col gap-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2 flex-wrap">
                  <InsigniaTema tipo={t.tipo} />
                  {t.patrocinado && <span className="text-[11px] font-bold uppercase tracking-wide text-[#9A978C]"><TS>Patrocinado</TS></span>}
                  {t.resuelto && <span className="text-[12px] font-bold text-[#16794F]"><TS>✓ Resuelto</TS></span>}
                  {t.estado !== "publicado" && (
                    <span className="text-[12px] font-bold text-[#9A4A06] bg-[#FFF3E0] px-2 py-0.5 rounded">
                      <TS>{t.estado === "revision" ? "En revisión: solo tú lo ves" : "Oculto"}</TS>
                    </span>
                  )}
                </div>
                <MenuMas tipo="tema" id={t.id} puedeOcultar={esAutor || esModerador} esModerador={esModerador} estado={t.estado} />
              </div>
              <h1 className="m-0 font-display text-[24px] sm:text-[28px] leading-[1.2] font-bold text-[#1B1B18]"><TS>{t.titulo}</TS></h1>
              <div className="flex items-center justify-between gap-3 flex-wrap">
                <AutorChip a={t.autor} cuando={t.creado} />
                <span className="text-[12.5px] text-[#6B6A63]">
                  <TS>{t.vistas}</TS> <TS>vistas · actividad</TS> {haceCuanto(t.ultimaActividad)}
                </span>
              </div>
              {t.evento && (
                <div className="flex flex-col gap-3">
                  <FichaEvento t={t} e={t.evento} />
                  {asisten && <BotonAsistir temaId={t.id} n={asisten.n} yo={asisten.yo} pasado={eventoPasado} />}
                </div>
              )}
              <Cuerpo texto={t.cuerpo} />
              <Fotos fotos={t.fotos} />
              {ligasVideo.length > 0 && (
                <div className="flex flex-col gap-3">
                  {ligasVideo.map(({ l, v }) =>
                    v ? (
                      <VideoLigero key={l} video={v} />
                    ) : (
                      <a key={l} href={l} target="_blank" rel="nofollow ugc noopener noreferrer" className="flex items-center gap-3 border border-[#E7E4DC] rounded-[10px] px-4 py-3 hover:border-[#C2560A]">
                        <span className="text-[#B34D07] font-semibold text-[14px] truncate">{new URL(l).hostname.replace(/^www\./, "")}</span>
                        <span className="text-[13px] text-[#6B6A63] truncate"><TS>{l.replace(/^https?:\/\/(www\.)?[^/]+/, "") || "/"}</TS></span>
                      </a>
                    )
                  )}
                </div>
              )}
              {t.encuesta && (
                <EncuestaVotar temaId={t.id} pregunta={t.encuesta.pregunta} opciones={t.encuesta.opciones} resultados={t.resultados} elegida={votos.encuesta} sesion={Boolean(perfil)} />
              )}
              <div className="flex items-center gap-2.5 flex-wrap border-t border-[#F0EDE6] mt-1 pt-4">
                <BotonVoto temaId={t.id} votos={t.votos} votado={votos.tema} propio={esAutor} />
                <BotonNoUtil temaId={t.id} marcado={noUtiles.tema} propio={esAutor} />
                <Compartir url={`/mx${urlTema(t)}`} titulo={t.titulo} />
                {!esAutor && t.estado === "publicado" && <BotonSeguirTema temaId={t.id} siguiendo={siguiendoTema} />}
                <a href="#responder" className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-[#E0DCD2] bg-white text-[13.5px] font-semibold text-[#44433D] hover:border-[#C2560A]">
                  <IconoResponder size={18} />
                  <TS>Responder</TS>
                </a>
                <CompartirRedes className="basis-full" url={`${SITIO}/mx${urlTema(t)}`} titulo={t.titulo} />
              </div>
            </article>

            {slug === SLUG_G96_G97 && <GuiaG96G97 />}

            <BotonesServicio ctas={ctas} />

            {esVacante && t.estado === "publicado" && (
              <section id="postulaciones" className="flex flex-col gap-3 rounded-[16px] border border-[#C9CDF2] bg-[#F5F6FE] p-5 scroll-mt-24">
                {esAutor ? (
                  <>
                    <h2 className="m-0 text-[18px] font-bold text-[#1B1B18]">
                      <TS>{postulaciones.length ? `${postulaciones.length} ${postulaciones.length === 1 ? "postulación" : "postulaciones"}` : "Aún no hay postulaciones"}</TS>
                    </h2>
                    <p className="m-0 text-[13.5px] text-[#6B6A63]"><TS>Sólo tú ves esta lista. Revisa el perfil de cada persona: su trayectoria, aptitudes avaladas y recomendaciones.</TS></p>
                    {postulaciones.map((g) => (
                      <div key={g.autor.id} className="rounded-[12px] border border-[#E7E4DC] bg-white p-4">
                        <div className="flex items-center gap-3">
                          <Avatar a={g.autor} size={40} />
                          <div className="min-w-0 flex-1">
                            <LocalizedClientLink href={urlPerfil(g.autor.usuario)} className="block truncate font-semibold text-[#1B1B18] hover:text-[#B34D07]">
                              <TS>{g.autor.nombre}</TS>
                            </LocalizedClientLink>
                            <span className="text-[12.5px] text-[#6B6A63]">
                              <TS>{[g.autor.ciudad, g.autor.estadoMx].filter(Boolean).join(", ") || "Sin ubicación"}</TS> · {haceCuanto(g.creado)}
                            </span>
                          </div>
                          <LocalizedClientLink href={urlPerfil(g.autor.usuario)} className="shrink-0 text-[13.5px] font-semibold text-[#3B46A6] hover:underline">
                            <TS>Ver currículum →</TS>
                          </LocalizedClientLink>
                        </div>
                        <p className="m-0 mt-2 whitespace-pre-line text-[14.5px] leading-relaxed text-[#23231F]"><TS>{g.mensaje}</TS></p>
                      </div>
                    ))}
                  </>
                ) : (
                  <>
                    <h2 className="m-0 text-[18px] font-bold text-[#1B1B18]"><TS>¿Te interesa esta vacante?</TS></h2>
                    <Postularme temaId={t.id} yaPostulado={postulado} />
                  </>
                )}
              </section>
            )}

            <section className="flex flex-col gap-3" aria-label="Respuestas">
              <h2 className="m-0 text-[18px] font-bold text-[#1B1B18]">
                <TS>{nPublicadas ? `${nPublicadas} ${nPublicadas === 1 ? "respuesta" : "respuestas"}` : "Aún no hay respuestas"}</TS>
              </h2>
              {nPublicadas === 0 && t.estado === "publicado" && !esAutor && (
                <div className="rounded-[14px] border-2 border-dashed border-[#F2C98F] bg-[#FFF9F0] p-5 flex flex-col sm:flex-row sm:items-center gap-3 justify-between">
                  <span>
                    <span className="block text-[16px] font-bold text-[#1B1B18]"><TS>Sé el primero en responder</TS></span>
                    <span className="text-[14px] text-[#5A3A12]">
                      <TS>Si sabes algo de esto, tu respuesta suma puntos, te pone en &ldquo;Los que más ayudan&rdquo; y, si tienes taller, lleva a quien preguntó a tu perfil.</TS>
                    </span>
                  </span>
                  <a href="#responder" className="shrink-0 rounded-[10px] bg-[#C2560A] px-5 py-2.5 text-[14px] font-semibold text-white hover:bg-[#A84A08]">
                    <TS>Responder</TS>
                  </a>
                </div>
              )}
              {nPublicadas === 0 && esAutor && t.estado === "publicado" && (
                <p className="m-0 rounded-[12px] bg-[#EEF4FB] border border-[#C9DBF0] px-4 py-3 text-[14px] text-[#1E3A5F]">
                  <TS>Tu tema ya está publicado</TS><TS>{t.tipo === "pregunta" || t.tipo === "busco" ? " y les avisamos a los talleres de esta especialidad" : ""}</TS><TS>. Cuando
                  alguien te dé la respuesta que sirve, márcala como la mejor: así el tema queda como resuelto.</TS>
                </p>
              )}
              {principales.map((r) => tarjetaRespuesta(r))}
            </section>

            <section id="responder" className="bg-white border border-[#E7E4DC] rounded-[16px] p-5 flex flex-col gap-4 scroll-mt-24">
              <h2 className="m-0 text-[17px] font-bold text-[#1B1B18]"><TS>Tu respuesta</TS></h2>
              {!sesion ? (
                <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                  <p className="m-0 text-[14.5px] text-[#44433D]"><TS>Entra o crea tu cuenta gratis para responder y ganar puntos de reputación.</TS></p>
                  <div className="flex gap-2 shrink-0">
                    <LocalizedClientLink href="/login" className="border border-[#E0DCD2] font-semibold px-4 py-2.5 rounded-[10px] text-[14px] hover:border-[#C2560A]">
                      <TS>Entrar</TS>
                    </LocalizedClientLink>
                    <LocalizedClientLink href="/register" className="bg-[#C2560A] hover:bg-[#A84A08] text-white font-semibold px-4 py-2.5 rounded-[10px] text-[14px]">
                      <TS>Crear cuenta</TS>
                    </LocalizedClientLink>
                  </div>
                </div>
              ) : !perfil ? (
                <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                  <p className="m-0 text-[14.5px] text-[#44433D]"><TS>Crea tu perfil del foro (1 minuto) para responder.</TS></p>
                  <LocalizedClientLink href={`/foro-cnc/mi-perfil?siguiente=${encodeURIComponent(urlTema(t) + "#responder")}`} className="shrink-0 bg-[#C2560A] hover:bg-[#A84A08] text-white font-semibold px-4 py-2.5 rounded-[10px] text-[14px]">
                    <TS>Crear perfil</TS>
                  </LocalizedClientLink>
                </div>
              ) : t.estado !== "publicado" ? (
                <p className="m-0 text-[14px] text-[#6B6A63]"><TS>Podrás responder cuando el tema se publique.</TS></p>
              ) : (
                <FormRespuesta temaId={t.id} />
              )}
              <AvisoSeguro compacto />
            </section>
          </div>

          <aside className="flex flex-col gap-4">
            <SigueHetna className="bg-white border border-[#E7E4DC] rounded-[14px] p-4" />
            <div className="bg-white border border-[#E7E4DC] rounded-[14px] p-4 flex flex-col gap-3">
              <span className="text-[12px] font-bold uppercase tracking-wide text-[#9A978C]"><TS>Publicado por</TS></span>
              <AutorChip a={t.autor} />
              {!esAutor && (
                <BotonSeguir objetivo={objetivoPerfil({ id: t.autor.id, vendedor: t.autor.taller?.id })} siguiendo={redAutor.siguiendo} seguidores={redAutor.seguidores} />
              )}
              <LocalizedClientLink href={urlPerfil(t.autor.usuario)} className="text-center border border-[#E0DCD2] rounded-[10px] py-2 text-[14px] font-semibold hover:border-[#C2560A]">
                <TS>Ver perfil y trabajos</TS>
              </LocalizedClientLink>
            </div>
            {candidatos.length > 0 && <PedirRespuesta temaId={t.id} candidatos={candidatos} />}
            {talleres && (
              <LocalizedClientLink href={talleres.href} className="bg-[#142033] text-white rounded-[14px] p-4 flex flex-col gap-1 hover:bg-[#1B2A42]">
                <strong className="text-[14.5px]"><TS>Talleres de</TS> <TS>{talleres.proceso}</TS></strong>
                <span className="text-[13px] text-[#C9D2E0]"><TS>Ve quién hace esto y pídele cotización.</TS></span>
              </LocalizedClientLink>
            )}
            <CaptarTaller sesion={sesion} />
            {/* SEO dic 2026: ligas a las páginas por ciudad del servicio de la sección */}
            <TalleresPorCiudad servicio={servicioDeSeccion(t.seccion.slug)} max={10} />
            <AvisoSeguro />
            {relacionados && relacionados.temas.filter((x) => x.id !== t.id).length > 0 && (
              <div className="flex flex-col gap-3">
                <span className="text-[12px] font-bold uppercase tracking-wide text-[#9A978C]"><TS>Más en</TS> <TS>{t.seccion.nombre}</TS></span>
                {relacionados.temas
                  .filter((x) => x.id !== t.id)
                  .slice(0, 5)
                  .map((x) => (
                    <LocalizedClientLink key={x.id} href={urlTema(x)} className="bg-white border border-[#E7E4DC] rounded-[12px] px-4 py-3 hover:border-[#C2560A] flex flex-col gap-1">
                      <span className="text-[14px] font-semibold text-[#1B1B18] leading-snug line-clamp-2"><TS>{x.titulo}</TS></span>
                      <span className="text-[12.5px] text-[#6B6A63]">
                        <TS>{x.respuestas}</TS> <TS>{x.respuestas === 1 ? "respuesta" : "respuestas"}</TS>
                      </span>
                    </LocalizedClientLink>
                  ))}
              </div>
            )}
          </aside>
        </div>
      </div>
    </main>
  )
}

// Título y descripción en el idioma de la página (src/i18n/servidor.ts)
export async function generateMetadata(...args: Parameters<typeof generateMetadataEs>) {
  return metaEnIdioma(await generateMetadataEs(...args))
}
