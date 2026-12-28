// El primer mueble puede no empezar en la esquina (una puerta, un hueco). Las piezas tienen
// que salir iguales: antes la caja se iba a 0 y los costados quedaban sin barrenos de bisagra.
import { expect, test } from "bun:test"
import { aMueble } from "./ensamble"
import { muebleCompleto } from "./componentes"
import { CUARTO_INICIO, ESCENA_INICIO, armarEscena, itemNuevo } from "./escenaMuebles"
import { herrajeDe } from "./herrajes"
import { TABLEROS_INICIO } from "./tableros"

const armar = (modelos: string[], separacion: number) => {
  const items = modelos.map((k, i) => ({ ...itemNuevo(k)!, ...(i || !separacion ? {} : { separacion }) }))
  const e = armarEscena(items, { ...ESCENA_INICIO, cuarto: { ...CUARTO_INICIO, ancho: 6000 } })
  return muebleCompleto(e.tableros, { ...TABLEROS_INICIO, union: "biblioteca", herraje: herrajeDe("confirmat"), herrajes: [], grosor: 16, varios: true, material: "melamina-blanca", tirador: "jaladera", disenoFrente: "liso" })
}
type Pieza = ReturnType<typeof armar>["piezas"][number]
const caja = (p: Pieza, eje: 0 | 1 | 2) => {
  const v = p.contorno.flatMap(([a, b]) => [0, p.grosor].map((w) => aMueble(p, a, b, w)[eje]))
  return [Math.min(...v), Math.max(...v)]
}
const r = (v: number) => Math.round(v * 100) / 100

for (const modelos of [["bajo-1p"], ["bajo-2p", "fregadero"], ["cajonera-3", "bajo-2p"], ["alto-2p", "alto-1p"], ["alacena", "bajo-2p"]])
  test(`separar el primer mueble no cambia las piezas: ${modelos.join(" + ")}`, () => {
    const a = armar(modelos, 0)
    expect(a.piezas.length).toBeGreaterThan(4)
    for (const s of [300, 1030, 1234]) {
      const b = armar(modelos, s)
      expect(b.piezas.length).toBe(a.piezas.length)
      expect(b.medidas).toEqual(a.medidas)
      a.piezas.forEach((p, i) => {
        const q = b.piezas[i]
        const du = p.plano === "lateral" ? 0 : s // la X del mueble es la "u" de la pieza, menos en los costados
        expect(q.nombre).toBe(p.nombre)
        const medidas = (z: Pieza, d: number) => z.barrenos.map((h) => [r(h.u - d), r(h.v), h.d, h.prof, h.cara, h.tipo])
        expect(medidas(q, du)).toEqual(medidas(p, 0))
        expect(q.huecos.length).toBe(p.huecos.length)
        expect(caja(q, 0).map((v) => r(v - s))).toEqual(caja(p, 0).map(r))
        for (const eje of [1, 2] as const) expect(caja(q, eje).map(r)).toEqual(caja(p, eje).map(r))
      })
    }
  })

test("los altos solos quedan a su altura, con su caja junto a sus puertas", () => {
  const m = armar(["alto-2p"], 0)
  const de = (que: string) => m.piezas.filter((p) => p.nombre.includes(que)).map((p) => caja(p, 2)[0])
  expect(Math.min(...de("Puerta")) - Math.min(...de("Costado"))).toBeLessThan(10)
  expect(m.piezas.flatMap((p) => p.barrenos).filter((h) => h.tipo === "base-bisagra").length).toBeGreaterThan(0)
})

// Un mueble sale igual solo que en una cocina donde siempre salió bien (pegado a la esquina, junto a
// un bajo). Antes, con una estufa más profunda la caja se corría hacia el frente y los costados salían
// sin la ranura del respaldo; y los altos solos, sin los barrenos de sus bisagras.
const mueble = (m: ReturnType<typeof armar>, n: number) =>
  m.piezas
    .filter((p) => p.nombre.startsWith(`M${n} `))
    .map((p) => {
      const u0 = Math.min(...p.contorno.map((q) => q[0])), v0 = Math.min(...p.contorno.map((q) => q[1]))
      const en = (l: number[][]) => l.map(([u, v]) => `${Math.round(u - u0)},${Math.round(v - v0)}`).sort()
      return {
        nombre: p.nombre.slice(3),
        contorno: en(p.contorno),
        huecos: p.huecos.map((h) => en(h).join(" ")).sort(),
        barrenos: p.barrenos.map((h) => [Math.round(h.u - u0), Math.round(h.v - v0), h.d, h.prof, h.cara, h.tipo].join()).sort(),
        ranuras: (p.ranuras || []).length,
      }
    })

test("con estufa, los bajos llevan las mismas piezas que sin ella", () => {
  const sin = mueble(armar(["bajo-2p", "cajonera-3"], 0), 1), con = mueble(armar(["bajo-2p", "estufa"], 0), 1)
  expect(sin.some((p) => p.ranuras > 0)).toBe(true)
  expect(con).toEqual(sin)
})

test("un alto solo lleva las mismas piezas que junto a un bajo", () => {
  const junto = mueble(armar(["bajo-2p", "alto-2p"], 0), 2)
  expect(junto.some((p) => p.barrenos.length > 0)).toBe(true)
  expect(mueble(armar(["alto-2p"], 0), 1)).toEqual(junto)
})
