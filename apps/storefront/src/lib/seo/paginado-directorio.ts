// Paginación del directorio de talleres para buscadores (27 dic 2026).
//
// Todas las páginas (?pagina=2, 3…) decían que su dirección buena era la 1. Google
// las tomaba como copias, dejaba de leerlas y casi 100 perfiles que sólo están
// enlazados ahí quedaban "descubiertos, sin indexar". Cada página de la lista
// COMPLETA es ahora su propia dirección. Las filtradas (?estado=, ?tipo=) siguen
// apuntando a la 1: son la misma lista recortada.
export const POR_PAGINA = 60

/** Página que se indexa por su cuenta (2 o más), o 1 si apunta a la principal. */
export function paginaIndexable(q: { estado?: string; tipo?: string; pagina?: string }, totalEmpresas: number): number {
  if (q.estado || q.tipo) return 1
  const n = Number(q.pagina)
  const ultima = Math.max(1, Math.ceil(totalEmpresas / POR_PAGINA))
  return Number.isInteger(n) && n >= 2 && n <= ultima ? n : 1
}
