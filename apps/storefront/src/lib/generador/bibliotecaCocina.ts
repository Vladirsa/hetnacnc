// Biblioteca de gabinetes de cocina y muebles de melamina para la casa
// (libreros, roperos, cómodas, burós…): cada modelo es una receta del
// asistente de gabinete (gabinete.ts) con sus medidas de inicio; el cliente las
// cambia y lo abre en el editor.

import { GABINETE_INICIO, type OpcionesGabinete, type TipoGabinete } from "./gabinete"

/** Grupos de la biblioteca, en el orden y con el nombre que salen en pantalla. */
export const GRUPOS_MODELO = [
  ["Bajos", "Cocina: bajos"],
  ["Altos", "Cocina: altos"],
  ["Columnas", "Cocina: columnas"],
  ["Casa", "Muebles para la casa"],
  ["Closet", "Closet y vestidor"],
  ["Baño", "Baño"],
  ["Oficina", "Oficina"],
] as const

export type ModeloCocina = {
  id: string
  nombre: string
  grupo: (typeof GRUPOS_MODELO)[number][0]
  base: TipoGabinete
  medidas: { ancho: number; alto: number; fondo: number }
  receta: Partial<Omit<OpcionesGabinete, "grosor" | "gFrente" | "ancho" | "alto" | "fondo">>
  cubierta?: boolean // en el Estudio lleva cubierta corrida encima, como los bajos de cocina (lavabo, escritorio)
}

export const MODELOS_COCINA: ModeloCocina[] = [
  { id: "bajo-1p", nombre: "Bajo 1 puerta", grupo: "Bajos", base: "bajo", medidas: { ancho: 450, alto: 720, fondo: 560 }, receta: { frente: "puerta", repisas: 1 } },
  { id: "bajo-2p", nombre: "Bajo 2 puertas", grupo: "Bajos", base: "bajo", medidas: { ancho: 800, alto: 720, fondo: 560 }, receta: { frente: "puertas", repisas: 1 } },
  { id: "bajo-cajon-puertas", nombre: "Bajo cajón y puertas", grupo: "Bajos", base: "bajo", medidas: { ancho: 800, alto: 720, fondo: 560 }, receta: { frente: "cajon-puertas", repisas: 1 } },
  { id: "cajonera-3", nombre: "Cajonera 3 cajones", grupo: "Bajos", base: "bajo", medidas: { ancho: 600, alto: 720, fondo: 560 }, receta: { frente: "cajones", cajones: 3 } },
  { id: "cajonera-4", nombre: "Cajonera 4 cajones", grupo: "Bajos", base: "bajo", medidas: { ancho: 450, alto: 720, fondo: 560 }, receta: { frente: "cajones", cajones: 4 } },
  { id: "fregadero", nombre: "Fregadero", grupo: "Bajos", base: "bajo", medidas: { ancho: 800, alto: 720, fondo: 560 }, receta: { frente: "puertas", fondoTipo: "sin", techo: "travesanos", repisas: 0 } },
  { id: "esquinero", nombre: "Esquinero ciego", grupo: "Bajos", base: "bajo", medidas: { ancho: 1000, alto: 720, fondo: 560 }, receta: { frente: "esquinero", repisas: 1 } },
  { id: "abierto-bajo", nombre: "Bajo abierto (repisas)", grupo: "Bajos", base: "bajo", medidas: { ancho: 300, alto: 720, fondo: 560 }, receta: { frente: "nada", repisas: 2, techo: "completo" } },
  { id: "alto-1p", nombre: "Alto 1 puerta", grupo: "Altos", base: "alto", medidas: { ancho: 400, alto: 720, fondo: 320 }, receta: { frente: "puerta", repisas: 2 } },
  { id: "alto-2p", nombre: "Alto 2 puertas", grupo: "Altos", base: "alto", medidas: { ancho: 800, alto: 720, fondo: 320 }, receta: { frente: "puertas", repisas: 2 } },
  { id: "alto-abatible", nombre: "Alto abatible", grupo: "Altos", base: "alto", medidas: { ancho: 800, alto: 360, fondo: 320 }, receta: { frente: "abatible", repisas: 0 } },
  { id: "alto-abierto", nombre: "Alto abierto (especiero)", grupo: "Altos", base: "alto", medidas: { ancho: 300, alto: 720, fondo: 320 }, receta: { frente: "nada", repisas: 3 } },
  { id: "alacena", nombre: "Alacena 2 puertas", grupo: "Columnas", base: "columna", medidas: { ancho: 600, alto: 2100, fondo: 560 }, receta: { frente: "puertas", repisas: 4 } },
  { id: "columna-cajones", nombre: "Columna de cajones", grupo: "Columnas", base: "columna", medidas: { ancho: 600, alto: 2100, fondo: 560 }, receta: { frente: "cajones", cajones: 6 } },
  { id: "sobre-refri", nombre: "Alto sobre refrigerador", grupo: "Altos", base: "alto", medidas: { ancho: 900, alto: 400, fondo: 560 }, receta: { frente: "puertas", repisas: 0 } },
  // Muebles de la casa (melamina): mismas reglas de carpintería que la cocina.
  { id: "librero-abierto", nombre: "Librero abierto", grupo: "Casa", base: "columna", medidas: { ancho: 800, alto: 1800, fondo: 300 }, receta: { frente: "nada", repisas: 4, zoclo: 60, zocloRemetido: 20 } },
  { id: "librero-puertas", nombre: "Librero con puertas", grupo: "Casa", base: "columna", medidas: { ancho: 800, alto: 1800, fondo: 350 }, receta: { frente: "puertas", repisas: 4, zoclo: 60, zocloRemetido: 20 } },
  { id: "ropero-2p", nombre: "Ropero 2 puertas", grupo: "Casa", base: "columna", medidas: { ancho: 900, alto: 2000, fondo: 580 }, receta: { frente: "puertas", repisas: 3, zoclo: 80, zocloRemetido: 30 } },
  { id: "comoda-4", nombre: "Cómoda 4 cajones", grupo: "Casa", base: "bajo", medidas: { ancho: 800, alto: 900, fondo: 450 }, receta: { frente: "cajones", cajones: 4, techo: "completo", zoclo: 60, zocloRemetido: 20 } },
  { id: "buro-2", nombre: "Buró 2 cajones", grupo: "Casa", base: "bajo", medidas: { ancho: 450, alto: 550, fondo: 400 }, receta: { frente: "cajones", cajones: 2, techo: "completo", zoclo: 50, zocloRemetido: 20 } },
  { id: "zapatera", nombre: "Zapatera 2 puertas", grupo: "Casa", base: "bajo", medidas: { ancho: 800, alto: 1000, fondo: 350 }, receta: { frente: "puertas", repisas: 3, techo: "completo", zoclo: 60, zocloRemetido: 20 } },
  { id: "centro-tv", nombre: "Mueble de TV", grupo: "Casa", base: "bajo", medidas: { ancho: 1200, alto: 500, fondo: 420 }, receta: { frente: "nada", repisas: 1, techo: "completo", zoclo: 60, zocloRemetido: 20 } },
  { id: "repisa-pared", nombre: "Repisa de pared", grupo: "Casa", base: "alto", medidas: { ancho: 900, alto: 300, fondo: 250 }, receta: { frente: "nada", repisas: 0 } },
  // closet y vestidor: módulos de piso a techo; el de colgar lleva maletero y tubo
  { id: "closet-colgar", nombre: "Closet para colgar", grupo: "Closet", base: "columna", medidas: { ancho: 900, alto: 2200, fondo: 600 }, receta: { frente: "puertas", colgador: true, repisas: 0, zoclo: 80, zocloRemetido: 30 } },
  { id: "closet-colgar-corto", nombre: "Colgar ropa corta y repisas", grupo: "Closet", base: "columna", medidas: { ancho: 900, alto: 2200, fondo: 600 }, receta: { frente: "puertas", colgador: true, repisas: 2, zoclo: 80, zocloRemetido: 30 } },
  { id: "closet-repisas", nombre: "Closet de repisas", grupo: "Closet", base: "columna", medidas: { ancho: 600, alto: 2200, fondo: 600 }, receta: { frente: "puertas", repisas: 5, zoclo: 80, zocloRemetido: 30 } },
  { id: "closet-abierto", nombre: "Vestidor abierto (colgar)", grupo: "Closet", base: "columna", medidas: { ancho: 900, alto: 2200, fondo: 600 }, receta: { frente: "nada", colgador: true, repisas: 0, zoclo: 80, zocloRemetido: 30 } },
  { id: "closet-zapatos", nombre: "Zapatero abierto", grupo: "Closet", base: "columna", medidas: { ancho: 600, alto: 2200, fondo: 400 }, receta: { frente: "nada", repisas: 8, zoclo: 80, zocloRemetido: 30 } },
  { id: "closet-esquinero", nombre: "Closet esquinero", grupo: "Closet", base: "columna", medidas: { ancho: 1200, alto: 2200, fondo: 600 }, receta: { frente: "esquinero", colgador: true, repisas: 0, zoclo: 80, zocloRemetido: 30 } },
  { id: "closet-cajones-int", nombre: "Closet con cajones por dentro", grupo: "Closet", base: "columna", medidas: { ancho: 600, alto: 2200, fondo: 600 }, receta: { frente: "puertas", cajonesInternos: 2, repisas: 3, zoclo: 80, zocloRemetido: 30 } },
  { id: "closet-cajonera", nombre: "Cajonera de closet", grupo: "Closet", base: "bajo", medidas: { ancho: 900, alto: 900, fondo: 550 }, receta: { frente: "cajones", cajones: 3, techo: "completo", zoclo: 80, zocloRemetido: 30 } },
  // baño: el mueble de lavabo va abierto por atrás (tubería) y lleva cubierta
  { id: "lavabo-puertas", nombre: "Mueble de lavabo", grupo: "Baño", base: "bajo", medidas: { ancho: 800, alto: 820, fondo: 460 }, receta: { frente: "puertas", fondoTipo: "sin", techo: "travesanos", repisas: 0 }, cubierta: true },
  { id: "lavabo-cajones", nombre: "Lavabo con cajones", grupo: "Baño", base: "bajo", medidas: { ancho: 600, alto: 820, fondo: 460 }, receta: { frente: "cajones", cajones: 2, techo: "travesanos" }, cubierta: true },
  { id: "botiquin", nombre: "Botiquín de pared", grupo: "Baño", base: "alto", medidas: { ancho: 600, alto: 700, fondo: 150 }, receta: { frente: "puerta", repisas: 2 } },
  { id: "torre-bano", nombre: "Torre de baño", grupo: "Baño", base: "columna", medidas: { ancho: 400, alto: 1800, fondo: 320 }, receta: { frente: "puerta", repisas: 4, zoclo: 80, zocloRemetido: 30 } },
  { id: "repisa-wc", nombre: "Repisa sobre el WC", grupo: "Baño", base: "alto", medidas: { ancho: 600, alto: 600, fondo: 220 }, receta: { frente: "nada", repisas: 1 } },
  // oficina: cajoneras y hueco para la silla bajo una misma cubierta = escritorio
  { id: "oficina-cajonera", nombre: "Cajonera de escritorio", grupo: "Oficina", base: "bajo", medidas: { ancho: 450, alto: 720, fondo: 600 }, receta: { frente: "cajones", cajones: 3, techo: "travesanos", zoclo: 60, zocloRemetido: 20 }, cubierta: true },
  { id: "oficina-archivero", nombre: "Archivero 2 cajones", grupo: "Oficina", base: "bajo", medidas: { ancho: 500, alto: 720, fondo: 600 }, receta: { frente: "cajones", cajones: 2, techo: "travesanos", zoclo: 60, zocloRemetido: 20 }, cubierta: true },
  { id: "oficina-puerta", nombre: "Gabinete de escritorio", grupo: "Oficina", base: "bajo", medidas: { ancho: 450, alto: 720, fondo: 600 }, receta: { frente: "puerta", repisas: 1, techo: "travesanos", zoclo: 60, zocloRemetido: 20 }, cubierta: true },
  { id: "oficina-repisa", nombre: "Repisa de oficina", grupo: "Oficina", base: "alto", medidas: { ancho: 900, alto: 350, fondo: 280 }, receta: { frente: "nada", repisas: 0 } },
]

export function opcionesModelo(m: ModeloCocina, medidas: { ancho: number; alto: number; fondo: number }, grosor: number): OpcionesGabinete {
  return { ...GABINETE_INICIO[m.base], ...m.receta, ...medidas, grosor, gFrente: grosor }
}
