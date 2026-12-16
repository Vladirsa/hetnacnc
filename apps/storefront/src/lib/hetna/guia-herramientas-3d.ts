// Guías (qué hace, 3 pasos e ideas para empezar) de las herramientas del 3D Studio,
// con el mismo formato que las del 2D (guia-herramientas.ts). Pedido de Vlado
// (16 dic 2026): "no enseña qué hace, no da ejemplo". Las imágenes son capturas
// REALES de la Vista 3D de cada herramienta (lib/hetna/ejemplos) y cada ejemplo
// abre la herramienta con ese diseño (las herramientas leen su URL al cargar).
import type { GuiaHerramienta } from "@/lib/hetna/guia-herramientas"

import cortadores from "@/lib/hetna/ejemplos/cortadores-galletas"
import letras from "@/lib/hetna/ejemplos/letras-3d"
import llaveros from "@/lib/hetna/ejemplos/llaveros"

const LLAVEROS = "/disenar/llaveros"
const CORTADORES = "/disenar/cortadores-galletas"

export const GUIAS_3D: Record<string, GuiaHerramienta> = {
  "letras-3d": {
    que: "Letras 3D en caja para fachadas, recepciones y logotipos: escribe tu texto, elige tipografía y medidas, y descarga el corte para router o láser o las piezas para impresión 3D. Con espacio para tira LED.",
    pasos: ["Escribe el texto y elige la tipografía", "Ajusta alto, fondo y materiales", "Descarga el corte o el STL"],
    ejemplos: [
      { titulo: "Letras en MDF con frente de acrílico", texto: "Para router o láser: caja de MDF y frente de acrílico, con barreno para el cable.", href: "/disenar/letras-3d", imagen: letras[0].img },
      { titulo: "Letras para impresión 3D", texto: "Las mismas letras en piezas para tu impresora, con hueco para LED.", href: "/disenar/letras-3d?modo=impresion" },
    ],
  },
  llaveros: {
    que: "Llaveros, placas y adornos con nombre listos para imprimir en 3D: escribe el texto, elige la forma y la tipografía, y descarga el STL. Puedes hacer muchos nombres de una vez.",
    pasos: ["Elige un modelo o una forma", "Escribe el nombre y la tipografía", "Descarga el STL para imprimir"],
    ejemplos: [
      { titulo: "Llavero con nombre", texto: "Rectángulo con letra cursiva en relieve.", href: `${LLAVEROS}?texto=Sof%C3%ADa&forma=rect&fuente=pacifico`, imagen: llaveros[0].img },
      { titulo: "Placa para mascota", texto: "Círculo con el nombre; atrás cabe el teléfono.", href: `${LLAVEROS}?texto=Max&forma=circulo&fuente=montserrat`, imagen: llaveros[1].img },
      { titulo: "Llavero de corazón", texto: "Para regalar: corazón con nombre en letra Lobster.", href: `${LLAVEROS}?texto=Mam%C3%A1&forma=corazon&fuente=lobster`, imagen: llaveros[2].img },
    ],
  },
  "cortadores-galletas": {
    que: "Cortadores de galletas a tu medida para imprimir en 3D: elige una forma, escribe un nombre o sube tu dibujo, ajusta tamaño y altura, agrega un sello si quieres y descarga el STL.",
    pasos: ["Elige forma, nombre o tu dibujo", "Ajusta tamaño, pared y sello", "Descarga el STL para imprimir"],
    ejemplos: [
      { titulo: "Corazón", texto: "Cortador de 7 cm con ceja para apoyar la mano.", href: `${CORTADORES}?icono=corazon`, imagen: cortadores[0].img },
      { titulo: "Estrella", texto: "Clásico para fiestas y galletas decoradas.", href: `${CORTADORES}?icono=estrella`, imagen: cortadores[1].img },
      { titulo: "Copo de nieve", texto: "Para la temporada de Navidad.", href: `${CORTADORES}?icono=copo`, imagen: cortadores[2].img },
    ],
  },
}
