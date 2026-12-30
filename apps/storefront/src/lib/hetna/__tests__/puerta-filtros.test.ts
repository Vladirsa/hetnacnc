import assert from "node:assert/strict"
import { test } from "node:test"

import { cuantosFiltros, GALLETA_PASO, PAGINA_PASO, pideFiltrosEnFrio } from "../puerta-filtros"

const visita = (url: string, extra = {}) => {
  const u = new URL(url, "https://hetnacnc.com")
  return pideFiltrosEnFrio({ metodo: "GET", ruta: u.pathname, busqueda: u.searchParams, rsc: false, conocida: false, ...extra })
}
// Direcciones reales del robot (bitácora de nginx, 30 dic 2026)
const ROBOT = [
  "/us/categories?tipo=talleres&material=foami%2Claton%2Ccobre%2Cpvc&maquina=dobladora%2Ctorno&cuenta=taller",
  "/mx/categories?tipo=talleres&maquina=router&material=triplay,laton,foami",
  "/pe/categories?cuenta=proveedor&maquina=router",
]

test("el robot se queda en la puerta", () => {
  for (const u of ROBOT) assert.equal(visita(u), true, u)
})

test("pasan los clientes que ya abrieron el sitio y la navegación interna", () => {
  for (const u of ROBOT) {
    assert.equal(visita(u, { conocida: true }), false)
    assert.equal(visita(u, { rsc: true }), false)
  }
})

test("pasan en frío las páginas normales y las de un solo filtro", () => {
  for (const u of [
    "/mx/categories", "/mx/categories?tipo=disenos", "/mx/categories?tipo=productos&page=3",
    "/mx/categories?tipo=talleres&oficio=forja-artistica", "/mx/categories?query=mdf,pino&sortBy=precio",
    "/mx/categories?tipo=productos&material=mdf&utm_source=facebook&utm_medium=anuncio&fbclid=a,b",
    "/mx/categories/router?material=mdf,pino", "/mx/products/x?material=mdf,pino", "/mx/tienda",
  ]) assert.equal(visita(u), false, u)
})

test("cuenta valores, no parámetros", () => {
  assert.equal(cuantosFiltros(new URLSearchParams("material=mdf,,pino,&tipo=talleres")), 2)
  assert.equal(cuantosFiltros(new URLSearchParams("material=mdf&material=pino")), 2)
})

test("la página pone la galleta y se recarga sin entrar en ciclo", () => {
  const js = /<script>(.*)<\/script>/.exec(PAGINA_PASO)![1]
  const correr = (inicial: string, acepta: boolean) => {
    let recargas = 0
    const t = { textContent: "" }
    const doc = { _c: inicial, get cookie() { return this._c }, set cookie(v: string) { if (acepta) this._c += v.split(";")[0] }, getElementById: () => t }
    new Function("document", "location", js)(doc, { reload: () => recargas++ })
    return { recargas, texto: t.textContent }
  }
  assert.equal(correr("", true).recargas, 1)
  assert.equal(correr(`${GALLETA_PASO}=1`, true).recargas, 0)
  assert.equal(correr("", false).recargas, 0)
  assert.match(correr("", false).texto, /cookies/)
})
