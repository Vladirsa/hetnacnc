// Archivos de ejemplo para las herramientas que necesitan que el usuario suba algo
// (vectorizador, foto a grabado, organizador de herramientas, convertidor).
// Pedido de Vlado (16 dic 2026): "no hay ejemplos, los usuarios no saben ocuparlo".
// Los archivos viven en /public/ejemplos. Se cargan con un clic (ProbarEjemplo) o
// llegando con ?ejemplo=<id> desde las tarjetas de "Ideas para empezar".

export type EjemploArchivo = {
  id: string
  // texto del botón ("Logo", "Paisaje"...)
  nombre: string
  // ruta en /public
  archivo: string
  tipo: string
}

export const EJEMPLOS_ARCHIVO: Record<string, EjemploArchivo[]> = {
  vectorizador: [
    { id: "logo", nombre: "Logo", archivo: "/ejemplos/logo-nopal.png", tipo: "image/png" },
    { id: "montanas", nombre: "Paisaje", archivo: "/ejemplos/montanas.png", tipo: "image/png" },
    { id: "nombre", nombre: "Nombre", archivo: "/ejemplos/nombre-boda.png", tipo: "image/png" },
  ],
  "grabado-foto": [
    { id: "taller", nombre: "Foto de taller", archivo: "/img/relieve-ia/laser-foto.webp", tipo: "image/webp" },
    { id: "impresora", nombre: "Foto de máquina", archivo: "/img/relieve-ia/impresora-foto.webp", tipo: "image/webp" },
  ],
  "organizador-herramientas": [{ id: "herramientas", nombre: "Foto de herramientas", archivo: "/ejemplos/herramientas-hoja.jpg", tipo: "image/jpeg" }],
  convertidor: [
    { id: "svg", nombre: "SVG de letrero", archivo: "/ejemplos/placa-letrero.svg", tipo: "image/svg+xml" },
    { id: "dxf", nombre: "DXF de escuadra", archivo: "/ejemplos/escuadra.dxf", tipo: "application/dxf" },
    { id: "stl", nombre: "STL de estrella", archivo: "/ejemplos/estrella.stl", tipo: "model/stl" },
  ],
}

export async function archivoDeEjemplo(e: EjemploArchivo): Promise<File> {
  const r = await fetch(e.archivo)
  if (!r.ok) throw new Error("No se pudo bajar el ejemplo")
  const nombre = e.archivo.split("/").pop() || e.id
  return new File([await r.blob()], nombre, { type: e.tipo })
}
