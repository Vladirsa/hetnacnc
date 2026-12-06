import { readFileSync } from "fs"
import { join } from "path"

import { envioTamano, ligaDiseno, ligaRenglon, ofertasAjenas, precioReferencia, precioTamano, type PersonalizadoLaser } from "../personalizados-laser"
import { leerConfig, revisarPersonalizacion } from "../personalizacion"

const catalogo = JSON.parse(readFileSync(join(__dirname, "../../../../../docs/personalizados-laser/catalogo.json"), "utf8")) as PersonalizadoLaser[]

describe("personalizados de corte láser", () => {
  it("cada tamaño tiene precio, que crece con el tamaño, y peso y caja de envío", () => {
    for (const d of catalogo) {
      const precios = d.tamanos.map((t) => precioTamano(t))
      expect(precios.every((p) => typeof p === "number" && p >= 10 && p % 10 === 0)).toBe(true)
      for (let i = 1; i < precios.length; i++) expect(precios[i]!).toBeGreaterThan(precios[i - 1]!)
      // el precio cubre el costo de corte en lote de 10 (y deja margen)
      for (const t of d.tamanos) expect(precioTamano(t)!).toBeGreaterThan(precioReferencia(t, 10)!)
      // sin precio en el catálogo, la referencia de una pieza (el pedido mínimo)
      expect(precioTamano({ ...d.tamanos[0], precio: undefined })).toBe(precioReferencia(d.tamanos[0], 1))
      for (const t of d.tamanos) {
        const e = envioTamano(t)
        expect(e.weight).toBeGreaterThan(0.12)
        expect(e.weight).toBeLessThan(1)
        expect(e.length).toBeGreaterThanOrEqual(e.width)
      }
    }
  })

  it("la personalización del catálogo pasa la limpieza del servidor y valida lo del cliente", () => {
    for (const d of catalogo) {
      const config = leerConfig({ campos: d.campos, dias: d.dias })!
      expect(config.campos.map((c) => c.id)).toEqual(["nombre", "marco", "adorno", "letra"])
      expect(config.campos[0].max).toBe(d.max_texto)
      expect(config.campos[0].caracteres).toBe("latinos")
      expect(config.campos.slice(1).every((c) => (c.opciones?.length || 0) >= 2 && (c.opciones?.length || 0) <= 12)).toBe(true)
      expect(revisarPersonalizacion(config, { nombre: "Familia Rivera", marco: "corazón", adorno: "Copos", letra: "Lobster" }).ok).toBe(true)
      expect(revisarPersonalizacion(config, { nombre: "Ana \u{1F389}", marco: "Aro", adorno: "Copos", letra: "Lobster" }).ok).toBe(false)
      expect(revisarPersonalizacion(config, { nombre: "Ana", marco: "Estrella", adorno: "Copos", letra: "Lobster" }).ok).toBe(false)
      // Pacifico ya no se vende: cierra los huecos de la e, la a y la o (87e77fec)
      expect(revisarPersonalizacion(config, { nombre: "Ana", marco: "Aro", adorno: "Copos", letra: "Pacifico" }).ok).toBe(false)
      expect(revisarPersonalizacion(config, { nombre: "Ana", marco: "Aro", adorno: "Copos" }).ok).toBe(false)
    }
  })

  it("la liga del pedido abre la herramienta con el ancho y lo que eligió el cliente", () => {
    const l = ligaDiseno("https://hetnacnc.com/", "/disenar/adornos-apellido", { ancho: 90 }, [
      { id: "nombre", valor: "Fernanda & / Ale" },
      { id: "marco", valor: "Corazón" },
    ])!
    const u = new URL(l)
    expect(u.pathname).toBe("/mx/disenar/adornos-apellido")
    expect(u.searchParams.get("ancho")).toBe("90")
    expect(u.searchParams.get("nombre")).toBe("Fernanda & / Ale")
    expect(u.searchParams.get("marco")).toBe("Corazón")
    // sólo rutas de herramientas, nada de otra página ni otro sitio
    expect(ligaDiseno("https://hetnacnc.com", "https://otro.com/x", {}, [])).toBeNull()
    expect(ligaDiseno("https://hetnacnc.com", "/cuenta/borrar", {}, [])).toBeNull()
    expect(ligaDiseno("https://hetnacnc.com", undefined, {}, [])).toBeNull()
    // ids y parámetros raros no entran a la liga
    const rara = new URL(ligaDiseno("https://hetnacnc.com", "/disenar/adornos-apellido", { ancho: 90, "x y": 1, mal: { a: 1 } }, [{ id: "<script>", valor: "x" }, { id: "nombre", valor: "Ana" }])!)
    expect([...rara.searchParams.keys()].sort()).toEqual(["ancho", "nombre"])
  })

  it("el renglón del pedido: liga sólo si el producto es un personalizado de corte láser", () => {
    const item = {
      metadata: { personalizacion: [{ id: "nombre", tipo: "texto", etiqueta: "Nombre", valor: "Rivera" }, { id: "marco", tipo: "opcion", etiqueta: "Marco", valor: "Aro" }] },
      variant: { metadata: { parametros: { ancho: 70 } }, product: { metadata: { personalizado_laser: true, herramienta_url: "/disenar/adornos-apellido" } } },
    }
    const u = new URL(ligaRenglon(item, "https://hetnacnc.com")!)
    expect(u.searchParams.get("ancho")).toBe("70")
    expect(u.searchParams.get("nombre")).toBe("Rivera")
    expect(u.searchParams.get("marco")).toBe("Aro")
    expect(ligaRenglon({ ...item, variant: { ...item.variant, product: { metadata: { herramienta_url: "/disenar/x" } } } })).toBeNull()
    expect(ligaRenglon({})).toBeNull()
    // sin nombre no hay liga (abriría el diseño de ejemplo)
    expect(ligaRenglon({ ...item, metadata: {} })).toBeNull()
  })

  it("sólo el taller dueño crea ofertas de un personalizado", () => {
    const dueno = new Map<string, string | null>([["v1", "sel_hetna"], ["v2", null]])
    expect(ofertasAjenas([{ variant_id: "v1", seller_id: "sel_hetna" }], dueno)).toEqual([])
    expect(ofertasAjenas([{ variant_id: "v1", seller_id: "sel_otro" }], dueno)).toEqual(["v1"])
    // sin dueño anotado, nadie
    expect(ofertasAjenas([{ variant_id: "v2", seller_id: "sel_hetna" }], dueno)).toEqual(["v2"])
    // otros productos, libres
    expect(ofertasAjenas([{ variant_id: "v9", seller_id: "sel_otro" }], dueno)).toEqual([])
  })
})
