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

export type { TamanoPersonalizado, PersonalizadoLaser } from "./adorno-calado-datos"
export { ADORNO_CALADO_PERSONALIZADO, anchoAdornoDeVariante } from "./adorno-calado-datos"
import type { PersonalizadoLaser, TamanoPersonalizado } from "./adorno-calado-datos"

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
