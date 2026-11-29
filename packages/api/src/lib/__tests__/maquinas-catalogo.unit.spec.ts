import { CATEGORIAS, camposDe, categoriaPorSlug, mostrarValor, parecidas, slugDeHandle, handleCategoria, validarMaquina, validarOferta } from "../maquinas/catalogo"

const routerCompleto = {
  marca: "Stanser", modelo: "R1325", subtipo: "Mediano (1212, 1325)", condicion: "Nueva", voltaje: "220 V trifásica",
  dimensiones: "3100 × 2100 × 1700", peso: "980", pais_origen: "China",
  area_x: "1300", area_y: "2500", recorrido_z: 200, husillo_kw: "3,2", husillo_enfriamiento: "Agua",
  controlador: "DSP Richauto", motores: "Paso a paso", ejes: "3",
}

describe("catálogo de maquinaria", () => {
  it("cada categoría tiene slug único y campos sin claves repetidas", () => {
    expect(new Set(CATEGORIAS.map((c) => c.slug)).size).toBe(CATEGORIAS.length)
    for (const c of CATEGORIAS) {
      const claves = camposDe(c).map((x) => x.clave)
      expect(new Set(claves).size).toBe(claves.length)
      expect(c.subtipos.length).toBeGreaterThan(0)
    }
  })

  it("una ficha completa pasa y normaliza números con coma", () => {
    const r = validarMaquina({ categoria: "router-cnc", ficha: routerCompleto, etiquetas: ["Muebles y carpintería", "MDF"], fotos: 5 })
    expect(r.problemas).toEqual([])
    expect(r.ficha.husillo_kw).toBe(3.2)
    expect(r.ficha.peso).toBe(980)
  })

  it("no se publica si falta un obligatorio, una opción no existe, sobran etiquetas o faltan fotos", () => {
    const { husillo_kw, ...sinHusillo } = routerCompleto
    const r = validarMaquina({
      categoria: "router-cnc", ficha: { ...sinHusillo, motores: "Hidráulicos" },
      etiquetas: ["MDF", "Madera", "Acrílico", "Piel", "Vidrio", "Acero", "Inoxidable", "Aluminio", "Piedra"], fotos: 2,
    })
    expect(r.ok).toBe(false)
    expect(r.problemas.join(" | ")).toMatch(/Falta: Potencia del husillo/)
    expect(r.problemas.join(" | ")).toMatch(/Motores: «Hidráulicos»/)
    expect(r.problemas.join(" | ")).toMatch(/Máximo 8 etiquetas/)
    expect(r.problemas.join(" | ")).toMatch(/mínimo 4/)
  })

  it("las usadas piden año; «Fabricado en México» no se puede poner a mano", () => {
    const r = validarMaquina({ categoria: "router-cnc", ficha: { ...routerCompleto, condicion: "Usada" }, etiquetas: ["Fabricado en México"] })
    expect(r.problemas.join(" | ")).toMatch(/Año/)
    expect(r.problemas.join(" | ")).toMatch(/Fabricado en México/)
    expect(r.etiquetas).toEqual([])
  })

  it("oferta del vendedor", () => {
    const ok = validarOferta({ iva_incluido: "sí", disponibilidad: "En existencia", dias_entrega: 5, ciudad_envio: "Monterrey", garantia_meses: 12, instalacion: "Incluida", financiamiento: "no" })
    expect(ok.ok).toBe(true)
    expect(ok.oferta.iva_incluido).toBe(true)
    expect(validarOferta({}).problemas.length).toBeGreaterThan(5)
  })

  it("handles de categoría y textos", () => {
    expect(slugDeHandle(handleCategoria("plasma-cnc"))).toBe("plasma-cnc")
    expect(slugDeHandle("corte-laser")).toBeUndefined()
    const potencia = camposDe(categoriaPorSlug("laser-co2")!).find((c) => c.clave === "potencia_w")!
    expect(mostrarValor(potencia, 150)).toBe("150 W")
  })

  it("parecidas: misma categoría, ±20 % en precio, potencia y área", () => {
    const m = (id: string, precio: number, husillo_kw: number, area_x = 1300, area_y = 2500) => ({ id, precio, ficha: { husillo_kw, area_x, area_y } })
    const ref = m("a", 100000, 3)
    const r = parecidas(ref, [ref, m("b", 110000, 3.2), m("c", 200000, 3), m("d", 95000, 6), m("e", 90000, 3, 600, 900)])
    expect(r.map((x) => x.id)).toEqual(["b"])
  })
})
