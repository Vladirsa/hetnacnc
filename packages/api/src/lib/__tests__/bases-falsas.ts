// Bases de mentiras para las pruebas: una Supabase (PostgREST) y un knex en
// memoria, con sólo lo que usan los pagos del Cotizador. Nada sale a internet.
type Fila = Record<string, any>

const norm = (v: any) => (v instanceof Date ? v.toISOString() : v)
const cmp = (a: any, b: any) => {
  const x = norm(a)
  const y = norm(b)
  return x === y ? 0 : x > y ? 1 : -1
}

// ── Supabase ──────────────────────────────────────────────────────────────
export function supaFalsa(tablas: Record<string, Fila[]>, unicas: Record<string, string[]> = {}) {
  const llamadas: { metodo: string; ruta: string; cuerpo: any }[] = []
  /** Si regresa un error, esa llamada falla (para simular caídas). */
  const estado: { falla?: (metodo: string, ruta: string, cuerpo: any) => string | null | undefined | false } = {}
  let n = 0

  const prueba = (fila: Fila, col: string, exp: string): boolean => {
    if (exp.startsWith("not.")) return !prueba(fila, col, exp.slice(4))
    const i = exp.indexOf(".")
    const op = exp.slice(0, i)
    const val = exp.slice(i + 1)
    const v = norm(fila[col])
    if (op === "is") return val === "null" ? v == null : String(v) === val
    if (op === "in") return val.slice(1, -1).split(",").includes(String(v))
    if (v == null) return false
    if (op === "eq") return String(v) === val
    if (op === "ilike") return String(v).toLowerCase() === val.toLowerCase()
    if (op === "neq") return String(v) !== val
    if (op === "lt") return String(v) < val
    if (op === "gt") return String(v) > val
    if (op === "gte") return String(v) >= val
    if (op === "lte") return String(v) <= val
    throw new Error(`operador no simulado: ${op}`)
  }

  const supa = async (ruta: string, init: any = {}): Promise<any> => {
    const metodo = init.method || "GET"
    const cuerpo = init.body ? JSON.parse(init.body) : null
    llamadas.push({ metodo, ruta, cuerpo })
    const mal = estado.falla?.(metodo, ruta, cuerpo)
    if (mal) throw new Error(mal)
    const [camino, consulta = ""] = ruta.replace("/rest/v1/", "").split("?")
    const params = consulta.split("&").filter(Boolean).map((p) => {
      const i = p.indexOf("=")
      return [p.slice(0, i), decodeURIComponent(p.slice(i + 1))] as const
    })
    const tabla = (tablas[camino] ||= [])
    const filtros = params.filter(([k]) => !["select", "order", "limit", "offset", "on_conflict"].includes(k))
    const pasa = (f: Fila) =>
      filtros.every(([k, v]) => {
        if (k !== "or") return prueba(f, k, v)
        return v.slice(1, -1).split(",").some((x) => prueba(f, x.slice(0, x.indexOf(".")), x.slice(x.indexOf(".") + 1)))
      })
    const quiere = String(init.headers?.Prefer || "")
    if (metodo === "POST") {
      const llave = (params.find(([k]) => k === "on_conflict")?.[1] || (unicas[camino] || []).join(",")).split(",").filter(Boolean)
      const salida: Fila[] = []
      for (const x of Array.isArray(cuerpo) ? cuerpo : [cuerpo]) {
        const ya = llave.length ? tabla.find((f) => llave.every((k) => f[k] === x[k])) : null
        if (ya) {
          if (quiere.includes("merge-duplicates")) {
            Object.assign(ya, x)
            salida.push({ ...ya })
          }
          continue
        }
        const nueva = { id: `00000000-0000-4000-8000-${String(++n).padStart(12, "0")}`, creado: new Date().toISOString(), estado: camino === "comisiones_cobros" ? "pendiente" : undefined, ...x }
        tabla.push(nueva)
        salida.push({ ...nueva })
      }
      return quiere.includes("return=representation") ? salida : null
    }
    if (metodo === "PATCH") {
      const filas = tabla.filter(pasa)
      for (const f of filas) Object.assign(f, cuerpo)
      return quiere.includes("return=representation") ? filas.map((f) => ({ ...f })) : null
    }
    if (metodo === "DELETE") {
      tablas[camino] = tabla.filter((f) => !pasa(f))
      return null
    }
    const limite = Number(params.find(([k]) => k === "limit")?.[1] || 1e9)
    let filas = tabla.filter(pasa)
    const orden = params.find(([k]) => k === "order")?.[1]?.split(",")[0]
    if (orden) {
      const [col, dir] = orden.split(".")
      filas = [...filas].sort((a, b) => cmp(a[col], b[col]) * (dir === "desc" ? -1 : 1))
    }
    return filas.slice(0, limite).map((f) => ({ ...f }))
  }
  return { supa, tablas, llamadas, estado }
}

// ── knex ──────────────────────────────────────────────────────────────────
export function knexFalso(tablas: Record<string, Fila[]> = {}) {
  const AHORA = Symbol("now")
  const valor = (v: any) => (v === AHORA ? new Date() : v)
  const existe = new Set(Object.keys(tablas))

  const consulta = (nombre: string) => {
    const filtros: ((f: Fila) => boolean)[] = []
    let accion: "leer" | "cambiar" | "meter" | "borrar" = "leer"
    let datos: any = null
    let llave: string | null = null
    let modo: "ignore" | "merge" | null = null
    let uno = false
    let limite = 1e9
    let orden: [string, string] | null = null
    const filasDe = () => (tablas[nombre] ||= [])
    const correr = () => {
      if (accion === "meter") {
        for (const x of Array.isArray(datos) ? datos : [datos]) {
          const nueva = Object.fromEntries(Object.entries(x).map(([k, v]) => [k, valor(v)]))
          const ya = llave ? filasDe().find((f) => f[llave!] === nueva[llave!]) : null
          if (!ya) filasDe().push(nueva)
          else if (modo === "merge") Object.assign(ya, nueva)
          else if (!modo) throw new Error("duplicado")
        }
        return []
      }
      const pasan = filasDe().filter((f) => filtros.every((p) => p(f)))
      if (accion === "cambiar") {
        for (const f of pasan)
          for (const [k, v] of Object.entries(datos)) f[k] = (v as any)?.sumaUno ? Number(f[k] || 0) + 1 : valor(v)
        return pasan.length
      }
      if (accion === "borrar") {
        tablas[nombre] = filasDe().filter((f) => !pasan.includes(f))
        return pasan.length
      }
      let r = pasan
      if (orden) r = [...r].sort((a, b) => cmp(a[orden![0]], b[orden![0]]) * (orden![1] === "desc" ? -1 : 1))
      r = r.slice(0, limite).map((f) => ({ ...f }))
      return uno ? r[0] : r
    }
    const q: any = {
      where(a: any, op?: any, b?: any) {
        if (typeof a === "object") for (const [k, v] of Object.entries(a)) filtros.push((f) => f[k] === v)
        else if (b === undefined) filtros.push((f) => f[a] === op)
        else
          filtros.push((f) => {
            if (f[a] == null) return false
            const c = cmp(f[a], valor(b))
            return op === "<" ? c < 0 : op === "<=" ? c <= 0 : op === ">" ? c > 0 : op === ">=" ? c >= 0 : c === 0
          })
        return q
      },
      whereNot: (o: Fila) => (filtros.push((f) => !Object.entries(o).every(([k, v]) => f[k] === v)), q),
      // SQL a mano: no se interpreta (cada prueba pone sólo las filas que tocan)
      whereRaw: () => q,
      whereNull: (k: string) => (filtros.push((f) => f[k] == null), q),
      whereNotNull: (k: string) => (filtros.push((f) => f[k] != null), q),
      whereIn: (k: string, l: any[]) => (filtros.push((f) => l.includes(f[k])), q),
      whereNotIn: (k: string, l: any[]) => (filtros.push((f) => !l.includes(f[k])), q),
      orderBy: (k: string, d = "asc") => ((orden = [k, d]), q),
      limit: (n: number) => ((limite = n), q),
      select: () => q,
      first: () => ((uno = true), q),
      update: (d: any) => ((accion = "cambiar"), (datos = d), q),
      insert: (d: any) => ((accion = "meter"), (datos = d), q),
      del: () => ((accion = "borrar"), q),
      onConflict: (k: string) => ((llave = k), q),
      ignore: () => ((modo = "ignore"), q),
      merge: () => ((modo = "merge"), q),
      then: (ok: any, mal: any) => Promise.resolve().then(correr).then(ok, mal),
      catch: (mal: any) => Promise.resolve().then(correr).catch(mal),
    }
    return q
  }
  const k: any = consulta
  k.fn = { now: () => AHORA }
  k.raw = (t: string) => {
    if (/\+ 1$/.test(t)) return { sumaUno: true }
    const m = /^now\(\) - interval '(\d+) (minute|hour|day)s?'$/.exec(t)
    return m ? new Date(Date.now() - Number(m[1]) * { minute: 60e3, hour: 3600e3, day: 864e5 }[m[2] as "day"]) : t
  }
  k.schema = {
    hasTable: async (t: string) => existe.has(t),
    hasColumn: async () => true,
    createTable: async (t: string) => void existe.add(t),
    alterTable: async () => undefined,
  }
  return { knex: k, tablas }
}

// ── Internet ──────────────────────────────────────────────────────────────
type Respuesta = { status?: number; body?: any }
/**
 * `fetch` de mentiras: Supabase va a la base falsa y lo demás a `otros`
 * (host + ruta). Lo que nadie atiende truena: ninguna prueba sale a internet.
 */
export function internetFalso(supa: ReturnType<typeof supaFalsa>, otros: (metodo: string, url: URL, cuerpo: any) => Respuesta | undefined = () => undefined) {
  process.env.COTIZADOR_SUPABASE_SERVICE_KEY = "prueba"
  const contestar = (r: Respuesta) => {
    const texto = r.body == null ? "" : JSON.stringify(r.body)
    const status = r.status || 200
    return { ok: status < 400, status, text: async () => texto, json: async () => JSON.parse(texto) } as any
  }
  global.fetch = (async (u: any, init: any = {}) => {
    const url = new URL(String(u))
    if (url.host.endsWith(".supabase.co")) {
      try {
        return contestar({ body: await supa.supa(url.pathname + url.search, init) })
      } catch (e) {
        return contestar({ status: 500, body: { message: (e as Error).message } })
      }
    }
    let cuerpo = init.body
    try {
      cuerpo = init.body ? JSON.parse(init.body) : null
    } catch {
      /* formulario */
    }
    const r = otros(init.method || "GET", url, cuerpo)
    if (!r) throw new Error(`sin simular: ${init.method || "GET"} ${url.host}${url.pathname}`)
    return contestar(r)
  }) as any
}
