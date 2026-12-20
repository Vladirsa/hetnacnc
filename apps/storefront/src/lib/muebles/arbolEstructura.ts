// Árbol de estructura del mueble: Mueble → Secciones → grupos (estructura, repisas,
// puertas, cajones, fondo) → piezas. Sale de los nombres y roles que ya pone el
// generador («Pared A · M1 parrilla: Costado izquierdo», «Cajón 2: frente»), así que
// no inventa nada: cada rama lleva los índices de mueble.piezas que le cuelgan, y
// con eso el visor 3D la pinta completa al tocarla.

export type PiezaArbol = { nombre: string; rol: string }
export type NodoArbol = {
  id: string
  nombre: string
  tipo: "mueble" | "seccion" | "grupo" | "cajon" | "pieza"
  /** índices de mueble.piezas de esta rama y de todo lo que cuelga de ella */
  piezas: number[]
  hijos: NodoArbol[]
}

const GRUPOS: [string, string, string[]][] = [
  ["estructura", "Estructura", ["estructura"]],
  ["repisas", "Repisas", ["repisa"]],
  ["puertas", "Puertas y frentes", ["puerta", "frente"]],
  ["cajones", "Cajones", ["cajon"]],
  ["fondo", "Fondo y cubierta", ["fondo", "cubierta"]],
]
const ES_CAJON = /^Caj[oó]n\b/i
const mayuscula = (t: string) => (t ? t[0].toUpperCase() + t.slice(1) : t)

type Parte = { indice: number; seccion: string | null; cajon: string | null; hoja: string; rol: string }

/** Separa «Sección: Cajón 2: frente» en sección, cajón y nombre corto de la pieza. */
function partir(p: PiezaArbol, indice: number): Parte {
  const tramos = p.nombre.split(": ")
  let hoja = tramos.pop() ?? p.nombre
  let seccion: string | null = null
  // «Repisa movible 2 (hueco 3)»: el hueco entre divisiones es la sección 3 del mueble
  const hueco = /^(.*) \(hueco (\d+)\)$/.exec(hoja)
  if (hueco) {
    hoja = hueco[1]
    tramos.push(`Sección ${hueco[2]}`)
  }
  let cajon: string | null = null
  for (const t of tramos) {
    if (ES_CAJON.test(t)) cajon = t
    else seccion = seccion ? `${seccion}: ${t}` : t
  }
  return { indice, seccion, cajon, hoja, rol: p.rol }
}

function grupos(prefijo: string, partes: Parte[]): NodoArbol[] {
  const salida: NodoArbol[] = []
  for (const [id, nombre, roles] of GRUPOS) {
    // el frente de un cajón se queda con su cajón, no con las puertas
    const mias = id === "cajones" ? partes.filter((x) => x.cajon !== null) : partes.filter((x) => x.cajon === null && roles.includes(x.rol))
    if (!mias.length) continue
    const hoja = (x: Parte): NodoArbol => ({ id: `p${x.indice}`, nombre: mayuscula(x.hoja), tipo: "pieza", piezas: [x.indice], hijos: [] })
    let hijos: NodoArbol[]
    if (id === "cajones") {
      const porCajon = new Map<string, Parte[]>()
      mias.forEach((x) => porCajon.set(x.cajon!, [...(porCajon.get(x.cajon!) ?? []), x]))
      hijos = [...porCajon].map(([c, xs]) => ({ id: `${prefijo}/cajon:${c}`, nombre: c, tipo: "cajon" as const, piezas: xs.map((x) => x.indice), hijos: xs.map(hoja) }))
    } else hijos = mias.map(hoja)
    salida.push({ id: `${prefijo}/${id}`, nombre, tipo: "grupo", piezas: mias.map((x) => x.indice), hijos })
  }
  return salida
}

/** El árbol completo. Con un solo cuerpo no hay nivel de secciones: los grupos cuelgan del mueble. */
export function arbolEstructura(nombreMueble: string, piezas: PiezaArbol[]): NodoArbol {
  const partes = piezas.map(partir)
  const todas = partes.map((x) => x.indice)
  const secciones = [...new Set(partes.map((x) => x.seccion).filter((s): s is string => s !== null))]
  if (!secciones.length) return { id: "mueble", nombre: nombreMueble, tipo: "mueble", piezas: todas, hijos: grupos("mueble", partes) }

  const hijos: NodoArbol[] = secciones.map((s) => {
    const suyas = partes.filter((x) => x.seccion === s)
    return { id: `sec:${s}`, nombre: s, tipo: "seccion", piezas: suyas.map((x) => x.indice), hijos: grupos(`sec:${s}`, suyas) }
  })
  // lo que no es de ninguna sección (una cubierta corrida, por ejemplo) cuelga directo del mueble
  const sueltas = partes.filter((x) => x.seccion === null).map((x) => ({ ...x, hoja: x.hoja.split(" · ").pop() ?? x.hoja }))
  return { id: "mueble", nombre: nombreMueble, tipo: "mueble", piezas: todas, hijos: [...hijos, ...grupos("mueble", sueltas)] }
}

/** Busca una rama por su id. */
export function nodoDe(raiz: NodoArbol, id: string): NodoArbol | null {
  if (raiz.id === id) return raiz
  for (const h of raiz.hijos) {
    const n = nodoDe(h, id)
    if (n) return n
  }
  return null
}

/** Ramas que empiezan abiertas: el mueble y sus secciones; los grupos sólo si el mueble es chico. */
export function abiertasDeInicio(raiz: NodoArbol): string[] {
  const chico = raiz.piezas.length <= 16
  const ids: string[] = [raiz.id]
  const baja = (n: NodoArbol) => {
    if (n.tipo === "seccion" && raiz.hijos.filter((h) => h.tipo === "seccion").length <= 4) ids.push(n.id)
    if (n.tipo === "grupo" && chico) ids.push(n.id)
    n.hijos.forEach(baja)
  }
  raiz.hijos.forEach(baja)
  return ids
}

/** Los ids de las ramas que hay que abrir para que se vea una pieza. */
export function caminoA(raiz: NodoArbol, indice: number): string[] {
  const camino: string[] = []
  const baja = (n: NodoArbol): boolean => {
    if (n.tipo === "pieza") return n.piezas[0] === indice
    if (!n.piezas.includes(indice)) return false
    camino.push(n.id)
    n.hijos.some(baja)
    return true
  }
  baja(raiz)
  return camino
}
