// Grupos de la barra de herramientas de Diseñar (una sola hilera horizontal) y filtro por grupo.
// Es lógica pura (sin pantalla) para poder probarla.

export type GrupoBarra<Id extends string = string> = { nombre: string; color: string; ids: Id[] }

/** "todas" muestra los tres grupos; si no, solo el grupo con ese nombre. */
export type FiltroBarra = "todas" | string

/** Devuelve los grupos que se deben dibujar según el filtro. Si el nombre no existe, muestra todos (nunca deja la barra vacía). */
export function gruposVisibles<Id extends string>(grupos: GrupoBarra<Id>[], filtro: FiltroBarra): GrupoBarra<Id>[] {
  if (filtro === "todas") return grupos
  const g = grupos.filter((x) => x.nombre === filtro)
  return g.length ? g : grupos
}

/** Herramientas que no están en ningún grupo o que están repetidas (para detectar descuidos al agregar una nueva). */
export function revisarGrupos<Id extends string>(grupos: GrupoBarra<Id>[], todas: Id[]): { faltan: Id[]; repetidas: Id[] } {
  const vistas = new Map<Id, number>()
  for (const g of grupos) for (const id of g.ids) vistas.set(id, (vistas.get(id) ?? 0) + 1)
  return {
    faltan: todas.filter((id) => !vistas.has(id)),
    repetidas: [...vistas].filter(([, n]) => n > 1).map(([id]) => id),
  }
}
