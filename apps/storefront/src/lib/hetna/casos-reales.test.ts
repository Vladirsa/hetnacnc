import { describe, expect, test } from "bun:test"
import { readFileSync } from "fs"

import { esDeServicio, fotosDe, ligaParecido, tiposDe, type Caso } from "./casos-reales"
import { TEXTO_PERMISO_ES } from "./permiso-fotos"

const caso = (x: Partial<Caso>): Caso => ({ id: "c", titulo: "Pieza", foto_url: "https://x.mx/a.jpg", ...x })

describe("trabajos reales", () => {
  test("las fotos del cliente salen por la tienda; las del admin, de su liga", () => {
    expect(fotosDe(caso({ fotos: ["tfoto_1", "tfoto_2"] }), true)).toEqual(["/api/resena-foto/trabajo/tfoto_1?mini=1", "/api/resena-foto/trabajo/tfoto_2?mini=1"])
    expect(fotosDe(caso({ fotos: [] }))).toEqual(["https://x.mx/a.jpg"])
  })
  test("agrupa por tipo sin importar acentos ni mayúsculas", () => {
    const c = [caso({ tipo_trabajo: "Corte láser" }), caso({ tipo_trabajo: "corte laser " }), caso({ tipo_trabajo: "Grabado" }), caso({ tipo_trabajo: null })]
    expect(tiposDe(c)).toEqual([{ tipo: "Corte láser", n: 2 }, { tipo: "Grabado", n: 1 }])
    expect(c.filter((x) => esDeServicio(x, ["Corte láser"]))).toHaveLength(2)
  })
  test("pedir algo parecido lleva el servicio del formulario, o ninguno", () => {
    expect(ligaParecido(caso({ tipo_trabajo: "corte laser" }))).toBe("/cotizar?servicio=Corte%20l%C3%A1ser")
    expect(ligaParecido(caso({ tipo_trabajo: "Letreros raros" }))).toBe("/cotizar")
  })
  test("el permiso que se traduce es el mismo que se acepta", () => {
    expect(readFileSync(`${__dirname}/../../../../../packages/api/src/lib/casos-cliente.ts`, "utf8")).toContain(TEXTO_PERMISO_ES)
  })
})
