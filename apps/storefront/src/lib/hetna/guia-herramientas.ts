// Qué hace cada herramienta del Estudio 2D, en 3 pasos, y ejemplos listos para abrir.
// Pedido de Vlado (16 dic 2026): "el usuario no entiende qué hace cada módulo, no hay
// ejemplos". Sale arriba (una franja corta) y abajo de la herramienta (tarjetas).
// Los ejemplos abren la herramienta con esas medidas (cada una lee su URL al cargar).

import type { Gen } from "@/lib/generador/empaques"
import type { FiguraEjemplo } from "@/components/hetna/estudio/DibujoEjemplo"
import { GUIAS_3D } from "@/lib/hetna/guia-herramientas-3d"

export type EjemploHerramienta = {
  titulo: string
  texto: string
  // ruta sin idioma, p. ej. "/disenar/caja-con-juntas?tipo=bisagra&x=180"
  href: string
  // foto real en /public (si hay)
  imagen?: string
  // dibujo del empaque armado (plantillas-empaque)
  empaque?: { gen: Gen; lados?: number }
  // dibujo isométrico de madera (cajas y muebles) cuando no hay foto
  figura?: FiguraEjemplo
}

export type GuiaHerramienta = {
  que: string
  pasos: [string, string, string]
  ejemplos: EjemploHerramienta[]
}

const CAJA = "/disenar/caja-con-juntas"
const EMPAQUE = "/disenar/plantillas-empaque"
const MUEBLES = "/cam/muebles?modo=guiado"

export const GUIAS: Record<string, GuiaHerramienta> = {
  "caja-con-juntas": {
    que: "Diseña cajas de madera, MDF o acrílico con uniones de dedo que encajan sin clavos. Pones las medidas y te da el archivo listo para tu láser o router.",
    pasos: ["Elige el tipo de caja y sus medidas", "Pon el espesor de tu material", "Descarga DXF o SVG, o pide que un taller la corte"],
    ejemplos: [
      { titulo: "Caja de regalo con tapa", texto: "Tapa que se quita, para vino, dulces o recuerdos.", href: `${CAJA}?tipo=sobrepuesta&x=200&y=150&h=100&thickness=3&outside=1`, imagen: "/img/estudio/caja-con-juntas.jpg" },
      { titulo: "Caja de té con bisagra", texto: "La tapa gira sobre dos pernos y se detiene sola.", href: `${CAJA}?tipo=bisagra&x=220&y=120&h=90&thickness=3&outside=1`, figura: "caja-bisagra" },
      { titulo: "Organizador de cajón", texto: "Rejilla a la medida de adentro de tu cajón.", href: `${CAJA}?tipo=separadores&x=300&y=400&h=60&thickness=3&outside=0`, figura: "organizador" },
      { titulo: "Cajonera de escritorio", texto: "Carcasa con cajón y jaladera para clips o joyas.", href: `${CAJA}?tipo=cajonera&x=160&y=200&h=90&thickness=3&outside=1`, figura: "cajonera" },
      { titulo: "Charola para servir", texto: "Abierta, para servir o para guardar cosas a la vista.", href: `${CAJA}?tipo=abierta&x=350&y=250&h=60&thickness=6&outside=1`, figura: "charola" },
      { titulo: "Caja corrediza para lápices", texto: "Tapa que corre por una ranura.", href: `${CAJA}?tipo=corrediza&x=200&y=70&h=50&thickness=3&outside=1`, figura: "caja-corrediza" },
    ],
  },
  "plantillas-empaque": {
    que: "Plantillas de cajas de cartón, bolsas y sobres a la medida de tu producto, para imprimir y cortar a mano, con plotter (Cricut, Silhouette) o con láser.",
    pasos: ["Elige el empaque y pon las medidas de tu producto", "Revisa cómo queda armado", "Descarga PDF, SVG o DXF, o mándalo a cortar"],
    ejemplos: [
      { titulo: "Caja para jabón artesanal", texto: "Caja almohada que cierra sin pegamento.", href: `${EMPAQUE}?modelo=jabon`, empaque: { gen: "pillow" } },
      { titulo: "Caja para 6 cupcakes", texto: "Con ventana para que se vea el producto.", href: `${EMPAQUE}?modelo=cupcakes`, empaque: { gen: "cajaVentana" } },
      { titulo: "Caja para pizza", texto: "Con la tapa unida, en cartón corrugado.", href: `${EMPAQUE}?modelo=pizza`, empaque: { gen: "bisagra" } },
      { titulo: "Bolsa de regalo con asas", texto: "Con fuelle y ojales para listón.", href: `${EMPAQUE}?modelo=bolsa-asa`, empaque: { gen: "bolsaAsa" } },
      { titulo: "Caja de envío autoarmable", texto: "Para tu tienda en línea, sin cinta.", href: `${EMPAQUE}?modelo=envio`, empaque: { gen: "envio" } },
      { titulo: "Sobre para invitaciones", texto: "Sobre de cuatro puntas para bodas y XV años.", href: `${EMPAQUE}?modelo=sobre-puntas`, empaque: { gen: "sobrePuntas" } },
    ],
  },
  "despiece-muebles": {
    que: "Diseña muebles de melamina o MDF (gabinetes de cocina, closets, libreros) y obtén el despiece: cada tabla con sus medidas, los cantos y el acomodo en hojas.",
    pasos: ["Elige un mueble y ajusta sus medidas", "Revisa las piezas planas y cómo se ve armado", "Descarga el despiece o cotiza el corte con un taller"],
    ejemplos: [
      { titulo: "Gabinete de cocina", texto: "Bajo de 2 puertas con medidas estándar; hay altos y alacenas.", href: `${MUEBLES}&mueble=gabinete`, figura: "gabinete" },
      { titulo: "Closet o ropero", texto: "Ropero de 2 puertas a tu medida, con su despiece.", href: `${MUEBLES}&mueble=ropero`, figura: "closet" },
      { titulo: "Librero", texto: "Repisas a la altura que necesites.", href: `${MUEBLES}&mueble=librero`, figura: "librero" },
      { titulo: "Mueble para TV", texto: "Bajo y largo para la sala, a tu medida.", href: `${MUEBLES}&mueble=centro-tv`, figura: "mueble-tv" },
    ],
  },
  vectorizador: {
    que: "Convierte una imagen (logo, dibujo, silueta o letras) en líneas vectoriales DXF o SVG que tu láser, router o plasma puede cortar.",
    pasos: ["Sube tu imagen o prueba con un ejemplo", "Ajusta el detalle hasta que las líneas se vean limpias", "Descarga DXF o SVG, o mándalo a cortar"],
    ejemplos: [
      { titulo: "Logo de tu negocio", texto: "De PNG a DXF para un letrero o sello en MDF.", href: "/disenar/vectorizador?ejemplo=logo", imagen: "/ejemplos/logo-nopal.png" },
      { titulo: "Paisaje para letrero", texto: "Silueta de montañas para cortar en acero o MDF.", href: "/disenar/vectorizador?ejemplo=montanas", imagen: "/ejemplos/montanas.png" },
      { titulo: "Nombre para boda", texto: "Letras para centro de mesa o letrero de recepción.", href: "/disenar/vectorizador?ejemplo=nombre", imagen: "/ejemplos/nombre-boda.png" },
    ],
  },
  "imagen-multicapa": {
    que: "Separa una imagen en 2 a 5 capas para cortarlas y pegarlas una sobre otra: lo más oscuro queda al fondo y lo más claro al frente.",
    pasos: ["Sube tu imagen o prueba con un ejemplo", "Elige cuántas capas, la forma y, si quieres, el efecto mandala", "Descarga cada capa por separado y pégalas en orden con los barrenos alineados"],
    ejemplos: [
      { titulo: "Paisaje en capas", texto: "Montañas con profundidad para un cuadro de pared.", href: "/disenar/imagen-multicapa?ejemplo=montanas", imagen: "/ejemplos/montanas.png" },
      { titulo: "Logo con volumen", texto: "Tu logo en capas para la recepción.", href: "/disenar/imagen-multicapa?ejemplo=logo", imagen: "/ejemplos/logo-nopal.png" },
    ],
  },
  "grabado-foto": {
    que: "Convierte una foto en un archivo para grabarla con láser en madera, MDF, piel o acrílico, con tonos de gris o puntos.",
    pasos: ["Sube tu foto o prueba con un ejemplo", "Elige el material y ajusta brillo y contraste", "Descarga la imagen lista para tu láser"],
    ejemplos: [
      { titulo: "Foto de tu taller en madera", texto: "Un cuadro grabado para la pared de tu negocio.", href: "/disenar/grabado-foto?ejemplo=taller", imagen: "/img/relieve-ia/laser-foto.webp" },
      { titulo: "Foto de tu máquina", texto: "Placa grabada para regalo o para tu mostrador.", href: "/disenar/grabado-foto?ejemplo=impresora", imagen: "/img/relieve-ia/impresora-foto.webp" },
    ],
  },
  "organizador-herramientas": {
    que: "Toma una foto de tus herramientas sobre una hoja blanca y te da el inserto con la silueta de cada una, para cortar en espuma o MDF y que cada herramienta tenga su lugar.",
    pasos: ["Pon las herramientas sobre una hoja carta y toma la foto desde arriba", "Ajusta la holgura y el grosor del material", "Descarga DXF, SVG o STL, o mándalo a cortar"],
    ejemplos: [
      { titulo: "Llave, desarmador y pinzas", texto: "Foto de ejemplo: así debe verse la tuya (hoja blanca, mesa oscura).", href: "/disenar/organizador-herramientas?ejemplo=herramientas", imagen: "/ejemplos/herramientas-hoja.jpg" },
    ],
  },
  convertidor: {
    que: "Pasa tu archivo de un formato a otro (DXF ↔ SVG, STL ↔ OBJ, STEP a STL) y cambia su tamaño o espesor de material, sin instalar nada.",
    pasos: ["Sube tu archivo o prueba con un ejemplo", "Elige el formato de salida y, si quieres, la nueva medida", "Descarga el archivo convertido"],
    ejemplos: [
      { titulo: "SVG a DXF para tu router", texto: "Placa de letrero con barrenos, lista para VCarve o Aspire.", href: "/disenar/convertidor?ejemplo=svg", imagen: "/ejemplos/placa-letrero.svg" },
      { titulo: "DXF a SVG y reescalar", texto: "Escuadra de 120 mm: cámbiala de tamaño o pásala a SVG.", href: "/disenar/convertidor?ejemplo=dxf", imagen: "/ejemplos/vista-escuadra.png" },
      { titulo: "STL a OBJ", texto: "Estrella en 3D para pasarla a tu programa de modelado.", href: "/disenar/convertidor?ejemplo=stl", imagen: "/ejemplos/vista-estrella.png" },
    ],
  },
}

export function guiaDe(slug: string): GuiaHerramienta | undefined {
  // las del 3D Studio viven en guia-herramientas-3d.ts
  return GUIAS[slug] ?? GUIAS_3D[slug]
}
