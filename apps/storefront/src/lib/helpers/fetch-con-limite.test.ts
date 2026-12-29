import assert from "node:assert/strict"
import { beforeEach, mock, test } from "node:test"

import { CORTO_MS, LIMITE_MS, LIMITE_SESION_MS, PAUSA_MS, apiFallando, fetchConLimite } from "./fetch-con-limite"

const API = "http://127.0.0.1:9000"
const PASO = 100
// Como el fetch real: si no contesta, espera hasta que lo cancelen
const congelado = ((_u: unknown, o?: RequestInit) =>
  new Promise((_ok, no) => o?.signal?.addEventListener("abort", () => no(o.signal!.reason)))) as unknown as typeof fetch
const sano = (async () => new Response("ok")) as unknown as typeof fetch

let hora = 0
beforeEach(() => {
  mock.timers.reset()
  mock.timers.enable({ apis: ["setTimeout"] })
  hora = 0
})
const avanza = async (ms: number) => {
  hora += ms
  mock.timers.tick(ms)
  for (let i = 0; i < 8; i++) await Promise.resolve()
}
/** Los ms que tardó en rendirse; null = sigue esperando a los `hasta` ms. */
async function cuanto(f: () => Promise<unknown>, hasta = 60_000) {
  const inicio = hora
  let fin = false
  f().then(() => (fin = true), () => (fin = true))
  while (hora - inicio < hasta) {
    await avanza(PASO)
    if (fin) return hora - inicio
  }
  return null
}
/** Un límite propio de quien pide, como AbortSignal.timeout pero con el reloj simulado. */
const propio = (ms: number) => {
  const c = new AbortController()
  setTimeout(() => c.abort(new DOMException("propio", "TimeoutError")), ms)
  return { signal: c.signal }
}
const nuevo = (base: typeof fetch = congelado) => fetchConLimite(base, API, () => hora)

test("lecturas: límite completo la primera vez, corto mientras siga atorado", async () => {
  const f = nuevo()
  assert.equal(await cuanto(() => f(`${API}/store/hetna-casos`)), LIMITE_MS)
  assert.equal(await cuanto(() => f(`${API}/store/products`)), CORTO_MS)
  await avanza(PAUSA_MS)
  assert.equal(await cuanto(() => f(`${API}/store/products`)), LIMITE_MS)
})

test("las esperas cortas no alargan la pausa: un API lento pero vivo se recupera solo", async () => {
  const f = nuevo()
  await cuanto(() => f(`${API}/store/products`))
  let cortas = 0
  while ((await cuanto(() => f(`${API}/store/products`))) === CORTO_MS) assert.ok(++cortas <= PAUSA_MS / CORTO_MS)
  assert.ok(cortas > 0)
})

test("no toca escrituras, compra, documentos, otros sitios ni otras rutas", async () => {
  const f = nuevo()
  await cuanto(() => f(`${API}/store/products`)) // ya está en modo corto
  for (const [u, o] of [
    [`${API}/store/quote-leads`, { method: "POST" }],
    [`${API}/store/carts/cart_1`, {}],
    [`${API}/store/pago-pendiente/cart_1?ref=2`, {}],
    [`${API}/store/payment-providers?region_id=1`, {}],
    [`${API}/store/shipping-options`, {}],
    [`${API}/store/envios/cp/72000`, {}],
    [`${API}/store/orders/order_1`, {}],
    [`${API}/store/solicitudes-taller/abc/acuerdo/documento`, {}],
    [`${API}/store/customers/me/descargas/comprobante/1`, {}],
    ["https://otro.com/store/products", {}],
    [`${API}/admin/orders`, {}],
  ] as [string, RequestInit][]) {
    const f2 = nuevo()
    await cuanto(() => f2(`${API}/store/products`))
    assert.equal(await cuanto(() => f2(u, o), 20_000), null, u)
  }
})

test("lo que se parece a la compra pero sólo se enseña sí tiene límite", async () => {
  for (const u of ["/store/envio-gratis?seller_ids=1", "/store/paquetes", "/store/creditos-3d/paquetes", "/store/packs"])
    assert.equal(await cuanto(() => nuevo()(`${API}${u}`)), LIMITE_MS, u)
})

test("con sesión espera más y nunca se acorta", async () => {
  const f = nuevo()
  await cuanto(() => f(`${API}/store/products`))
  assert.equal(await cuanto(() => f(`${API}/store/customers/me`, { headers: { authorization: "Bearer x" } })), LIMITE_SESION_MS)
})

test("en cuanto el API contesta, vuelve al límite normal", async () => {
  let actual = congelado
  const f = nuevo(((u: string, o: RequestInit) => actual(u, o)) as typeof fetch)
  await cuanto(() => f(`${API}/store/products`))
  actual = sano
  assert.equal(await (await f(`${API}/store/products`)).text(), "ok")
  actual = congelado
  assert.equal(await cuanto(() => f(`${API}/store/products`)), LIMITE_MS)
})

test("respeta el límite propio: el largo no se corta y el corto no castiga a los demás", async () => {
  const f = nuevo()
  assert.equal(await cuanto(() => f(`${API}/store/muebles`, propio(20_000))), 20_000)
  const g = nuevo()
  assert.equal(await cuanto(() => g(`${API}/store/hetna-producto-extra`, propio(2_500))), 2_500)
  assert.equal(await cuanto(() => g(`${API}/store/products`)), LIMITE_MS)
  // El de lib/client.ts (5 s) sí avisa que el API está atorado
  const h = nuevo()
  assert.equal(await cuanto(() => h(`${API}/store/products`, propio(5_000))), 5_000)
  assert.equal(await cuanto(() => h(`${API}/store/products`, propio(5_000))), CORTO_MS)
})

test("una cancelación de quien pide no cuenta como atorón", async () => {
  const f = nuevo()
  const c = new AbortController()
  const p = f(`${API}/store/products`, { signal: c.signal })
  await avanza(5_000)
  c.abort(new Error("ya no"))
  await assert.rejects(p, /ya no/)
  assert.equal(await cuanto(() => f(`${API}/store/products`)), LIMITE_MS)
})

test("apiFallando: avisa si no contestó o está apagado, y se olvida al pasar la pausa", async () => {
  hora = 1_000_000
  assert.equal(apiFallando(hora), false)
  await cuanto(() => nuevo()(`${API}/store/maquinas`))
  assert.equal(apiFallando(hora), true)
  await avanza(PAUSA_MS)
  assert.equal(apiFallando(hora), false)
  await assert.rejects(nuevo((async () => { throw new TypeError("fetch failed") }) as typeof fetch)(`${API}/store/maquinas`))
  assert.equal(apiFallando(hora), true)
  await avanza(PAUSA_MS)
  const c = new AbortController()
  const p = nuevo()(`${API}/store/maquinas`, { signal: c.signal })
  c.abort(new Error("ya no"))
  await assert.rejects(p)
  assert.equal(apiFallando(hora), false, "la canceló quien pedía")
})

/** Un API que contesta cuando se le dice; lleva la cuenta de lo que recibió y lo que le cancelaron. */
const aMano = () => {
  const c = { pedidas: 0, canceladas: 0, contesta: (_t: string) => {} }
  const f = ((_u: unknown, o?: RequestInit) =>
    new Promise((ok, no) => {
      c.pedidas++
      c.contesta = (t) => ok(new Response(t))
      o?.signal?.addEventListener("abort", () => (c.canceladas++, no(o.signal!.reason)))
    })) as unknown as typeof fetch
  return { c, f: nuevo(f) }
}

test("lo mismo pedido a la vez va una sola vez, y cada quien lee su respuesta completa", async () => {
  const { c, f } = aMano()
  const u = `${API}/store/regions`
  const todas = [f(u), f(u, propio(5_000)), f(u)]
  c.contesta("hola")
  assert.deepEqual(await Promise.all((await Promise.all(todas)).map((r) => r.text())), ["hola", "hola", "hola"])
  assert.equal(c.pedidas, 1)
  // Ya contestada, la siguiente visita vuelve a preguntar
  const otra = f(u)
  assert.equal(c.pedidas, 2)
  c.contesta("nuevo")
  assert.equal(await (await otra).text(), "nuevo")
})

test("no se comparte con sesión, con galletas ni entre encabezados distintos", async () => {
  const { c, f } = aMano()
  const u = `${API}/store/products`
  for (const h of [{ authorization: "Bearer a" }, { authorization: "Bearer a" }, { cookie: "x=1" }, { cookie: "x=1" }, { "x-medusa-locale": "en" }, {}])
    void f(u, { headers: h as Record<string, string> }).catch(() => {})
  assert.equal(c.pedidas, 6)
})

test("se cancela sólo cuando ya nadie la espera, y una vieja no atrapa a los demás", async () => {
  const { c, f } = aMano()
  const u = `${API}/store/offers`
  const uno = f(u, propio(1_000)).catch((e: Error) => e.name)
  const dos = f(u, propio(3_000)).catch((e: Error) => e.name)
  await avanza(1_000)
  assert.equal(await uno, "TimeoutError")
  assert.equal(c.canceladas, 0)
  await avanza(2_000)
  assert.equal(await dos, "TimeoutError")
  assert.equal(c.canceladas, 1)
  void f(u, propio(20_000)).catch(() => {})
  await avanza(LIMITE_MS)
  void f(u).catch(() => {})
  assert.equal(c.pedidas, 3, "la que lleva 5 s sin respuesta ya no se comparte")
})

test("si la compartida falla, le falla a todos y la siguiente vuelve a intentar", async () => {
  let n = 0
  const f = nuevo((async () => { n++; throw new TypeError("fetch failed") }) as typeof fetch)
  const r = await Promise.allSettled([f(`${API}/store/a`), f(`${API}/store/a`)])
  assert.deepEqual(r.map((x) => x.status), ["rejected", "rejected"])
  assert.equal(n, 1)
  await assert.rejects(f(`${API}/store/a`))
  assert.equal(n, 2)
})
