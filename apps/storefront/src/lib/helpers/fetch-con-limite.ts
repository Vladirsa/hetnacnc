// Límite de espera para las LECTURAS de la tienda al API (28 dic 2026).
//
// Casi todas las consultas hechas con fetch directo no tenían límite: si el API
// se atoraba (prendido pero sin contestar), la página se quedaba esperando sin
// fin. Medido con el API congelado: /cotizar, /talleres, /foro-cnc y /categories
// no abrían ni en 45 s. En vez de repetir el límite en cada archivo se pone aquí,
// una vez, al arrancar la tienda (src/instrumentation.ts).
//
// Qué hace, sólo con GET a /store/* del API:
//   1. Si no contesta en LIMITE_MS, la consulta falla y entra el respaldo que cada
//      página ya tiene. El reloj se apaga al llegar la respuesta: una descarga
//      grande no se corta.
//   2. Tras una espera agotada, las lecturas públicas esperan sólo CORTO_MS durante
//      PAUSA_MS: una página hace varias consultas en fila y cada una sumaba su
//      espera completa. En cuanto el API contesta algo, todo vuelve a lo normal.
//
// Qué NO toca: lo que escribe (POST…), otros sitios, el carrito, el pago,
// los envíos y los pedidos. Lo que lleva sesión espera más (LIMITE_SESION_MS) y
// nunca usa el límite corto.
export const LIMITE_MS = 5_000
// Con sesión: páginas de la cuenta, que antes no tenían límite
export const LIMITE_SESION_MS = 15_000
export const CORTO_MS = 1_000
export const PAUSA_MS = 15_000

// Compra: aquí conviene esperar al API aunque venga lento
const COMPRA = /^\/store\/(carts|payment|shipping|envios?|orders?|order-groups?|hetna-pedidos|pagos)/
// Archivos y documentos que el API arma en el momento: pueden tardar de verdad
const TARDADAS = /(archivos|documento|comprobante|certificado|facturas?|hetna-cloud|grabado-ia)/

type Fetch = typeof fetch

export function fetchConLimite(original: Fetch, api: string, ahora: () => number = Date.now): Fetch {
  let origen = ""
  try {
    origen = new URL(api).origin
  } catch {
    return original
  }
  let atoradoHasta = 0

  return (async (entrada: RequestInfo | URL, opciones?: RequestInit) => {
    const pedido = typeof Request !== "undefined" && entrada instanceof Request ? entrada : null
    const metodo = (opciones?.method || pedido?.method || "GET").toUpperCase()
    let url: URL
    try {
      url = new URL(pedido ? pedido.url : String(entrada))
    } catch {
      return original(entrada, opciones)
    }
    const ruta = url.pathname
    if (metodo !== "GET" || url.origin !== origen || !ruta.startsWith("/store/") || COMPRA.test(ruta) || TARDADAS.test(ruta))
      return original(entrada, opciones)

    const conSesion = new Headers(opciones?.headers ?? pedido?.headers).has("authorization")
    const corto = !conSesion && ahora() < atoradoHasta
    const propia = opciones?.signal ?? pedido?.signal ?? null
    const reloj = new AbortController()
    let vencio = false
    const t = setTimeout(() => {
      vencio = true
      reloj.abort(new DOMException("El API no contestó a tiempo", "TimeoutError"))
    }, corto ? CORTO_MS : conSesion ? LIMITE_SESION_MS : LIMITE_MS)
    try {
      const r = await original(entrada, { ...opciones, signal: propia ? AbortSignal.any([propia, reloj.signal]) : reloj.signal })
      atoradoHasta = 0
      return r
    } catch (e) {
      // También cuenta el límite propio de la consulta (lib/client.ts, 5 s)
      if (vencio || (propia?.aborted && (propia.reason as Error)?.name === "TimeoutError")) atoradoHasta = ahora() + PAUSA_MS
      throw e
    } finally {
      clearTimeout(t)
    }
  }) as Fetch
}
