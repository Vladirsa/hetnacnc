import { categoriaPorSlug } from "../maquinas/catalogo"
import { facetas, filtrar, type Maquina } from "../maquinas/datos"

const of = (precio: number, extra: Record<string, unknown> = {}) => ({
  id: `o${precio}`, variant_id: "v", vendedor: { id: "s", nombre: "V", handle: null }, precio, dias_entrega: 5,
  datos: { ciudad_envio: "Monterrey", garantia_meses: 12, instalacion: "Incluida", financiamiento: false, ...extra },
})
const maq = (id: string, ficha: Record<string, unknown>, ofertas: any[]): Maquina => ({
  id, handle: id, titulo: id, descripcion: "", categoria: "router-cnc", ficha: ficha as any, etiquetas: [], fabricado_mexico: false,
  imagenes: [], thumbnail: null, ofertas, precio: Math.min(...ofertas.map((o) => o.precio)), creado: `2026-11-${10 + id.length}`,
})

const lista = [
  maq("a", { marca: "Stanser", subtipo: "Mediano (1212, 1325)", husillo_kw: 3.2, controlador: "DSP Richauto" }, [of(150000)]),
  maq("bb", { marca: "Fabricante MX", subtipo: "Escritorio (3040, 6090)", husillo_kw: 1.5, controlador: "Mach3" }, [of(45000, { ciudad_envio: "Puebla" })]),
  maq("ccc", { marca: "Stanser", subtipo: "Mediano (1212, 1325)", husillo_kw: 6, controlador: "Syntec" }, [of(320000), of(310000, { financiamiento: true })]),
]
const cat = categoriaPorSlug("router-cnc")!

describe("filtros del catálogo", () => {
  it("valores con coma, rangos, ofertas y orden", () => {
    expect(filtrar(lista, cat, { subtipo: "Mediano (1212, 1325)" }).map((m) => m.id).sort()).toEqual(["a", "ccc"])
    expect(filtrar(lista, cat, { marca: "Stanser|Fabricante MX", min_husillo_kw: "3" }).map((m) => m.id).sort()).toEqual(["a", "ccc"])
    expect(filtrar(lista, cat, { max_precio: "200000", orden: "precio" }).map((m) => m.id)).toEqual(["bb", "a"])
    expect(filtrar(lista, cat, { ciudad_envio: "Puebla" }).map((m) => m.id)).toEqual(["bb"])
    expect(filtrar(lista, cat, { financiamiento: "Sí" }).map((m) => m.id)).toEqual(["ccc"])
    expect(filtrar(lista, cat, { q: "fabricante" }).map((m) => m.id)).toEqual(["bb"])
  })
  it("facetas con conteo", () => {
    const f = facetas(lista, cat)
    const marca = f.find((x) => x.clave === "marca")
    expect(marca && marca.tipo === "valores" && marca.valores[0]).toEqual({ valor: "Stanser", total: 2 })
    const precio = f.find((x) => x.clave === "precio")
    expect(precio && precio.tipo === "rango" && [precio.min, precio.max]).toEqual([45000, 310000])
  })
})
