// Dirección de cada página de un listado (27 dic 2026). Los números del catálogo
// eran botones sin dirección: Google sólo alcanzaba los primeros 12 productos de
// cada lista y los demás quedaban "descubiertos, sin indexar".
const PROPIAS = new Set(["tipo", "page"])

export function enlacePagina(ruta: string, params: URLSearchParams | string, pagina: number): { href: string; rel?: string } {
  const p = new URLSearchParams(params.toString())
  if (pagina > 1) p.set("page", String(pagina))
  else p.delete("page")
  const q = p.toString()
  // Una lista filtrada no se indexa: sus páginas tampoco se ofrecen al buscador
  const filtrada = [...p.keys()].some((k) => !PROPIAS.has(k))
  return { href: q ? `${ruta}?${q}` : ruta, ...(filtrada ? { rel: "nofollow" } : {}) }
}

/** Número de página que sí es una dirección propia: sólo ?page= (sin filtros) y de 2 en adelante. */
export function paginaDelCatalogo(q: Record<string, string | string[] | undefined>): number {
  if (Object.keys(q).some((k) => k !== "page")) return 1
  const n = Number(q.page)
  return Number.isInteger(n) && n >= 2 && n <= 200 ? n : 1
}

export type BotonPagina = { n: number; tipo: "actual" | "pagina" | "salto" }

/**
 * Botones que se enseñan: primera, anterior, actual, siguiente y última. Los «…» de
 * en medio llevan a la página de la mitad del hueco: así cualquier página queda a
 * pocos toques (y a pocos enlaces de la primera, que es lo que sigue un buscador).
 */
export function botonesPagina(actual: number, paginas: number): BotonPagina[] {
  const visibles = [...new Set([1, actual - 1, actual, actual + 1, paginas])].filter((n) => n >= 1 && n <= paginas).sort((a, b) => a - b)
  return visibles.flatMap((n, i): BotonPagina[] => {
    const antes = visibles[i - 1]
    const boton: BotonPagina = { n, tipo: n === actual ? "actual" : "pagina" }
    return antes && n - antes > 1 ? [{ n: Math.floor((antes + n) / 2), tipo: n - antes === 2 ? "pagina" : "salto" }, boton] : [boton]
  })
}
