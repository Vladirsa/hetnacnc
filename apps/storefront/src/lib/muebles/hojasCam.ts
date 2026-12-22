// Las hojas de un mueble, una por una, para maquinarlas: cada una desde su esquina (0, 0), con su
// material y su grosor. En el dibujo completo van una debajo de otra y así no caben en la máquina.
import type { OrillaHoja } from "@/lib/generador/acomodoHojas"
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
  return lista.map((h, k) => {
    const o = orillas[k]
    const trazos: Trazo[] = []
    for (const t of a.trazos) {
      if (t.capa === "hoja" || !t.pts.length) continue
      if (!dentro(t, o)) continue
      // el nombre que el taller le puso a un herraje no cambia lo que es el barreno
      trazos.push({ ...t, capa: t.capa?.split("@")[0], pts: (t.pts as P[]).map(([x, y]) => [x - o.x0, y - o.y0] as P) })
    }
    const g = m.piezas[Number(h.colocadas[0]?.id.slice(1))]?.grosor ?? 0
    return { nombre: h.nombre, clave: slug(h.nombre), grosor: Math.round(g * 10) / 10, largo: o.x1 - o.x0, ancho: o.y1 - o.y0, piezas: h.colocadas.length, trazos }
  })
}

/** ¿El trazo es de esta hoja? Lo que va afuera (el rótulo del material) no se maquina. */
const dentro = (t: Trazo, o: ReturnType<typeof caja>, eps = 0.5) => {
  const c = caja(t.pts as P[])
  return c.x0 >= o.x0 - eps && c.x1 <= o.x1 + eps && c.y0 >= o.y0 - eps && c.y1 <= o.y1 + eps
}

/**
 * Las hojas de un dibujo ya acomodado (Cuarto completo, Diseño libre, Desde una foto): cada orilla
 * trae escrito su material y cuántas piezas lleva (acomodoHojas.ts). Sin orillas con nombre, ninguna.
 */
export function hojasDeDibujo(trazos: Trazo[]): HojaCam[] {
  const orillas = trazos.filter((t) => t.capa === "hoja") as OrillaHoja[]
  return orillas.flatMap((h) => {
    if (!h.hoja) return []
    const o = caja(h.pts as P[]), nombre = h.hoja.nombre
    // «Melamina blanca 18 mm · hoja 1 de 4»: el grosor es lo último antes de «mm»
    const grosor = Number(/([\d.]+) mm · /.exec(nombre)?.[1])
    if (!(grosor > 0)) return []
    const suyos = trazos.filter((t) => t.capa !== "hoja" && t.pts.length > 0 && dentro(t, o))
    return [{ nombre, clave: slug(nombre), grosor, largo: o.x1 - o.x0, ancho: o.y1 - o.y0, piezas: h.hoja.piezas, trazos: suyos.map((t) => ({ ...t, capa: t.capa?.split("@")[0], pts: (t.pts as P[]).map(([x, y]) => [x - o.x0, y - o.y0] as P) })) }]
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
