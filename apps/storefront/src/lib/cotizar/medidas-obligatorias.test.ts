import { expect, test } from "bun:test"
import { faltaParaCotizar, leerCobroDiseno, medidasCompletas, textoCobroDiseno, textoDatosTecnicos } from "./medidas-obligatorias"

test("medidas con dos números y unidad", () => {
  for (const ok of ["30 x 20 cm", "30x20cm, espesor 6 mm", "1.2 m × 60 cm", '4" x 8"', "120 × 80 × 18 mm", "2 1/2 pulgadas x 10 pulgadas"]) expect(medidasCompletas(ok)).toBe(true)
  for (const mal of ["", "grande", "como la foto", "30", "30 cm", "30 x 20", "mediano, unos 2"]) expect(medidasCompletas(mal)).toBe(false)
})

test("qué falta para cotizar", () => {
  const base = { medidas: "", material: "", archivoMedido: false, pideDibujo: false }
  expect(faltaParaCotizar(base)).toBe("medidas")
  expect(faltaParaCotizar({ ...base, medidas: "30 x 20 cm" })).toBe("material")
  expect(faltaParaCotizar({ ...base, medidas: "30 x 20 cm", material: "MDF 6 mm" })).toBeNull()
  // con archivo medido (DXF, STL…) o si pide el dibujo al taller, no se le exige
  expect(faltaParaCotizar({ ...base, archivoMedido: true })).toBeNull()
  expect(faltaParaCotizar({ ...base, pideDibujo: true })).toBeNull()
})

test("datos técnicos en una línea; vacío si no puso nada", () => {
  expect(textoDatosTecnicos({})).toBe("")
  expect(textoDatosTecnicos({ material_de: "Lo pone el taller", lugar: "Exterior (sol y lluvia)", uso: "soporte que carga 20 kg", detalles: "4 perforaciones de 1/4" })).toBe(
    "Datos técnicos: material: lo pone el taller · va en: exterior (sol y lluvia) · uso: soporte que carga 20 kg · lleva: 4 perforaciones de 1/4."
  )
})

test("cobro del dibujo que declara el taller", () => {
  expect(leerCobroDiseno(null)).toBeNull()
  expect(leerCobroDiseno({ cobra: "quizá" })).toBeNull()
  expect(textoCobroDiseno(leerCobroDiseno({ cobra: "no", desde: 500 }))).toBe("Dibujo sin costo")
  expect(textoCobroDiseno(leerCobroDiseno({ cobra: "si", desde: 300 }))).toBe("Dibujo desde $300")
  expect(textoCobroDiseno(leerCobroDiseno({ cobra: "descuenta", desde: 1500 }))).toBe("Dibujo desde $1,500, se descuenta si fabricas con el taller")
  expect(textoCobroDiseno(leerCobroDiseno({ cobra: "si" }))).toBe("El dibujo se cobra aparte")
})
