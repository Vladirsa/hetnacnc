// Las hojas de un mueble, una por una, para maquinarlas: cada una desde su esquina (0, 0), con su
// material y su grosor. En el dibujo completo van una debajo de otra y así no caben en la máquina.
import type { MuebleCompleto } from "@/lib/generador/componentes"
import type { Trazo } from "@/lib/generador/geo2d"
import { piezasTendidas } from "@/lib/generador/piezasTendidas"

import type { AcomodoMueble } from "./estudio"

type P = [number, number]
export type HojaCam = {
  /** «Melamina blanca 18 mm · hoja 1 de 4» */
  nombre: string
  /** para el archivo: melamina-blanca-18-mm-hoja-1 */
  clave: string
  grosor: number
  /** medidas de la hoja (o del retazo) */
  largo: number
  ancho: number
  piezas: number
  trazos: Trazo[]
}

const slug = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")
const caja = (pts: P[]) => ({ x0: Math.min(...pts.map((p) => p[0])), y0: Math.min(...pts.map((p) => p[1])), x1: Math.max(...pts.map((p) => p[0])), y1: Math.max(...pts.map((p) => p[1])) })

export function hojasParaCam(m: MuebleCompleto, a: AcomodoMueble): HojaCam[] {
  // el dibujo trae, por material, primero sus retazos y luego sus hojas nuevas; cada una con su orilla en la capa «hoja»
  const orillas = a.trazos.filter((t) => t.capa === "hoja").map((t) => caja(t.pts as P[]))
  const lista = a.grupos.flatMap((g) => {
    const rz = a.enRetazos.filter((r) => r.material === g.nombre)
    return [...rz.map((r) => ({ nombre: `${g.nombre} · retazo ${Math.round(r.largo)} × ${Math.round(r.ancho)}`, colocadas: r.hoja.colocadas })), ...g.hojas.map((h, i) => ({ nombre: `${g.nombre} · hoja ${i + 1} de ${g.hojas.length}`, colocadas: h.colocadas }))]
  })
  if (lista.length !== orillas.length) return []
  const eps = 0.5
  return lista.map((h, k) => {
    const o = orillas[k]
    const trazos: Trazo[] = []
    for (const t of a.trazos) {
      if (t.capa === "hoja" || !t.pts.length) continue
      const c = caja(t.pts as P[])
      // lo que está dentro de la hoja; el rótulo del material va afuera y no se maquina
      if (c.x0 < o.x0 - eps || c.x1 > o.x1 + eps || c.y0 < o.y0 - eps || c.y1 > o.y1 + eps) continue
      // el nombre que el taller le puso a un herraje no cambia lo que es el barreno
      trazos.push({ ...t, capa: t.capa?.split("@")[0], pts: (t.pts as P[]).map(([x, y]) => [x - o.x0, y - o.y0] as P) })
    }
    const g = m.piezas[Number(h.colocadas[0]?.id.slice(1))]?.grosor ?? 0
    return { nombre: h.nombre, clave: slug(h.nombre), grosor: Math.round(g * 10) / 10, largo: o.x1 - o.x0, ancho: o.y1 - o.y0, piezas: h.colocadas.length, trazos }
  })
}

/** Una sola pieza, a 10 mm de la esquina (para que la fresa no salga del tablero al rodearla). */
export function piezaParaCam(m: MuebleCompleto, i: number, numero: number): HojaCam {
  const p = m.piezas[i]
  const ts = piezasTendidas([p])
  const c = caja(ts.flatMap((t) => t.pts as P[]))
  const mg = 10
  return {
    nombre: `Pieza ${numero} · ${p.nombre}`,
    clave: `pieza-${numero}`,
    grosor: Math.round(p.grosor * 10) / 10,
    largo: c.x1 - c.x0 + 2 * mg,
    ancho: c.y1 - c.y0 + 2 * mg,
    piezas: 1,
    trazos: ts.map((t) => ({ ...t, capa: t.capa?.split("@")[0], pts: (t.pts as P[]).map(([x, y]) => [x - c.x0 + mg, y - c.y0 + mg] as P) })),
  }
}

/** La hoja parada: su largo a lo largo de Y, como entra en un router de 1300 × 2500. Se gira, no se espeja. */
export const hojaParada = (h: HojaCam): HojaCam => ({ ...h, largo: h.ancho, ancho: h.largo, trazos: h.trazos.map((t) => ({ ...t, pts: (t.pts as P[]).map(([x, y]) => [h.ancho - y, x] as P) })) })
