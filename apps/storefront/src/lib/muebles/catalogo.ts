// Catálogo de «Un mueble»: una sola lista con los muebles en blanco (para hacerlos a la medida)
// y los que ya vienen armados. Se filtra por lugar de la casa o negocio, por tipo de mueble y
// por lo que se escriba. Antes eran dos listas separadas y no se entendía en qué se distinguían.

import { materialDe } from "@/lib/generador/componentes"

import { type TipoModelo, tiposDeFrente } from "@/lib/generador/tiposModelo"

import { DISENOS } from "./disenos"
import { type Categoria, PLANTILLAS, estadoDe, plantillaDe } from "./estudio"

export type Entrada = {
  /** «ropero» = en blanco · «d:ropero-nogal» = ya armado */
  clave: string
  id: string
  blanco: boolean
  nombre: string
  plantilla: string
  categoria: Categoria
  ancho: number
  alto: number
  material: string
  /** cómo es: con puertas, con cajones, abierto (el mismo filtro de los otros modos) */
  formas: TipoModelo[]
}
/** `lugar` y `tipo` en null = todos. */
export type Filtro = { lugar: Categoria | null; tipo: string | null; forma?: TipoModelo | null; texto?: string }

const limpio = (s: string) => s.trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")

/** Todo el catálogo, por tipo de mueble: primero el que va en blanco y luego sus diseños. */
export const CATALOGO: Entrada[] = PLANTILLAS.flatMap((p) => {
  const de = (id: string, nombre: string, blanco: boolean, cambios: object): Entrada => {
    const e = { ...estadoDe(p.id), ...cambios }
    return { clave: blanco ? id : `d:${id}`, id, blanco, nombre, plantilla: p.id, categoria: p.categoria, ancho: e.ancho, alto: e.alto, material: e.material, formas: tiposDeFrente(e.frente) }
  }
  return [de(p.id, p.nombre, true, {}), ...DISENOS.filter((d) => plantillaDe(d.plantilla).id === p.id).map((d) => de(d.id, d.nombre, false, d.cambios))]
})

/** Lo que se ve con un filtro. Al escribir se busca en todo, sin importar las pestañas. `traducir` deja buscar también en el idioma de la pantalla. */
export function filtrar(f: Filtro, traducir: (s: string) => string = (s) => s): Entrada[] {
  const palabras = limpio(f.texto || "").split(/\s+/).filter(Boolean)
  if (palabras.length)
    return CATALOGO.filter((x) => {
      const donde = limpio([x.nombre, plantillaDe(x.plantilla).nombre, ...(x.blanco ? [] : [materialDe(x.material).nombre])].flatMap((s) => [s, traducir(s)]).join(" "))
      return palabras.every((w) => donde.includes(w))
    })
  return CATALOGO.filter((x) => (!f.lugar || x.categoria === f.lugar) && (!f.tipo || x.plantilla === f.tipo) && (!f.forma || x.formas.includes(f.forma)))
}

const suelta = (f: Filtro) => (f.forma ? { forma: null } : {})

/** El filtro después de abrir un mueble: si con el de ahora ya no se vería, se va a su pestaña. */
export function filtroPara(f: Filtro, plantilla: string): Filtro {
  const categoria = plantillaDe(plantilla).categoria
  if (f.lugar && f.lugar !== categoria) return { ...f, lugar: categoria, tipo: plantilla, ...suelta(f) }
  return f.tipo && f.tipo !== plantilla ? { ...f, tipo: plantilla, ...suelta(f) } : f
}
