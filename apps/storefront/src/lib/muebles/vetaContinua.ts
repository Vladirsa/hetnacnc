// Veta continua entre frentes: los frentes de cajón de una misma columna y las puertas vecinas se
// cortan juntos en la hoja, pegados y en el orden en que van en el mueble. Así el dibujo de la
// madera sigue de un frente al otro, como en un mueble de carpintería fina.
//
// Aquí sólo se decide QUÉ frentes van juntos y cómo; el acomodo (acomodoHojas.ts) los trata como
// un solo bloque y, si el bloque obliga a abrir otra hoja, `acomodarMueble` los suelta.

import { orientacion } from "@/lib/generador/caraArriba"
import { type PiezaHoja, acomodarEnTablero } from "@/lib/generador/acomodoHojas"
import { type MuebleCompleto, materialDe } from "@/lib/generador/componentes"

export const VETA_CONTINUA = { igual: 1.5 /* mm: tolerancia para «mismo ancho» o «mismo alto» */, vecinos: 20 /* mm: holgura máxima entre dos frentes seguidos */ }

/** Un grupo de frentes que se cortan juntos: `idx` = índices en mueble.piezas; `pos` = esquina de cada uno dentro del bloque (mm, pieza ya tendida). */
export type BloqueVeta = { idx: number[]; pos: { x: number; y: number }[]; sentido: "columna" | "fila" }

type Frente = { i: number; u0: number; u1: number; v0: number; v1: number; clave: string; espejo: boolean }

/**
 * Los bloques de veta continua de un mueble. `separacion` = espacio de corte entre piezas en la hoja.
 * Sólo frentes (puertas y frentes de cajón) de material con veta, en el mismo plano, del mismo
 * tablero y que queden con la misma cara hacia arriba.
 */
export function bloquesDeVeta(m: Pick<MuebleCompleto, "piezas">, separacion: number, veta?: (nombre: string) => string, /** lo útil de la hoja: una fila más larga se parte en varias, en vez de quedar suelta */ util?: { largo: number; ancho: number }): BloqueVeta[] {
  const frentes: Frente[] = []
  m.piezas.forEach((p, i) => {
    if (p.plano !== "frontal" || (p.rol !== "puerta" && p.rol !== "frente") || !materialDe(p.material).veta) return
    const us = p.contorno.map((q) => q[0]), vs = p.contorno.map((q) => q[1])
    const o = orientacion(p)
    frentes.push({ i, u0: Math.min(...us), u1: Math.max(...us), v0: Math.min(...vs), v1: Math.max(...vs), espejo: o.espejo, clave: [p.material, Math.round(p.grosor * 10), Math.round(p.desfase), o.arriba, o.espejo, veta ? veta(p.nombre) : ""].join("|") })
  })
  const cerca = (a: number, b: number) => Math.abs(a - b) <= VETA_CONTINUA.igual
  const libres = new Set(frentes)
  const bloques: BloqueVeta[] = []
  // cadenas de frentes seguidos: primero columnas (cajones apilados), luego filas (puertas vecinas)
  const cadenas = (sentido: "columna" | "fila") => {
    const col = sentido === "columna"
    const orden = [...libres].sort((a, b) => (col ? a.v0 - b.v0 : a.u0 - b.u0))
    for (const ini of orden) {
      if (!libres.has(ini)) continue
      const cadena = [ini]
      const mide = (f: Frente) => (col ? f.v1 - f.v0 : f.u1 - f.u0)
      // el lado largo de cada frente va a lo largo de la hoja: se apilan a lo ancho, o al revés
      const tope = !util ? Infinity : (col ? ini.u1 - ini.u0 >= mide(ini) : ini.v1 - ini.v0 >= mide(ini)) ? util.ancho : util.largo
      let suma = mide(ini)
      for (;;) {
        const ult = cadena[cadena.length - 1]
        const sig = orden.find((f) => libres.has(f) && !cadena.includes(f) && f.clave === ult.clave && (col ? cerca(f.u0, ult.u0) && cerca(f.u1, ult.u1) : cerca(f.v0, ult.v0) && cerca(f.v1, ult.v1)) && (col ? f.v0 - ult.v1 : f.u0 - ult.u1) > -0.01 && (col ? f.v0 - ult.v1 : f.u0 - ult.u1) <= VETA_CONTINUA.vecinos)
        if (!sig || suma + separacion + mide(sig) > tope) break
        suma += separacion + mide(sig)
        cadena.push(sig)
      }
      if (cadena.length < 2) continue
      cadena.forEach((f) => libres.delete(f))
      // en la hoja la pieza en espejo va con la X al revés: la fila se arma de derecha a izquierda
      const enHoja = !col && ini.espejo ? [...cadena].reverse() : cadena
      let a = 0
      const pos = enHoja.map((f) => {
        const p = col ? { x: 0, y: a } : { x: a, y: 0 }
        a += (col ? f.v1 - f.v0 : f.u1 - f.u0) + separacion
        return p
      })
      bloques.push({ idx: enHoja.map((f) => f.i), pos, sentido })
    }
  }
  cadenas("columna")
  cadenas("fila")
  return bloques
}

/**
 * Acomoda las piezas de un material con los bloques pegados. La veta continua no debe costar otra
 * hoja ni dejar piezas fuera: si pasa, van sueltas. `juntas`: cuántos grupos sí quedaron pegados.
 */
export function acomodarConVeta(piezas: PiezaHoja[], bloques: BloqueVeta[], op: Parameters<typeof acomodarEnTablero>[1]): { r: ReturnType<typeof acomodarEnTablero>; juntas: number } {
  const suyos = bloques.filter((b) => b.idx.every((i) => piezas.some((p) => p.id === `p${i}`)))
  const suelto = acomodarEnTablero(piezas, op)
  if (!suyos.length) return { r: suelto, juntas: 0 }
  const lugar = new Map<string, { id: string; x: number; y: number }>(suyos.flatMap((b, k) => b.idx.map((i, j) => [`p${i}`, { id: `v${k}`, ...b.pos[j] }] as const)))
  const r = acomodarEnTablero(piezas.map((p) => ({ ...p, bloque: lugar.get(p.id) })), op)
  if (r.hojas.length > suelto.hojas.length || r.noCaben.length > suelto.noCaben.length) return { r: suelto, juntas: 0 }
  const juntas = suyos.filter((b) => r.hojas.some((h) => {
    const cs = b.idx.map((i) => h.colocadas.find((c) => c.id === `p${i}`))
    return cs.every((c, j) => !!c && !!cs[0] && Math.abs(Math.hypot(c.x - cs[0].x, c.y - cs[0].y) - Math.hypot(b.pos[j].x - b.pos[0].x, b.pos[j].y - b.pos[0].y)) < 0.01)
  })).length
  return { r, juntas }
}
