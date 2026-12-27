// Última lista buena del directorio, guardada en disco (27 dic 2026).
//
// El directorio se lee de n8n y la última lista buena vivía sólo en memoria: al
// desplegar, la tienda arranca sin memoria y, si n8n tardaba más de 8 s, el
// directorio salía vacío cerca de un minuto y los 761 perfiles respondían 404 (Google
// los encuentra así varias veces al día). El archivo va fuera de .next-a/.next-b,
// que se borran en cada despliegue. Sólo trae lo público que ya sale en la página.
import { promises as fs } from "node:fs"
import path from "node:path"

/** Pasados estos días ya no se usa: una empresa que pidió su baja no debe volver. */
const DIAS_MAXIMO = 3

const ruta = () =>
  process.env.HETNA_DIRECTORIO_COPIA ||
  // Las pruebas no dejan archivos ni leen los de otra corrida
  (process.env.NODE_ENV === "test" ? "" : path.join(process.cwd(), ".directorio-copia.json"))

export async function guardarCopia<T>(lista: T[]): Promise<void> {
  const destino = ruta()
  if (!destino || !lista.length) return
  // Se escribe aparte y se renombra: nadie alcanza a leer un archivo a medias
  const temporal = `${destino}.${process.pid}-${Math.random().toString(36).slice(2, 8)}`
  try {
    await fs.writeFile(temporal, JSON.stringify({ fecha: Date.now(), lista }))
    await fs.rename(temporal, destino)
  } catch {
    await fs.rm(temporal, { force: true }).catch(() => {})
  }
}

export async function leerCopia<T>(): Promise<T[]> {
  const origen = ruta()
  if (!origen) return []
  try {
    const { fecha, lista } = JSON.parse(await fs.readFile(origen, "utf8")) as { fecha: number; lista: T[] }
    return Array.isArray(lista) && Date.now() - fecha < DIAS_MAXIMO * 86_400_000 ? lista : []
  } catch {
    return []
  }
}
