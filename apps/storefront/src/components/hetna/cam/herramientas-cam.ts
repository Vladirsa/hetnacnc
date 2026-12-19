// Las herramientas del programa único del CAM, en el orden en que se usan: diseñar → fabricar → probar.
// `tambien`: otras ligas que viven dentro de la misma entrada del menú (pantallas unidas). Por ejemplo,
// "Diseñar" y el CAM 2D son una sola pantalla con dos secciones; /cam/subir sigue existiendo pero ya no
// tiene botón propio en el menú, se llega desde la barra de secciones de Diseñar.
export const PESTANAS: { href: string; corto: string; nombre: string; icono: string; grupo: string; tambien?: string[] }[] = [
  { href: "/cam/disenar", corto: "Diseñar", nombre: "dibuja y fabrica", icono: "disenar", grupo: "Diseñar", tambien: ["/cam/subir"] },
  { href: "/cam/muebles", corto: "Muebles", nombre: "cocinas y muebles 3D", icono: "muebles", grupo: "Diseñar" },
  { href: "/cam/relieve", corto: "Relieve", nombre: "tallado y accesorios", icono: "relieve", grupo: "Diseñar", tambien: ["/cam/accesorios"] },
  { href: "/cam/lab", corto: "3D", nombre: "3, 4 y 5 ejes", icono: "3d", grupo: "Fabricar" },
  { href: "/cam/torno", corto: "Torno", nombre: "eje rotativo", icono: "torno", grupo: "Fabricar" },
  { href: "/cam/simulador", corto: "Simulador", nombre: "prueba tu G-code", icono: "simulador", grupo: "Probar" },
]

/** ¿Esta entrada del menú es la de la ruta actual? (cuenta también las ligas unidas dentro de ella) */
export function entradaActiva(p: { href: string; tambien?: string[] }, ruta: string): boolean {
  const quitar = ruta.replace(/\/+$/, "")
  return [p.href, ...(p.tambien || [])].some((h) => quitar.endsWith(h))
}

/** Pantallas unidas: una sola entrada del menú con varias secciones adentro. */
export type SeccionUnida = { href: string; herramienta: "disenar" | "subir" | "relieve" | "accesorios"; titulo: string; nota: string }
export const SECCIONES_DISENAR_FABRICAR: SeccionUnida[] = [
  { href: "/cam/disenar", herramienta: "disenar", titulo: "Dibujar", nota: "vectores, texto y formas" },
  { href: "/cam/subir", herramienta: "subir", titulo: "Fabricar", nota: "router, láser o plasma → G-code" },
]
export const SECCIONES_RELIEVE_ACCESORIOS: SeccionUnida[] = [
  { href: "/cam/relieve", herramienta: "relieve", titulo: "Relieve 3D", nota: "tallado 3D desde una imagen o un diseño" },
  { href: "/cam/accesorios", herramienta: "accesorios", titulo: "Accesorios", nota: "piezas listas para fabricar" },
]
/** Las secciones de la pantalla unida a la que pertenece una herramienta (o null si va sola). */
export function seccionesDe(herramienta: string | null): SeccionUnida[] | null {
  for (const lista of [SECCIONES_DISENAR_FABRICAR, SECCIONES_RELIEVE_ACCESORIOS]) if (lista.some((x) => x.herramienta === herramienta)) return lista
  return null
}
