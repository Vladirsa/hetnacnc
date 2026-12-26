// Las piezas cortadas, puestas en su lugar: de aquí sale la vista «Armado 3D» y con esto mismo las
// pruebas revisan que las espigas entren y que nada se encime. Pura (sin DOM). En mm, Z hacia arriba.
import type { TramoColor } from "../colores-vista"
import { extruirEn } from "../contornos"
import type { P } from "../geo2d"

export type V3 = [number, number, number]
/** Dónde va una pieza: su (x, y) queda en o + x·u + y·v, y su grueso crece hacia u × v. */
export type Lugar = { o: V3; u: V3; v: V3 }
export type Tono = "madera" | "frente" | "fondo" | "metal" | "tela" | "oscuro" | "papel" | "acento"
export type PiezaPuesta = { nombre: string; corte: P[][]; grabado: P[][]; grueso: number; lugares: Lugar[]; tono: Tono; /** de adorno para entender la vista (la hoja, la botella): no se corta */ ajena?: boolean }
export type Solido = PiezaPuesta[]

export const cruz = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
/** Acostada: su esquina (0, 0) en x, y; el grueso hacia arriba. */
export const acostada = (x = 0, y = 0, z = 0): Lugar => ({ o: [x, y, z], u: [1, 0, 0], v: [0, 1, 0] })
/** De pie y de frente: el grueso va hacia el que mira (−Y), de y a y − grueso. */
export const deFrente = (x = 0, y = 0, z = 0): Lugar => ({ o: [x, y, z], u: [1, 0, 0], v: [0, 0, 1] })
/** De pie y de costado: su x corre hacia atrás (+Y) y el grueso hacia la derecha (+X). */
export const deLado = (x = 0, y = 0, z = 0): Lugar => ({ o: [x, y, z], u: [0, 1, 0], v: [0, 0, 1] })
/** De frente, recargada hacia atrás `a` radianes. */
export const recargada = (x: number, y: number, z: number, a: number): Lugar => ({ o: [x, y, z], u: [1, 0, 0], v: [0, Math.sin(a), Math.cos(a)] })
/** De pie, girada `a` radianes alrededor del eje vertical (0 = de frente). */
export const girada = (x: number, y: number, z: number, a: number): Lugar => ({ o: [x, y, z], u: [Math.cos(a), Math.sin(a), 0], v: [0, 0, 1] })

export const poner = (tris: number[], l: Lugar): number[] => {
  const w = cruz(l.u, l.v), out = new Array<number>(tris.length)
  for (let i = 0; i < tris.length; i += 3) for (let k = 0; k < 3; k++) out[i + k] = l.o[k] + tris[i] * l.u[k] + tris[i + 1] * l.v[k] + tris[i + 2] * w[k]
  return out
}

const COLOR: Record<"madera" | "metal", Record<Tono, string>> = {
  madera: { madera: "#c79a63", frente: "#e3c08d", fondo: "#a87c49", metal: "#8c97a5", tela: "#e9dfd0", oscuro: "#4a3423", papel: "#f7f5ef", acento: "#c2560a" },
  metal: { madera: "#8c97a5", frente: "#b4bdc9", fondo: "#6c7683", metal: "#59636f", tela: "#e9dfd0", oscuro: "#2c333c", papel: "#f7f5ef", acento: "#c2560a" },
}

/** Triángulos y colores para el visor. */
export function mallaDe(s: Solido, metal: boolean): { tris: Float32Array; colores: TramoColor[] } {
  const partes: number[][] = [], colores: TramoColor[] = [], c = COLOR[metal ? "metal" : "madera"]
  for (const p of s) {
    const cuerpo = extruirEn(p.corte, p.grueso), tinta = p.grabado.length ? extruirEn(p.grabado, 0.15, p.grueso) : []
    for (const l of p.lugares) {
      partes.push(poner(cuerpo, l))
      colores.push({ triangulos: cuerpo.length / 9, hex: c[p.tono] })
      if (!tinta.length) continue
      partes.push(poner(tinta, l))
      colores.push({ triangulos: tinta.length / 9, hex: "#2f1d10" })
    }
  }
  const tris = new Float32Array(partes.reduce((n, x) => n + x.length, 0))
  let i = 0
  for (const x of partes) { tris.set(x, i); i += x.length }
  return { tris, colores }
}
