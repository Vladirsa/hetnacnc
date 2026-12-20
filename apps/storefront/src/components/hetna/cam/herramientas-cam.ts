// Las herramientas del programa único del CAM, en el orden en que se usan: diseñar → maquinar.
// `tambien`: otras ligas que viven dentro de la misma entrada del menú (pantallas unidas). «Maquinar» junta
// todo lo que convierte un diseño ya terminado en G-code (router, láser y plasma 2D; relieve; 3, 4 y 5 ejes; torno)
// y el simulador para probarlo. Cada liga de siempre (/cam/subir, /cam/lab, /cam/torno, /cam/simulador)
// sigue existiendo: ahora se llega a ellas por la barra de secciones de Maquinar.
export const PESTANAS: { href: string; corto: string; nombre: string; icono: string; grupo: string; tambien?: string[] }[] = [
  { href: "/cam/disenar", corto: "Diseñar", nombre: "dibuja vectores, texto y formas", icono: "disenar", grupo: "Diseñar" },
  { href: "/cam/muebles", corto: "Muebles", nombre: "cocinas, muebles y accesorios", icono: "muebles", grupo: "Diseñar", tambien: ["/cam/accesorios"] },
  { href: "/cam/subir", corto: "Maquinar", nombre: "genera el G-code y simúlalo", icono: "3d", grupo: "Maquinar", tambien: ["/cam/relieve", "/cam/lab", "/cam/torno", "/cam/simulador"] },
]

/** ¿Esta entrada del menú es la de la ruta actual? (cuenta también las ligas unidas dentro de ella) */
export function entradaActiva(p: { href: string; tambien?: string[] }, ruta: string): boolean {
  const quitar = ruta.replace(/\/+$/, "")
  return [p.href, ...(p.tambien || [])].some((h) => quitar.endsWith(h))
}

/** Pantallas unidas: una sola entrada del menú con varias secciones adentro. */
export type SeccionUnida = { href: string; herramienta: "subir" | "lab" | "torno" | "simulador" | "relieve" | "muebles" | "accesorios"; titulo: string; nota: string }
export const SECCIONES_MAQUINAR: SeccionUnida[] = [
  { href: "/cam/subir", herramienta: "subir", titulo: "Router, láser y plasma", nota: "corte y grabado 2D → G-code" },
  { href: "/cam/relieve", herramienta: "relieve", titulo: "Relieve 3D", nota: "el relieve de Diseñar → STL, desbaste y acabado" },
  { href: "/cam/lab", herramienta: "lab", titulo: "3, 4 y 5 ejes", nota: "piezas 3D: STL, STEP u OBJ → G-code" },
  { href: "/cam/torno", herramienta: "torno", titulo: "Torno", nota: "eje rotativo → G-code" },
  { href: "/cam/simulador", herramienta: "simulador", titulo: "Simulador", nota: "prueba tu G-code antes de cortar" },
]
export const SECCIONES_MUEBLES: SeccionUnida[] = [
  { href: "/cam/muebles", herramienta: "muebles", titulo: "Muebles", nota: "cocinas y muebles 3D" },
  { href: "/cam/accesorios", herramienta: "accesorios", titulo: "Accesorios", nota: "piezas listas para fabricar" },
]
/** Las secciones de la pantalla unida a la que pertenece una herramienta (o null si va sola). */
export function seccionesDe(herramienta: string | null): SeccionUnida[] | null {
  for (const lista of [SECCIONES_MAQUINAR, SECCIONES_MUEBLES]) if (lista.some((x) => x.herramienta === herramienta)) return lista
  return null
}
