import { describe, expect, it } from "bun:test"

import type { TableroC } from "./componentes"
import { type Jalon, deltaDeMedida, despuesDeJalar, medidaJalada } from "./jalon"

const caja: TableroC[] = [
  { nombre: "Costado izquierdo", plano: "lateral", x0: 0, x1: 18, y0: 0, y1: 400, z0: 0, z1: 720 },
  { nombre: "Costado derecho", plano: "lateral", x0: 782, x1: 800, y0: 0, y1: 400, z0: 0, z1: 720 },
  { nombre: "Techo", plano: "horizontal", x0: 18, x1: 782, y0: 0, y1: 400, z0: 702, z1: 720 },
  { nombre: "Repisa", plano: "horizontal", x0: 18, x1: 782, y0: 0, y1: 380, z0: 200, z1: 218 },
]
const jala = (j: Omit<Jalon, "antes">, delta: number) => {
  const x = { ...j, antes: caja }
  return { ...x, tras: despuesDeJalar(x, delta) }
}
const escribe = (j: Jalon & { tras: TableroC[] }, texto: string) => despuesDeJalar(j, deltaDeMedida(j, texto)!)

describe("medida exacta después de jalar", () => {
  const techo = { i: 2, eje: 2 as const, lado: 1 as const, completa: true, siguen: true }
  it("subí el techo 45 a ojo y escribo 63: sube 63 desde el inicio, con sus costados", () => {
    const j = jala(techo, 45)
    expect(medidaJalada(j, j.tras).valor).toBe(45)
    const n = escribe(j, "63")
    expect([n[2].z1, n[0].z1, n[1].z1]).toEqual([783, 783, 783])
    expect(medidaJalada(j, n).valor).toBe(63)
  })
  it("va hacia donde se jaló; con menos, al revés; acepta coma y mm", () => {
    const baja = jala(techo, -45)
    expect(escribe(baja, "60")[2].z1).toBe(660)
    expect(escribe(baja, "-60")[2].z1).toBe(780)
    expect(escribe(baja, "12,5 mm")[2].z1).toBe(707.5)
  })
  it("al estirar una orilla se escribe la medida final de la pieza", () => {
    const fondo = jala({ i: 3, eje: 1, lado: 1, completa: false, siguen: true }, 10)
    expect(medidaJalada(fondo, fondo.tras).valor).toBe(390)
    const n = escribe(fondo, "350")
    expect([n[3].y0, n[3].y1]).toEqual([0, 350])
    const frente = jala({ i: 3, eje: 1, lado: 0, completa: false, siguen: true }, 30)
    const f = escribe(frente, "300")
    expect([f[3].y0, f[3].y1]).toEqual([80, 380])
  })
  it("lo que no se entiende no mueve nada", () => {
    const j = jala(techo, 45)
    for (const x of ["", "-", ".", "abc", "99999"]) expect(deltaDeMedida(j, x)).toBeNull()
    expect(deltaDeMedida(jala({ i: 3, eje: 1, lado: 1, completa: false, siguen: true }, 10), "5")).toBeNull()
  })
})
