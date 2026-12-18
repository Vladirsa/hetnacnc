// Catálogo inicial de fresas comunes de router CNC, para no capturarlas una por
// una. Solo trae medidas de la herramienta; los avances y las rpm se dejan
// vacíos para que el CAM use los recomendados del material.
import type { FresaCam } from "@/lib/data/cam-maquinas"

export type FresaCatalogo = Omit<FresaCam, "id">

const f = (grupo: string, nombre: string, tipo: FresaCam["tipo"], diametro: number, zanco: number, largoCorte: number, largoTotal: number, filos: number, extra: Partial<FresaCam> = {}): FresaCatalogo => ({
  grupo, nombre, tipo, diametro, angulo: tipo === "v" ? 90 : 90, zanco, largoCorte, largoTotal, voladizo: Math.round(largoTotal * 0.6), filos, materialFresa: "carburo", numero: 0, notas: "", ...extra,
})

export const CATALOGO_FRESAS: FresaCatalogo[] = [
  // Madera y MDF
  f("Madera y MDF", "Espiral up-cut 6 mm 2 filos", "upcut", 6, 6, 22, 50, 2),
  f("Madera y MDF", "Espiral up-cut 3.175 mm (1/8\") 2 filos", "upcut", 3.175, 3.175, 12, 38, 2),
  f("Madera y MDF", "Espiral up-cut 12 mm 2 filos", "upcut", 12, 12, 32, 76, 2),
  f("Madera y MDF", "Espiral down-cut 6 mm 2 filos", "downcut", 6, 6, 22, 50, 2),
  f("Madera y MDF", "Compresión 6 mm 2 filos", "compresion", 6, 6, 22, 50, 2),
  f("Madera y MDF", "Recta 8 mm 2 filos", "recta", 8, 8, 25, 60, 2),
  f("Madera y MDF", "Desbaste 12 mm", "desbaste", 12, 12, 32, 76, 3),
  // Acrílico y plásticos
  f("Acrílico y plásticos", "Un filo 3 mm acrílico", "un_filo", 3, 3, 12, 38, 1),
  f("Acrílico y plásticos", "Un filo 6 mm acrílico", "un_filo", 6, 6, 22, 50, 1),
  f("Acrílico y plásticos", "Recta pulida 6 mm 2 filos", "recta", 6, 6, 22, 50, 2),
  // Aluminio
  f("Aluminio", "Un filo 3 mm aluminio", "un_filo", 3, 3, 10, 38, 1),
  f("Aluminio", "Un filo 6 mm aluminio", "un_filo", 6, 6, 18, 50, 1),
  f("Aluminio", "Plana 6 mm 3 filos", "recta", 6, 6, 18, 50, 3),
  f("Aluminio", "Plana 10 mm 3 filos", "recta", 10, 10, 25, 70, 3),
  // Grabado y relieve
  f("Grabado y relieve", "V 60° 12 mm", "v", 12, 6, 8, 40, 2, { angulo: 60 }),
  f("Grabado y relieve", "V 90° 12 mm", "v", 12, 6, 8, 40, 2, { angulo: 90 }),
  f("Grabado y relieve", "Punta bola 3 mm 2 filos", "bola", 3, 3, 12, 38, 2),
  f("Grabado y relieve", "Punta bola 6 mm 2 filos", "bola", 6, 6, 22, 50, 2),
  f("Grabado y relieve", "Punta bola 10 mm 2 filos", "bola", 10, 10, 30, 70, 2),
  // Planeado
  f("Planeado", "Planeadora 25 mm", "planeadora", 25, 12, 5, 55, 3),
  f("Planeado", "Planeadora 50 mm", "planeadora", 50, 12, 5, 55, 3),
]

/** Agrupa el catálogo por su grupo, en el orden en que aparece. */
export function catalogoPorGrupo(): [string, FresaCatalogo[]][] {
  const m = new Map<string, FresaCatalogo[]>()
  for (const x of CATALOGO_FRESAS) m.set(x.grupo ?? "", [...(m.get(x.grupo ?? "") ?? []), x])
  return [...m.entries()]
}

/** La misma fresa ya está en la base si coincide nombre y diámetro. */
export const yaEsta = (base: { nombre: string; diametro: number }[], x: FresaCatalogo) => base.some((b) => b.nombre === x.nombre && b.diametro === x.diametro)
