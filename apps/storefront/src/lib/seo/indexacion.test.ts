import { expect, test } from "bun:test"

import { EN, REGLAS } from "@/i18n/diccionario-servidor"
import { DISENOS_2D } from "@/lib/generador/disenos2d/catalogo"
import { MODELOS } from "@/lib/generador/modelos3d"
import { botonesPagina, enlacePagina, paginaDelCatalogo } from "@/lib/helpers/enlace-pagina"
import { HERRAMIENTAS_DISENO } from "@/lib/hetna/disenar"
import { handleDeRuta } from "@/lib/hetna/handle-ruta"
import { planoDeProducto } from "@/lib/planos/tienda"
import { POR_PAGINA, paginaIndexable } from "./paginado-directorio"
import { PRIVADAS } from "./robots-reglas"

// Igual que Google: "*" es cualquier cosa, "$" al final es fin de la dirección
const regla = (r: string) => new RegExp("^" + r.replace(/[.+?^{}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*"))
const bloqueada = (ruta: string) => PRIVADAS.some((r) => regla(r).test(ruta))

test("robots no bloquea ninguna herramienta ni diseño (cartera-piel y cartelas caían en /cart)", () => {
  const rutas = [
    ...HERRAMIENTAS_DISENO.map((h) => `/mx/disenar/${h.slug}`),
    ...DISENOS_2D.map((d) => `/mx/disenar/disenos-2d/${d.id}`),
    ...MODELOS.map((m) => `/mx/disenar/modelos-3d/${m.id}`),
    "/mx/products/cartel-de-madera", "/mx/categories/carteles", "/mx/talleres/usertech", "/mx/categories",
    "/mx/categories?tipo=productos", "/mx/categories?tipo=disenos&page=3", "/mx/categories/impresion-3d?page=2",
    "/mx/talleres/directorio?pagina=4",
  ]
  expect(rutas.filter(bloqueada)).toEqual([])
})

test("robots sigue bloqueando las zonas privadas y todos los filtros del catálogo", () => {
  for (const r of ["/mx/cart", "/us/cart?x=1", "/mx/checkout/pago", "/mx/user", "/mx/user/orders", "/mx/login?volver=%2F", "/mx/register", "/mx/favoritos", "/api/x"])
    expect(bloqueada(r)).toBe(true)
  for (const f of ["query", "cat", "material", "maquina", "taller", "estado", "cuenta", "oficio", "licencia", "disponible", "min_price", "max_price", "sortBy"]) {
    expect(bloqueada(`/mx/categories?${f}=x`)).toBe(true)
    expect(bloqueada(`/bo/categories?tipo=productos&${f}=x`)).toBe(true)
  }
})

test("la dirección de un taller con acentos o ñ se reconoce", () => {
  expect(handleDeRuta("herrer%C3%ADa-mu%C3%B1oz")).toBe("herrería-muñoz")
  expect(handleDeRuta("herreri%CC%81a")).toBe("herrería")
  expect(handleDeRuta("hetna-cnc")).toBe("hetna-cnc")
  expect(handleDeRuta("100%")).toBe("100%")
})

test("cada página del directorio completo es su propia dirección; las filtradas no", () => {
  const total = POR_PAGINA * 3 + 1
  expect(paginaIndexable({ pagina: "2" }, total)).toBe(2)
  expect(paginaIndexable({ pagina: "4" }, total)).toBe(4)
  for (const q of [{}, { pagina: "1" }, { pagina: "5" }, { pagina: "2.5" }, { pagina: "x" }, { pagina: "2", estado: "Puebla" }, { pagina: "2", tipo: "taller" }])
    expect(paginaIndexable(q, total)).toBe(1)
})

test("los números de página del catálogo son enlaces; con filtros llevan nofollow", () => {
  expect(enlacePagina("/mx/categories", "tipo=productos", 2)).toEqual({ href: "/mx/categories?tipo=productos&page=2" })
  expect(enlacePagina("/mx/categories", "tipo=productos&page=2", 1)).toEqual({ href: "/mx/categories?tipo=productos" })
  expect(enlacePagina("/mx/categories/x", "page=2", 1)).toEqual({ href: "/mx/categories/x" })
  expect(enlacePagina("/mx/categories", "material=mdf", 3)).toEqual({ href: "/mx/categories?material=mdf&page=3", rel: "nofollow" })
  expect(paginaDelCatalogo({ page: "3" })).toBe(3)
  expect(paginaDelCatalogo({ page: "3", sortBy: "price_asc" })).toBe(1)
  expect(paginaDelCatalogo({ page: "-1" })).toBe(1)
})

test("desde la primera página se llega a cualquiera en pocos enlaces", () => {
  const ver = (a: number, n: number) => botonesPagina(a, n).map((b) => (b.tipo === "salto" ? `…${b.n}` : b.tipo === "actual" ? `[${b.n}]` : `${b.n}`)).join(" ")
  expect(ver(1, 1)).toBe("[1]")
  expect(ver(1, 3)).toBe("[1] 2 3")
  expect(ver(2, 4)).toBe("1 [2] 3 4")
  expect(ver(1, 16)).toBe("[1] 2 …9 16")
  expect(ver(8, 16)).toBe("1 …4 7 [8] 9 …12 16")
  const pasos = new Map([[1, 0]])
  for (const n of pasos.keys()) for (const b of botonesPagina(n, 40)) if (!pasos.has(b.n)) pasos.set(b.n, pasos.get(n)! + 1)
  expect(pasos.size).toBe(40)
  expect(Math.max(...pasos.values())).toBeLessThanOrEqual(7)
})

test("el producto de un plano apunta al plano", () => {
  expect(planoDeProducto({ origen: "plano", plano_slug: "banco-escalera" })).toBe("banco-escalera")
  expect(planoDeProducto({ origen: "plano", plano_slug: "../x" })).toBeNull()
  expect(planoDeProducto({ plano_slug: "banco-escalera" })).toBeNull()
  expect(planoDeProducto(null)).toBeNull()
})

test("los textos nuevos tienen inglés", () => {
  for (const x of ["Todas las herramientas de diseño", "CAM Studio 3D: 3 y 4 ejes", "Impresión 3D (página 2)", "Directorio de talleres CNC en México, página 3", ...HERRAMIENTAS_DISENO.map((h) => h.nombre)])
    expect(Boolean(EN[x]) || REGLAS.some(([r]) => r.test(x)) ? "" : x).toBe("")
})
