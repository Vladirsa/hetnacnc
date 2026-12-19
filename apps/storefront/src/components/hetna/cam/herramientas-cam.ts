// Las herramientas del programa único del CAM, en el orden en que se usan: diseñar → fabricar → probar.
// `tambien`: otras ligas que viven dentro de la misma entrada del menú (pantallas unidas). Por ejemplo,
// "Diseñar" y el CAM 2D son una sola pantalla con dos secciones; /cam/subir sigue existiendo pero ya no
// tiene botón propio en el menú, se llega desde la barra de secciones de Diseñar.
export const PESTANAS: { href: string; corto: string; nombre: string; icono: string; grupo: string; tambien?: string[] }[] = [
  { href: "/cam/disenar", corto: "Diseñar", nombre: "dibuja y fabrica", icono: "disenar", grupo: "Diseñar", tambien: ["/cam/subir"] },
  { href: "/cam/muebles", corto: "Muebles", nombre: "cocinas y muebles 3D", icono: "muebles", grupo: "Diseñar" },
  { href: "/cam/relieve", corto: "Relieve", nombre: "tallado 3D", icono: "relieve", grupo: "Diseñar" },
  { href: "/cam/accesorios", corto: "Accesorios", nombre: "listos para fabricar", icono: "accesorios", grupo: "Diseñar" },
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
export type SeccionUnida = { href: string; herramienta: "disenar" | "subir"; titulo: string; nota: string }
export const SECCIONES_DISENAR_FABRICAR: SeccionUnida[] = [
  { href: "/cam/disenar", herramienta: "disenar", titulo: "Dibujar", nota: "vectores, texto y formas" },
  { href: "/cam/subir", herramienta: "subir", titulo: "Fabricar", nota: "router, láser o plasma → G-code" },
]
