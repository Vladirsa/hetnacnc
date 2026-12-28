// Empresas del directorio (perfiles públicos que armó el buscador, aún no
// registradas en HETNA) que ofrecen el servicio de una guía en una ciudad.
//
// Por qué (25 nov 2026, Search Console): Google ya muestra el sitio para
// "cnc router monterrey", "plasma cnc monterrey", "cnc router puebla"... pero
// las páginas /cnc/<guía>/<ciudad> estaban en noindex porque sólo contaban los
// talleres registrados (sólo Tlaxcala y Toluca se indexaban). Con al menos
// MIN_DIRECTORIO empresas reales del servicio en el estado, la página ya no es
// una "puerta" vacía: las lista con liga a su perfil (donde se pide cotización).
import { directorioMexico, type EmpresaDirectorio } from "@/lib/hetna/directorio"
import { enCiudad, type Ciudad, type Guia } from "@/lib/seo/guias"

export const MIN_DIRECTORIO = 3

// Qué palabras de su nombre o servicios cuentan para cada guía con ciudades
const CLAVES: Record<string, RegExp> = {
  "taller-router-cnc-mexico": /router|fresad|pantograf|mdf|madera|carpinter|maquinad/,
  "corte-laser-mdf": /laser/,
  "corte-laser-acrilico": /laser/,
  "corte-plasma": /plasma|oxicorte/,
  // «fibra» a secas no: también sale en «fibra de vidrio»
  "corte-laser-fibra": /laser (de )?fibra|fibra laser|laser (para |de |en )?(metal|acero|lamina)|corte laser de (metal|acero|lamina)/,
  "impresion-3d": /impresion 3d|impresora 3d|impresiones 3d|3d print|filamento/,
}

// Guías nacionales (lib/seo/guias-industriales.ts): qué dicen de sí mismas las que lo hacen
const CLAVES_MEXICO: Record<string, RegExp> = {
  "paileria-industrial": /pailer|estructuras? metalica/,
  "fabricacion-de-engranes": /engran/,
  "moldes-y-troqueles": /troquel|matricer|moldes? (de|para) inyeccion|moldes y dados/,
}

const simple = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase()

export async function directorioDeGuia(g: Guia, c: Ciudad): Promise<EmpresaDirectorio[]> {
  const clave = CLAVES[g.slug]
  if (!clave) return []
  const todas = await directorioMexico().catch(() => [] as EmpresaDirectorio[])
  return todas
    .filter((e) => e.tipo === "taller" && enCiudad(c, e.estado, e.ciudad))
    .filter((e) => clave.test(simple(`${e.empresa} ${e.servicios || ""} ${e.segmento || ""}`)))
    // Primero las que dicen la ciudad (no sólo el estado)
    .sort((a, b) => Number(enCiudad(c, "", b.ciudad)) - Number(enCiudad(c, "", a.ciudad)) || a.empresa.localeCompare(b.empresa))
}

/** Empresas de todo el país para una guía nacional: primero las que dicen dónde están. */
export function empresasDeGuia(slug: string, todas: EmpresaDirectorio[]): EmpresaDirectorio[] {
  const clave = CLAVES_MEXICO[slug]
  if (!clave) return []
  return todas
    .filter((e) => e.tipo === "taller" && clave.test(simple(`${e.empresa} ${e.servicios || ""}`)))
    .sort((a, b) => Number(!!b.estado) - Number(!!a.estado) || a.empresa.localeCompare(b.empresa))
}
export const directorioNacional = async (g: Guia) => (g.enMexico === "empresas" ? empresasDeGuia(g.slug, await directorioMexico().catch(() => [])) : [])
