// De los ajustes de la pantalla al juego completo de bloques (lo corre bloques3d.worker.ts).
import { type Armado, type Franja, type OpcionesBloques, ahuecar, armarBloques, pintarFranjas, rejillaDeImagen, rejillaDeMalla } from "./bloques3d"
import { type Juego, type MedidasUnion, piezasDelJuego, revisarUnion } from "./bloques3dPiezas"
import { PALETA } from "./multicolor"
import type { Malla } from "./vectores"

export type ImagenRGBA = { data: Uint8ClampedArray; width: number; height: number }
export type Fuente = { malla: Malla } | { imagen: ImagenRGBA }
export type PedidoBloques = {
  op: OpcionesBloques
  medidas: MedidasUnion
  /** por alturas, o cada bloque de un color al azar */
  modo: "franjas" | "azar"
  franjas: Franja[]
  /** los colores que hay (índices de PALETA) */
  colores: number[]
}
/** `op.union`, `paso` y `alto` son los mismos que en `medidas`. */
export async function trabajarBloques(f: Fuente, p: PedidoBloques): Promise<{ armado: Armado; juego: Juego }> {
  const mal = revisarUnion(p.medidas)
  if (mal) throw new Error(mal)
  const colores = p.colores.length ? p.colores : [0]
  let armado: Armado
  if ("malla" in f) {
    const { rejilla, avisos } = rejillaDeMalla(f.malla, p.op)
    armado = armarBloques(pintarFranjas(ahuecar(rejilla, p.op.pared), p.modo === "franjas" ? p.franjas : [{ color: colores[0], hasta: 1 }]), p.op, p.modo === "franjas" ? p.franjas[0].color : colores[0])
    armado.avisos.unshift(...avisos)
    if (p.modo === "azar") armado.bloques = armado.bloques.map((b) => ({ ...b, color: colores[(Math.imul((b.x * 73856093) ^ (b.y * 19349663) ^ (b.z * 83492791), 2654435761) >>> 12) % colores.length] }))
  } else {
    const nx = p.op.medida / p.op.paso / Math.max(1, f.imagen.height / f.imagen.width)
    armado = armarBloques(rejillaDeImagen(f.imagen, nx, colores.map((indice) => ({ indice, hex: PALETA[indice].hex })), colores[0]), p.op, 0, undefined, true)
  }
  const { nx, ny } = armado.rejilla
  return { armado, juego: await piezasDelJuego(armado, p.op.tapas, p.medidas, p.op.placa ? { a: nx + 2, b: ny + 2 } : null) }
}
