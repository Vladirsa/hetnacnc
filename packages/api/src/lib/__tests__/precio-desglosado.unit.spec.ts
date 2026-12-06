import { precioDesglosado } from "../precio-instantaneo"

describe("precio desglosado", () => {
  it("las partidas suman el precio recomendado y hay precio por volumen", () => {
    for (const e of [
      { servicio: "laser_co2", material: "MDF/Madera (3-5mm)", ancho: 30, largo: 40, cantidad: 5 },
      { servicio: "router", material: "MDF 15mm", ancho: 60, largo: 120, cantidad: 2 },
      { servicio: "plasma", material: "Acero al carbón", calibre: "Placa (cal. 10 o más grueso)", ancho: 20, largo: 20, cantidad: 10 },
      { servicio: "impresion_3d", material: "PLA", calidad: "Pieza funcional", ancho: 5, largo: 5, alto: 5, cantidad: 1 },
    ]) {
      const r = precioDesglosado(e)
      expect(r.ok).toBe(true)
      if (!r.ok) continue
      expect(r.precio.calculo.length).toBeGreaterThan(0)
      expect(Math.abs(r.precio.recomendado + r.precio.iva - r.precio.total)).toBeLessThan(0.05)
      expect(r.precio.por_volumen.some((v) => v.cantidad === e.cantidad)).toBe(true)
      expect(r.precio.minimo).toBeLessThanOrEqual(r.precio.recomendado)
    }
  })
  it("marca el cobro mínimo de plasma en pedidos chicos", () => {
    const r = precioDesglosado({ servicio: "plasma", material: "Acero al carbón", calibre: "Placa (cal. 10 o más grueso)", ancho: 5, largo: 5, cantidad: 1 })
    expect(r.ok && r.precio.aplica_minimo).toBe(true)
  })
  it("la lámina gruesa de 3 mm queda entre la delgada y la placa", () => {
    const base = { servicio: "plasma", material: "Acero al carbón", ancho: 100, largo: 60, cantidad: 1, corte_mm: 50000, perforaciones: 400 }
    const precio = (calibre: string) => {
      const r = precioDesglosado({ ...base, calibre })
      if (!r.ok) throw new Error(r.mensaje)
      return (r.precio as { recomendado: number }).recomendado
    }
    const delgada = precio("Lámina delgada (cal. 20 a 12)")
    const media = precio('Lámina gruesa (1/8", 3 mm)')
    const placa = precio("Placa (cal. 10 o más grueso)")
    expect(media).toBeGreaterThan(delgada)
    expect(media).toBeLessThan(placa)
  })

  it("los metros de corte salen del contorno de la pieza y cambian con las medidas", () => {
    const linea = (ancho: number, largo: number) => {
      const r = precioDesglosado({ servicio: "router", material: "MDF 15mm", ancho, largo, cantidad: 3 })
      if (!r.ok) throw new Error(r.mensaje)
      return r.precio.calculo.find((l) => l.startsWith("Corte por pieza")) || ""
    }
    // 600 × 400 mm: 2 m de contorno; 100 × 100 mm: 0.4 m
    expect(linea(60, 40)).toContain("2 m de contorno")
    expect(linea(10, 10)).toContain("0.4 m de contorno")
    expect(linea(60, 40)).not.toEqual(linea(10, 10))
    const archivo = precioDesglosado({ servicio: "router", material: "MDF 15mm", ancho: 60, largo: 40, cantidad: 1, corte_mm: 3200 })
    expect(archivo.ok && archivo.precio.calculo.some((l) => l.includes("3.2 m (medido en tu archivo)"))).toBe(true)
  })
  it("una pieza más larga que la hoja se hace en secciones, sin 'caben 1 por hoja'", () => {
    const r = precioDesglosado({ servicio: "router", material: "MDF 15mm", ancho: 10, largo: 300, cantidad: 1 })
    if (!r.ok) throw new Error(r.mensaje)
    const texto = r.precio.calculo.join(" | ")
    expect(texto).toContain("2 secciones unidas")
    expect(texto).not.toMatch(/caben 1 por hoja/)
    expect(r.precio.hoja?.secciones).toBe(2)
    // Dos tiras de 1500 × 100 caben de sobra en una hoja: no se cobra una hoja por pieza de más
    expect(r.precio.hoja?.hojas).toBe(1)
  })
  it("los montos del desglose van en pesos enteros", () => {
    const r = precioDesglosado({ servicio: "router", material: "MDF 15mm", ancho: 300, largo: 10, cantidad: 40 })
    if (!r.ok) throw new Error(r.mensaje)
    for (const l of r.precio.calculo) {
      for (const m of l.match(/\$[\d,]+(\.\d+)?/g) || []) {
        const n = Number(m.replace(/[$,]/g, ""))
        if (n >= 100) expect(m).not.toMatch(/\./)
      }
    }
  })

  it("rechaza datos incompletos", () => {
    expect(precioDesglosado({ servicio: "laser_co2", ancho: 0, largo: 10, cantidad: 1 }).ok).toBe(false)
    expect(precioDesglosado({ servicio: "otro", ancho: 10, largo: 10, cantidad: 1 }).ok).toBe(false)
  })
})
