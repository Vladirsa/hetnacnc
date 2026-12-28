// Título, descripción y mapa del sitio de las cajas (/disenar/cajas/<Id>).
// Aparte de paginas-en-ingles.ts porque las cajas no pasan por el diccionario:
// traen sus textos en los dos idiomas (lib/hetna/cajas-textos.ts).
import { CAJAS_EN, CAJAS_FUERA_DEL_MAPA } from "@/lib/hetna/cajas-textos"

/** El final más completo que quepa en los ~60 caracteres que Google enseña. */
const titulo = (nombre: string, finales: string[]) => finales.map((f) => nombre + f).find((x) => x.length <= 60) ?? nombre + finales[finales.length - 1]
const conPunto = (t: string) => t.trim().replace(/[.\s]+$/, "") + "."

export const metaCaja = (g: { nombre: string; descripcion: string }, idioma: "es" | "en") =>
  idioma === "en"
    ? {
        title: titulo(g.nombre, [": Free Laser Cut File Generator (DXF, SVG)", ": Free Laser Cut DXF & SVG Files", ": Free DXF & SVG Files", ": Free DXF & SVG"]),
        description: `${conPunto(g.descripcion || g.nombre)} Enter your size and material thickness and download free DXF, SVG or PDF files for laser or CNC router.`,
      }
    : {
        title: titulo(g.nombre, [": generador gratis para corte láser (DXF, SVG)", ": DXF y SVG gratis para corte láser", ": DXF y SVG gratis"]),
        description: `${conPunto(g.descripcion || g.nombre)} Pon tus medidas y el espesor del material y descarga gratis el DXF, SVG o PDF para láser o router CNC.`,
      }

/** Las cajas que van al mapa del sitio. La lista es fija: no depende de que el servicio conteste. */
export const CAJAS_DEL_MAPA = Object.keys(CAJAS_EN).filter((id) => !CAJAS_FUERA_DEL_MAPA.has(id))
