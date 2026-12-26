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
  // Si viene, el archivo se arma en el navegador (piezas 3D de ejemplo) y `archivo` se ignora
  generar?: () => Promise<File>
}

export const EJEMPLOS_ARCHIVO: Record<string, EjemploArchivo[]> = {
  vectorizador: [
    { id: "logo", nombre: "Logo", archivo: "/ejemplos/logo-nopal.png", tipo: "image/png" },
    { id: "montanas", nombre: "Paisaje", archivo: "/ejemplos/montanas.png", tipo: "image/png" },
    { id: "nombre", nombre: "Nombre", archivo: "/ejemplos/nombre-boda.png", tipo: "image/png" },
  ],
  "imagen-multicapa": [
    { id: "taller", nombre: "Foto de taller", archivo: "/img/relieve-ia/laser-foto.webp", tipo: "image/webp" },
    { id: "montanas", nombre: "Paisaje", archivo: "/ejemplos/montanas.png", tipo: "image/png" },
    { id: "logo", nombre: "Logo", archivo: "/ejemplos/logo-nopal.png", tipo: "image/png" },
  ],
  servilleteros: [
    { id: "osito", nombre: "Osito", archivo: "/ejemplos/osito.png", tipo: "image/png" },
    { id: "logo", nombre: "Nopal", archivo: "/ejemplos/logo-nopal.png", tipo: "image/png" },
  ],
  "grabado-foto": [
    { id: "taller", nombre: "Foto de taller", archivo: "/img/relieve-ia/laser-foto.webp", tipo: "image/webp" },
    { id: "impresora", nombre: "Foto de máquina", archivo: "/img/relieve-ia/impresora-foto.webp", tipo: "image/webp" },
  ],
  "organizador-herramientas": [{ id: "herramientas", nombre: "Foto de herramientas", archivo: "/ejemplos/herramientas-hoja.jpg", tipo: "image/jpeg" }],
  // 3D Studio (17 dic 2026): piezas reales para probar sin tener un STL
  "moldes-3d": [
    { id: "figura", nombre: "Figura (peón)", archivo: "", tipo: "model/stl", generar: async () => { const m = await import("@/lib/generador/piezas-ejemplo"); return m.archivoSTL("peon.stl", m.peonDeEjemplo()) } },
  ],
  "partir-3d": [
    { id: "jarron", nombre: "Jarrón de 36 cm", archivo: "", tipo: "model/stl", generar: async () => { const m = await import("@/lib/generador/piezas-ejemplo"); return m.archivoSTL("jarron-36cm.stl", m.jarronDeEjemplo()) } },
  ],
  "stl-a-bloques": [
    { id: "corazon", nombre: "Corazón", archivo: "", tipo: "model/stl", generar: async () => { const m = await import("@/lib/generador/piezas-ejemplo"); return m.archivoSTL("corazon.stl", m.corazonDeEjemplo()) } },
    { id: "peon", nombre: "Peón de ajedrez", archivo: "", tipo: "model/stl", generar: async () => { const m = await import("@/lib/generador/piezas-ejemplo"); return m.archivoSTL("peon.stl", m.peonDeEjemplo()) } },
    { id: "osito", nombre: "Osito (imagen)", archivo: "/ejemplos/osito.png", tipo: "image/png" },
  ],
  convertidor: [
    { id: "svg", nombre: "SVG de letrero", archivo: "/ejemplos/placa-letrero.svg", tipo: "image/svg+xml" },
    { id: "dxf", nombre: "DXF de escuadra", archivo: "/ejemplos/escuadra.dxf", tipo: "application/dxf" },
    { id: "stl", nombre: "STL de estrella", archivo: "/ejemplos/estrella.stl", tipo: "model/stl" },
  ],
}

export async function archivoDeEjemplo(e: EjemploArchivo): Promise<File> {
  if (e.generar) return e.generar()
  const r = await fetch(e.archivo)
  if (!r.ok) throw new Error("No se pudo bajar el ejemplo")
  const nombre = e.archivo.split("/").pop() || e.id
  return new File([await r.blob()], nombre, { type: e.tipo })
}
