import { describe, expect, test } from "bun:test"

import { EN, REGLAS } from "./diccionario"
import { traducirTexto } from "./traducir"

const t = (s: string) => traducirTexto(s, EN, REGLAS)

describe("/us en inglés (ronda 5)", () => {
  test("cotizador: materiales, tiempos y avisos", () => {
    expect(t("Triplay 12 mm")).toBe("Plywood 12 mm")
    expect(t("Pino 19 mm (tabla)")).toBe("Pine 19 mm (board)")
    expect(t("4.50 m de corte ÷ 3.00 m/min + 4 entradas")).toBe("4.50 m of cut ÷ 3.00 m/min + 4 pierces")
    expect(t("Pedido mínimo: $150. Con más piezas aprovechas mejor ese mínimo.")).toBe(
      "Minimum order: $150. With more parts you make better use of that minimum."
    )
    expect(t("Tengo boceto o foto")).toBe("I have a sketch or photo")
  })
  test("pie y CAM Lab", () => {
    expect(t("Router CNC en Puebla")).toBe("CNC router in Puebla")
    expect(t("873.2 KB · 18,949 líneas")).toBe("873.2 KB · 18,949 lines")
    expect(t("Calcular y simular es libre. Los programas de 4 y 5 ejes se descargan con el plan Industrial.")).toBe(
      "Calculating and simulating is free. 4- and 5-axis programs can be downloaded with the Industrial plan."
    )
    expect(t("Cerrar precios")).toBe("Close")
  })
  test("no toca frases que no son precio", () => {
    expect(t("Desde hoy")).toBeNull()
  })
})
