import ExcelJS from "exceljs"

import { validarMaquina } from "../maquinas/catalogo"
import { leerExcel, partirFila, plantillaExcel } from "../maquinas/excel"

describe("plantilla de Excel de máquinas", () => {
  it("se genera, se llena y se lee de vuelta", async () => {
    const buf = await plantillaExcel(["plasma-cnc"])
    const wb = new ExcelJS.Workbook()
    await wb.xlsx.load(buf as any)
    const ws = wb.getWorksheet("Plasma CNC")!
    const claves: string[] = []
    ws.getRow(2).eachCell((c, i) => { claves[i] = String(c.value) })
    const col = (k: string) => claves.indexOf(k)
    const valores: Record<string, unknown> = {
      marca: "Taller MX", modelo: "P1530", subtipo: "Mesa (1530, 2040)", condicion: "Nueva", voltaje: "220 V monofásica",
      dimensiones: "2200 × 1800 × 1300", peso: 350, pais_origen: "México", area_x: 1500, area_y: 3000,
      fuente_plasma: "Hypertherm Powermax 45 XP", amperaje: 45, corte_limpio_mm: 12, thc: "Sí",
      precio_mxn: 165000, iva_incluido: "Sí", disponibilidad: "Sobre pedido", dias_entrega: 15, ciudad_envio: "Puebla",
      garantia_meses: 12, instalacion: "Incluida", financiamiento: "No",
      fotos: "https://a.mx/1.jpg | https://a.mx/2.jpg|https://a.mx/3.jpg|https://a.mx/4.jpg", etiquetas: "Herrería|Acero",
    }
    for (const [k, v] of Object.entries(valores)) ws.getCell(3, col(k)).value = v as any
    const filas = await leerExcel(Buffer.from(await wb.xlsx.writeBuffer()))
    expect(filas).toHaveLength(1)
    const p = partirFila(filas[0])
    expect(p.imagenes).toHaveLength(4)
    expect(p.oferta.precio_mxn).toBe(165000)
    const v = validarMaquina({ categoria: p.categoria, ficha: p.ficha, etiquetas: p.etiquetas, fotos: p.imagenes.length })
    expect(v.problemas).toEqual([])
    expect(v.ficha.thc).toBe(true)
  })
})
