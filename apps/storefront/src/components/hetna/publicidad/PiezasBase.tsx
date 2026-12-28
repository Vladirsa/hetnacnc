// Piezas visuales compartidas por todos los espacios de publicidad.
// Pasa por ImagenSegura: estas direcciones vienen de la base o del navegador,
// y next/image TRUENA con las que no empiezan en "/" o "https://" (una vista
// previa "blob:", por ejemplo).
import { TS } from "@/i18n/TS"
import { getImageProps } from "next/image"
import { preload } from "react-dom"

import { esSrcDeNextImage, ImagenSegura as Image } from '@/components/hetna/ImagenSegura'

import type { ReactNode } from "react"

import type { Pieza } from "@/lib/publicidad/tipos"

// Todo clic pasa por /api/pub/clic/<id> para poder contarlo. Los anuncios de terceros llevan rel="sponsored".
export function EnlacePub({
  id,
  publicidad,
  className,
  children,
}: {
  id: string
  publicidad: boolean
  className?: string
  children: ReactNode
}) {
  return (
    <a href={`/api/pub/clic/${id}`} rel={publicidad ? "sponsored noopener" : "noopener"} className={className}>
      {children}
    </a>
  )
}

// Imagen del anuncio, con versión para celular si existe. Llena su contenedor.
//
// VELOCIDAD: las dos versiones pasan por el optimizador de Next (WebP y el
// ancho justo para cada pantalla, según `sizes`). Antes el celular bajaba la
// imagen original tal como se subió, y la de computadora salía a 300 px de
// ancho: en celular era la pieza más pesada de la página y la que marcaba el
// LCP de PageSpeed. Las direcciones que next/image no acepta (una vista previa
// "blob:") se siguen dibujando con <img> normal.
export function ImagenPieza({
  p,
  prioridad = false,
  className = "absolute inset-0 h-full w-full object-cover",
  sizes = "(min-width: 1400px) 1400px, 100vw",
}: {
  p: Pieza
  prioridad?: boolean
  className?: string
  // El ancho que ocupa en pantalla, para que el navegador pida el tamaño justo
  sizes?: string
}) {
  if (!p.imagen_url) return null
  const alt = p.titulo || p.anunciante || "Banner HETNA CNC"
  const movil = p.imagen_movil_url || null

  if (esSrcDeNextImage(p.imagen_url) && (!movil || esSrcDeNextImage(movil))) {
    const comunes = { alt, fill: true, sizes, quality: 70, priority: prioridad }
    const { props: escritorio } = getImageProps({ ...comunes, src: p.imagen_url })
    const celular = movil ? getImageProps({ ...comunes, src: movil }).props : null
    // La imagen principal es lo que más tarda en verse (LCP): getImageProps no la marca
    // como prioritaria ni la precarga, así que se pide aquí, cada tamaño para su pantalla.
    if (prioridad) {
      if (celular?.srcSet) preload(celular.src, { as: "image", imageSrcSet: celular.srcSet, imageSizes: celular.sizes, fetchPriority: "high", media: "(max-width: 767px)" })
      if (escritorio.srcSet) preload(escritorio.src, { as: "image", imageSrcSet: escritorio.srcSet, imageSizes: escritorio.sizes, fetchPriority: "high", ...(celular ? { media: "(min-width: 768px)" } : {}) })
    }
    return (
      <picture>
        {celular && <source media="(max-width: 767px)" srcSet={celular.srcSet} sizes={celular.sizes} />}
        {/* eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text */}
        <img {...escritorio} style={undefined} className={className} decoding="async" fetchPriority={prioridad ? "high" : undefined} />
      </picture>
    )
  }

  return (
    <picture>
      {movil && <source media="(max-width: 767px)" srcSet={movil} />}
      <Image
        src={p.imagen_url}
        alt={alt}
        className={className}
        loading={prioridad ? "eager" : "lazy"}
        decoding="async"
        fetchPriority={prioridad ? "high" : "auto"}
        width={300}
        height={300}
      />
    </picture>
  )
}

export const EtiquetaPublicidad = () => (
  <span className="absolute right-2 top-2 z-10 rounded bg-black/60 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-white">
    <TS>Publicidad</TS>
  </span>
)

// Texto sobre la imagen (solo si el anuncio tiene título, subtítulo o botón).
// `franja`: espacios anchos y bajos (4:1). En celular miden unos 90 px de alto y
// el botón empujaba el título fuera de la imagen; ahí no se dibuja (toda la
// franja ya es el enlace), salvo que el botón sea lo único que trae.
export function TextoPieza({ p, franja = false }: { p: Pieza; franja?: boolean }) {
  if (!p.titulo && !p.subtitulo && !p.boton) return null
  const sinBotonEnCelular = franja && !!(p.titulo || p.subtitulo)
  return (
    <div
      className={`absolute inset-x-0 bottom-0 z-[1] flex flex-col bg-gradient-to-t from-black/80 via-black/40 to-transparent text-white md:gap-1.5 md:p-5 ${
        franja ? "gap-0.5 px-4 pb-2.5 pt-3" : "gap-1.5 p-4"
      }`}
    >
      {p.titulo && <strong className="text-[15px] leading-tight md:text-lg"><TS>{p.titulo}</TS></strong>}
      {p.subtitulo && <span className="text-[12.5px] leading-snug text-white/85 md:text-[13.5px]"><TS>{p.subtitulo}</TS></span>}
      {p.boton && (
        <span className={`mt-1 w-fit rounded-lg bg-[#C2560A] px-3.5 py-1.5 text-[13px] font-bold text-white ${sinBotonEnCelular ? "hidden md:inline-block" : "inline-block"}`}>
          <TS>{p.boton}</TS>
        </span>
      )}
    </div>
  )
}
