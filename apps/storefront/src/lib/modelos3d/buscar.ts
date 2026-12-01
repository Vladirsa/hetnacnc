import "server-only"

// Buscador de modelos 3D gratis (sólo servidor): pregunta a Sketchfab y Poly Haven en paralelo, cada
// una con su tiempo límite, y guarda las respuestas en la caché de Next (una búsqueda repetida no
// vuelve a salir a la red). Si una fuente falla o tarda, se muestran las demás.
import { type Modelo, enIngles, leerPolyHaven, leerSketchfab, limpiarConsulta, mezclar } from "./fuentes"

// Poly Haven pide un User-Agent propio que identifique al programa
const CABECERAS = { "User-Agent": "HETNA-Modelos3D/1.0 (+https://hetnacnc.com/mx/modelos-3d-gratis)", Accept: "application/json" }

async function pedir(url: string, segundos: number, revalidar: number): Promise<unknown> {
  const r = await fetch(url, { headers: CABECERAS, signal: AbortSignal.timeout(segundos * 1000), next: { revalidate: revalidar } })
  if (!r.ok) throw new Error(`${new URL(url).hostname} ${r.status}`)
  return r.json()
}

async function sketchfab(q: string): Promise<Modelo[]> {
  const u = `https://api.sketchfab.com/v3/search?type=models&downloadable=true&count=24&q=${encodeURIComponent(q)}`
  return leerSketchfab(await pedir(u, 6, 60 * 60 * 6))
}

// la lista completa de modelos de Poly Haven (~500) cambia poco: se guarda un día y se filtra aquí
async function polyHaven(consultas: string[]): Promise<Modelo[]> {
  return leerPolyHaven(await pedir("https://api.polyhaven.com/assets?t=models", 6, 60 * 60 * 24), consultas)
}

export type ResultadoBusqueda = { consulta: string; enIngles: string | null; modelos: Modelo[]; fallaron: string[] }

export async function buscarModelos(qCruda: unknown): Promise<ResultadoBusqueda> {
  const consulta = limpiarConsulta(qCruda)
  if (consulta.length < 2) return { consulta, enIngles: null, modelos: [], fallaron: [] }
  const ingles = enIngles(consulta)
  const pedidos: [string, Promise<Modelo[]>][] = [
    ["Sketchfab", sketchfab(consulta)],
    ...(ingles ? ([["Sketchfab", sketchfab(ingles)]] as [string, Promise<Modelo[]>][]) : []),
    ["Poly Haven", polyHaven(ingles ? [consulta, ingles] : [consulta])],
  ]
  const r = await Promise.allSettled(pedidos.map(([, p]) => p))
  const fallaron = [...new Set(pedidos.filter((_, i) => r[i].status === "rejected").map(([n]) => n))]
  const listas = r.map((x) => (x.status === "fulfilled" ? x.value : []))
  // en inglés primero (más y mejores resultados), luego en español, luego Poly Haven
  const orden = ingles ? [listas[1], listas[0], listas[2]] : listas
  return { consulta, enIngles: ingles, modelos: mezclar(orden), fallaron }
}
