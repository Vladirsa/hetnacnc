// Vigía del API: deja escrito CUÁNDO y POR QUÉ dejó de contestar (28 dic 2026).
//
// Ese día la tienda esperó al API más de 10 s sin que hubiera un despliegue y no
// quedó rastro de la causa. Esto anota un renglón [vigia] en pm2 logs hetna-api:
//   - "procesador ocupado": el proceso no soltó el turno (una tarea pesada corre
//     dentro del API y nadie más es atendido mientras tanto).
//   - "faltan conexiones": todas las conexiones a la base están en uso y hay
//     consultas formadas (muchas tareas a la vez o consultas lentas).
//   - "peticiones lentas": lo anterior no, pero hay peticiones esperando de más.
// Sólo mide: no cambia nada ni guarda datos de clientes (se anota la ruta sin
// consulta y con los ids ocultos). VIGIA_API=0 lo apaga.
import { monitorEventLoopDelay } from "perf_hooks"

export const CADA_MS = 2_000
export const UMBRAL_MS = 1_000
export const LENTA_MS = 4_000
const DESCANSO_MS = 30_000

export type Pool = { numUsed?: () => number; numFree?: () => number; numPendingAcquires?: () => number }
type EnCurso = { ruta: string; desde: number }
export type Foto = { atoron: number; usadas: number; libres: number; formadas: number; enCurso: EnCurso[]; memoriaMb: number }

/** La ruta sin consulta y sin ids, folios ni llaves. */
export const rutaLimpia = (url: string) =>
  String(url || "").split("?")[0].split("/").map((p) => (/\d.*\d|^[A-Za-z0-9_-]{20,}$|@|%/.test(p) ? ":id" : p)).join("/").slice(0, 90)

/** El renglón que se anota, o null si todo va bien. */
export function diagnostico(f: Foto, ahora: number): string | null {
  const lentas = f.enCurso.filter((e) => ahora - e.desde >= LENTA_MS)
  const motivo = f.atoron >= UMBRAL_MS ? "procesador ocupado" : f.formadas > 0 && f.libres === 0 ? "faltan conexiones" : lentas.length ? "peticiones lentas" : null
  if (!motivo) return null
  const peores = [...f.enCurso].sort((a, b) => a.desde - b.desde).slice(0, 5).map((e) => `${e.ruta} ${((ahora - e.desde) / 1000).toFixed(1)}s`)
  return (
    `[vigia] ${motivo}: atorado ${(f.atoron / 1000).toFixed(1)}s · base ${f.usadas} en uso, ${f.libres} libres, ${f.formadas} formadas · ` +
    `${f.enCurso.length} peticiones abiertas · memoria ${f.memoriaMb} MB${peores.length ? ` · más antiguas: ${peores.join(", ")}` : ""}`
  )
}

const abiertas = new Map<object, EnCurso>()
let prendido = false

function prender(scope: any) {
  prendido = true
  const reloj = monitorEventLoopDelay({ resolution: 50 })
  reloj.enable()
  let ultimo = 0
  let peor = 0
  const n = (f?: () => number) => { try { return f?.() ?? 0 } catch { return 0 } }
  setInterval(() => {
    const atoron = reloj.max / 1e6
    reloj.reset()
    let pool: Pool = {}
    try { pool = scope.resolve("__pg_connection__")?.client?.pool ?? {} } catch {}
    const ahora = Date.now()
    const texto = diagnostico(
      {
        atoron,
        usadas: n(pool.numUsed?.bind(pool)),
        libres: n(pool.numFree?.bind(pool)),
        formadas: n(pool.numPendingAcquires?.bind(pool)),
        enCurso: [...abiertas.values()],
        memoriaMb: Math.round(process.memoryUsage().rss / 1048576),
      },
      ahora
    )
    // Un aviso cada 30 s como mucho, salvo que el atorón sea peor que el anotado
    if (!texto || (ahora - ultimo < DESCANSO_MS && atoron <= Math.max(peor, UMBRAL_MS))) return
    ultimo = ahora
    peor = atoron
    console.warn(`${new Date(ahora).toISOString()} ${texto}`)
  }, CADA_MS).unref()
}

/** Va primero en middlewares.ts: cuenta las peticiones abiertas y prende el vigía. */
export function vigiaApi(req: any, res: any, next: () => void) {
  if (process.env.VIGIA_API === "0") return next()
  if (!prendido) prender(req.scope)
  abiertas.set(res, { ruta: `${req.method} ${rutaLimpia(req.originalUrl || req.url)}`, desde: Date.now() })
  res.once("close", () => abiertas.delete(res))
  next()
}
