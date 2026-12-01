// Personalizados de corte láser que se compran hechos en la tienda (30 nov 2026): el cliente
// elige el tamaño, escribe el nombre y elige el diseño en la ficha (personalización de la
// oferta: lib/personalizacion del API), paga, y HETNA recibe en el pedido una liga que abre el
// diseño exacto en la herramienta para bajar el archivo y cortarlo.
//
// De aquí salen (scripts/generar-personalizados-laser.ts) las medidas de corte de cada tamaño,
// la foto y docs/personalizados-laser/catalogo.json, que el API publica
// (packages/api/src/scripts/sembrar-personalizados-laser.ts).
import { ADORNOS_CALADO, MARCOS_CALADO, type MarcoCalado } from "@/lib/generador/adornosApellido"
import { FUENTES } from "@/lib/generador/fuentes"

/** Letras que se ofrecen (máximo 12 por la personalización). */
// Sólo las que, caladas en el adorno, conservan el hueco de la a, la e y la o (medido el 1 dic 2026
// con nombres reales en los 6 marcos y los 3 tamaños): Pacifico y Dancing Script los cierran (la
// letra se vuelve una mancha), Anton es tan gruesa que el hueco de la e no se puede cortar y
// Cinzel (mayúsculas) junta las letras entre sí en el chico.
const IDS_LETRAS = ["kaushan-script", "lobster"]
export const LETRAS_PERSONALIZADO: { id: string; nombre: string }[] = IDS_LETRAS.map((id) => {
  const f = FUENTES.find((x) => x.id === id)!
  return { id: f.id, nombre: f.nombre }
})

/** `precio`: lo que se cobra (MXN con IVA), decidido por el dueño (30 nov 2026: costo en lote más margen). */
/** `maxTexto`: letras que caben en este tamaño sin que queden de menos de ~5.5 mm (si no, las del producto). */
/** `marcos`: los que se ofrecen en este tamaño (si no, todos): en el chico, el corazón, la huella y
 *  la gota dejan el nombre tan chico que se cierran los huecos de las letras. */
export type TamanoPersonalizado = { valor: string; ancho: number; precio: number; maxTexto?: number; marcos?: MarcoCalado[] }
export type PersonalizadoLaser = {
  handle: string
  titulo: string
  resumen: string
  etiquetas: string[]
  /** ruta de la herramienta que abre el diseño (lee nombre, marco, adorno, letra y ancho de la URL) */
  herramienta: string
  tamanos: TamanoPersonalizado[]
  /** letras que puede escribir el cliente */
  maxTexto: number
  material: string
  dias: number
}

export const ADORNO_CALADO_PERSONALIZADO: PersonalizadoLaser = {
  handle: "adorno-navideno-calado-con-nombre",
  titulo: "Adorno navideño calado con nombre",
  resumen:
    "Esfera de MDF con el nombre o el apellido calado de lado a lado y apoyado en el marco. Elige el tamaño, escribe el nombre (o dos renglones separados con /) y el diseño; lo cortamos en láser y te lo enviamos.",
  etiquetas: ["adorno navideño con nombre", "esfera con nombre", "navidad", "regalo", "personalizado", "MDF"],
  herramienta: "/disenar/adornos-apellido",
  tamanos: [
    { valor: "Chico (7 cm)", ancho: 70, precio: 60, maxTexto: 10, marcos: ["aro", "copo", "corona"] },
    { valor: "Mediano (9 cm)", ancho: 90, precio: 80, maxTexto: 14 },
    { valor: "Grande (12 cm)", ancho: 120, precio: 100 },
  ],
  maxTexto: 16,
  material: "MDF de 3 mm",
  dias: 3,
}

/** Los marcos que se ofrecen en un tamaño. */
export const marcosDe = (t: TamanoPersonalizado) => MARCOS_CALADO.filter((m) => !t.marcos || t.marcos.includes(m.id))

/** Campos de la personalización de la oferta (mismo formato que lib/personalizacion del API). */
export function camposAdorno(p: PersonalizadoLaser, max = p.maxTexto, marcos?: MarcoCalado[]) {
  return [
    { id: "nombre", tipo: "texto", etiqueta: "Nombre o apellido", ayuda: "Como quieres que se lea. Para dos renglones sepáralos con / (Ana / Luis).", obligatorio: true, max, caracteres: "latinos" },
    { id: "marco", tipo: "opcion", etiqueta: "Marco", obligatorio: true, opciones: MARCOS_CALADO.filter((m) => !marcos || marcos.includes(m.id)).map((m) => ({ nombre: m.nombre })) },
    { id: "adorno", tipo: "opcion", etiqueta: "Adorno", obligatorio: true, opciones: ADORNOS_CALADO.map((a) => ({ nombre: a.nombre })) },
    { id: "letra", tipo: "opcion", etiqueta: "Letra", obligatorio: true, opciones: LETRAS_PERSONALIZADO.map((l) => ({ nombre: l.nombre })) },
  ]
}

/**
 * Opción de la URL → id: la herramienta acepta el id ("corazon") o el nombre tal como queda en el
 * pedido ("Corazón"), sin importar mayúsculas. Así el correo del pedido arma la liga con lo que
 * eligió el cliente, sin conocer los ids.
 */
export function idDeOpcion<T extends { id: string; nombre: string }>(lista: T[], valor: string | null | undefined): T["id"] | undefined {
  if (!valor) return undefined
  const v = valor.trim().toLowerCase()
  return lista.find((x) => x.id.toLowerCase() === v || x.nombre.toLowerCase() === v)?.id
}

/**
 * El ancho en mm del adorno de la variante elegida (para la vista previa de la ficha), o null si el
 * producto no es este adorno. Lo toma de `metadata.parametros.ancho` (lo pone el sembrado) o, si
 * falta, del tamaño del catálogo con el mismo título.
 */
export function anchoAdornoDeVariante(
  metaProducto: Record<string, unknown>,
  variante: { title?: string | null; metadata?: Record<string, unknown> | null } | undefined,
): number | null {
  if (metaProducto.personalizado_laser !== true || metaProducto.herramienta_url !== ADORNO_CALADO_PERSONALIZADO.herramienta) return null
  const p = variante?.metadata?.parametros as { ancho?: unknown } | undefined
  const a = Number(p?.ancho) || ADORNO_CALADO_PERSONALIZADO.tamanos.find((t) => t.valor === variante?.title)?.ancho
  return a && a >= 50 && a <= 400 ? a : ADORNO_CALADO_PERSONALIZADO.tamanos[0].ancho
}
