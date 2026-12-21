// Las herramientas del programa único del CAM, en el orden en que se usan: diseñar → maquinar.
// `tambien`: otras ligas que viven dentro de la misma entrada del menú (pantallas unidas). «Maquinar» junta
// todo lo que convierte un diseño ya terminado en G-code (router, láser y plasma 2D; relieve; 3, 4 y 5 ejes; torno)
// y el simulador para probarlo. Cada liga de siempre (/cam/subir, /cam/lab, /cam/torno, /cam/simulador)
// sigue existiendo: ahora se llega a ellas por la barra de secciones de Maquinar.
export const PESTANAS: { href: string; corto: string; nombre: string; icono: string; grupo: string; tambien?: string[] }[] = [
  { href: "/cam/disenar", corto: "Diseñar", nombre: "vectores, texto, formas y accesorios", icono: "disenar", grupo: "Diseñar", tambien: ["/cam/accesorios"] },
  { href: "/cam/muebles", corto: "Muebles", nombre: "cocinas y muebles 3D", icono: "muebles", grupo: "Diseñar" },
  { href: "/cam/subir", corto: "Maquinar", nombre: "genera el G-code y simúlalo", icono: "3d", grupo: "Maquinar", tambien: ["/cam/lab", "/cam/torno", "/cam/simulador"] },
]

/** ¿Esta entrada del menú es la de la ruta actual? (cuenta también las ligas unidas dentro de ella) */
export function entradaActiva(p: { href: string; tambien?: string[] }, ruta: string): boolean {
  const quitar = ruta.replace(/\/+$/, "")
  return [p.href, ...(p.tambien || [])].some((h) => quitar.endsWith(h))
}

/** Pantallas unidas: una sola entrada del menú con varias secciones adentro. */
export type SeccionUnida = { href: string; herramienta: "subir" | "lab" | "torno" | "simulador" | "disenar" | "accesorios" | "armar3d"; titulo: string; nota: string }
export const SECCIONES_MAQUINAR: SeccionUnida[] = [
  { href: "/cam/subir", herramienta: "subir", titulo: "Router, láser y plasma", nota: "corte y grabado 2D → G-code" },
  { href: "/cam/lab", herramienta: "lab", titulo: "3, 4 y 5 ejes", nota: "relieves y piezas 3D: STL, STEP u OBJ → G-code" },
  { href: "/cam/torno", herramienta: "torno", titulo: "Torno", nota: "eje rotativo → G-code" },
  { href: "/cam/simulador", herramienta: "simulador", titulo: "Simulador", nota: "prueba tu G-code antes de cortar" },
]
// Accesorios (molduras, paneles tallados y costillas) son piezas que se diseñan, no muebles: van con Diseñar (21 dic 2026).
export const SECCIONES_DISENAR: SeccionUnida[] = [
  { href: "/cam/disenar", herramienta: "disenar", titulo: "Vectores y relieve", nota: "dibuja vectores, texto y formas" },
  { href: "/cam/accesorios", herramienta: "accesorios", titulo: "Accesorios", nota: "molduras, paneles tallados y costillas" },
  // liga al Diseño libre de Muebles: el armado con tableros en 3D y su despiece viven allá
  { href: "/cam/muebles?modo=libre", herramienta: "armar3d", titulo: "Armar en 3D", nota: "arma un mueble tablero por tablero y sácale el despiece" },
]
/** Las secciones de la pantalla unida a la que pertenece una herramienta (o null si va sola). */
export function seccionesDe(herramienta: string | null): SeccionUnida[] | null {
  for (const lista of [SECCIONES_MAQUINAR, SECCIONES_DISENAR]) if (lista.some((x) => x.herramienta === herramienta)) return lista
  return null
}
