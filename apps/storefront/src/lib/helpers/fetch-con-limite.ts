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
//      grande no se corta. Quien ya trae su propio límite (sdk, producto-extra…)
//      conserva el suyo.
//   2. Tras una espera agotada de verdad, las lecturas públicas esperan sólo
//      CORTO_MS durante PAUSA_MS: una página hace varias consultas en fila y cada
//      una sumaba su espera completa. Al pasar la pausa, o en cuanto el API contesta
//      algo, vuelve lo normal. Las cortas no alargan la pausa: con un API lento pero
//      vivo (1.5 s) la tienda se quedaría sin datos para siempre.
//
//   3. Si varias visitas piden lo MISMO a la vez, va una sola consulta al API y todas
//      reciben esa respuesta. Con el API atorado no se guardaba nada y cada visita
//      repetía las mismas consultas: 750 abandonadas en 4 minutos (29 dic 2026).
//      Sólo sin sesión y con encabezados idénticos; se cancela cuando ya nadie la espera.
//
// Qué NO toca: lo que escribe (POST…), otros sitios, la compra, los envíos y los
// documentos. Con sesión se espera más (LIMITE_SESION_MS) y nunca se acorta.
export const LIMITE_MS = 5_000
// Con sesión: páginas de la cuenta, que antes no tenían límite
export const LIMITE_SESION_MS = 15_000
export const CORTO_MS = 1_000
export const PAUSA_MS = 15_000
// Desde aquí una espera agotada cuenta como «API atorado»; un límite propio de
// 2.5 s en algo opcional no castiga al resto de la tienda.
const ESPERA_REAL_MS = 4_500

// Compra: aquí conviene esperar al API aunque venga lento. Nombres completos, no
// prefijos: «envios» no debe atrapar a /store/envio-gratis, que pide el inicio.
const COMPRA =
  /^\/store\/(carts|payment-collections|payment-providers|pago-pendiente|pagos-activos|shipping-options|envios|envio-perfil|orders|order-groups|hetna-pedidos)(\/|$)/
// Archivos y documentos que el API arma en el momento: pueden tardar de verdad
const TARDADAS = /\/(archivos?|documento|comprobante|certificado|plantilla|hetna-cloud)(\/|$)/

type Fetch = typeof fetch
type Viaje = { desde: number; gente: number; faltan: number; cancela: AbortController; respuesta: Promise<Response> }

// En globalThis porque el arranque y las páginas son paquetes distintos: una
// variable de este archivo no se comparte entre ellos.
const FALLO = Symbol.for("hetna.apiUltimoFallo")
const marca = globalThis as unknown as Record<symbol, number | undefined>
/** ¿Alguna lectura al API falló (sin respuesta o apagado) hace menos de PAUSA_MS? */
export const apiFallando = (ahora = Date.now()) => ahora - (marca[FALLO] ?? -Infinity) < PAUSA_MS

export function fetchConLimite(original: Fetch, api: string, ahora: () => number = Date.now): Fetch {
  let origen = ""
  try {
    origen = new URL(api).origin
  } catch {
    return original
  }
  let atoradoHasta = 0
  const viajes = new Map<string, Viaje>()

  /** Se une a la consulta idéntica que ya va en camino, o la empieza. */
  function compartida(clave: string, senal: AbortSignal, pedir: (s: AbortSignal) => Promise<Response>): Promise<Response> {
    if (senal.aborted) return Promise.reject(senal.reason)
    const anterior = viajes.get(clave)
    // Una de más de LIMITE_MS quizá se perdió: no se sigue esperando a ésa
    const viaje = anterior && ahora() - anterior.desde < LIMITE_MS ? anterior : empieza()
    viaje.gente++
    viaje.faltan++
    return new Promise((ok, no) => {
      let entregada = false
      senal.addEventListener(
        "abort",
        () => {
          no(senal.reason)
          if (!entregada) viaje.faltan--
          if (--viaje.gente > 0) return
          olvida(viaje)
          viaje.cancela.abort(senal.reason)
        },
        { once: true }
      )
      viaje.respuesta.then((r) => {
        if (senal.aborted) return
        entregada = true
        // La última en recibir se queda con la original; las demás, con su copia
        ok(--viaje.faltan > 0 ? r.clone() : r)
      }, no)
    })

    function empieza(): Viaje {
      const cancela = new AbortController()
      const v: Viaje = { desde: ahora(), gente: 0, faltan: 0, cancela, respuesta: pedir(cancela.signal) }
      viajes.set(clave, v)
      v.respuesta.then(() => olvida(v), () => olvida(v))
      return v
    }
    function olvida(v: Viaje) {
      if (viajes.get(clave) === v) viajes.delete(clave)
    }
  }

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

    const encabezados = new Headers(opciones?.headers ?? pedido?.headers)
    const conSesion = encabezados.has("authorization")
    const inicio = ahora()
    const corto = !conSesion && inicio < atoradoHasta
    const propia = opciones?.signal ?? pedido?.signal ?? null
    const limite = corto ? CORTO_MS : propia ? 0 : conSesion ? LIMITE_SESION_MS : LIMITE_MS
    const reloj = new AbortController()
    const t = limite ? setTimeout(() => reloj.abort(new DOMException("El API no contestó a tiempo", "TimeoutError")), limite) : undefined
    try {
      const senal = propia ? AbortSignal.any([propia, reloj.signal]) : reloj.signal
      const pedir = (signal: AbortSignal) => original(entrada, { ...opciones, signal })
      const r = await (conSesion || encabezados.has("cookie")
        ? pedir(senal)
        : compartida(`${url.href} ${opciones?.cache ?? ""} ${JSON.stringify([...encabezados])}`, senal, pedir))
      atoradoHasta = 0
      return r
    } catch (e) {
      const motivo = (reloj.signal.aborted ? reloj.signal.reason : propia?.reason) as Error | undefined
      // Una cancelación de quien pide no es falla del API
      if (!propia?.aborted || motivo?.name === "TimeoutError") marca[FALLO] = ahora()
      if (motivo?.name === "TimeoutError" && ahora() - inicio >= ESPERA_REAL_MS) atoradoHasta = ahora() + PAUSA_MS
      throw e
    } finally {
      clearTimeout(t)
    }
  }) as Fetch
}
