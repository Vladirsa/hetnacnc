import assert from "node:assert/strict"
import { mock, test } from "node:test"

import { CORTO_MS, LIMITE_MS, LIMITE_SESION_MS, PAUSA_MS, fetchConLimite } from "./fetch-con-limite"

const API = "http://127.0.0.1:9000"
// Como el fetch real: si no contesta, espera hasta que lo cancelen
const congelado = ((_u: unknown, o?: RequestInit) =>
  new Promise((_ok, no) => o?.signal?.addEventListener("abort", () => no(o.signal!.reason)))) as unknown as typeof fetch
const sano = (async () => new Response("ok")) as unknown as typeof fetch

/** Corre la consulta y dice en qué ms (de reloj simulado) terminó; null = sigue esperando a los `hasta` ms. */
async function cuanto(f: () => Promise<unknown>, hasta = 60_000) {
  let fin: number | null = null
  let ms = 0
  f().then(() => (fin = ms), () => (fin = ms))
  for (; ms <= hasta && fin === null; ms += 500) {
    for (let i = 0; i < 6; i++) await Promise.resolve()
    if (fin !== null) break
    mock.timers.tick(500)
    for (let i = 0; i < 6; i++) await Promise.resolve()
  }
  return fin
}

test("lecturas: límite completo la primera vez, corto mientras siga atorado y normal al pasar la pausa", async () => {
  mock.timers.enable({ apis: ["setTimeout"] })
  let hora = 0
  const f = fetchConLimite(congelado, API, () => hora)
  assert.equal(await cuanto(() => f(`${API}/store/hetna-casos`)), LIMITE_MS - 500)
  assert.equal(await cuanto(() => f(`${API}/store/products`)), CORTO_MS - 500)
  hora = PAUSA_MS * 2 + 1
  assert.equal(await cuanto(() => f(`${API}/store/products`)), LIMITE_MS - 500)
  mock.timers.reset()
})

test("no toca escrituras, compra, documentos, otros sitios ni otras rutas", async () => {
  mock.timers.enable({ apis: ["setTimeout"] })
  const f = fetchConLimite(congelado, API)
  await cuanto(() => f(`${API}/store/products`)) // ya está en modo corto
  for (const [u, o] of [
    [`${API}/store/quote-leads`, { method: "POST" }],
    [`${API}/store/carts/cart_1`, {}],
    [`${API}/store/payment-providers`, {}],
    [`${API}/store/shipping-options`, {}],
    [`${API}/store/envios/cp/72000`, {}],
    [`${API}/store/customers/me/descargas/comprobante/1`, {}],
    ["https://otro.com/store/products", {}],
    [`${API}/admin/orders`, {}],
  ] as [string, RequestInit][])
    assert.equal(await cuanto(() => f(u, o), 20_000), null, u)
  // Con sesión nunca se usa el límite corto
  assert.equal(await cuanto(() => f(`${API}/store/customers/me`, { headers: { authorization: "Bearer x" } })), LIMITE_SESION_MS - 500)
  mock.timers.reset()
})

test("en cuanto el API contesta, vuelve al límite normal", async () => {
  mock.timers.enable({ apis: ["setTimeout"] })
  let actual = congelado
  const f = fetchConLimite(((u: string, o: RequestInit) => actual(u, o)) as typeof fetch, API, () => 0)
  await cuanto(() => f(`${API}/store/products`))
  actual = sano
  assert.equal(await (await f(`${API}/store/products`)).text(), "ok")
  actual = congelado
  assert.equal(await cuanto(() => f(`${API}/store/products`)), LIMITE_MS - 500)
  mock.timers.reset()
})

test("respeta la cancelación de quien pide y no la confunde con un atorón", async () => {
  mock.timers.enable({ apis: ["setTimeout"] })
  const f = fetchConLimite(congelado, API, () => 0)
  const c = new AbortController()
  const p = f(`${API}/store/products`, { signal: c.signal })
  c.abort(new Error("ya no"))
  await assert.rejects(p, /ya no/)
  assert.equal(await cuanto(() => f(`${API}/store/products`)), LIMITE_MS - 500)
  mock.timers.reset()
})
