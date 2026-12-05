import "server-only"

// Buscador de modelos 3D gratis (sólo servidor): pregunta a Sketchfab y Poly Haven en paralelo, cada
// una con su tiempo límite, y guarda las respuestas (una búsqueda repetida no vuelve a salir a la red):
// la lista de Poly Haven en la caché de Next y las búsquedas de Sketchfab en memoria, con tope. Si una fuente falla o tarda, se muestran las demás.
import { type Modelo, claveIngles, conPalabra, enIngles, leerPolyHaven, leerSketchfab, mezclar, quitarFueraDeTema } from "./fuentes"

// Poly Haven pide un User-Agent propio que identifique al programa
const CABECERAS = { "User-Agent": "HETNA-Modelos3D/1.0 (+https://hetnacnc.com/mx/modelos-3d-gratis)", Accept: "application/json" }

// `revalidar`: segundos en la caché de Next, o false para no guardar ahí
async function pedir(url: string, segundos: number, revalidar: number | false): Promise<unknown> {
  const r = await fetch(url, {
    headers: CABECERAS,
    signal: AbortSignal.timeout(segundos * 1000),
    ...(revalidar === false ? { cache: "no-store" as const } : { next: { revalidate: revalidar } }),
  })
  if (!r.ok) throw new Error(`${new URL(url).hostname} ${r.status}`)
  return r.json()
}

// Sketchfab: una consulta por búsqueda distinta. No va a la caché de Next (en disco no tiene tope):
// se guarda aquí en memoria, las últimas 300 búsquedas por 6 horas
const MEMORIA = new Map<string, { hasta: number; m: Modelo[] }>()
const MAX_MEMORIA = 300
async function sketchfab(q: string): Promise<Modelo[]> {
  const guardado = MEMORIA.get(q)
  if (guardado && guardado.hasta > Date.now()) return guardado.m
  const u = `https://api.sketchfab.com/v3/search?type=models&downloadable=true&count=24&q=${encodeURIComponent(q)}`
  const m = leerSketchfab(await pedir(u, 6, false))
  MEMORIA.delete(q)
  MEMORIA.set(q, { hasta: Date.now() + 6 * 3600 * 1000, m })
  while (MEMORIA.size > MAX_MEMORIA) MEMORIA.delete(MEMORIA.keys().next().value as string)
  return m
}

// la lista completa de modelos de Poly Haven (~500) cambia poco: se guarda un día y se filtra aquí
async function polyHaven(consultas: string[]): Promise<Modelo[]> {
  return leerPolyHaven(await pedir("https://api.polyhaven.com/assets?t=models", 6, 60 * 60 * 24), consultas)
}

export type ResultadoBusqueda = { consulta: string; enIngles: string | null; modelos: Modelo[]; fallaron: string[] }

// En español: si ya se buscó en inglés, sólo los que traen todas las palabras (Sketchfab busca
// "parecido"). La rama en inglés se filtra con claveIngles al armar los pedidos.
async function sketchfabEnEspanol(consulta: string, yaEnIngles: boolean): Promise<Modelo[]> {
  const m = await sketchfab(consulta)
  return yaEnIngles ? conPalabra(m, consulta) : m
}

// `consulta` ya limpia (limpiarConsulta) y de 2 letras o más: la página lo revisa
export async function buscarModelos(consulta: string): Promise<ResultadoBusqueda> {
  const ingles = enIngles(consulta)
  // en el orden en que se muestran: en inglés primero (más y mejores resultados), luego en español,
  // luego Poly Haven
  const pedidos: { fuente: string; p: Promise<Modelo[]> }[] = [
    ...(ingles ? [{ fuente: "Sketchfab", p: sketchfab(ingles).then((m) => conPalabra(m, claveIngles(ingles, consulta))) }] : []),
    { fuente: "Sketchfab", p: sketchfabEnEspanol(consulta, !!ingles) },
    // (Poly Haven también: con traducción sólo cuenta el nombre, que traiga todas las palabras traducidas)
    { fuente: "Poly Haven", p: polyHaven(ingles ? [consulta, ingles] : [consulta]).then((m) => (ingles ? conPalabra(m, claveIngles(ingles, consulta)) : m)) },
  ]
  const r = await Promise.allSettled(pedidos.map((x) => x.p))
  const fallaron = [...new Set(pedidos.filter((_, i) => r[i].status === "rejected").map((x) => x.fuente))]
  // (se filtra cada lista antes de juntarlas, así el tope de 36 no se queda corto)
  const consultas = ingles ? [consulta, ingles] : [consulta]
  const listas = r.map((x) => (x.status === "fulfilled" ? quitarFueraDeTema(x.value, consultas) : []))
  return { consulta, enIngles: ingles, modelos: mezclar(listas), fallaron }
}
